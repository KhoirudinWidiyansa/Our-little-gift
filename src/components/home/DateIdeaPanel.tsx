import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { FourPointStar, OrbitBackdrop } from "@/components/home/SectionHeading";
import type { DateBudget, DateEnvironment, DateIdea } from "@/types";

const budgetLabels: Record<DateBudget, string> = {
  low: "Budget ringan (< Rp100rb)",
  medium: "Budget sedang (Rp100–300rb)",
  high: "Budget besar (> Rp300rb)",
};

const environmentLabels: Record<DateEnvironment, string> = {
  indoor: "Di dalam ruangan",
  outdoor: "Di luar ruangan",
  either: "Di mana saja",
};

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} menit`;
  if (rest === 0) return `${hours} jam`;
  return `${hours} jam ${rest} menit`;
}

/** Sorotan Date Idea of the Day (HOME-FR-05). */
export function DateIdeaPanel({ idea }: { idea: DateIdea | null }) {
  if (!idea) {
    return (
      <section className="rounded-[2rem] border border-dashed border-deep-burgundy/20 bg-white/50 p-8 text-center">
        <p className="font-serif text-xl text-deep-burgundy">
          Ide kencan hari ini belum tersedia
        </p>
        <Link
          href="/date-randomizer"
          className="mt-2 inline-block font-sans text-sm font-medium text-dusty-rose hover:text-deep-burgundy"
        >
          Putar ide kencan →
        </Link>
      </section>
    );
  }

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-deep-burgundy/10 bg-white/75 p-6 shadow-[0_18px_40px_-28px_rgba(84,45,69,0.4)] sm:p-8 lg:p-10">
      <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-7">
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-stardust-gold/20 px-3 py-1 font-sans text-[10px] font-semibold uppercase tracking-[0.18em] text-deep-burgundy">
            <FourPointStar size={11} className="text-stardust-gold" />
            Ide Kencan Hari Ini
          </span>

          <h2 className="font-serif text-3xl font-semibold leading-tight text-deep-burgundy">
            {idea.title}
          </h2>
          <p className="font-sans text-sm leading-relaxed text-midnight-ink/70 sm:text-base">
            {idea.description}
          </p>

          <div className="flex flex-wrap gap-2">
            <span className="flex items-center gap-1.5 rounded-full bg-cosmic-cream px-3 py-1.5 font-sans text-xs text-midnight-ink/70">
              <Icon name="wallet" size={14} className="text-stardust-gold" />
              {budgetLabels[idea.budget]}
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-cosmic-cream px-3 py-1.5 font-sans text-xs text-midnight-ink/70">
              <Icon name="clock" size={14} className="text-dusty-rose" />
              {formatDuration(idea.durationMinutes)}
            </span>
            <span className="flex items-center gap-1.5 rounded-full bg-cosmic-cream px-3 py-1.5 font-sans text-xs text-midnight-ink/70">
              <Icon name="location" size={14} className="text-deep-burgundy/60" />
              {environmentLabels[idea.environment]}
            </span>
          </div>

          <div className="rounded-2xl border border-dashed border-dusty-rose/30 bg-blush-pink/20 p-4">
            <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-dusty-rose">
              Cara menyiapkannya
            </p>
            <p className="mt-1.5 font-sans text-sm leading-relaxed text-midnight-ink/70">
              {idea.instructions}
            </p>
          </div>

          <div>
            <Link
              href="/date-randomizer"
              className="inline-flex items-center gap-2 rounded-full bg-dusty-rose px-5 py-3 font-sans text-sm font-medium text-cosmic-cream transition hover:bg-deep-burgundy"
            >
              <Icon name="dice" size={16} />
              Lihat semua ide kencan
            </Link>
          </div>
        </div>

        <div className="relative lg:col-span-5">
          <div className="relative flex h-64 items-center justify-center overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-deep-burgundy via-dusty-rose to-blush-pink sm:h-72">
            <OrbitBackdrop className="left-1/2 top-1/2 h-72 w-72 -translate-x-1/2 -translate-y-1/2 text-cosmic-cream/35" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_25%,rgba(247,240,232,0.35),transparent_60%)]" />

            <div className="relative flex flex-col items-center gap-2 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full border border-cosmic-cream/40 text-cosmic-cream">
                <Icon name="moon" size={26} />
              </span>
              <p className="font-hand text-2xl text-cosmic-cream">
                malam milik kita
              </p>
              <p className="font-sans text-[10px] uppercase tracking-[0.24em] text-cosmic-cream/70">
                dipilih dari langit
              </p>
            </div>

            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-full bg-cosmic-cream/15 px-3 py-1.5 backdrop-blur">
              <span className="flex items-center gap-1.5 font-sans text-[10px] uppercase tracking-[0.16em] text-cosmic-cream/80">
                <FourPointStar size={9} />
                Date Idea
              </span>
              <span className="font-sans text-[10px] text-cosmic-cream/80">
                {idea.category === "chill"
                  ? "Santai"
                  : idea.category === "creative"
                    ? "Kreatif"
                    : idea.category === "adventure"
                      ? "Petualangan"
                      : "Tak terduga"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
