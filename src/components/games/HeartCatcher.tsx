"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { RewardModal } from "@/components/games/RewardModal";
import { saveGameSession } from "@/services/games";
import { useAuth } from "@/contexts/AuthContext";

interface HeartItem {
  id: number;
  x: number; // 10% .. 90%
  y: number;
  speed: number;
  size: number;
}

export function HeartCatcher({
  onBack,
  onFinished,
}: {
  onBack: () => void;
  onFinished: () => void;
}) {
  const { session } = useAuth();
  const relationshipId = session?.relationship?.id || "rel_1";
  const userId = session?.user.id || "user_a";
  const partnerId = session?.partner?.id || "user_b";

  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(20);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hearts, setHearts] = useState<HeartItem[]>([]);
  const [isRewardOpen, setIsRewardOpen] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;

    const timer = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(timer);
          setIsPlaying(false);
          saveGameSession({
            relationshipId,
            gameId: "catcher",
            userId,
            partnerId,
            score,
            maxScore: 20,
          }).catch(() => {});
          setIsRewardOpen(true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isPlaying, score, relationshipId, userId, partnerId]);

  useEffect(() => {
    if (!isPlaying) return;

    const spawnInterval = setInterval(() => {
      setHearts((prev) => [
        ...prev.slice(-15),
        {
          id: Date.now() + Math.random(),
          x: Math.floor(Math.random() * 80) + 10,
          y: 0,
          speed: Math.random() * 2 + 2,
          size: Math.floor(Math.random() * 12) + 22,
        },
      ]);
    }, 600);

    const animInterval = setInterval(() => {
      setHearts((prev) =>
        prev
          .map((h) => ({ ...h, y: h.y + h.speed }))
          .filter((h) => h.y < 95),
      );
    }, 50);

    return () => {
      clearInterval(spawnInterval);
      clearInterval(animInterval);
    };
  }, [isPlaying]);

  function handleCatchHeart(id: number) {
    setHearts((prev) => prev.filter((h) => h.id !== id));
    setScore((s) => s + 1);
  }

  function handleStartGame() {
    setScore(0);
    setTimeLeft(20);
    setHearts([]);
    setIsPlaying(true);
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
          <span>Keluar Game</span>
        </button>

        <div className="flex items-center gap-4">
          <span className="font-sans text-xs font-semibold text-deep-burgundy">
            Waktu: {timeLeft}s
          </span>
          <span className="font-sans text-xs font-bold text-dusty-rose">
            Tertangkap: {score}
          </span>
        </div>
      </div>

      <div className="relative mx-auto flex h-96 w-full max-w-lg flex-col items-center justify-center overflow-hidden rounded-3xl border border-deep-burgundy/10 bg-gradient-to-b from-cosmic-cream/80 to-blush-pink/40 p-4 shadow-inner">
        {!isPlaying ? (
          <div className="flex flex-col items-center gap-3 text-center z-10 p-6 bg-white/90 rounded-2xl shadow-sm border border-deep-burgundy/10">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-dusty-rose/20 text-dusty-rose">
              <Icon name="heart" size={28} filled />
            </span>
            <h2 className="font-serif text-2xl font-bold text-deep-burgundy">
              Catch Our Hearts
            </h2>
            <p className="font-sans text-xs text-midnight-ink/70 max-w-xs leading-relaxed">
              Sentuh hati yang berjatuhan sebanyak mungkin dalam waktu 20 detik!
            </p>
            <button
              type="button"
              onClick={handleStartGame}
              className="mt-2 rounded-full bg-deep-burgundy px-7 py-2.5 font-sans text-sm font-semibold text-cosmic-cream shadow transition hover:bg-dusty-rose active:scale-95"
            >
              Mulai Permainan
            </button>
          </div>
        ) : (
          <div className="absolute inset-0">
            {hearts.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => handleCatchHeart(h.id)}
                style={{
                  left: `${h.x}%`,
                  top: `${h.y}%`,
                  width: `${h.size}px`,
                  height: `${h.size}px`,
                }}
                className="absolute -translate-x-1/2 cursor-pointer text-dusty-rose transition-transform active:scale-125 hover:text-deep-burgundy"
              >
                <Icon name="heart" size={h.size} filled />
              </button>
            ))}
          </div>
        )}
      </div>

      <RewardModal
        isOpen={isRewardOpen}
        onClose={() => {
          setIsRewardOpen(false);
          onFinished();
        }}
        title="Game Selesai!"
        score={score}
        maxScore={20}
        rewardMessage="Bagus sekali! Refleksmu sangat cepat dalam menangkap cinta kita."
        gameTitle="Catch Our Hearts"
      />
    </div>
  );
}
