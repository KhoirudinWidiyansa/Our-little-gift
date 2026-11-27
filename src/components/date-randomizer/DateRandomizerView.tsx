"use client";

import { useCallback, useEffect, useState, useMemo } from "react";
import {
  getRandomDateIdea,
  toggleWishlist,
  isWishlisted,
  listWishlistIdeas,
  listDateHistory,
  completeDateAndCreateMemory,
  type DateIdeaItem,
  type DateHistoryEntry,
  type DateFilterCriteria,
} from "@/services/date-randomizer";
import { useAuth } from "@/contexts/AuthContext";
import { Icon } from "@/components/ui/Icon";
import { FourPointStar } from "@/components/home/SectionHeading";
import { DateIdeaCard } from "@/components/date-randomizer/DateIdeaCard";
import { formatRelativeDate } from "@/lib/date";
import {
  fallbackPlaceName,
  getCurrentPosition,
  reverseGeocode,
  type GeoPoint,
} from "@/lib/geo";

const MOODS = ["santai", "romantis", "seru", "nostalgia", "spontan", "bermakna"];
const CATEGORIES = ["Chill", "Creative", "Adventure", "Unexpected"];

export function DateRandomizerView() {
  const { session } = useAuth();
  const relationshipId = session?.relationship?.id ?? null;
  const userId = session?.user.id ?? null;

  const [activeTab, setActiveTab] = useState<"randomizer" | "wishlist" | "history">("randomizer");

  // Filters
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedMood, setSelectedMood] = useState<string>("all");
  const [selectedBudget, setSelectedBudget] = useState<number | undefined>(undefined);
  const [selectedEnv, setSelectedEnv] = useState<"all" | "indoor" | "outdoor">("all");

  // Current random idea
  const [currentIdea, setCurrentIdea] = useState<DateIdeaItem | null>(null);
  const [isCurrentWishlisted, setIsCurrentWishlisted] = useState(false);

  // Lists
  const [wishlist, setWishlist] = useState<DateIdeaItem[]>([]);
  const [history, setHistory] = useState<DateHistoryEntry[]>([]);
  const [notification, setNotification] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);

  const filterCriteria: DateFilterCriteria = useMemo(
    () => ({
      category: selectedCategory,
      mood: selectedMood,
      maxBudget: selectedBudget,
      environment: selectedEnv,
    }),
    [selectedCategory, selectedMood, selectedBudget, selectedEnv],
  );

  // Dependensi tambahan agar roll ulang saat sesi berubah.
  const canRoll = Boolean(relationshipId && userId);

  function handleRoll() {
    if (!canRoll) return;
    void getRandomDateIdea(filterCriteria, currentIdea?.id).then((picked) => {
      setCurrentIdea(picked);
      if (picked && relationshipId) {
        isWishlisted(relationshipId, picked.id).then(setIsCurrentWishlisted);
      }
    });
  }

  useEffect(() => {
    handleRoll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCriteria, canRoll]);

  const refreshWishlistAndHistory = useCallback(() => {
    if (!relationshipId) return;
    Promise.all([
      listWishlistIdeas(relationshipId),
      listDateHistory(relationshipId),
    ])
      .then(([w, h]) => {
        setWishlist(w);
        setHistory(h);
      })
      .catch(() => {
        // Ignore
      });
  }, [relationshipId]);

  useEffect(() => {
    refreshWishlistAndHistory();
  }, [activeTab, refreshWishlistAndHistory]);

  async function handleToggleWishlist(ideaId: string) {
    if (!relationshipId) return;
    try {
      const active = await toggleWishlist(relationshipId, ideaId);
      if (currentIdea?.id === ideaId) {
        setIsCurrentWishlisted(active);
      }
      refreshWishlistAndHistory();
    } catch (err) {
      console.error("Gagal mengubah wishlist:", err);
    }
  }

  /** Titik lokasi pengguna pada detik tombol selesai ditekan. */
  async function captureCompletionLocation(): Promise<{
    point: GeoPoint;
    locationName: string;
    address: string | null;
  } | null> {
    try {
      const point = await getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 30000,
      });
      const place = await reverseGeocode(point.latitude, point.longitude);
      return {
        point,
        locationName:
          place?.locationName ??
          fallbackPlaceName(point.latitude, point.longitude, "Titik kencan"),
        address: place?.address ?? null,
      };
    } catch {
      return null;
    }
  }

  async function handleCompleteDate(idea: DateIdeaItem) {
    if (completingId || !relationshipId || !userId) return;
    setCompletingId(idea.id);
    try {
      setNotification(
        "Membaca lokasi kamu sekarang, lalu mencatat kenangannya ke Love Map…",
      );

      const captured = await captureCompletionLocation();

      await completeDateAndCreateMemory({
        relationshipId,
        dateIdea: idea,
        userId,
        location: captured
          ? {
              latitude: captured.point.latitude,
              longitude: captured.point.longitude,
              locationName: captured.locationName,
              address: captured.address,
            }
          : null,
      });

      setNotification(
        captured
          ? `Kencan "${idea.title}" selesai dan tersimpan di Love Map pada titik lokasi kamu sekarang (${captured.locationName}).`
          : `Kencan "${idea.title}" selesai dan tersimpan di Love Map. Lokasi tidak terbaca, jadi titik peta belum diisi: sunting kenangannya di Love Map untuk menandai tempatnya.`,
      );
      refreshWishlistAndHistory();
      setTimeout(() => setNotification(null), 7000);
    } catch {
      setNotification("Gagal mencatat penyelesaian kencan.");
    } finally {
      setCompletingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-8 pb-16">
      {/* Top Banner Header */}
      <section className="relative overflow-hidden rounded-3xl border border-deep-burgundy/10 bg-gradient-to-br from-white via-cosmic-cream/60 to-blush-pink/30 p-6 sm:p-10 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="flex flex-col gap-2">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-dusty-rose/15 px-3 py-1 font-sans text-[11px] font-semibold uppercase tracking-wider text-dusty-rose">
              <FourPointStar size={11} className="text-stardust-gold" />
              Inspirasi Kencan Kreatif
            </span>

            <h1 className="font-serif text-3xl font-semibold tracking-tight text-deep-burgundy sm:text-4xl">
              Date Randomizer
            </h1>
            <p className="max-w-xl font-sans text-sm text-midnight-ink/70 leading-relaxed">
              Temukan ide kencan kreatif, out of the box, dan masuk akal sesuai suasana hati, waktu luang, dan anggaran kalian.
            </p>
          </div>

          {/* Navigation Tabs */}
          <div className="flex rounded-full border border-deep-burgundy/15 bg-white p-1 shadow-sm">
            <button
              type="button"
              onClick={() => setActiveTab("randomizer")}
              className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 font-sans text-xs font-medium transition ${
                activeTab === "randomizer"
                  ? "bg-deep-burgundy text-cosmic-cream shadow-sm"
                  : "text-midnight-ink/70 hover:text-deep-burgundy"
              }`}
            >
              <Icon name="dice" size={13} />
              <span>Acak Ide</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("wishlist")}
              className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 font-sans text-xs font-medium transition ${
                activeTab === "wishlist"
                  ? "bg-deep-burgundy text-cosmic-cream shadow-sm"
                  : "text-midnight-ink/70 hover:text-deep-burgundy"
              }`}
            >
              <Icon name="heart" size={13} />
              <span>Wishlist ({wishlist.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("history")}
              className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 font-sans text-xs font-medium transition ${
                activeTab === "history"
                  ? "bg-deep-burgundy text-cosmic-cream shadow-sm"
                  : "text-midnight-ink/70 hover:text-deep-burgundy"
              }`}
            >
              <Icon name="clock" size={13} />
              <span>Riwayat ({history.length})</span>
            </button>
          </div>
        </div>
      </section>

      {/* Notification Toast */}
      {notification ? (
        <div
          role="status"
          className="rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 font-sans text-xs font-medium text-emerald-800 shadow-sm animate-fade-in flex items-center justify-between"
        >
          <span>{notification}</span>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-emerald-700 hover:text-emerald-900"
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      ) : null}

      {/* Main Tab 1: Randomizer */}
      {activeTab === "randomizer" ? (
        <section className="flex flex-col gap-6">
          {/* Filter Bar */}
          <div className="flex flex-col gap-4 rounded-3xl border border-deep-burgundy/10 bg-white/70 p-5 shadow-sm">
            <span className="font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy/70">
              Filter Preferensi Kencan (DR-FR-03..06)
            </span>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              {/* Kategori */}
              <div>
                <label className="block text-[11px] font-medium text-midnight-ink/60 mb-1">
                  Kategori
                </label>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full rounded-xl border border-deep-burgundy/15 bg-white px-3 py-1.5 font-sans text-xs text-midnight-ink focus:border-dusty-rose focus:outline-none"
                >
                  <option value="all">Semua Kategori</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              {/* Mood */}
              <div>
                <label className="block text-[11px] font-medium text-midnight-ink/60 mb-1">
                  Suasana Hati (Mood)
                </label>
                <select
                  value={selectedMood}
                  onChange={(e) => setSelectedMood(e.target.value)}
                  className="w-full rounded-xl border border-deep-burgundy/15 bg-white px-3 py-1.5 font-sans text-xs text-midnight-ink focus:border-dusty-rose focus:outline-none capitalize"
                >
                  <option value="all">Semua Mood</option>
                  {MOODS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              {/* Budget */}
              <div>
                <label className="block text-[11px] font-medium text-midnight-ink/60 mb-1">
                  Maks. Budget
                </label>
                <select
                  value={selectedBudget === undefined ? "all" : String(selectedBudget)}
                  onChange={(e) =>
                    setSelectedBudget(e.target.value === "all" ? undefined : Number(e.target.value))
                  }
                  className="w-full rounded-xl border border-deep-burgundy/15 bg-white px-3 py-1.5 font-sans text-xs text-midnight-ink focus:border-dusty-rose focus:outline-none"
                >
                  <option value="all">Semua Budget</option>
                  <option value="0">Gratis (Rp 0)</option>
                  <option value="50000">&lt; Rp 50.000</option>
                  <option value="150000">&lt; Rp 150.000</option>
                  <option value="300000">&lt; Rp 300.000</option>
                </select>
              </div>

              {/* Lingkungan */}
              <div>
                <label className="block text-[11px] font-medium text-midnight-ink/60 mb-1">
                  Tempat
                </label>
                <select
                  value={selectedEnv}
                  onChange={(e) => setSelectedEnv(e.target.value as "all" | "indoor" | "outdoor")}
                  className="w-full rounded-xl border border-deep-burgundy/15 bg-white px-3 py-1.5 font-sans text-xs text-midnight-ink focus:border-dusty-rose focus:outline-none"
                >
                  <option value="all">Indoor & Outdoor</option>
                  <option value="indoor">Indoor (Rumahan/Dalam)</option>
                  <option value="outdoor">Outdoor (Luar Ruangan)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Random Idea Result Card */}
          {currentIdea ? (
            <DateIdeaCard
              idea={currentIdea}
              isWishlisted={isCurrentWishlisted}
              onToggleWishlist={() => handleToggleWishlist(currentIdea.id)}
              onReroll={handleRoll}
              onComplete={() => handleCompleteDate(currentIdea)}
              isCompleting={completingId === currentIdea.id}
            />
          ) : (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-deep-burgundy/20 bg-white/60 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blush-pink/60 text-dusty-rose mb-3">
                <Icon name="dice" size={24} />
              </span>
              <h3 className="font-serif text-xl font-semibold text-deep-burgundy">
                Tidak ada ide kencan yang cocok
              </h3>
              <p className="mt-1 font-sans text-xs text-midnight-ink/60 max-w-sm">
                Coba longgarkan kriteria filter budget atau mood untuk melihat ide lainnya.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory("all");
                  setSelectedMood("all");
                  setSelectedBudget(undefined);
                  setSelectedEnv("all");
                }}
                className="mt-4 rounded-full bg-deep-burgundy px-5 py-2 font-sans text-xs font-semibold text-cosmic-cream"
              >
                Reset Filter
              </button>
            </div>
          )}
        </section>
      ) : null}

      {/* Main Tab 2: Wishlist (US-DR-02) */}
      {activeTab === "wishlist" ? (
        <section className="flex flex-col gap-4">
          <h2 className="font-serif text-2xl font-semibold text-deep-burgundy">
            Wishlist Ide Kencan ({wishlist.length})
          </h2>

          {wishlist.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-deep-burgundy/20 bg-white/50 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-dusty-rose/10 text-dusty-rose mb-3">
                <Icon name="heart" size={24} />
              </span>
              <p className="font-sans text-sm text-midnight-ink/70 font-medium">
                Belum ada ide yang disimpan ke Wishlist.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("randomizer")}
                className="mt-3 rounded-full bg-dusty-rose px-5 py-2 font-sans text-xs font-semibold text-cosmic-cream"
              >
                Cari Ide Sekarang
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {wishlist.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-deep-burgundy/10 bg-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-dusty-rose/15 px-2.5 py-0.5 font-sans text-[11px] font-semibold text-dusty-rose">
                        {item.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleWishlist(item.id)}
                        className="text-xs text-rose-600 hover:underline"
                      >
                        Hapus dari wishlist
                      </button>
                    </div>
                    <h3 className="mt-2 font-serif text-lg font-bold text-deep-burgundy">
                      {item.title}
                    </h3>
                    <p className="mt-1 font-sans text-xs text-midnight-ink/75 line-clamp-2">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-deep-burgundy/5 pt-3">
                    <span className="font-sans text-[11px] text-midnight-ink/50">
                      ~{item.duration_hours} Jam • {item.environment}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCompleteDate(item)}
                      disabled={completingId !== null}
                      className="rounded-full bg-deep-burgundy px-3.5 py-1.5 font-sans text-xs font-medium text-cosmic-cream hover:bg-dusty-rose disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {completingId === item.id ? "Menyimpan…" : "Tandai Selesai"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {/* Main Tab 3: History (US-DR-03, US-DR-04) */}
      {activeTab === "history" ? (
        <section className="flex flex-col gap-4">
          <h2 className="font-serif text-2xl font-semibold text-deep-burgundy">
            Riwayat Kencan ({history.length})
          </h2>

          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-deep-burgundy/20 bg-white/50 py-16 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-cosmic-cream text-deep-burgundy mb-3">
                <Icon name="clock" size={24} />
              </span>
              <p className="font-sans text-sm text-midnight-ink/70 font-medium">
                Belum ada kencan yang diselesaikan.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("randomizer")}
                className="mt-3 rounded-full bg-deep-burgundy px-5 py-2 font-sans text-xs font-semibold text-cosmic-cream"
              >
                Mulai Kencan Hari Ini
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between rounded-2xl border border-deep-burgundy/10 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-serif font-bold text-deep-burgundy text-sm">
                        {h.title}
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 uppercase">
                        {h.status}
                      </span>
                    </div>
                    <p className="font-sans text-xs text-midnight-ink/50 mt-0.5">
                      Selesai: {h.completedDate || formatRelativeDate(h.createdAt)}
                    </p>
                  </div>
                  {h.memoryId ? (
                    <span className="rounded-full bg-blush-pink/40 px-2.5 py-1 text-[11px] font-medium text-dusty-rose">
                      Tercatat di Peta ✓
                    </span>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
