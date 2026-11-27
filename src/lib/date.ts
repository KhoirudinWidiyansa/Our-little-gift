const DAY_MS = 86_400_000;

export const MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** Jumlah hari penuh antara dua tanggal (tidak pernah negatif). */
export function daysBetween(fromISO: string, to: Date = new Date()): number {
  const from = startOfDay(new Date(fromISO));
  const toDay = startOfDay(to);
  return Math.max(0, Math.floor((toDay.getTime() - from.getTime()) / DAY_MS));
}

/** Perkiraan jumlah bulan penuh. */
export function monthsBetween(fromISO: string, to: Date = new Date()): number {
  return Math.floor(daysBetween(fromISO, to) / 30.4375);
}

/** Anniversary berikutnya (tahun berjalan, atau tahun depan bila sudah lewat). */
export function nextAnniversary(startISO: string, from: Date = new Date()): Date {
  const start = new Date(startISO);
  const today = startOfDay(from);
  let candidate = new Date(from.getFullYear(), start.getMonth(), start.getDate());
  if (candidate.getTime() < today.getTime()) {
    candidate = new Date(from.getFullYear() + 1, start.getMonth(), start.getDate());
  }
  return candidate;
}

/** Selisih hari menuju target (0 bila hari ini). */
export function daysUntil(target: Date, from: Date = new Date()): number {
  return Math.max(
    0,
    Math.ceil((startOfDay(target).getTime() - startOfDay(from).getTime()) / DAY_MS),
  );
}

/** Anniversary ke-berapa yang akan datang (1 = anniversary pertama). */
export function anniversaryNumber(
  startISO: string,
  from: Date = new Date(),
): number {
  const start = new Date(startISO);
  const next = nextAnniversary(startISO, from);
  return next.getFullYear() - start.getFullYear();
}

/** Progres menuju anniversary berikutnya, 0..1. */
export function progressToAnniversary(
  startISO: string,
  from: Date = new Date(),
): number {
  const next = nextAnniversary(startISO, from);
  const previous = new Date(next);
  previous.setFullYear(next.getFullYear() - 1);
  const total = next.getTime() - previous.getTime();
  const elapsed = from.getTime() - previous.getTime();
  if (total <= 0) return 0;
  return Math.min(1, Math.max(0, elapsed / total));
}

export function formatDateID(date: Date): string {
  return `${date.getDate()} ${MONTHS_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatMonthYearID(date: Date): string {
  return `${MONTHS_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMinutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (diffMinutes < 1) return "Baru saja";
  if (diffMinutes < 60) return `${diffMinutes} menit lalu`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} jam lalu`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Kemarin";
  if (diffDays < 7) return `${diffDays} hari lalu`;
  return formatDateID(date);
}
