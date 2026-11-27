"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import {
  REFLECTION_QUESTIONS,
  createReflection,
  updateReflection,
} from "@/services/reflections";
import type { Reflection } from "@/types";

interface ReflectionFormModalProps {
  relationshipId: string;
  userId: string;
  userName: string;
  reflectionToEdit?: Reflection | null;
  onClose: () => void;
  onSaved: (reflection: Reflection) => void;
}

export function ReflectionFormModal({
  relationshipId,
  userId,
  userName,
  reflectionToEdit,
  onClose,
  onSaved,
}: ReflectionFormModalProps) {
  const isEditing = Boolean(reflectionToEdit);

  const initialQuestion = reflectionToEdit?.question || REFLECTION_QUESTIONS[0];
  const isCustomQuestionInitial =
    Boolean(reflectionToEdit?.question) &&
    !REFLECTION_QUESTIONS.includes(reflectionToEdit?.question || "");

  const [selectedQuestion, setSelectedQuestion] = useState(
    isCustomQuestionInitial ? "custom" : initialQuestion,
  );
  const [customQuestion, setCustomQuestion] = useState(
    isCustomQuestionInitial ? reflectionToEdit?.question || "" : "",
  );
  const [period, setPeriod] = useState(
    reflectionToEdit?.period || "Anniversary 2026",
  );
  const [answer, setAnswer] = useState(reflectionToEdit?.answer || "");
  const [isPrivate, setIsPrivate] = useState(
    reflectionToEdit?.isPrivate || false,
  );
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const activeQuestion =
    selectedQuestion === "custom" ? customQuestion.trim() : selectedQuestion;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuestion) {
      setError("Silakan pilih atau tulis pertanyaan refleksi.");
      return;
    }
    if (!answer.trim()) {
      setError("Jawaban refleksi tidak boleh kosong.");
      return;
    }
    if (!period.trim()) {
      setError("Periode refleksi tidak boleh kosong.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      if (isEditing && reflectionToEdit) {
        const updated = await updateReflection(
          reflectionToEdit.id,
          {
            question: activeQuestion,
            answer: answer.trim(),
            period: period.trim(),
            isPrivate,
          },
          userId,
        );
        onSaved(updated);
      } else {
        const created = await createReflection({
          relationshipId,
          authorId: userId,
          authorName: userName,
          question: activeQuestion,
          answer: answer.trim(),
          period: period.trim(),
          isPrivate,
        });
        onSaved(created);
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menyimpan refleksi.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reflection-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-ink/60 p-4 backdrop-blur-sm"
    >
      <div className="relative max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-deep-burgundy/15 bg-cosmic-cream p-6 shadow-2xl sm:p-8">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-5 top-5 rounded-full p-2 text-deep-burgundy/60 hover:bg-blush-pink/40 hover:text-deep-burgundy"
          aria-label="Tutup modal refleksi"
        >
          <Icon name="x" size={20} />
        </button>

        <div className="mb-6">
          <span className="font-sans text-xs uppercase tracking-[0.16em] text-dusty-rose">
            Relationship Reflection (REF-FR)
          </span>
          <h2
            id="reflection-modal-title"
            className="mt-1 font-serif text-2xl font-bold text-deep-burgundy"
          >
            {isEditing ? "Edit Refleksi" : "Tulis Refleksi Bersama"}
          </h2>
          <p className="mt-1 font-sans text-sm text-midnight-ink/70">
            Ungkapkan pemikiran jujur, apresiasi, atau harapan untuk hubungan
            kalian.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-2xl border border-red-300 bg-red-50 p-3 font-sans text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="reflection-period"
              className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy"
            >
              Periode
            </label>
            <div className="mt-1 flex flex-wrap gap-2">
              {["Anniversary 2026", "Bulan Ini", "Minggu Ini"].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`rounded-full px-3 py-1 font-sans text-xs transition ${
                    period === p
                      ? "bg-dusty-rose text-cosmic-cream font-medium"
                      : "bg-white/70 text-deep-burgundy/80 hover:bg-blush-pink/30 border border-deep-burgundy/10"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <input
              id="reflection-period"
              type="text"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              placeholder="Atau ketik periode custom..."
              className="mt-2 w-full rounded-2xl border border-deep-burgundy/20 bg-white/70 px-4 py-2.5 font-sans text-sm text-midnight-ink focus:border-dusty-rose focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="reflection-question-select"
              className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy"
            >
              Pertanyaan Refleksi
            </label>
            <select
              id="reflection-question-select"
              value={selectedQuestion}
              onChange={(e) => setSelectedQuestion(e.target.value)}
              className="mt-1 w-full rounded-2xl border border-deep-burgundy/20 bg-white/70 px-4 py-2.5 font-sans text-sm text-midnight-ink focus:border-dusty-rose focus:outline-none"
            >
              {REFLECTION_QUESTIONS.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
              <option value="custom">-- Buat Pertanyaan Sendiri --</option>
            </select>
            {selectedQuestion === "custom" && (
              <input
                type="text"
                value={customQuestion}
                onChange={(e) => setCustomQuestion(e.target.value)}
                placeholder="Tulis pertanyaan refleksimu..."
                className="mt-2 w-full rounded-2xl border border-deep-burgundy/20 bg-white/70 px-4 py-2.5 font-sans text-sm text-midnight-ink focus:border-dusty-rose focus:outline-none"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="reflection-answer"
              className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy"
            >
              Jawabanmu
            </label>
            <textarea
              id="reflection-answer"
              rows={4}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              placeholder="Tuliskan renungan, jawaban, atau perasaanmu dengan jujur..."
              className="mt-1 w-full rounded-2xl border border-deep-burgundy/20 bg-white/70 px-4 py-3 font-sans text-sm text-midnight-ink placeholder:text-midnight-ink/40 focus:border-dusty-rose focus:outline-none"
            />
          </div>

          <div className="rounded-2xl border border-deep-burgundy/10 bg-white/50 p-3.5">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-deep-burgundy/30 text-dusty-rose focus:ring-dusty-rose"
              />
              <div>
                <span className="font-sans text-sm font-medium text-deep-burgundy">
                  Jadikan Refleksi Privat
                </span>
                <p className="font-sans text-xs text-midnight-ink/65">
                  Jika dicentang, refleksi ini hanya dapat dilihat olehmu, bukan
                  oleh pasangan (OD-08 / REF-FR-08).
                </p>
              </div>
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-5 py-2.5 font-sans text-sm text-deep-burgundy/70 hover:bg-blush-pink/40 hover:text-deep-burgundy"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center gap-2 rounded-full bg-deep-burgundy px-6 py-2.5 font-sans text-sm font-medium text-cosmic-cream shadow-md transition hover:bg-deep-burgundy/90 disabled:opacity-50"
            >
              <Icon name="sparkles" size={16} />
              {isSubmitting ? "Menyimpan…" : isEditing ? "Perbarui" : "Simpan Refleksi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
