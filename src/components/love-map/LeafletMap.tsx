"use client";

import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  LatLngBoundsExpression,
  LayerGroup,
  Map as LeafletMapInstance,
  Marker as LeafletMarker,
} from "leaflet";
import {
  DEFAULT_MAP_CENTER,
  DEFAULT_MAP_ZOOM,
  getCurrentPosition,
  isValidCoordinate,
  readLastKnownLocation,
  rememberLastKnownLocation,
  type GeoPoint,
} from "@/lib/geo";

export interface MapPoint {
  id: string;
  latitude: number;
  longitude: number;
  label: string;
  subtitle?: string;
  badge?: string;
}

interface LeafletMapProps {
  points: MapPoint[];
  /** Titik tunggal yang bisa digeser (mode pemilih lokasi). */
  pickerValue?: GeoPoint | null;
  onPick?: (point: GeoPoint) => void;
  onSelect?: (id: string) => void;
  /** Peta dibuka di lokasi pengguna saat ini (default perilaku peta modern). */
  centerOnUserLocation?: boolean;
  ariaLabel: string;
  className?: string;
}

const TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

/** Zoom saat mengikuti lokasi pengguna: cukup dekat, tidak mengecil. */
const USER_LOCATION_ZOOM = 15;
/** Penanda dipasang bertahap, meniru peta yang merender sambil jalan. */
const RENDER_BATCH_SIZE = 3;
const RENDER_BATCH_DELAY_MS = 90;
/** Titik di luar layar (plus margin) menunggu sampai peta digeser. */
const VIEWPORT_PADDING = 0.4;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const PIN_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f7f0e8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 21s-6.5-5.6-6.5-10.2A6.5 6.5 0 0 1 12 4.3a6.5 6.5 0 0 1 6.5 6.5C18.5 15.4 12 21 12 21Z" />
      <circle cx="12" cy="10.8" r="2.2" />
    </svg>`;

function markerIconHtml(point: MapPoint): string {
  const badge = point.badge
    ? `<span style="position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;padding:0 4px;border-radius:999px;background:#d6b77b;color:#542d45;font:600 10px/18px system-ui,sans-serif;text-align:center;box-shadow:0 1px 3px rgba(0,0,0,.3)">${escapeHtml(point.badge)}</span>`
    : "";
  return `<span style="position:relative;display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:999px;background:#542d45;border:2px solid #f7f0e8;box-shadow:0 6px 14px -4px rgba(84,45,69,.7)">
    ${PIN_SVG}
    ${badge}
  </span>`;
}

function pickerIconHtml(): string {
  return `<span style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:999px;background:#a85d75;border:2px solid #f7f0e8;box-shadow:0 6px 14px -4px rgba(84,45,69,.7)">
    ${PIN_SVG}
  </span>`;
}

function userIconHtml(): string {
  return `<span class="olu-user-dot" aria-hidden="true"></span>`;
}

/**
 * Peta OpenStreetMap (Leaflet) untuk titik kenangan nyata.
 * - Dibuka di lokasi pengguna saat ini (bukan mengecilkan peta mengikuti semua titik).
 * - Penanda dipasang bertahap mengikuti area yang terlihat, seperti peta asli.
 * Leaflet dimuat dinamis di efek agar aman saat SSR.
 */
export function LeafletMap({
  points,
  pickerValue = null,
  onPick,
  onSelect,
  centerOnUserLocation = true,
  ariaLabel,
  className = "",
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMapInstance | null>(null);
  const markersLayerRef = useRef<LayerGroup | null>(null);
  const pickerMarkerRef = useRef<LeafletMarker | null>(null);
  const userMarkerRef = useRef<LeafletMarker | null>(null);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const renderedMarkersRef = useRef(new Map<string, LeafletMarker>());
  const queueRef = useRef<MapPoint[]>([]);
  const timerRef = useRef<number | null>(null);
  const initialViewSettledRef = useRef(false);
  const mapViewInitializedRef = useRef(false);
  const locateFailedRef = useRef(false);

  // Peta dibuat async (dynamic import), jadi efek penanda menunggu sinyal ini.
  const [isMapReady, setIsMapReady] = useState(false);
  const [userPosition, setUserPosition] = useState<GeoPoint | null>(() =>
    readLastKnownLocation(),
  );
  const userPositionRef = useRef<GeoPoint | null>(userPosition);
  const [locateState, setLocateState] = useState<"idle" | "locating" | "error">(
    "idle",
  );
  const [locateNotice, setLocateNotice] = useState<string | null>(null);

  const onSelectRef = useRef(onSelect);
  const onPickRef = useRef(onPick);
  const pointsRef = useRef(points);

  useEffect(() => {
    // Callback & data terbaru untuk handler Leaflet yang dipasang sekali.
    onSelectRef.current = onSelect;
    onPickRef.current = onPick;
    pointsRef.current = points;
  }, [onSelect, onPick, points]);

  // Rujukan stabil untuk menjadwalkan batch berikutnya.
  const pumpRef = useRef<() => void>(() => {});

  const stopQueue = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    queueRef.current = [];
  }, []);

  /** Pasang penanda berikutnya sedikit demi sedikit. */
  const pumpQueue = useCallback(() => {
    const L = leafletRef.current;
    const layer = markersLayerRef.current;
    if (!L || !layer) {
      timerRef.current = null;
      return;
    }

    const batch = prefersReducedMotion()
      ? queueRef.current.splice(0, queueRef.current.length)
      : queueRef.current.splice(0, RENDER_BATCH_SIZE);

    batch.forEach((point) => {
      const marker = L.marker([point.latitude, point.longitude], {
        icon: L.divIcon({
          html: markerIconHtml(point),
          className: "olu-map-marker",
          iconSize: [34, 34],
          iconAnchor: [17, 17],
          popupAnchor: [0, -18],
        }),
        keyboard: true,
        title: point.label,
        alt: point.label,
      });

      marker.bindPopup(
        `<div style="min-width:170px;font-family:system-ui,sans-serif">
          <p style="margin:0 0 2px;font-size:13px;font-weight:600;color:#542d45">${escapeHtml(point.label)}</p>
          ${point.subtitle ? `<p style="margin:0;font-size:11px;color:#5b5560">${escapeHtml(point.subtitle)}</p>` : ""}
        </div>`,
      );
      marker.on("click", () => onSelectRef.current?.(point.id));
      marker.addTo(layer);
      renderedMarkersRef.current.set(point.id, marker);
    });

    if (queueRef.current.length > 0) {
      timerRef.current = window.setTimeout(
        () => pumpRef.current(),
        RENDER_BATCH_DELAY_MS,
      );
    } else {
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    pumpRef.current = pumpQueue;
  }, [pumpQueue]);

  /** Masukkan titik di area layar yang belum punya penanda. */
  const enqueueVisiblePoints = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;

    const bounds = map.getBounds().pad(VIEWPORT_PADDING);
    const center = map.getCenter();
    const queuedIds = new Set(queueRef.current.map((point) => point.id));

    const pending = pointsRef.current.filter(
      (point) =>
        isValidCoordinate(point.latitude, point.longitude) &&
        !renderedMarkersRef.current.has(point.id) &&
        !queuedIds.has(point.id) &&
        bounds.contains([point.latitude, point.longitude]),
    );

    // Yang paling dekat pusat layar tampil lebih dulu.
    pending.sort(
      (a, b) =>
        (a.latitude - center.lat) ** 2 +
        (a.longitude - center.lng) ** 2 -
        ((b.latitude - center.lat) ** 2 + (b.longitude - center.lng) ** 2),
    );

    queueRef.current = [...queueRef.current, ...pending];

    if (timerRef.current === null && queueRef.current.length > 0) {
      pumpQueue();
    }
  }, [pumpQueue]);

  /** Bingkai semua titik berkoordinat; dipakai tombol & saat lokasi gagal. */
  const fitAllPoints = useCallback(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    const located = pointsRef.current.filter((point) =>
      isValidCoordinate(point.latitude, point.longitude),
    );
    if (located.length === 0) return;

    initialViewSettledRef.current = true;
    map.fitBounds(
      L.latLngBounds(
        located.map((point) => [point.latitude, point.longitude]),
      ) as LatLngBoundsExpression,
      { padding: [48, 48], maxZoom: 16 },
    );
  }, []);

  const locateUser = useCallback(
    async (options: { silent?: boolean } = {}) => {
      if (!options.silent) {
        setLocateState("locating");
        setLocateNotice(null);
      }
      try {
        const point = await getCurrentPosition({
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 60000,
        });
        locateFailedRef.current = false;
        rememberLastKnownLocation(point);
        userPositionRef.current = point;
        setUserPosition(point);
        setLocateState("idle");
        initialViewSettledRef.current = true;
        mapRef.current?.setView(
          [point.latitude, point.longitude],
          USER_LOCATION_ZOOM,
        );
        return point;
      } catch {
        locateFailedRef.current = true;
        setLocateState(options.silent ? "idle" : "error");
        // Tanpa lokasi pengguna sama sekali, seluruh titik jadi view awal;
        // kalau sudah ada lokasi (cache/GPS sebelumnya), view dibiarkan.
        if (!userPositionRef.current) fitAllPoints();
        if (!options.silent) {
          setLocateNotice(
            "Lokasi kamu belum bisa dibaca. Peta bisa digeser manual atau coba lagi.",
          );
        }
        return null;
      }
    },
    [fitAllPoints],
  );

  // Buat peta sekali (aman untuk efek ganda StrictMode).
  useEffect(() => {
    let cancelled = false;
    let createdMap: LeafletMapInstance | null = null;
    const renderedMarkers = renderedMarkersRef.current;

    (async () => {
      try {
        const L = await import("leaflet");
        if (cancelled || mapRef.current || !containerRef.current) return;
        leafletRef.current = L;

        const known = readLastKnownLocation();
        const map = L.map(containerRef.current, {
          center: known
            ? [known.latitude, known.longitude]
            : DEFAULT_MAP_CENTER,
          zoom: known ? USER_LOCATION_ZOOM : DEFAULT_MAP_ZOOM,
          zoomControl: true,
          scrollWheelZoom: false,
          attributionControl: true,
        });
        createdMap = map;
        mapRef.current = map;
        // Instance baru selalu mulai dari view default; tiap instance perlu
        // ditentukan view awalnya sendiri.
        initialViewSettledRef.current = false;
        mapViewInitializedRef.current = false;

        L.tileLayer(TILE_URL, {
          attribution: ATTRIBUTION,
          maxZoom: 19,
          // Tile muncul bertahap saat termuat, sama seperti peta asli.
          keepBuffer: 2,
        }).addTo(map);

        markersLayerRef.current = L.layerGroup().addTo(map);

        map.on("click", (event) => {
          onPickRef.current?.({
            latitude: Number(event.latlng.lat.toFixed(6)),
            longitude: Number(event.latlng.lng.toFixed(6)),
          });
        });

        // Titik baru di area layar menyusul saat peta digeser/zoom.
        map.on("moveend zoomend", () => enqueueVisiblePoints());

        // Leaflet butuh ukuran kontainer yang sudah terpasang.
        map.invalidateSize();
        if (!cancelled) setIsMapReady(true);
      } catch {
        // Lingkungan tanpa layout DOM (mis. jsdom): daftar lokasi di bawah
        // peta tetap menjadi jalur akses utama.
      }
    })();

    return () => {
      cancelled = true;
      // Hanya bersihkan bila peta buatan efek ini yang masih dipakai;
      // jangan mencabut peta milik instance efek berikutnya.
      if (!createdMap || mapRef.current !== createdMap) return;

      stopQueue();
      renderedMarkers.clear();
      pickerMarkerRef.current = null;
      userMarkerRef.current = null;
      markersLayerRef.current = null;
      mapRef.current = null;
      setIsMapReady(false);
      createdMap.remove();
    };
  }, [enqueueVisiblePoints, stopQueue]);

  // Tampilkan titik saat data berubah, tetap bertahap.
  useEffect(() => {
    if (!isMapReady) return;

    stopQueue();
    renderedMarkersRef.current.forEach((marker) => marker.remove());
    renderedMarkersRef.current.clear();

    const located = points.filter((point) =>
      isValidCoordinate(point.latitude, point.longitude),
    );

    // Peta yang mengikuti lokasi pengguna tidak pernah mengecil mengikuti
    // semua titik; "Lihat semua titik" yang memegang kendali itu.
    const showsAllPointsOnce =
      !centerOnUserLocation && !initialViewSettledRef.current;

    if (showsAllPointsOnce && located.length > 0) {
      fitAllPoints();
    }

    enqueueVisiblePoints();
  }, [
    points,
    isMapReady,
    enqueueVisiblePoints,
    stopQueue,
    centerOnUserLocation,
    userPosition,
    fitAllPoints,
  ]);

  // Buka peta di lokasi pengguna (default perilaku peta modern).
  // Dijalankan sekali untuk setiap instance peta, termasuk saat halaman
  // dikembalikan dari cache navigasi dengan instance peta baru.
  useEffect(() => {
    if (!isMapReady || !centerOnUserLocation || pickerValue) return;
    if (mapViewInitializedRef.current) return;
    mapViewInitializedRef.current = true;

    if (userPosition) {
      initialViewSettledRef.current = true;
      mapRef.current?.setView(
        [userPosition.latitude, userPosition.longitude],
        USER_LOCATION_ZOOM,
      );
    }

    // Dijadwalkan sesudah commit supaya permintaan lokasi tidak menahan render.
    const timer = window.setTimeout(() => {
      void locateUser({ silent: true });
    }, 0);

    // Kalau GPS lama tidak menjawab (mis. diblokir senyap) dan belum ada
    // lokasi tersimpan, tampilkan titik yang sudah ada lebih dulu.
    const graceTimer = window.setTimeout(() => {
      if (!userPositionRef.current) fitAllPoints();
    }, 2500);

    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(graceTimer);
    };
  }, [isMapReady, centerOnUserLocation, pickerValue, userPosition, locateUser]);

  // Titik "kamu di sini".
  useEffect(() => {
    if (!isMapReady) return;
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    if (!userPosition) {
      userMarkerRef.current?.remove();
      userMarkerRef.current = null;
      return;
    }

    const position: [number, number] = [
      userPosition.latitude,
      userPosition.longitude,
    ];

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng(position);
      return;
    }

    userMarkerRef.current = L.marker(position, {
      icon: L.divIcon({
        html: userIconHtml(),
        className: "olu-map-marker olu-user-marker",
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      }),
      keyboard: false,
      interactive: false,
      title: "Lokasi kamu saat ini",
      alt: "Lokasi kamu saat ini",
    }).addTo(map);
  }, [isMapReady, userPosition]);

  // Penanda pemilih lokasi.
  useEffect(() => {
    if (!isMapReady) return;
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    if (
      !pickerValue ||
      !isValidCoordinate(pickerValue.latitude, pickerValue.longitude)
    ) {
      pickerMarkerRef.current?.remove();
      pickerMarkerRef.current = null;
      return;
    }

    const position: [number, number] = [
      pickerValue.latitude,
      pickerValue.longitude,
    ];

    if (pickerMarkerRef.current) {
      pickerMarkerRef.current.setLatLng(position);
    } else {
      const marker = L.marker(position, {
        icon: L.divIcon({
          html: pickerIconHtml(),
          className: "olu-map-marker",
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        }),
        draggable: true,
        keyboard: true,
        title: "Titik lokasi kenangan",
        alt: "Titik lokasi kenangan",
      });
      marker.on("dragend", () => {
        const latlng = marker.getLatLng();
        onPickRef.current?.({
          latitude: Number(latlng.lat.toFixed(6)),
          longitude: Number(latlng.lng.toFixed(6)),
        });
      });
      marker.addTo(map);
      pickerMarkerRef.current = marker;
    }

    initialViewSettledRef.current = true;
    map.setView(position, Math.max(map.getZoom(), USER_LOCATION_ZOOM));
    map.invalidateSize();
  }, [isMapReady, pickerValue]);

  const locateButtonLabel =
    locateState === "locating" ? "Mencari lokasi kamu…" : "Lokasi saya";

  return (
    <div
      className={`border-deep-burgundy/15 bg-blush-pink/20 relative isolate z-0 w-full overflow-hidden rounded-3xl border ${className}`}
    >
      <div
        ref={containerRef}
        role="application"
        aria-label={ariaLabel}
        className="absolute inset-0 h-full w-full"
      />

      {/* Kontrol peta: aksesibel & selalu tersedia di atas peta. */}
      <div className="absolute top-3 right-3 z-[900] flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={() => void locateUser()}
          disabled={locateState === "locating"}
          className="border-deep-burgundy/15 text-deep-burgundy inline-flex min-h-11 items-center gap-2 rounded-full border bg-white/95 px-4 font-sans text-xs font-semibold shadow-sm backdrop-blur transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-70"
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="3.2" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
          {locateButtonLabel}
        </button>

        {points.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              initialViewSettledRef.current = true;
              fitAllPoints();
            }}
            className="border-deep-burgundy/15 text-deep-burgundy inline-flex min-h-11 items-center gap-2 rounded-full border bg-white/95 px-4 font-sans text-xs font-semibold shadow-sm backdrop-blur transition hover:bg-white"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4" />
            </svg>
            Lihat semua titik
          </button>
        ) : null}
      </div>

      {locateNotice ? (
        <p
          role="status"
          className="text-deep-burgundy absolute right-3 bottom-3 left-3 z-[900] max-w-sm rounded-xl bg-white/95 px-3 py-2 font-sans text-[11px] leading-relaxed shadow-sm"
        >
          {locateNotice}
        </p>
      ) : null}
    </div>
  );
}
