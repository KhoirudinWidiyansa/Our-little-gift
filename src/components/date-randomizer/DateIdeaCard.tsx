"use client";

import type { DateIdeaItem } from "@/services/date-randomizer";
import { Icon } from "@/components/ui/Icon";

interface DateIdeaCardProps {
  idea: DateIdeaItem;
  isWishlisted: boolean;
  isCompleting?: boolean;
  onToggleWishlist: () => void;
  onReroll: () => void;
  onComplete: () => void;
}

export function DateIdeaCard({
  idea,
  isWishlisted,
  isCompleting = false,
  onToggleWishlist,
  onReroll,
  onComplete,
}: DateIdeaCardProps) {
  const budgetFormatted =
    idea.budget_max === 0
      ? "Gratis / Hemat"
      : `Rp ${idea.budget_min.toLocaleString("id-ID")} - ${idea.budget_max.toLocaleString("id-ID")}`;

  return (
    <article className="flex flex-col rounded-3xl border border-deep-burgundy/10 bg-white p-6 sm:p-8 shadow-sm transition hover:shadow-md">
      {/* Category & Attributes Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-deep-burgundy/10 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-dusty-rose/15 px-3 py-1 font-sans text-xs font-semibold text-dusty-rose">
            {idea.category}
          </span>
          <span className="rounded-full bg-cosmic-cream px-3 py-1 font-sans text-xs font-medium text-midnight-ink/70">
            {idea.environment === "indoor" ? "🏠 Rumahan / Indoor" : "🌿 Luar / Outdoor"}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleWishlist}
          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-sans text-xs font-medium transition ${
            isWishlisted
              ? "bg-dusty-rose text-white shadow-sm"
              : "border border-deep-burgundy/15 text-deep-burgundy hover:bg-blush-pink/40"
          }`}
        >
          <Icon name="heart" size={13} filled={isWishlisted} />
          <span>{isWishlisted ? "Tersimpan" : "Simpan Wishlist"}</span>
        </button>
      </div>

      {/* Title & Description */}
      <div className="mt-4 flex flex-col gap-2">
        <h2 className="font-serif text-2xl font-bold text-deep-burgundy sm:text-3xl">
          {idea.title}
        </h2>
        <p className="font-sans text-sm leading-relaxed text-midnight-ink/80">
          {idea.description}
        </p>
      </div>

      {/* Info Badges (Budget, Durasi, Mood) */}
      <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3 rounded-2xl bg-cosmic-cream/50 p-4 border border-deep-burgundy/5 text-xs text-midnight-ink/75">
        <div className="flex items-center gap-2">
          <Icon name="wallet" size={16} className="text-dusty-rose" />
          <span>{budgetFormatted}</span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="clock" size={16} className="text-dusty-rose" />
          <span>Durasi ~{idea.duration_hours} Jam</span>
        </div>
        <div className="flex items-center gap-2">
          <Icon name="sparkles" size={16} className="text-dusty-rose" />
          <span>Mood: {idea.mood.join(", ")}</span>
        </div>
      </div>

      {/* Step by step instructions */}
      <div className="mt-5 rounded-2xl bg-white border border-deep-burgundy/10 p-4">
        <span className="font-serif text-sm font-semibold text-deep-burgundy">
          Rencana Aktivitas:
        </span>
        <p className="mt-1.5 whitespace-pre-wrap font-sans text-xs leading-relaxed text-midnight-ink/70">
          {idea.instructions}
        </p>
      </div>

      {/* Footer Action Buttons */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-deep-burgundy/10 pt-4">
        <button
          type="button"
          onClick={onReroll}
          className="inline-flex items-center gap-2 rounded-full border border-deep-burgundy/20 bg-white px-5 py-2.5 font-sans text-xs font-semibold text-deep-burgundy shadow-sm transition hover:bg-blush-pink/40 active:scale-95"
        >
          <Icon name="dice" size={15} />
          <span>Acak Ide Lain (Reroll)</span>
        </button>

        <button
          type="button"
          onClick={onComplete}
          disabled={isCompleting}
          className="inline-flex items-center gap-2 rounded-full bg-deep-burgundy px-6 py-2.5 font-sans text-xs font-semibold text-cosmic-cream shadow transition hover:bg-dusty-rose active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Icon name="heart" size={14} filled />
          <span>
            {isCompleting
              ? "Menyimpan lokasi & kenangan…"
              : "Tandai Selesai & Buat Kenangan"}
          </span>
        </button>
      </div>
    </article>
  );
}
