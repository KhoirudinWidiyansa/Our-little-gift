import type { MemoryLocation } from "@/types";

/** Titik tengah peta saat belum ada kenangan berkoordinat (Bandung). */
export const DEFAULT_MAP_CENTER: [number, number] = [-6.9175, 107.6191];
export const DEFAULT_MAP_ZOOM = 12;

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface ResolvedPlace {
  locationName: string;
  address: string | null;
}

/** Koordinat valid: angka, bukan null, dan tidak menunjuk 0,0. */
export function isValidCoordinate(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): boolean {
  if (typeof latitude !== "number" || typeof longitude !== "number") {
    return false;
  }
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return false;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return false;
  return !(latitude === 0 && longitude === 0);
}

/** Kenangan berkoordinat, siap dipasang sebagai penanda peta. */
export function memoryHasCoordinates(memory: {
  location: MemoryLocation | null;
}): boolean {
  return (
    !!memory.location &&
    isValidCoordinate(memory.location.latitude, memory.location.longitude)
  );
}

export function formatCoordinates(latitude: number, longitude: number): string {
  const lat = `${Math.abs(latitude).toFixed(5)}° ${latitude >= 0 ? "LU" : "LS"}`;
  const lon = `${Math.abs(longitude).toFixed(5)}° ${longitude >= 0 ? "BT" : "BB"}`;
  return `${lat}, ${lon}`;
}

export function roundCoordinate(value: number): number {
  return Number(value.toFixed(6));
}

/** Alasan kegagalan geolokasi, dipakai untuk pesan yang ramah. */
export type GeoFailureReason =
  "unsupported" | "denied" | "unavailable" | "timeout";

export class GeoError extends Error {
  reason: GeoFailureReason;

  constructor(reason: GeoFailureReason, message: string) {
    super(message);
    this.name = "GeoError";
    this.reason = reason;
  }
}

const GEO_MESSAGES: Record<GeoFailureReason, string> = {
  unsupported: "Perangkat atau browser ini tidak mendukung geolokasi.",
  denied: "Izin lokasi ditolak. Aktifkan izin lokasi lalu coba lagi.",
  unavailable: "Lokasi tidak terbaca. Pastikan GPS aktif lalu coba lagi.",
  timeout: "Pencarian lokasi terlalu lama. Coba lagi sebentar.",
};

/** Ambil posisi pengguna saat ini (butuh HTTPS atau localhost). */
export function getCurrentPosition(
  options: PositionOptions = { enableHighAccuracy: true, timeout: 12000 },
): Promise<GeoPoint> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.reject(
      new GeoError("unsupported", GEO_MESSAGES.unsupported),
    );
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: roundCoordinate(position.coords.latitude),
          longitude: roundCoordinate(position.coords.longitude),
        });
      },
      (error) => {
        const reason: GeoFailureReason =
          error.code === error.PERMISSION_DENIED
            ? "denied"
            : error.code === error.TIMEOUT
              ? "timeout"
              : "unavailable";
        reject(new GeoError(reason, GEO_MESSAGES[reason]));
      },
      options,
    );
  });
}

interface NominatimAddress {
  road?: string;
  pedestrian?: string;
  neighbourhood?: string;
  suburb?: string;
  village?: string;
  hamlet?: string;
  city?: string;
  town?: string;
  municipality?: string;
  county?: string;
  state?: string;
  country?: string;
}

interface NominatimResponse {
  display_name?: string;
  name?: string;
  address?: NominatimAddress;
}

function buildPlaceName(address: NominatimAddress | undefined): string | null {
  if (!address) return null;
  const local =
    address.road ??
    address.pedestrian ??
    address.neighbourhood ??
    address.suburb ??
    address.village ??
    address.hamlet;
  const city =
    address.city ?? address.town ?? address.municipality ?? address.county;
  const parts = [local, city].filter((part): part is string => Boolean(part));
  if (parts.length === 0) return address.state ?? null;
  return parts.join(", ");
}

/**
 * Ubah koordinat menjadi nama tempat lewat Nominatim (OpenStreetMap).
 * Gagal (offline/limit) bukan error fatal: pemanggil memakai fallback.
 */
export async function reverseGeocode(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<ResolvedPlace | null> {
  if (!isValidCoordinate(latitude, longitude)) return null;

  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("lat", String(latitude));
  url.searchParams.set("lon", String(longitude));
  url.searchParams.set("zoom", "16");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("accept-language", "id");

  try {
    const response = await fetch(url.toString(), {
      signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;

    const data = (await response.json()) as NominatimResponse;
    const locationName = buildPlaceName(data.address) ?? data.name ?? null;
    if (!locationName) return null;

    return { locationName, address: data.display_name ?? null };
  } catch {
    return null;
  }
}

/** Nama tempat cadangan saat reverse geocode gagal. */
export function fallbackPlaceName(
  latitude: number,
  longitude: number,
  prefix = "Lokasi",
): string {
  return `${prefix} ${formatCoordinates(latitude, longitude)}`;
}

/** Jarak dua titik dalam kilometer (haversine), untuk ringkasan perjalanan. */
export function distanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Perkiraan total jarak jelajah: urutkan titik per tanggal lalu jumlahkan
 * jarak antar titik berurutan.
 */
export function journeyDistanceKm(
  points: { date: string; latitude: number; longitude: number }[],
): number {
  if (points.length < 2) return 0;
  const sorted = [...points].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  let total = 0;
  for (let i = 1; i < sorted.length; i += 1) {
    total += distanceKm(sorted[i - 1], sorted[i]);
  }
  return total;
}

const LAST_LOCATION_KEY = "olu.geo.last.v1";

/**
 * Lokasi terakhir yang diketahui, dipakai agar peta langsung terbuka di
 * tempat yang benar tanpa menunggu permintaan GPS selesai.
 */
export function readLastKnownLocation(): GeoPoint | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LAST_LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GeoPoint>;
    if (
      !isValidCoordinate(parsed.latitude as number, parsed.longitude as number)
    ) {
      return null;
    }
    return {
      latitude: parsed.latitude as number,
      longitude: parsed.longitude as number,
    };
  } catch {
    return null;
  }
}

export function rememberLastKnownLocation(point: GeoPoint): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LAST_LOCATION_KEY,
      JSON.stringify({
        latitude: roundCoordinate(point.latitude),
        longitude: roundCoordinate(point.longitude),
      }),
    );
  } catch {
    // Penyimpanan penuh/diblokir: peta tetap jalan tanpa cache.
  }
}
