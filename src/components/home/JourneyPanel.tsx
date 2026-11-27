import { Icon } from "@/components/ui/Icon";
import { FourPointStar, OrbitBackdrop } from "@/components/home/SectionHeading";
import {
  formatDateID,
  monthsBetween,
  progressToAnniversary,
} from "@/lib/date";
import type { Relationship } from "@/types";

interface JourneyPanelProps {
  relationship: Relationship;
  daysTogether: number;
  memoryCount: number;
  messageCount: number;
}

const RING_RADIUS = 52;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/** Kartu durasi hubungan + statistik ringkas. */
export function JourneyPanel({
  relationship,
  daysTogether,
  memoryCount,
  messageCount,
}: JourneyPanelProps) {
  const months = monthsBetween(relationship.startDate);
  const progress = progressToAnniversary(relationship.startDate);
  // Tahun berjalan dari hubungan (tahun ke-1 dimulai pada tanggal jadian).
  const orbitYears = Math.floor(months / 12) + 1;

  return (
    <section className="relative flex h-full flex-col justify-between overflow-hidden rounded-[2rem] border border-deep-burgundy/10 bg-white/70 p-6 shadow-[0_18px_40px_-24px_rgba(84,45,69,0.35)] sm:p-8">
      <OrbitBackdrop className="-right-16 -top-16 h-64 w-64 text-deep-burgundy/10" />

      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-sans text-[10px] uppercase tracking-[0.24em] text-stardust-gold">
            Durasi Perjalanan
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-deep-burgundy">
            Semesta Kita
          </h2>
        </div>
        <span className="rounded-full bg-blush-pink/60 px-3 py-1 font-sans text-xs text-deep-burgundy">
          Tahun ke-{Math.max(1, orbitYears)}
        </span>
      </div>

      <div className="my-7 flex flex-col items-center gap-8 md:flex-row">
        <div className="relative h-44 w-44 shrink-0">
          <svg
            viewBox="0 0 120 120"
            className="h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="60"
              cy="60"
              r={RING_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              className="text-blush-pink/60"
            />
            <circle
              cx="60"
              cy="60"
              r={RING_RADIUS}
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
              className="text-dusty-rose transition-[stroke-dashoffset] duration-700"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-serif text-4xl font-bold leading-none text-deep-burgundy">
              {daysTogether.toLocaleString("id-ID")}
            </span>
            <span className="mt-1.5 font-sans text-[10px] uppercase tracking-[0.2em] text-dusty-rose">
              Hari Mengorbit
            </span>
          </div>
        </div>

        <div className="flex w-full flex-col gap-3">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl bg-cosmic-cream/80 p-3.5">
              <span className="font-serif text-xl font-semibold text-deep-burgundy">
                {months}
              </span>
              <span className="mt-1 block font-sans text-[11px] leading-tight text-midnight-ink/60">
                Bulan bersama
              </span>
            </div>
            <div className="rounded-2xl bg-cosmic-cream/80 p-3.5">
              <span className="font-serif text-xl font-semibold text-deep-burgundy">
                {memoryCount}
              </span>
              <span className="mt-1 block font-sans text-[11px] leading-tight text-midnight-ink/60">
                Kenangan tersimpan
              </span>
            </div>
            <div className="rounded-2xl bg-cosmic-cream/80 p-3.5">
              <span className="font-serif text-xl font-semibold text-deep-burgundy">
                {messageCount}
              </span>
              <span className="mt-1 block font-sans text-[11px] leading-tight text-midnight-ink/60">
                Pesan untukmu
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-blush-pink/35 px-3.5 py-2.5">
            <FourPointStar className="shrink-0 text-stardust-gold" size={14} />
            <p className="font-sans text-xs text-midnight-ink/70">
              Dimulai {formatDateID(new Date(relationship.startDate))} — dan
              masih mengembang.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-deep-burgundy/10 pt-4">
        <span className="flex items-center gap-1.5 font-sans text-xs text-midnight-ink/60">
          <Icon name="clock" size={14} className="text-stardust-gold" />
          Jam kita masih berjalan
        </span>
        <span className="font-hand text-lg text-dusty-rose">
          cakrawala tanpa ujung →
        </span>
      </div>
    </section>
  );
}
