"use client";

import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useAuth } from "@/contexts/AuthContext";
import { formatDateID } from "@/lib/date";
import {
  deleteReflection,
  getReflections,
} from "@/services/reflections";
import type { Reflection } from "@/types";
import { ReflectionFormModal } from "./ReflectionFormModal";

export function ReflectionsView() {
  const { session } = useAuth();
  const relationshipId = session?.relationship?.id ?? null;
  const userId = session?.user.id ?? null;
  const userName = session?.user.displayName || "Aku";

  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedPeriod, setSelectedPeriod] = useState<string>("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReflection, setEditingReflection] = useState<Reflection | null>(
    null,
  );
  const [reflections, setReflections] = useState<Reflection[]>([]);

  useEffect(() => {
    if (!relationshipId || !userId) return;
    let cancelled = false;
    getReflections(relationshipId, userId)
      .then((data) => {
        if (!cancelled) setReflections(data);
      })
      .catch((err) => console.error("Gagal memuat refleksi:", err));
    return () => {
      cancelled = true;
    };
  }, [relationshipId, userId, refreshKey]);

  const periods = useMemo(() => {
    const set = new Set<string>();
    reflections.forEach((r) => {
      if (r.period) set.add(r.period);
    });
    return Array.from(set);
  }, [reflections]);

  const filteredReflections = useMemo(() => {
    if (selectedPeriod === "all") return reflections;
    return reflections.filter((r) => r.period === selectedPeriod);
  }, [reflections, selectedPeriod]);

  const handleDelete = async (id: string) => {
    if (confirm("Apakah kamu yakin ingin menghapus refleksi ini?")) {
      try {
        await deleteReflection(id, userId ?? undefined);
      } catch (err) {
        console.error("Gagal menghapus refleksi:", err);
      }
      setRefreshKey((k) => k + 1);
    }
  };

  const handleOpenEdit = (reflection: Reflection) => {
    setEditingReflection(reflection);
    setIsModalOpen(true);
  };

  const handleSaved = () => {
    setIsModalOpen(false);
    setEditingReflection(null);
    setRefreshKey((k) => k + 1);
  };

  if (!relationshipId || !userId) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <p className="font-sans text-sm text-midnight-ink/60">
          Memuat ruang renungan…
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="font-sans text-xs uppercase tracking-[0.2em] text-dusty-rose">
            Ruang Renungan Bersama
          </span>
          <h1 className="mt-1 font-serif text-3xl font-bold tracking-tight text-deep-burgundy sm:text-4xl">
            Relationship Reflections
          </h1>
          <p className="mt-1.5 font-sans text-sm text-midnight-ink/70">
            Jawab pertanyaan reflektif secara berkala untuk terus memperdalam
            koneksi dan pemahaman kita.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingReflection(null);
            setIsModalOpen(true);
          }}
          className="flex items-center justify-center gap-2 rounded-full bg-deep-burgundy px-5 py-2.5 font-sans text-sm font-medium text-cosmic-cream shadow-sm transition hover:bg-deep-burgundy/90 self-start sm:self-auto"
        >
          <Icon name="plus" size={16} />
          Tulis Refleksi Baru
        </button>
      </div>

      {/* Period Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedPeriod("all")}
          className={`shrink-0 rounded-full px-4 py-1.5 font-sans text-xs font-medium transition ${
            selectedPeriod === "all"
              ? "bg-dusty-rose text-cosmic-cream shadow-xs"
              : "border border-deep-burgundy/15 bg-white/60 text-deep-burgundy hover:bg-blush-pink/40"
          }`}
        >
          Semua Periode ({reflections.length})
        </button>
        {periods.map((p) => {
          const count = reflections.filter((r) => r.period === p).length;
          return (
            <button
              key={p}
              type="button"
              onClick={() => setSelectedPeriod(p)}
              className={`shrink-0 rounded-full px-4 py-1.5 font-sans text-xs font-medium transition ${
                selectedPeriod === p
                  ? "bg-dusty-rose text-cosmic-cream shadow-xs"
                  : "border border-deep-burgundy/15 bg-white/60 text-deep-burgundy hover:bg-blush-pink/40"
              }`}
            >
              {p} ({count})
            </button>
          );
        })}
      </div>

      {/* Reflections list */}
      {filteredReflections.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-deep-burgundy/20 bg-white/40 p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-blush-pink/50 text-dusty-rose">
            <Icon name="sparkles" size={28} />
          </div>
          <h3 className="mt-4 font-serif text-lg font-semibold text-deep-burgundy">
            Belum Ada Refleksi di Periode Ini
          </h3>
          <p className="mx-auto mt-1 max-w-md font-sans text-xs text-midnight-ink/65">
            Mulai tulis refleksi pertama untuk mencatat pertumbuhan cinta dan
            kisah kalian bersama.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditingReflection(null);
              setIsModalOpen(true);
            }}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-dusty-rose px-4 py-2 font-sans text-xs font-medium text-cosmic-cream hover:bg-dusty-rose/90"
          >
            <Icon name="plus" size={14} />
            Mulai Refleksi Sekarang
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredReflections.map((ref) => {
            const isOwner = ref.authorId === userId;
            return (
              <div
                key={ref.id}
                className="group relative flex flex-col justify-between rounded-3xl border border-deep-burgundy/10 bg-white/70 p-6 shadow-xs transition hover:border-dusty-rose/40 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-full bg-blush-pink/60 px-3 py-1 font-sans text-[11px] font-semibold uppercase tracking-wider text-deep-burgundy">
                      {ref.period}
                    </span>
                    <div className="flex items-center gap-1">
                      {ref.isPrivate && (
                        <span
                          title="Privat: hanya kamu yang dapat melihat"
                          className="flex items-center gap-1 rounded-full bg-dusty-rose/15 px-2.5 py-0.5 font-sans text-[10px] text-dusty-rose"
                        >
                          <Icon name="lock" size={12} />
                          Privat
                        </span>
                      )}
                      {isOwner && (
                        <div className="flex items-center gap-1 pl-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(ref)}
                            title="Edit refleksi"
                            className="rounded-lg p-1.5 text-midnight-ink/50 hover:bg-blush-pink/40 hover:text-deep-burgundy"
                          >
                            <Icon name="edit" size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(ref.id)}
                            title="Hapus refleksi"
                            className="rounded-lg p-1.5 text-midnight-ink/50 hover:bg-red-50 hover:text-red-600"
                          >
                            <Icon name="trash" size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-4 font-serif text-lg font-semibold leading-snug text-deep-burgundy">
                    &ldquo;{ref.question}&rdquo;
                  </h3>

                  <p className="mt-3 whitespace-pre-wrap font-sans text-sm leading-relaxed text-midnight-ink/80">
                    {ref.answer}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-deep-burgundy/10 pt-4 font-sans text-xs text-midnight-ink/60">
                  <span className="flex items-center gap-1.5 font-medium text-deep-burgundy/80">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-dusty-rose text-[10px] font-bold text-cosmic-cream">
                      {ref.authorName?.slice(0, 1) || "A"}
                    </span>
                    Ditulis oleh {ref.authorName || "Pasangan"}
                  </span>
                  <span>{formatDateID(new Date(ref.createdAt))}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {isModalOpen && (
        <ReflectionFormModal
          relationshipId={relationshipId}
          userId={userId}
          userName={userName}
          reflectionToEdit={editingReflection}
          onClose={() => {
            setIsModalOpen(false);
            setEditingReflection(null);
          }}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
