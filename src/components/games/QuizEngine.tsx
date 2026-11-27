"use client";

import { useState } from "react";
import { getQuizQuestions, saveGameSession, type QuizQuestion } from "@/services/games";
import { useAuth } from "@/contexts/AuthContext";
import { Icon } from "@/components/ui/Icon";
import { RewardModal } from "@/components/games/RewardModal";

interface QuizEngineProps {
  onBack: () => void;
  onFinished: () => void;
}

export function QuizEngine({ onBack, onFinished }: QuizEngineProps) {
  const { session } = useAuth();
  const relationshipId = session?.relationship?.id || "rel_1";
  const userId = session?.user.id || "user_a";
  const partnerId = session?.partner?.id || "user_b";

  const questions = getQuizQuestions();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [score, setScore] = useState(0);

  // Reward state
  const [rewardData, setRewardData] = useState<{
    isOpen: boolean;
    rewardMessage: string;
    finalScore: number;
  }>({
    isOpen: false,
    rewardMessage: "",
    finalScore: 0,
  });

  const currentQ: QuizQuestion | undefined = questions[currentIndex];

  if (!currentQ) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center">
        <p className="font-sans text-sm text-midnight-ink/70">
          Tidak ada pertanyaan kuis yang tersedia.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="mt-4 rounded-full bg-deep-burgundy px-5 py-2 text-xs font-semibold text-cosmic-cream"
        >
          Kembali ke Daftar Game
        </button>
      </div>
    );
  }

  function handleSelectOption(optionId: string) {
    if (isSubmitted) return;
    setSelectedOptionId(optionId);
  }

  function handleCheckAnswer() {
    if (!selectedOptionId || isSubmitted) return;

    setIsSubmitted(true);
    const selectedOpt = currentQ?.options.find((o) => o.id === selectedOptionId);
    if (selectedOpt?.is_correct) {
      setScore((prev) => prev + 1);
    }
  }

  async function handleNextQuestion() {
    const nextIndex = currentIndex + 1;
    if (nextIndex < questions.length) {
      setCurrentIndex(nextIndex);
      setSelectedOptionId(null);
      setIsSubmitted(false);
    } else {
      // Selesai kuis, simpan sesi & buat reward (INT-FR-01)
      const finalScore = score + (currentQ?.options.find((o) => o.id === selectedOptionId)?.is_correct ? 0 : 0);
      try {
        const res = await saveGameSession({
          relationshipId,
          gameId: "quiz",
          userId,
          partnerId,
          score,
          maxScore: questions.length,
        });
        setRewardData({
          isOpen: true,
          rewardMessage: res.rewardMessage,
          finalScore: score,
        });
      } catch (err) {
        console.error("Gagal menyimpan sesi kuis:", err);
        setRewardData({
          isOpen: true,
          rewardMessage: "Kuis berhasil diselesaikan!",
          finalScore: score,
        });
      }
    }
  }

  const progressPercent = Math.round(((currentIndex + 1) / questions.length) * 100);

  return (
    <div className="flex flex-col gap-6">
      {/* Top Bar navigasi */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-full border border-deep-burgundy/15 bg-white/70 px-4 py-1.5 font-sans text-xs font-medium text-deep-burgundy hover:bg-white transition"
        >
          <Icon name="arrow-right" size={13} className="rotate-180" />
          <span>Keluar Game</span>
        </button>

        <span className="font-sans text-xs font-semibold tracking-wider text-dusty-rose">
          Skor Sementara: {score}
        </span>
      </div>

      {/* Progress Bar */}
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between font-sans text-xs text-midnight-ink/60">
          <span>Pertanyaan {currentIndex + 1} dari {questions.length}</span>
          <span>{progressPercent}%</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-deep-burgundy/10">
          <div
            className="h-full bg-gradient-to-r from-dusty-rose to-deep-burgundy transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Question Card */}
      <div className="flex flex-col gap-5 rounded-3xl border border-deep-burgundy/10 bg-white p-6 shadow-sm sm:p-8">
        <div>
          <span className="font-hand text-base text-dusty-rose">
            Kuis Hubungan Kita
          </span>
          <h2 className="mt-1 font-serif text-2xl font-bold text-deep-burgundy sm:text-3xl">
            {currentQ.text}
          </h2>
          {currentQ.hint ? (
            <p className="mt-2 font-sans text-xs text-midnight-ink/50 italic">
              Petunjuk: {currentQ.hint}
            </p>
          ) : null}
        </div>

        {/* Options */}
        <div className="flex flex-col gap-3 pt-2">
          {currentQ.options.map((opt) => {
            const isSelected = selectedOptionId === opt.id;
            let optStyle =
              "border-deep-burgundy/15 bg-white text-midnight-ink hover:border-dusty-rose/50 hover:bg-cosmic-cream/30";

            if (isSubmitted) {
              if (opt.is_correct) {
                optStyle = "border-emerald-500 bg-emerald-50 text-emerald-900 font-medium";
              } else if (isSelected && !opt.is_correct) {
                optStyle = "border-rose-400 bg-rose-50 text-rose-900";
              } else {
                optStyle = "border-gray-200 bg-gray-50 text-gray-400 opacity-60";
              }
            } else if (isSelected) {
              optStyle = "border-deep-burgundy bg-blush-pink/40 text-deep-burgundy font-medium shadow-sm";
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={isSubmitted}
                onClick={() => handleSelectOption(opt.id)}
                className={`flex items-center gap-3.5 rounded-2xl border p-4 text-left font-sans text-sm transition ${optStyle}`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-current font-serif text-xs font-bold">
                  {opt.id}
                </span>
                <span className="flex-1">{opt.text}</span>
                {isSubmitted && opt.is_correct ? (
                  <span className="text-emerald-600 font-semibold text-xs">✓ Benar</span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Explanation when submitted */}
        {isSubmitted && currentQ.explanation ? (
          <div className="rounded-2xl bg-cosmic-cream/60 p-4 font-sans text-xs leading-relaxed text-midnight-ink/80 border border-deep-burgundy/10">
            <span className="font-semibold text-deep-burgundy">Catatan: </span>
            {currentQ.explanation}
          </div>
        ) : null}

        {/* Action button */}
        <div className="flex items-center justify-end pt-2">
          {!isSubmitted ? (
            <button
              type="button"
              disabled={!selectedOptionId}
              onClick={handleCheckAnswer}
              className="rounded-full bg-deep-burgundy px-7 py-2.5 font-sans text-sm font-semibold text-cosmic-cream shadow hover:bg-dusty-rose transition disabled:opacity-40"
            >
              Kunci Jawaban
            </button>
          ) : (
            <button
              type="button"
              onClick={handleNextQuestion}
              className="rounded-full bg-deep-burgundy px-7 py-2.5 font-sans text-sm font-semibold text-cosmic-cream shadow hover:bg-dusty-rose transition"
            >
              {currentIndex + 1 < questions.length ? "Lanjut Pertanyaan →" : "Lihat Hasil & Hadiah ✨"}
            </button>
          )}
        </div>
      </div>

      {/* Reward Modal */}
      <RewardModal
        isOpen={rewardData.isOpen}
        onClose={() => {
          setRewardData((prev) => ({ ...prev, isOpen: false }));
          onFinished();
        }}
        title="Hebat! Kuis Selesai"
        score={rewardData.finalScore}
        maxScore={questions.length}
        rewardMessage={rewardData.rewardMessage}
        gameTitle="How Well Do You Know Us?"
      />
    </div>
  );
}
