"use client";

import { useEffect, useState } from "react";
import type { Message, MessageCategory } from "@/types";
import { Icon } from "@/components/ui/Icon";
import { CATEGORY_LABELS } from "@/components/messages/MessageCard";

interface MessageFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    category: MessageCategory;
    title: string;
    content: string;
  }) => Promise<void>;
  editingMessage?: Message | null;
  partnerName: string;
}

const CATEGORY_OPTIONS: { id: MessageCategory; label: string }[] = [
  { id: "appreciation", label: "Apresiasi" },
  { id: "thank_you", label: "Terima Kasih" },
  { id: "i_miss_you", label: "Aku Rindu" },
  { id: "special_moment", label: "Momen Spesial" },
  { id: "just_because", label: "Tiba-tiba Ingat" },
  { id: "custom", label: "Pesan Bebas" },
];

export function MessageFormModal({
  isOpen,
  onClose,
  onSubmit,
  editingMessage,
  partnerName,
}: MessageFormModalProps) {
  const [category, setCategory] = useState<MessageCategory>("appreciation");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (editingMessage) {
      setCategory(editingMessage.category);
      setTitle(editingMessage.title);
      setContent(editingMessage.content);
    } else {
      setCategory("appreciation");
      setTitle("");
      setContent("");
    }
    setError(null);
  }, [editingMessage, isOpen]);

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Judul surat tidak boleh kosong.");
      return;
    }
    if (!content.trim()) {
      setError("Isi surat tidak boleh kosong.");
      return;
    }

    try {
      setIsSubmitting(true);
      await onSubmit({ category, title: title.trim(), content: content.trim() });
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menyimpan pesan.";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="message-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-ink/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-deep-burgundy/10 bg-white p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-deep-burgundy/10 pb-4">
          <div>
            <h2
              id="message-form-title"
              className="font-serif text-2xl font-semibold text-deep-burgundy"
            >
              {editingMessage ? "Sunting Surat" : "Tulis Surat Cinta"}
            </h2>
            <p className="mt-1 font-hand text-sm text-dusty-rose">
              Untuk {partnerName} • Tersimpan privat di ruang kalian
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form"
            className="rounded-full p-2 text-midnight-ink/50 hover:bg-blush-pink/40 hover:text-deep-burgundy transition"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-sans text-xs text-rose-700"
            >
              {error}
            </div>
          ) : null}

          {/* Kategori */}
          <div>
            <label className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy/70 mb-2">
              Kategori
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  className={`rounded-full px-3.5 py-1.5 font-sans text-xs transition ${
                    category === opt.id
                      ? "bg-deep-burgundy font-medium text-cosmic-cream shadow-sm"
                      : "border border-deep-burgundy/15 bg-white text-midnight-ink/80 hover:border-dusty-rose/50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Judul */}
          <div>
            <label
              htmlFor="message-title"
              className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy/70 mb-1.5"
            >
              Judul Surat
            </label>
            <input
              id="message-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Terima kasih untuk hari ini..."
              className="w-full rounded-xl border border-deep-burgundy/15 bg-white px-4 py-2.5 font-sans text-sm text-midnight-ink placeholder:text-midnight-ink/30 focus:border-dusty-rose focus:outline-none focus:ring-2 focus:ring-dusty-rose/20"
            />
          </div>

          {/* Isi Pesan */}
          <div>
            <label
              htmlFor="message-content"
              className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy/70 mb-1.5"
            >
              Isi Surat
            </label>
            <textarea
              id="message-content"
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Tuliskan perasaan, cerita kecil, atau pesan hangatmu..."
              className="w-full rounded-xl border border-deep-burgundy/15 bg-white px-4 py-3 font-sans text-sm leading-relaxed text-midnight-ink placeholder:text-midnight-ink/30 focus:border-dusty-rose focus:outline-none focus:ring-2 focus:ring-dusty-rose/20"
            />
          </div>

          <div className="mt-2 flex items-center justify-end gap-3 border-t border-deep-burgundy/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-full px-5 py-2 font-sans text-sm text-midnight-ink/60 hover:text-midnight-ink"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-full bg-deep-burgundy px-6 py-2.5 font-sans text-sm font-semibold text-cosmic-cream shadow transition hover:bg-dusty-rose disabled:opacity-50"
            >
              <Icon name="send" size={15} />
              {isSubmitting ? "Menyimpan…" : editingMessage ? "Simpan Perubahan" : "Kirim Surat"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
