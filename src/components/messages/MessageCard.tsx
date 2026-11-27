"use client";

import type { Message, MessageCategory } from "@/types";
import { Icon } from "@/components/ui/Icon";
import { formatRelativeDate } from "@/lib/date";

export const CATEGORY_LABELS: Record<MessageCategory, string> = {
  appreciation: "Apresiasi",
  thank_you: "Terima Kasih",
  i_miss_you: "Aku Rindu",
  special_moment: "Momen Spesial",
  just_because: "Tiba-tiba Ingat",
  custom: "Pesan Bebas",
};

export const CATEGORY_COLORS: Record<MessageCategory, { bg: string; text: string }> = {
  appreciation: { bg: "bg-blush-pink/60", text: "text-deep-burgundy" },
  thank_you: { bg: "bg-amber-100", text: "text-amber-900" },
  i_miss_you: { bg: "bg-rose-100", text: "text-rose-900" },
  special_moment: { bg: "bg-purple-100", text: "text-purple-900" },
  just_because: { bg: "bg-emerald-100", text: "text-emerald-900" },
  custom: { bg: "bg-cosmic-cream", text: "text-midnight-ink" },
};

interface MessageCardProps {
  message: Message;
  currentUserId: string;
  partnerName: string;
  onSelect: (message: Message) => void;
  onEdit: (message: Message) => void;
  onDelete: (message: Message) => void;
}

export function MessageCard({
  message,
  currentUserId,
  partnerName,
  onSelect,
  onEdit,
  onDelete,
}: MessageCardProps) {
  const isSender = message.senderId === currentUserId;
  const isUnread = !isSender && !message.readAt;
  const categoryStyle = CATEGORY_COLORS[message.category] || CATEGORY_COLORS.custom;
  const categoryLabel = CATEGORY_LABELS[message.category] || message.category;

  const senderLabel = isSender ? "Ditulis olehmu" : `Dari ${partnerName}`;

  return (
    <article
      onClick={() => onSelect(message)}
      className={`group relative flex flex-col justify-between rounded-2xl border p-5 transition-all duration-200 cursor-pointer ${
        isUnread
          ? "border-dusty-rose/60 bg-gradient-to-br from-white via-blush-pink/20 to-white shadow-md hover:shadow-lg ring-1 ring-dusty-rose/40"
          : "border-deep-burgundy/10 bg-white/80 shadow-sm hover:border-dusty-rose/40 hover:shadow-md"
      }`}
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-sans text-[11px] font-medium tracking-wide ${categoryStyle.bg} ${categoryStyle.text}`}
          >
            <Icon name="heart" size={11} filled />
            {categoryLabel}
          </span>

          {isUnread ? (
            <span
              className="inline-flex items-center gap-1 rounded-full bg-dusty-rose px-2.5 py-0.5 font-sans text-[10px] font-semibold uppercase tracking-wider text-cosmic-cream shadow-sm"
              title="Pesan baru belum dibuka"
            >
              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-stardust-gold" />
              Baru
            </span>
          ) : (
            <span className="font-sans text-xs text-midnight-ink/40">
              {formatRelativeDate(message.createdAt)}
            </span>
          )}
        </div>

        <h3 className="mt-3 font-serif text-lg font-semibold text-deep-burgundy group-hover:text-dusty-rose transition-colors line-clamp-1">
          {message.title}
        </h3>

        <p className="mt-2 font-sans text-sm leading-relaxed text-midnight-ink/75 line-clamp-3">
          {message.content}
        </p>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-deep-burgundy/5 pt-3">
        <span className="font-hand text-sm text-dusty-rose">
          {senderLabel}
        </span>

        {isSender ? (
          <div
            className="flex items-center gap-1 opacity-80 group-hover:opacity-100"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => onEdit(message)}
              title="Edit pesan"
              className="rounded-full p-1.5 text-midnight-ink/50 hover:bg-blush-pink/50 hover:text-deep-burgundy transition"
            >
              <Icon name="edit" size={14} />
            </button>
            <button
              type="button"
              onClick={() => onDelete(message)}
              title="Hapus pesan"
              className="rounded-full p-1.5 text-midnight-ink/50 hover:bg-rose-100 hover:text-rose-700 transition"
            >
              <Icon name="trash" size={14} />
            </button>
          </div>
        ) : null}
      </div>
    </article>
  );
}
