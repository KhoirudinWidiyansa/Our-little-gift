"use client";

import { useEffect, useState, useMemo } from "react";
import type { Message, MessageCategory } from "@/types";
import { useAuth } from "@/contexts/AuthContext";
import { Icon } from "@/components/ui/Icon";
import { FourPointStar } from "@/components/home/SectionHeading";
import { MessageCard, CATEGORY_LABELS } from "@/components/messages/MessageCard";
import { MessageDetailModal } from "@/components/messages/MessageDetailModal";
import { MessageFormModal } from "@/components/messages/MessageFormModal";
import {
  listMessages,
  createMessage,
  updateMessage,
  deleteMessage,
  markMessageRead,
} from "@/services/messages";

export function MessagesView() {
  const { session } = useAuth();
  const relationshipId = session?.relationship?.id ?? null;
  const currentUserId = session?.user.id ?? null;
  const partner = session?.partner ?? null;
  const partnerName = partner?.displayName || "Pasanganmu";

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  // Filter & search states
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // Modal states
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [deletingMessage, setDeletingMessage] = useState<Message | null>(null);

  useEffect(() => {
    if (!relationshipId) return;
    let cancelled = false;
    listMessages(relationshipId)
      .then((data) => {
        if (!cancelled) setMessages(data);
      })
      .catch((err) => {
        console.error("Gagal mengambil daftar pesan:", err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [relationshipId]);

  // Hitung jumlah belum dibaca untuk user saat ini
  const unreadCount = useMemo(() => {
    return messages.filter(
      (m) => m.recipientId === currentUserId && !m.readAt,
    ).length;
  }, [messages, currentUserId]);

  // Filter pesan sesuai pencarian & kategori
  const filteredMessages = useMemo(() => {
    return messages.filter((m) => {
      const matchCategory =
        selectedCategory === "all" || m.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q);
      return matchCategory && matchQuery;
    });
  }, [messages, selectedCategory, searchQuery]);

  // Sesi belum siap / belum berpasangan: tunggu, hindari fallback mock.
  if (!relationshipId || !currentUserId) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <p className="font-sans text-sm text-midnight-ink/60">
          Memuat ruang surat…
        </p>
      </div>
    );
  }

  async function handleOpenDetail(message: Message) {
    setSelectedMessage(message);
    if (message.recipientId === currentUserId && !message.readAt) {
      try {
        const updated = await markMessageRead(message.id);
        setMessages((prev) =>
          prev.map((m) => (m.id === updated.id ? updated : m)),
        );
      } catch (err) {
        console.error("Gagal menandai pesan dibaca:", err);
      }
    }
  }

  async function handleFormSubmit(data: {
    category: MessageCategory;
    title: string;
    content: string;
  }) {
    if (editingMessage) {
      const updated = await updateMessage(editingMessage.id, data);
      setMessages((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m)),
      );
    } else {
      if (!relationshipId || !currentUserId || !partner) return;
      const created = await createMessage({
        relationshipId,
        senderId: currentUserId,
        recipientId: partner.id,
        category: data.category,
        title: data.title,
        content: data.content,
      });
      setMessages((prev) => [created, ...prev]);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingMessage) return;
    try {
      await deleteMessage(deletingMessage.id);
      setMessages((prev) => prev.filter((m) => m.id !== deletingMessage.id));
      if (selectedMessage?.id === deletingMessage.id) {
        setSelectedMessage(null);
      }
    } catch (err) {
      console.error("Gagal menghapus pesan:", err);
    } finally {
      setDeletingMessage(null);
    }
  }

  return (
    <div className="flex flex-col gap-8 pb-16">
      {/* Top Banner Header */}
      <section className="relative overflow-hidden rounded-3xl border border-deep-burgundy/10 bg-gradient-to-br from-white via-cosmic-cream/60 to-blush-pink/30 p-6 sm:p-10 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-dusty-rose/15 px-3 py-1 font-sans text-[11px] font-semibold uppercase tracking-wider text-dusty-rose">
                <FourPointStar size={11} className="text-stardust-gold" />
                Ruang Surat Privat
              </span>
              {unreadCount > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-dusty-rose px-2.5 py-0.5 font-sans text-xs font-semibold text-cosmic-cream">
                  {unreadCount} Surat Belum Dibaca
                </span>
              ) : null}
            </div>

            <h1 className="font-serif text-3xl font-semibold tracking-tight text-deep-burgundy sm:text-4xl">
              Our Messages
            </h1>
            <p className="max-w-xl font-sans text-sm text-midnight-ink/70 leading-relaxed">
              Kirimkan apresiasi, cerita manis, dan kata-kata yang ingin kamu simpan selamanya bersama {partnerName}.
            </p>
          </div>

          <div>
            <button
              type="button"
              disabled={!partner}
              title={partner ? undefined : "Gabungkan pasanganmu dulu untuk mengirim surat."}
              onClick={() => {
                setEditingMessage(null);
                setIsFormOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-full bg-deep-burgundy px-6 py-3 font-sans text-sm font-semibold text-cosmic-cream shadow-md transition hover:bg-dusty-rose active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon name="plus" size={16} />
              <span>Tulis Surat Cinta</span>
            </button>
          </div>
        </div>
      </section>

      {/* Filter and Search Bar */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Search box */}
          <div className="relative flex-1 max-w-md">
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-midnight-ink/40">
              <Icon name="search" size={16} />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari surat, kata kunci..."
              className="w-full rounded-full border border-deep-burgundy/15 bg-white/80 pl-10 pr-4 py-2 font-sans text-sm text-midnight-ink placeholder:text-midnight-ink/40 focus:border-dusty-rose focus:outline-none focus:ring-2 focus:ring-dusty-rose/20"
            />
          </div>

          <span className="font-hand text-sm text-dusty-rose self-end sm:self-center">
            Total {filteredMessages.length} surat
          </span>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`rounded-full px-4 py-1.5 font-sans text-xs transition whitespace-nowrap ${
              selectedCategory === "all"
                ? "bg-deep-burgundy font-medium text-cosmic-cream shadow-sm"
                : "border border-deep-burgundy/15 bg-white/70 text-midnight-ink/80 hover:border-dusty-rose/50"
            }`}
          >
            Semua ({messages.length})
          </button>

          {(
            Object.keys(CATEGORY_LABELS) as MessageCategory[]
          ).map((cat) => {
            const count = messages.filter((m) => m.category === cat).length;
            if (count === 0 && selectedCategory !== cat) return null;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 font-sans text-xs transition whitespace-nowrap ${
                  selectedCategory === cat
                    ? "bg-deep-burgundy font-medium text-cosmic-cream shadow-sm"
                    : "border border-deep-burgundy/15 bg-white/70 text-midnight-ink/80 hover:border-dusty-rose/50"
                }`}
              >
                {CATEGORY_LABELS[cat]} {count > 0 ? `(${count})` : ""}
              </button>
            );
          })}
        </div>
      </section>

      {/* Message Cards Grid */}
      <section>
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-dusty-rose border-t-transparent" />
            <p className="mt-3 font-sans text-sm text-midnight-ink/60">
              Membuka peti surat…
            </p>
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-deep-burgundy/20 bg-white/50 py-16 px-4 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-blush-pink/60 text-dusty-rose mb-3">
              <Icon name="mail" size={26} />
            </span>
            <h3 className="font-serif text-xl font-semibold text-deep-burgundy">
              {searchQuery || selectedCategory !== "all"
                ? "Tidak ada surat yang cocok"
                : "Belum ada surat tersimpan"}
            </h3>
            <p className="mt-1 max-w-sm font-sans text-xs leading-relaxed text-midnight-ink/60">
              {searchQuery || selectedCategory !== "all"
                ? "Coba ganti kata kunci atau pilih kategori lain."
                : "Mulai dengan menuliskan surat pertamamu untuk pasangan hari ini."}
            </p>
            {!searchQuery && selectedCategory === "all" ? (
              <button
                type="button"
                onClick={() => {
                  setEditingMessage(null);
                  setIsFormOpen(true);
                }}
                className="mt-4 rounded-full bg-dusty-rose px-5 py-2 font-sans text-xs font-semibold text-cosmic-cream hover:bg-deep-burgundy transition"
              >
                Tulis Surat Pertama
              </button>
            ) : null}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredMessages.map((msg) => (
              <MessageCard
                key={msg.id}
                message={msg}
                currentUserId={currentUserId}
                partnerName={partnerName}
                onSelect={handleOpenDetail}
                onEdit={(m) => {
                  setEditingMessage(m);
                  setIsFormOpen(true);
                }}
                onDelete={(m) => setDeletingMessage(m)}
              />
            ))}
          </div>
        )}
      </section>

      {/* Message Detail Modal */}
      <MessageDetailModal
        message={selectedMessage}
        currentUserId={currentUserId}
        partnerName={partnerName}
        onClose={() => setSelectedMessage(null)}
        onEdit={(m) => {
          setSelectedMessage(null);
          setEditingMessage(m);
          setIsFormOpen(true);
        }}
        onDelete={(m) => {
          setSelectedMessage(null);
          setDeletingMessage(m);
        }}
      />

      {/* Message Form Modal (Create / Edit) */}
      <MessageFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingMessage(null);
        }}
        onSubmit={handleFormSubmit}
        editingMessage={editingMessage}
        partnerName={partnerName}
      />

      {/* Delete Confirmation Modal */}
      {deletingMessage ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-ink/60 p-4 backdrop-blur-sm"
        >
          <div className="flex max-w-sm flex-col gap-4 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="font-serif text-lg font-semibold text-deep-burgundy">
              Hapus Surat Ini?
            </h3>
            <p className="font-sans text-sm text-midnight-ink/70 leading-relaxed">
              Surat &ldquo;{deletingMessage.title}&rdquo; akan dihapus secara permanen dari ruang hubungan kalian.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingMessage(null)}
                className="rounded-full px-4 py-1.5 font-sans text-xs text-midnight-ink/70 hover:text-midnight-ink"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-full bg-rose-600 px-4 py-1.5 font-sans text-xs font-semibold text-white hover:bg-rose-700 transition"
              >
                Hapus
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
