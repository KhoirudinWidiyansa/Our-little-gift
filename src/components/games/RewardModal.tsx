"use client";

import { Icon } from "@/components/ui/Icon";
import { FourPointStar } from "@/components/home/SectionHeading";

interface RewardModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  score: number;
  maxScore: number;
  rewardMessage: string;
  gameTitle: string;
}

export function RewardModal({
  isOpen,
  onClose,
  title,
  score,
  maxScore,
  rewardMessage,
  gameTitle,
}: RewardModalProps) {
  if (!isOpen) return null;

  const percentage = Math.round((score / maxScore) * 100);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reward-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-ink/70 p-4 backdrop-blur-sm"
    >
      <div className="relative flex w-full max-w-md flex-col items-center overflow-hidden rounded-3xl border border-stardust-gold/30 bg-gradient-to-b from-white via-cosmic-cream to-blush-pink/30 p-6 text-center shadow-2xl sm:p-8">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-stardust-gold to-dusty-rose text-white shadow-md animate-bounce">
          <FourPointStar size={32} />
        </div>

        <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-dusty-rose/15 px-3 py-1 font-sans text-xs font-semibold uppercase tracking-wider text-dusty-rose">
          {gameTitle} Selesai!
        </span>

        <h2
          id="reward-modal-title"
          className="mt-3 font-serif text-2xl font-bold text-deep-burgundy sm:text-3xl"
        >
          {title}
        </h2>

        {/* Skor badge */}
        <div className="mt-4 flex items-center gap-2 rounded-2xl bg-white/80 px-5 py-3 shadow-sm border border-deep-burgundy/10">
          <span className="font-serif text-3xl font-extrabold text-dusty-rose">
            {score}
          </span>
          <span className="font-sans text-xs text-midnight-ink/50 uppercase tracking-widest">
            dari {maxScore} ({percentage}%)
          </span>
        </div>

        {/* Pesan Hadiah (Reward INT-FR-01) */}
        <div className="mt-5 w-full rounded-2xl border border-dusty-rose/30 bg-white/90 p-4 text-left shadow-sm">
          <div className="flex items-center gap-2 text-dusty-rose">
            <Icon name="heart" size={14} filled />
            <span className="font-hand text-base font-semibold">
              Pesan Cinta Untukmu:
            </span>
          </div>
          <p className="mt-2 font-sans text-sm leading-relaxed text-midnight-ink/80 italic">
            &ldquo;{rewardMessage}&rdquo;
          </p>
          <span className="mt-3 block font-sans text-[11px] text-midnight-ink/40">
            *Pesan ini telah disimpan otomatis ke kotak surat Our Messages.
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-full bg-deep-burgundy py-3 font-sans text-sm font-semibold text-cosmic-cream shadow transition hover:bg-dusty-rose active:scale-95"
        >
          Terima Hadiah & Selesai
        </button>
      </div>
    </div>
  );
}
