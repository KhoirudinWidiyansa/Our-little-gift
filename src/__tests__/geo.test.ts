import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_MAP_CENTER,
  distanceKm,
  formatCoordinates,
  getCurrentPosition,
  isValidCoordinate,
  journeyDistanceKm,
  memoryHasCoordinates,
  readLastKnownLocation,
  rememberLastKnownLocation,
  roundCoordinate,
} from "@/lib/geo";

const LAST_LOCATION_KEY = "olu.geo.last.v1";

beforeEach(() => {
  window.localStorage.clear();
});

describe("geo — validasi & format", () => {
  it("menolak koordinat yang tidak masuk akal", () => {
    expect(isValidCoordinate(-6.9175, 107.6191)).toBe(true);
    expect(isValidCoordinate(null, 107.6191)).toBe(false);
    expect(isValidCoordinate(Number.NaN, 107.6191)).toBe(false);
    expect(isValidCoordinate(91, 10)).toBe(false);
    expect(isValidCoordinate(0, 0)).toBe(false);
  });

  it("hanya kenangan berkoordinat yang dianggap punya titik", () => {
    expect(
      memoryHasCoordinates({
        location: {
          locationName: "Kafe",
          latitude: -6.9,
          longitude: 107.6,
        } as never,
      }),
    ).toBe(true);
    expect(memoryHasCoordinates({ location: null })).toBe(false);
    expect(
      memoryHasCoordinates({
        location: { locationName: "Tanpa titik" } as never,
      }),
    ).toBe(false);
  });

  it("memformat koordinat dan membulatkannya", () => {
    expect(formatCoordinates(-6.9175, 107.6191)).toBe(
      "6.91750° LS, 107.61910° BT",
    );
    expect(formatCoordinates(1.23456789, -2.3456789)).toBe(
      "1.23457° LU, 2.34568° BB",
    );
    expect(roundCoordinate(107.6191234)).toBe(107.619123);
  });

  it("menghitung jarak dan total jelajah berurutan tanggal", () => {
    const bandung = { latitude: -6.9175, longitude: 107.6191 };
    const lembang = { latitude: -6.8118, longitude: 107.6175 };

    expect(distanceKm(bandung, lembang)).toBeGreaterThan(11);
    expect(distanceKm(bandung, lembang)).toBeLessThan(13);

    const total = journeyDistanceKm([
      { date: "2026-11-03", ...lembang },
      { date: "2026-11-01", ...bandung },
      { date: "2026-11-02", latitude: -6.865, longitude: 107.596 },
    ]);
    expect(total).toBeGreaterThan(distanceKm(bandung, lembang));
  });
});

describe("geo — lokasi terakhir yang diketahui", () => {
  it("menyimpan dan membaca kembali lokasi", () => {
    rememberLastKnownLocation({ latitude: -6.805, longitude: 107.628 });
    expect(readLastKnownLocation()).toEqual({
      latitude: -6.805,
      longitude: 107.628,
    });
  });

  it("mengabaikan cache yang rusak atau tidak valid", () => {
    window.localStorage.setItem(LAST_LOCATION_KEY, "bukan json");
    expect(readLastKnownLocation()).toBeNull();

    window.localStorage.setItem(
      LAST_LOCATION_KEY,
      JSON.stringify({ latitude: "x", longitude: 1 }),
    );
    expect(readLastKnownLocation()).toBeNull();

    window.localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify({}));
    expect(readLastKnownLocation()).toBeNull();
  });
});

describe("geo — geolokasi", () => {
  it("membulatkan posisi dari API browser", async () => {
    const original = navigator.geolocation;
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition(success: PositionCallback) {
          success({
            coords: { latitude: -6.80501234567, longitude: 107.62809876543 },
          } as GeolocationPosition);
        },
      },
    });

    await expect(getCurrentPosition()).resolves.toEqual({
      latitude: -6.805012,
      longitude: 107.628099,
    });

    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: original,
    });
  });

  it("memberi pesan ramah saat izin lokasi ditolak", async () => {
    const original = navigator.geolocation;
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition(
          _success: PositionCallback,
          error: PositionErrorCallback,
        ) {
          error({
            code: 1,
            PERMISSION_DENIED: 1,
            TIMEOUT: 3,
            POSITION_UNAVAILABLE: 2,
            message: "denied",
          } as GeolocationPositionError);
        },
      },
    });

    await expect(getCurrentPosition()).rejects.toMatchObject({
      reason: "denied",
    });

    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: original,
    });
  });

  it("memakai pusat peta default sebagai cadangan", () => {
    expect(DEFAULT_MAP_CENTER).toHaveLength(2);
    expect(
      isValidCoordinate(DEFAULT_MAP_CENTER[0], DEFAULT_MAP_CENTER[1]),
    ).toBe(true);
  });
});
