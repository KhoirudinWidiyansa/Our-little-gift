import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { FourPointStar } from "@/components/home/SectionHeading";
import {
  anniversaryNumber,
  daysUntil,
  formatDateID,
  nextAnniversary,
} from "@/lib/date";
import type { Relationship } from "@/types";

interface AnniversaryPanelProps {
  relationship: Relationship;
}

/** Kartu hitung mundur anniversary berikutnya. */
export function AnniversaryPanel({ relationship }: AnniversaryPanelProps) {
  const next = nextAnniversary(relationship.startDate);
  const days = daysUntil(next);
  const number = anniversaryNumber(relationship.startDate);
  const totalDaysInYear = 365;
  const progress = Math.round(
    Math.min(100, Math.max(0, ((totalDaysInYear - days) / totalDaysInYear) * 100)),
  );

  return (
    <section className="relative flex h-full flex-col justify-between overflow-hidden rounded-[2rem] border border-deep-burgundy/10 bg-blush-pink/35 p-6 shadow-[0_18px_40px_-24px_rgba(84,45,69,0.35)] sm:p-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-14 -top-14 h-40 w-40 rounded-full border border-dusty-rose/20"
      />

      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-sans text-[10px] uppercase tracking-[0.24em] text-stardust-gold">
            Milestone Berikutnya
          </p>
          <h2 className="mt-1 font-serif text-2xl font-semibold text-deep-burgundy">
            Anniversary ke-{number}
          </h2>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/70 text-dusty-rose">
          <FourPointStar size={20} />
        </span>
      </div>

      <div className="my-6 rounded-[1.5rem] border border-white/60 bg-white/70 p-5 backdrop-blur-sm">
        <div className="flex items-baseline justify-between">
          <span className="font-hand text-xl text-dusty-rose italic">
            {days === 0 ? "Hari ini!" : "Tiba dalam"}
          </span>
          <span className="flex items-baseline gap-1">
            <span className="font-serif text-4xl font-bold leading-none text-deep-burgundy">
              {days}
            </span>
            <span className="font-sans text-[10px] uppercase tracking-[0.18em] text-dusty-rose">
              hari
            </span>
          </span>
        </div>

        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-blush-pink/70">
          <div
            className="h-full rounded-full bg-dusty-rose"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div className="mt-2.5 flex items-center justify-between font-sans text-[11px] text-midnight-ink/60">
          <span>{formatDateID(next)}</span>
          <span>{progress}% tahun ini</span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3 rounded-2xl bg-white/50 p-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cosmic-cream text-dusty-rose">
            <Icon name="calendar" size={16} />
          </span>
          <div className="min-w-0">
            <p className="font-sans text-[10px] uppercase tracking-[0.16em] text-dusty-rose">
              Tanggal penting
            </p>
            <p className="truncate font-sans text-sm text-deep-burgundy">
              {formatDateID(new Date(relationship.startDate))}
            </p>
          </div>
        </div>

        <Link
          href="/love-map"
          className="flex w-full items-center justify-center gap-2 rounded-full bg-dusty-rose px-5 py-3 font-sans text-sm font-medium text-cosmic-cream transition hover:bg-deep-burgundy"
        >
          <Icon name="heart" size={16} />
          Kenang perjalanan kita
        </Link>
      </div>
    </section>
  );
}
