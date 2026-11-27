"use client";

import QRCode from "qrcode";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/contexts/AuthContext";

const subscribeToNothing = () => () => {};
const getBrowserOrigin = () => window.location.origin;
const getServerOrigin = () => "";

export function QrCodeView() {
  const { session } = useAuth();
  const relationshipName = session?.relationship?.name || "Our Little Universe";

  // Origin dibaca lewat store agar tidak perlu setState di dalam effect.
  const baseUrl = useSyncExternalStore(
    subscribeToNothing,
    getBrowserOrigin,
    getServerOrigin,
  );
  const [customHost, setCustomHost] = useState<string | null>(null);
  const [homeQrDataUrl, setHomeQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const activeOrigin =
    (customHost ?? "").trim() ||
    baseUrl ||
    "https://our-little-universe.local";
  // QR-FR-02 & QR-FR-04: URL stabil tanpa parameter rahasia
  const homeUrl = `${activeOrigin}/`;

  useEffect(() => {
    let isMounted = true;

    async function generateQr() {
      try {
        const homeData = await QRCode.toDataURL(homeUrl, {
          width: 320,
          margin: 2,
          color: {
            dark: "#4A1525", // deep-burgundy
            light: "#FFFDF9", // cosmic-cream
          },
        });

        if (isMounted) {
          setHomeQrDataUrl(homeData);
        }
      } catch (err) {
        console.error("Gagal membuat QR Code:", err);
      }
    }

    generateQr();
    return () => {
      isMounted = false;
    };
  }, [homeUrl]);

  const handleCopy = () => {
    navigator.clipboard.writeText(homeUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-8">
      {/* Header section (hidden during print) */}
      <div className="print:hidden">
        <span className="font-sans text-xs uppercase tracking-[0.2em] text-dusty-rose">
          Fisik & Kenangan Abadi (QR-FR)
        </span>
        <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-deep-burgundy sm:text-4xl">
          QR Code & Anniversary Card
        </h1>
        <p className="mt-1.5 font-sans text-sm text-midnight-ink/70">
          Cetak atau simpan QR Code portal untuk ditempelkan pada kartu ucapan
          fisik, bingkai foto, atau kado anniversary.
        </p>
      </div>

      {/* Configuration bar (hidden during print) */}
      <div className="rounded-3xl border border-deep-burgundy/10 bg-white/70 p-6 shadow-xs print:hidden">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 max-w-lg">
            <label
              htmlFor="custom-domain"
              className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy"
            >
              Domain / Base URL (QR-FR-03 &amp; QR-FR-04)
            </label>
            <p className="mt-0.5 font-sans text-xs text-midnight-ink/60">
              URL stabil tanpa rahasia, aman dicetak pada kartu fisik.
            </p>
            <input
              id="custom-domain"
              type="text"
              value={customHost ?? baseUrl}
              onChange={(e) => setCustomHost(e.target.value)}
              placeholder="https://domain-anda.com"
              className="mt-2 w-full rounded-2xl border border-deep-burgundy/20 bg-white px-4 py-2 font-sans text-sm text-midnight-ink focus:border-dusty-rose focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 sm:pt-0">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-2 rounded-full border border-deep-burgundy/20 bg-white px-4 py-2 font-sans text-xs font-medium text-deep-burgundy shadow-xs transition hover:bg-blush-pink/40"
            >
              <Icon name="printer" size={15} />
              Cetak Kartu Fisik
            </button>
          </div>
        </div>
      </div>

      {/* Printable card area */}
      <div className="flex justify-center">
        <div className="flex w-full max-w-md flex-col items-center justify-between rounded-3xl border-2 border-dashed border-dusty-rose/40 bg-white p-8 text-center shadow-md print:border-deep-burgundy/30 print:shadow-none">
          <div className="w-full">
            <span className="font-sans text-[11px] uppercase tracking-[0.2em] text-dusty-rose">
              Pintu Masuk Ruang Privat
            </span>
            <h2 className="mt-1 font-serif text-2xl font-bold text-deep-burgundy">
              {relationshipName}
            </h2>
            <p className="mt-1 font-hand text-lg text-dusty-rose">
              &ldquo;Ruang kenangan, pesan, dan rencana cinta kita&rdquo;
            </p>
          </div>

          <div className="my-6 flex flex-col items-center">
            <div className="rounded-2xl border-4 border-cosmic-cream bg-cosmic-cream p-3 shadow-inner">
              {homeQrDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={homeQrDataUrl}
                  alt="QR Code menuju Halaman Utama"
                  className="h-56 w-56 object-contain"
                />
              ) : (
                <div className="flex h-56 w-56 items-center justify-center font-sans text-xs text-midnight-ink/50">
                  Membuat QR…
                </div>
              )}
            </div>
            <p className="mt-3 font-mono text-[11px] text-midnight-ink/60">
              {homeUrl}
            </p>
          </div>

          <div className="w-full border-t border-deep-burgundy/10 pt-4">
            <div className="text-left font-sans text-xs text-midnight-ink/75 space-y-1">
              <p className="font-semibold text-deep-burgundy">
                Petunjuk Akses (QR-FR-02 &amp; QR-FR-04):
              </p>
              <p>1. Pindai untuk membuka portal web anniversary.</p>
              <p>2. Masuk menggunakan akun terdaftar.</p>
              <p>3. Jelajahi Love Map, pesan rahasia, &amp; mini games.</p>
            </div>

            <div className="mt-4 flex items-center justify-center gap-2 print:hidden">
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-full border border-deep-burgundy/15 px-3 py-1 font-sans text-xs text-deep-burgundy hover:bg-blush-pink/30"
              >
                {copied ? "Tersalin! ✓" : "Salin Link"}
              </button>
              {homeQrDataUrl && (
                <a
                  href={homeQrDataUrl}
                  download="qr-home-portal.png"
                  className="flex items-center gap-1 rounded-full bg-dusty-rose px-3 py-1 font-sans text-xs text-cosmic-cream hover:bg-dusty-rose/90"
                >
                  <Icon name="download" size={12} />
                  Unduh PNG
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
