"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { RewardModal } from "@/components/games/RewardModal";
import { saveGameSession } from "@/services/games";
import { useAuth } from "@/contexts/AuthContext";

interface MemoryPuzzleProps {
  onBack: () => void;
  onFinished: () => void;
}

export function MemoryPuzzle({ onBack, onFinished }: MemoryPuzzleProps) {
  const { session } = useAuth();
  const relationshipId = session?.relationship?.id || "rel_1";
  const userId = session?.user.id || "user_a";
  const partnerId = session?.partner?.id || "user_b";

  // Initial grid 1..8 with 0 as empty slot (or simple click-swap tiles)
  // Simple 9-tile number/symbol matching game for reliable mobile play
  const targetOrder = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const [tiles, setTiles] = useState<number[]>([3, 1, 2, 6, 4, 5, 9, 7, 8]);
  const [selectedTileIndex, setSelectedTileIndex] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [isSolved, setIsSolved] = useState(false);
  const [isRewardOpen, setIsRewardOpen] = useState(false);

  function handleTileClick(index: number) {
    if (isSolved) return;

    if (selectedTileIndex === null) {
      setSelectedTileIndex(index);
    } else {
      // Swap tiles
      const nextTiles = [...tiles];
      const temp = nextTiles[selectedTileIndex];
      nextTiles[selectedTileIndex] = nextTiles[index];
      nextTiles[index] = temp;
      setTiles(nextTiles);
      setSelectedTileIndex(null);
      setMoves((m) => m + 1);

      // Check if solved
      const solved = nextTiles.every((val, idx) => val === targetOrder[idx]);
      if (solved) {
        setIsSolved(true);
        saveGameSession({
          relationshipId,
          gameId: "puzzle",
          userId,
          partnerId,
          score: 10,
          maxScore: 10,
        }).catch(() => {});
        setIsRewardOpen(true);
      }
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-full border border-deep-burgundy/15 bg-white/70 px-4 py-1.5 font-sans text-xs font-medium text-deep-burgundy hover:bg-white transition"
        >
          <Icon name="arrow-right" size={13} className="rotate-180" />
          <span>Keluar Puzzle</span>
        </button>

        <span className="font-sans text-xs font-semibold text-dusty-rose">
          Langkah: {moves}
        </span>
      </div>

      <div className="mx-auto flex w-full max-w-md flex-col items-center rounded-3xl border border-deep-burgundy/10 bg-white p-6 shadow-sm">
        <span className="font-hand text-base text-dusty-rose">
          Memory Puzzle
        </span>
        <h2 className="mt-1 font-serif text-2xl font-bold text-deep-burgundy text-center">
          Susun Kepingan Semesta Kita
        </h2>
        <p className="mt-1 text-center font-sans text-xs text-midnight-ink/60 max-w-xs">
          Klik dua kotak secara berurutan untuk menukar posisinya hingga tersusun rapi dari 1 sampai 9.
        </p>

        {/* Puzzle Grid 3x3 */}
        <div className="mt-6 grid grid-cols-3 gap-2.5 w-64 h-64 p-2 rounded-2xl bg-cosmic-cream/60 border border-deep-burgundy/10">
          {tiles.map((num, idx) => {
            const isSelected = selectedTileIndex === idx;
            const isCorrect = num === targetOrder[idx];
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleTileClick(idx)}
                className={`flex items-center justify-center rounded-xl font-serif text-xl font-bold transition shadow-sm ${
                  isSelected
                    ? "bg-dusty-rose text-white ring-2 ring-deep-burgundy scale-105"
                    : isCorrect
                    ? "bg-gradient-to-tr from-deep-burgundy to-dusty-rose text-cosmic-cream"
                    : "bg-white text-deep-burgundy border border-deep-burgundy/15 hover:border-dusty-rose"
                }`}
              >
                {num}
              </button>
            );
          })}
        </div>

        {isSolved ? (
          <div className="mt-5 rounded-xl bg-emerald-50 p-3 text-center text-xs font-medium text-emerald-800">
            Selamat! Foto kenangan semesta kecil kalian tersusun sempurna! ✨
          </div>
        ) : null}
      </div>

      <RewardModal
        isOpen={isRewardOpen}
        onClose={() => {
          setIsRewardOpen(false);
          onFinished();
        }}
        title="Puzzle Berhasil Tersusun!"
        score={10}
        maxScore={10}
        rewardMessage="Kamu sangat teliti dan sabar! Seperti menyusun kenangan indah kita satu per satu."
        gameTitle="Memory Puzzle"
      />
    </div>
  );
}
