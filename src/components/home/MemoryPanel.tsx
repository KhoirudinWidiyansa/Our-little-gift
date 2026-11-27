import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { FourPointStar, OrbitBackdrop } from "@/components/home/SectionHeading";
import { formatDateID } from "@/lib/date";
import type { Memory, MemoryCategory } from "@/types";

const categoryLabels: Record<MemoryCategory, string> = {
  travel: "Perjalanan",
  food: "Makanan",
  everyday: "Harian",
  milestone: "Milestone",
  other: "Lainnya",
};

export function MemoryPanel({ memory }: { memory: Memory | null }) {
  if (!memory) {
    return (
      <section className="flex h-full flex-col items-center justify-center gap-3 rounded-[2rem] border border-dashed border-deep-burgundy/20 bg-white/50 p-10 text-center">
        <FourPointStar size={22} className="text-stardust-gold" />
        <p className="font-serif text-xl text-deep-burgundy">
          Belum ada kenangan tersimpan
        </p>
        <p className="max-w-xs font-sans text-sm text-midnight-ink/60">
          Mulai simpan momen pertama kalian di Love Map.
        </p>
        <Link
          href="/love-map"
          className="mt-2 font-sans text-sm font-medium text-dusty-rose hover:text-deep-burgundy"
        >
          Buka Love Map →
        </Link>
      </section>
    );
  }

  return (
    <section className="relative flex h-full flex-col overflow-hidden rounded-[2rem] border border-deep-burgundy/10 bg-white p-4 shadow-[0_20px_45px_-28px_rgba(84,45,69,0.45)] sm:p-5">
      {/* Selotip kertas khas scrapbook */}
      <div
        aria-hidden="true"
        className="absolute -top-2 left-10 z-10 h-5 w-20 -rotate-3 bg-blush-pink/80 backdrop-blur-sm"
      />
      <div
        aria-hidden="true"
        className="absolute -top-1 right-12 z-10 h-5 w-16 rotate-2 bg-blush-pink/80 backdrop-blur-sm"
      />

      <div className="relative h-64 overflow-hidden rounded-[1.25rem] bg-gradient-to-br from-blush-pink via-cosmic-cream to-blush-pink sm:h-72">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.85),transparent_55%)]" />
        <OrbitBackdrop className="left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2 text-dusty-rose/35" />
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-center">
          <FourPointStar size={26} className="text-dusty-rose/70" />
          <p className="font-hand text-2xl text-deep-burgundy/80">
            {memory.title}
          </p>
          <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-deep-burgundy/50">
            Polaroid menunggu fotomu
          </p>
        </div>

        {memory.location ? (
          <div className="absolute right-3 top-3 flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 font-sans text-xs text-deep-burgundy shadow-sm backdrop-blur">
            <Icon name="location" size={13} className="text-stardust-gold" />
            {memory.location.locationName}
          </div>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-3 px-1 pb-1 pt-5">
        <div className="flex items-center justify-between gap-3">
          <span className="font-sans text-[10px] uppercase tracking-[0.2em] text-dusty-rose">
            {formatDateID(new Date(memory.memoryDate))} ·{" "}
            {categoryLabels[memory.category]}
          </span>
          <div className="flex items-center gap-0.5 text-stardust-gold">
            {Array.from({ length: 5 }).map((_, index) => (
              <FourPointStar key={index} size={11} />
            ))}
          </div>
        </div>

        <p className="font-hand text-xl leading-relaxed text-midnight-ink sm:text-2xl">
          &ldquo;{memory.description}&rdquo;
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 rounded-2xl bg-cosmic-cream/70 px-3.5 py-2.5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-dusty-rose text-cosmic-cream">
              <Icon name="camera" size={15} />
            </span>
            <div>
              <p className="font-sans text-sm font-medium text-deep-burgundy">
                {memory.photos.length > 0
                  ? `${memory.photos.length} foto tersimpan`
                  : "Kenangan tanpa foto"}
              </p>
              <p className="font-sans text-[11px] text-midnight-ink/60">
                Disimpan di Love Map
              </p>
            </div>
          </div>
          <div className="flex items-end gap-0.5" aria-hidden="true">
            {[6, 12, 8, 14, 10].map((height, index) => (
              <span
                key={index}
                className="w-1 rounded-full bg-dusty-rose/60"
                style={{ height }}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
