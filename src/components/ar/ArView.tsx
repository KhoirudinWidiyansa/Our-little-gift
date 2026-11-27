"use client";

import Image from "next/image";
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

type Phase = "idle" | "loading" | "running" | "error";
type Character = "cat" | "duck";

const SCRIPTS = ["/vendor/aframe.min.js", "/vendor/aframe-ar.js?v=2"] as const;

// Ukuran fisik bagian hitam marker saat dicetak (meter).
// AR.js memakai nilai ini untuk menghitung jarak & skala dunia AR.
const MARKER_SIZE_M = 0.05;

// Minta stream portrait supaya feed kamera tidak terlalu terpotong di layar HP.
const SOURCE_WIDTH = 720;
const SOURCE_HEIGHT = 1280;

/**
 * Scene AR.js standar (A-Frame + barcode marker 3x3).
 * Marker 0 = kucing (akun cowo), marker 1 = bebek (akun cewe).
 * Model belum memakai animasi.
 */
const SCENE_HTML = `
<a-scene
  embedded
  arjs="sourceType: webcam; debugUIEnabled: false; detectionMode: mono_and_matrix; matrixCodeType: 3x3; cameraParametersUrl: /vendor/camera_para.dat; maxDetectionRate: 30; sourceWidth: ${SOURCE_WIDTH}; sourceHeight: ${SOURCE_HEIGHT};"
  renderer="precision: medium; antialias: false; alpha: true;"
  vr-mode-ui="enabled: false"
  loading-screen="enabled: false"
>
  <a-assets>
    <a-asset-item id="catModel" src="/models/cat.glb?v=2"></a-asset-item>
    <a-asset-item id="duckModel" src="/models/duck.glb?v=2"></a-asset-item>
  </a-assets>

  <a-entity light="type: ambient; intensity: 0.9"></a-entity>
  <a-entity light="type: directional; intensity: 1.1" position="0.5 1 2"></a-entity>

  <a-marker type="barcode" value="0" size="${MARKER_SIZE_M}" emitevents="true" smooth="true"
    smooth-count="5" smooth-tolerance="0.01" smooth-threshold="2">
    <a-entity gltf-model="#catModel" scale="0.1663 0.1663 0.1663" position="-0.001 0.0129 -0.0083"></a-entity>
  </a-marker>

  <a-marker type="barcode" value="1" size="${MARKER_SIZE_M}" emitevents="true" smooth="true"
    smooth-count="5" smooth-tolerance="0.01" smooth-threshold="2">
    <a-entity gltf-model="#duckModel" scale="0.0538 0.0538 0.0538" position="0 0.0008 -0.0073"></a-entity>
  </a-marker>

  <a-entity camera></a-entity>
</a-scene>
`;

function loadScript(src: string): Promise<void> {
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
  if (existing) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Gagal memuat ${src}`));
    document.head.appendChild(script);
  });
}

function stopVideo(video: HTMLVideoElement): void {
  const stream = video.srcObject;
  if (stream instanceof MediaStream) {
    stream.getTracks().forEach((track) => track.stop());
  }
  video.pause();
  video.srcObject = null;
  video.remove();
}

/**
 * AR.js memanggil `copyElementSizeTo(document.body)` dari listener resize-nya.
 * Itu membuat body selebar video cover (bisa >4000px) dan memicu layout
 * desktop/zoom yang tidak kembali saat AR ditutup. Bersihkan setiap kali.
 */
function clearArLayoutStyles(): void {
  const body = document.body;
  if (body.style.width) body.style.width = "";
  if (body.style.height) body.style.height = "";
  if (body.style.marginLeft) body.style.marginLeft = "";
  if (body.style.marginTop) body.style.marginTop = "";
  document.documentElement.classList.remove("a-fullscreen");
  if (document.documentElement.style.height === "100%") {
    document.documentElement.style.height = "";
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function describeError(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError") {
      return "Izin kamera ditolak. Izinkan akses kamera di pengaturan browser lalu coba lagi.";
    }
    if (error.name === "NotFoundError") {
      return "Kamera tidak ditemukan di perangkat ini.";
    }
    if (error.name === "NotReadableError") {
      return "Kamera sedang dipakai aplikasi lain. Tutup aplikasi tersebut lalu coba lagi.";
    }
    if (error.name === "SecurityError") {
      return "Akses kamera diblokir. Buka halaman lewat HTTPS atau localhost.";
    }
  }
  return error instanceof Error ? error.message : "AR gagal dimulai.";
}

export function ArView() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<Character | null>(null);
  const [qr, setQr] = useState<string>("");
  const [pageUrl, setPageUrl] = useState<string>("");
  const containerRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef(0);
  const phaseRef = useRef<Phase>("idle");

  useEffect(() => {
    const url = `${window.location.origin}/ar`;
    QRCode.toDataURL(url, {
      width: 320,
      margin: 2,
      color: { dark: "#542d45", light: "#FFFDF9" },
    })
      .then((dataUrl) => {
        setPageUrl(url);
        setQr(dataUrl);
      })
      .catch(() => setQr(""));
  }, []);

  const teardown = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.querySelectorAll("video").forEach(stopVideo);
      containerRef.current.innerHTML = "";
      containerRef.current.style.removeProperty("--ar-w");
      containerRef.current.style.removeProperty("--ar-h");
      containerRef.current.style.removeProperty("--ar-x");
      containerRef.current.style.removeProperty("--ar-y");
    }
    // AR.js bisa menempelkan elemen video kamera di luar container.
    document.querySelectorAll("video").forEach(stopVideo);
    // Scene lama yang sempat lepas dari container tidak boleh menumpuk.
    document.querySelectorAll("a-scene").forEach((scene) => scene.remove());
    clearArLayoutStyles();
  }, []);

  /** Samakan ukuran video, scene, dan canvas dengan kotak cover kamera. */
  const applyCoverSize = useCallback(() => {
    const container = containerRef.current;
    const video = container?.querySelector<HTMLVideoElement>("video");
    if (!container || !video) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    if (!vw || !vh || !cw || !ch) return;

    const aspect = vw / vh;
    let width = cw;
    let height = ch;
    let x = 0;
    let y = 0;
    if (cw / ch < aspect) {
      height = ch;
      width = ch * aspect;
      x = (cw - width) / 2;
    } else {
      width = cw;
      height = cw / aspect;
      y = (ch - height) / 2;
    }

    container.style.setProperty("--ar-w", `${width}px`);
    container.style.setProperty("--ar-h", `${height}px`);
    container.style.setProperty("--ar-x", `${x}px`);
    container.style.setProperty("--ar-y", `${y}px`);

    const scene = container.querySelector("a-scene") as
      | (HTMLElement & { resize?: () => void })
      | null;
    scene?.resize?.();
  }, []);

  useEffect(() => teardown, [teardown]);

  // Jaga body tetap selebar viewport: listener resize AR.js mengubah body
  // menjadi ukuran video cover dan tidak mengembalikannya saat scene ditutup.
  useEffect(() => {
    const observer = new MutationObserver(clearArLayoutStyles);
    observer.observe(document.body, { attributes: true, attributeFilter: ["style"] });
    clearArLayoutStyles();
    return () => observer.disconnect();
  }, []);

  // Jaga video, scene, dan canvas tetap memakai kotak cover yang sama.
  useEffect(() => {
    const onResize = () => applyCoverSize();
    window.addEventListener("resize", onResize);
    let observer: ResizeObserver | null = null;
    if (containerRef.current && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(onResize);
      observer.observe(containerRef.current);
    }
    return () => {
      window.removeEventListener("resize", onResize);
      observer?.disconnect();
    };
  }, [applyCoverSize]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  // AR.js memakai WASM ARToolkit dengan heap awal 256 MB. Di HP ber-memori
  // terbatas, instansiasi bisa gagal dan muncul sebagai unhandled rejection.
  useEffect(() => {
    const handle = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const text = `${reason?.name ?? ""} ${reason?.message ?? ""} ${String(reason ?? "")}`;
      if (!/out of memory|wasm memory|Aborted\(/i.test(text)) return;
      if (phaseRef.current !== "loading" && phaseRef.current !== "running") return;
      event.preventDefault();
      teardown();
      setFound(null);
      setPhase("error");
      setError(
        "Perangkat kehabisan memori saat menyiapkan AR. Tutup tab/aplikasi lain, lalu muat ulang halaman.",
      );
    };

    window.addEventListener("unhandledrejection", handle);
    return () => window.removeEventListener("unhandledrejection", handle);
  }, [teardown]);

  const close = useCallback(() => {
    sessionRef.current += 1;
    teardown();
    setFound(null);
    setPhase("idle");
  }, [teardown]);

  const start = useCallback(async () => {
    const runId = ++sessionRef.current;
    setError(null);
    setFound(null);

    try {
      if (!window.isSecureContext) {
        throw new Error(
          "Kamera hanya bisa dibuka lewat HTTPS atau localhost. Alamat yang dibuka sekarang memakai HTTP — ganti ke https:// atau jalankan pnpm dev:https.",
        );
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Browser ini tidak mendukung akses kamera.");
      }

      setPhase("loading");

      // Minta izin lebih dulu supaya pesan error jelas sebelum AR.js dijalankan.
      // Timeout mencegah tombol tertahan selamanya bila prompt izin tidak muncul.
      const probe = await withTimeout(
        navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: SOURCE_WIDTH },
            height: { ideal: SOURCE_HEIGHT },
          },
        }),
        15000,
        "Kamera tidak merespons. Pastikan izin kamera diberikan, lalu coba lagi.",
      );
      probe.getTracks().forEach((track) => track.stop());
      // Beri waktu OS melepas kamera sebelum AR.js memintanya lagi (iOS).
      await new Promise((resolve) => window.setTimeout(resolve, 350));
      if (runId !== sessionRef.current) return;

      for (const src of SCRIPTS) await loadScript(src);
      if (runId !== sessionRef.current) return;

      const { AFRAME } = window as unknown as { AFRAME?: unknown };
      if (!AFRAME) throw new Error("AR.js gagal dimuat.");
      if (runId !== sessionRef.current) return;

      const container = containerRef.current;
      if (!container) throw new Error("Wadah AR tidak ditemukan.");

      // Bersihkan scene lama sebelum memasang scene baru.
      document.querySelectorAll("a-scene").forEach((scene) => scene.remove());
      container.innerHTML = SCENE_HTML;

      // AR.js menempelkan <video> kamera ke <body> dengan z-index negatif.
      // Pindahkan ke dalam stage agar menumpuk rapi di bawah canvas 3D.
      const attachVideo = window.setInterval(() => {
        const video = document.querySelector("video");
        if (!video) return;
        if (!container.contains(video)) container.prepend(video);
        if (video.paused) {
          video.muted = true;
          video.playsInline = true;
          void video.play().catch(() => {});
        }
        if ((video.readyState ?? 0) >= 2 && !video.paused) {
          applyCoverSize();
          window.clearInterval(attachVideo);
        }
      }, 300);
      window.setTimeout(() => window.clearInterval(attachVideo), 8000);

      // Setelah metadata video tersedia, samakan ukuran scene/canvas dengan feed.
      const syncCover = window.setInterval(() => {
        const video = container.querySelector("video");
        if (video?.videoWidth) {
          applyCoverSize();
          window.clearInterval(syncCover);
        }
      }, 250);
      window.setTimeout(() => window.clearInterval(syncCover), 8000);

      for (const [value, character] of [
        ["0", "cat"],
        ["1", "duck"],
      ] as const) {
        const marker = container.querySelector(`a-marker[value="${value}"]`);
        marker?.addEventListener("markerFound", () => setFound(character));
        marker?.addEventListener("markerLost", () =>
          setFound((current) => (current === character ? null : current)),
        );
      }

      setPhase("running");
    } catch (cause) {
      if (runId !== sessionRef.current) return;
      teardown();
      setPhase("error");
      setError(describeError(cause));
    }
  }, [applyCoverSize, teardown]);

  const isOpen = phase === "loading" || phase === "running";

  return (
    <div className={isOpen ? "min-h-dvh" : "min-h-dvh bg-cosmic-cream"}>
      <style>{`
        .olu-ar {
          --ar-w: 100%;
          --ar-h: 100%;
          --ar-x: 0px;
          --ar-y: 0px;
          overflow: hidden !important;
        }
        .olu-ar video {
          position: absolute !important;
          width: var(--ar-w) !important;
          height: var(--ar-h) !important;
          left: var(--ar-x) !important;
          top: var(--ar-y) !important;
          margin: 0 !important;
          object-fit: fill !important;
          z-index: 0 !important;
        }
        .olu-ar a-scene {
          position: absolute !important;
          width: var(--ar-w) !important;
          height: var(--ar-h) !important;
          left: var(--ar-x) !important;
          top: var(--ar-y) !important;
          margin: 0 !important;
          overflow: hidden !important;
          z-index: 1 !important;
        }
        .olu-ar canvas {
          position: absolute !important;
          inset: 0 !important;
          width: 100% !important;
          height: 100% !important;
          background: transparent !important;
          z-index: 1 !important;
        }
        .olu-ar .a-enter-vr,
        .olu-ar .a-enter-ar {
          display: none !important;
        }
      `}</style>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-5 py-10 sm:px-8">
        <header className="flex flex-col gap-2">
          <span className="font-sans text-xs tracking-[0.2em] text-dusty-rose uppercase">
            AR Couple
          </span>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-deep-burgundy sm:text-4xl">
            Kucing &amp; Bebek dalam AR
          </h1>
          <p className="max-w-xl font-sans text-sm leading-relaxed text-midnight-ink/70">
            Cetak dua marker di bawah, buka halaman ini di HP, lalu arahkan kamera
            ke marker. Kucing muncul untuk marker 0, bebek untuk marker 1.
          </p>
        </header>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-4 rounded-3xl border border-deep-burgundy/10 bg-white/70 p-5">
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-deep-burgundy uppercase">
                1. Buka di HP
              </p>
              <p className="mt-1 font-sans text-sm text-midnight-ink/70">
                Scan QR ini untuk membuka halaman AR di perangkat lain.
              </p>
            </div>
            {qr ? (
              <div className="flex justify-center rounded-2xl bg-white p-3">
                <Image
                  src={qr}
                  alt="QR untuk membuka halaman AR"
                  width={180}
                  height={180}
                  unoptimized
                />
              </div>
            ) : (
              <div className="flex h-[180px] items-center justify-center rounded-2xl bg-white/60 font-sans text-xs text-midnight-ink/50">
                Membuat QR…
              </div>
            )}
            {pageUrl && (
              <p className="text-center font-sans text-xs break-all text-midnight-ink/50">
                {pageUrl}
              </p>
            )}
            <p className="font-sans text-[11px] leading-relaxed text-midnight-ink/50">
              QR mengikuti alamat halaman saat ini. Kalau dibuka di localhost, QR
              hanya berlaku di perangkat ini — untuk HP, akses lewat HTTPS.
            </p>
          </div>

          <div className="flex flex-col gap-4 rounded-3xl border border-deep-burgundy/10 bg-white/70 p-5">
            <div>
              <p className="font-sans text-xs font-semibold tracking-wider text-deep-burgundy uppercase">
                2. Cetak marker
              </p>
              <p className="mt-1 font-sans text-sm text-midnight-ink/70">
                Pakai kertas putih, cetak bagian hitam marker 5 × 5 cm (gambar total 6,1 × 6,1 cm).
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { src: "/markers/marker-cat.png", label: "Kucing", who: "cowo" },
                { src: "/markers/marker-duck.png", label: "Bebek", who: "cewe" },
              ].map((marker) => (
                <div key={marker.label} className="flex flex-col items-center gap-2">
                  <div className="rounded-xl border border-deep-burgundy/10 bg-white p-2">
                    <Image
                      src={marker.src}
                      alt={`Marker AR ${marker.label}`}
                      width={140}
                      height={140}
                    />
                  </div>
                  <p className="font-sans text-xs font-semibold text-deep-burgundy">
                    {marker.label}{" "}
                    <span className="font-normal text-midnight-ink/50">
                      · {marker.who}
                    </span>
                  </p>
                  <a
                    href={marker.src}
                    download={`marker-${marker.label.toLowerCase()}.png`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-deep-burgundy/20 bg-white px-3 font-sans text-xs font-medium text-deep-burgundy transition hover:bg-blush-pink/40"
                  >
                    <Icon name="download" size={14} />
                    Unduh
                  </a>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-3xl border border-deep-burgundy/10 bg-white/70 p-5">
          <p className="font-sans text-xs font-semibold tracking-wider text-deep-burgundy uppercase">
            3. Mulai kamera AR
          </p>
          <button
            type="button"
            onClick={start}
            disabled={phase === "loading"}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-deep-burgundy px-5 font-sans text-sm font-semibold text-cosmic-cream transition hover:bg-deep-burgundy/90 disabled:cursor-wait disabled:opacity-70"
          >
            <Icon name="ar" size={18} />
            {phase === "loading" ? "Menyiapkan kamera…" : "Mulai AR"}
          </button>
          <p className="font-sans text-xs leading-relaxed text-midnight-ink/60">
            Arahkan kamera ke salah satu marker. Pastikan marker terlihat utuh,
            tidak terlipat, dan pencahayaan cukup.
          </p>
          {error && (
            <div
              role="alert"
              className="flex flex-col gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 font-sans text-sm text-destructive"
            >
              <p>{error}</p>
              {error.includes("memori") && (
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="inline-flex min-h-10 items-center justify-center rounded-full border border-destructive/30 bg-white px-4 text-xs font-semibold"
                >
                  Muat ulang halaman
                </button>
              )}
            </div>
          )}
        </section>

        <p className="font-sans text-xs text-midnight-ink/50">
          Butuh HTTPS untuk kamera di HP. Di desktop, localhost sudah dianggap
          aman.
        </p>
      </div>

      <div
        ref={containerRef}
        aria-hidden={!isOpen}
        className={`olu-ar fixed inset-0 z-50 bg-black ${isOpen ? "" : "hidden"}`}
      />

      {phase === "loading" && (
        <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/70 px-5">
          <div className="w-full max-w-sm rounded-3xl bg-cosmic-cream p-6 text-center shadow-xl">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-deep-burgundy/20 border-t-deep-burgundy" />
            <p className="mt-4 font-sans text-sm font-semibold text-deep-burgundy">
              Menyiapkan kamera…
            </p>
            <p className="mt-2 font-sans text-xs leading-relaxed text-midnight-ink/60">
              Izinkan akses kamera saat browser memintanya.
            </p>
            <button
              type="button"
              onClick={close}
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-full border border-deep-burgundy/20 bg-white px-4 font-sans text-xs font-semibold text-deep-burgundy"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {isOpen && (
        <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-4">
          <div className="pointer-events-auto flex max-w-lg items-center gap-3 rounded-full border border-white/15 bg-black/60 px-4 py-2 text-white shadow-lg backdrop-blur">
            <span className="font-sans text-xs">
              {found === "cat"
                ? "🐱 Kucing terdeteksi"
                : found === "duck"
                  ? "🦆 Bebek terdeteksi"
                  : phase === "loading"
                    ? "Menyiapkan kamera…"
                    : "Arahkan kamera ke marker kucing atau bebek"}
            </span>
            <button
              type="button"
              onClick={close}
              className="ml-auto inline-flex min-h-9 items-center rounded-full bg-white/15 px-3 font-sans text-xs font-medium transition hover:bg-white/25"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
