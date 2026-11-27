"use client";

import type { Message } from "@/types";
import { Icon } from "@/components/ui/Icon";
import { formatRelativeDate } from "@/lib/date";
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
} from "@/components/messages/MessageCard";

interface MessageDetailModalProps {
  message: Message | null;
  currentUserId: string;
  partnerName: string;
  onClose: () => void;
  onEdit?: (message: Message) => void;
  onDelete?: (message: Message) => void;
}

export function MessageDetailModal({
  message,
  currentUserId,
  partnerName,
  onClose,
  onEdit,
  onDelete,
}: MessageDetailModalProps) {
  if (!message) return null;

  const isSender = message.senderId === currentUserId;
  const categoryStyle =
    CATEGORY_COLORS[message.category] || CATEGORY_COLORS.custom;
  const categoryLabel = CATEGORY_LABELS[message.category] || message.category;
  const isEdited = message.updatedAt !== message.createdAt;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="message-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-ink/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-deep-burgundy/10 bg-white p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header surat */}
        <div className="flex items-start justify-between gap-4 border-b border-deep-burgundy/10 pb-4">
          <div className="flex flex-col gap-1.5">
            <span
              className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 font-sans text-xs font-medium ${categoryStyle.bg} ${categoryStyle.text}`}
            >
              <Icon name="heart" size={12} filled />
              {categoryLabel}
            </span>
            <span className="font-hand text-lg text-dusty-rose">
              {isSender ? "Surat dari kamu" : `Surat dari ${partnerName}`}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup surat"
            className="rounded-full p-2 text-midnight-ink/50 transition hover:bg-blush-pink/40 hover:text-deep-burgundy"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        {/* Isi surat */}
        <div className="mt-4 flex flex-col gap-3">
          <h2
            id="message-detail-title"
            className="font-serif text-2xl font-semibold text-deep-burgundy leading-snug"
          >
            {message.title}
          </h2>

          <div className="mt-2 max-h-[50vh] overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-relaxed text-midnight-ink/85 sm:text-base pr-2">
            {message.content}
          </div>
        </div>

        {/* Footer info & tindakan */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-deep-burgundy/10 pt-4 font-sans text-xs text-midnight-ink/50">
          <span>
            {formatRelativeDate(message.createdAt)}
            {isEdited ? " • (diedit)" : ""}
          </span>

          <div className="flex items-center gap-2">
            {isSender ? (
              <>
                {onEdit ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEdit(message);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-deep-burgundy/15 px-3 py-1 text-deep-burgundy hover:bg-blush-pink/30"
                  >
                    <Icon name="edit" size={13} />
                    Edit
                  </button>
                ) : null}
                {onDelete ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onDelete(message);
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-3 py-1 text-rose-700 hover:bg-rose-50"
                  >
                    <Icon name="trash" size={13} />
                    Hapus
                  </button>
                ) : null}
              </>
            ) : null}

            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-deep-burgundy px-4 py-1.5 font-medium text-cosmic-cream hover:bg-dusty-rose transition"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
