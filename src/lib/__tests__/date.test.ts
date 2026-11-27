import { describe, expect, it } from "vitest";
import {
  anniversaryNumber,
  daysBetween,
  daysUntil,
  formatDateID,
  nextAnniversary,
  progressToAnniversary,
} from "@/lib/date";

describe("date helpers", () => {
  it("menghitung hari bersama", () => {
    expect(daysBetween("2023-02-14", new Date("2024-02-14T12:00:00"))).toBe(365);
  });

  it("tidak pernah negatif", () => {
    expect(daysBetween("2030-01-01", new Date("2024-01-01"))).toBe(0);
  });

  it("menghitung anniversary berikutnya di tahun berjalan", () => {
    const next = nextAnniversary("2023-02-14", new Date("2026-11-04T00:00:00"));
    expect(next.getFullYear()).toBe(2027);
    expect(next.getMonth()).toBe(1);
    expect(next.getDate()).toBe(14);
  });

  it("menghitung hari menuju anniversary", () => {
    const next = nextAnniversary("2023-02-14", new Date("2027-02-10T00:00:00"));
    expect(daysUntil(next, new Date("2027-02-10T00:00:00"))).toBe(4);
  });

  it("menghitung anniversary ke-berapa", () => {
    expect(anniversaryNumber("2023-02-14", new Date("2026-11-04T00:00:00"))).toBe(4);
  });

  it("progres berada di rentang 0..1", () => {
    const progress = progressToAnniversary(
      "2023-02-14",
      new Date("2026-11-04T00:00:00"),
    );
    expect(progress).toBeGreaterThanOrEqual(0);
    expect(progress).toBeLessThanOrEqual(1);
  });

  it("memformat tanggal Indonesia", () => {
    expect(formatDateID(new Date("2026-11-04T00:00:00"))).toBe("4 November 2026");
  });
});
