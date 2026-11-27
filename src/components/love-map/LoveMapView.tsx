"use client";

import { useEffect, useState, useMemo } from "react";
import type { Memory, MemoryCategory, Message, Reflection } from "@/types";
import { useAuth } from "@/contexts/AuthContext";
import { Icon } from "@/components/ui/Icon";
import { FourPointStar } from "@/components/home/SectionHeading";
import { MemoryFormModal } from "@/components/love-map/MemoryFormModal";
import { LeafletMap, type MapPoint } from "@/components/love-map/LeafletMap";
import { listMemories, createMemory, updateMemory, deleteMemory } from "@/services/memories";
import { listMessages } from "@/services/messages";
import { getReflections } from "@/services/reflections";
import { formatDateID, formatRelativeDate } from "@/lib/date";
import { useEscapeClose } from "@/lib/use-escape-close";
import {
  formatCoordinates,
  journeyDistanceKm,
  memoryHasCoordinates,
} from "@/lib/geo";

const CATEGORY_NAMES: Record<MemoryCategory, string> = {
  travel: "Jalan-Jalan",
  food: "Kuliner",
  everyday: "Hari Biasa",
  milestone: "Momen Penting",
  other: "Lainnya",
};

interface UnifiedTimelineItem {
  id: string;
  type: "memory" | "message" | "reflection";
  date: string;
  title: string;
  description: string;
  badge: string;
  authorName?: string;
  locationName?: string;
  originalMemory?: Memory;
}

export function LoveMapView() {
  const { session } = useAuth();
  const relationshipId = session?.relationship?.id || "rel_1";
  const userId = session?.user.id || "user_a";

  const [memories, setMemories] = useState<Memory[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [reflections, setReflections] = useState<Reflection[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"map" | "timeline">("map");
  const [timelineFilter, setTimelineFilter] = useState<
    "all" | "memory" | "message" | "reflection"
  >("all");

  // Filter & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");

  // Modal states
  const [selectedMemory, setSelectedMemory] = useState<Memory | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<Memory | null>(null);
  const [deletingMemory, setDeletingMemory] = useState<Memory | null>(null);

  // Dialog peta & detail bisa ditutup dengan Escape (aksesibilitas keyboard).
  useEscapeClose(selectedMemory !== null, () => setSelectedMemory(null));
  useEscapeClose(deletingMemory !== null, () => setDeletingMemory(null));

  async function loadData() {
    try {
      const [memData, msgData, refData] = await Promise.all([
        listMemories(relationshipId),
        listMessages(relationshipId),
        Promise.resolve(getReflections(relationshipId, userId)),
      ]);
      setMemories(memData);
      setMessages(msgData);
      setReflections(refData);
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [relationshipId]);

  const filteredMemories = useMemo(() => {
    return memories.filter((m) => {
      const matchCategory =
        selectedCategory === "all" || m.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        (m.location?.locationName || "").toLowerCase().includes(q);
      return matchCategory && matchQuery;
    });
  }, [memories, selectedCategory, searchQuery]);

  // Titik peta: hanya kenangan yang punya koordinat valid.
  const mapMemories = useMemo(
    () => filteredMemories.filter(memoryHasCoordinates),
    [filteredMemories],
  );

  const mapPoints = useMemo<MapPoint[]>(() =>
    mapMemories.map((memory, index) => ({
      id: memory.id,
      latitude: memory.location!.latitude as number,
      longitude: memory.location!.longitude as number,
      label: memory.title,
      subtitle: `${memory.location?.locationName ?? "Tanpa nama tempat"} · ${formatDateID(new Date(memory.memoryDate))}`,
      badge: String(index + 1),
    })),
    [mapMemories],
  );

  const untaggedMemories = useMemo(
    () => filteredMemories.filter((memory) => !memoryHasCoordinates(memory)),
    [filteredMemories],
  );

  const memoriesWithoutPoint = untaggedMemories.length;

  // Total jarak jelajah dihitung dari seluruh kenangan berkoordinat.
  const journeyKm = useMemo(() => {
    const located = memories.filter(memoryHasCoordinates);
    return journeyDistanceKm(
      located.map((memory) => ({
        date: memory.memoryDate,
        latitude: memory.location!.latitude as number,
        longitude: memory.location!.longitude as number,
      })),
    );
  }, [memories]);

  // Unified timeline items (INT-FR-06)
  const unifiedTimelineItems = useMemo<UnifiedTimelineItem[]>(() => {
    const list: UnifiedTimelineItem[] = [];

    // Memories
    if (timelineFilter === "all" || timelineFilter === "memory") {
      filteredMemories.forEach((m) => {
        list.push({
          id: `mem_${m.id}`,
          type: "memory",
          date: m.memoryDate,
          title: m.title,
          description: m.description,
          badge: CATEGORY_NAMES[m.category],
          locationName: m.location?.locationName,
          originalMemory: m,
        });
      });
    }

    // Messages
    if (timelineFilter === "all" || timelineFilter === "message") {
      messages.forEach((msg) => {
        list.push({
          id: `msg_${msg.id}`,
          type: "message",
          date: msg.createdAt,
          title: msg.title,
          description: msg.content,
          badge: `Pesan: ${msg.category}`,
          authorName: msg.senderId === userId ? "Aku" : "Pasangan",
        });
      });
    }

    // Reflections
    if (timelineFilter === "all" || timelineFilter === "reflection") {
      reflections.forEach((ref) => {
        list.push({
          id: `ref_${ref.id}`,
          type: "reflection",
          date: ref.createdAt,
          title: ref.question,
          description: ref.answer,
          badge: `Refleksi: ${ref.period}`,
          authorName: ref.authorName || "Pasangan",
        });
      });
    }

    // Sort descending by date
    return list.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );
  }, [filteredMemories, messages, reflections, timelineFilter, userId]);

  async function handleFormSubmit(data: {
    title: string;
    description: string;
    memoryDate: string;
    category: MemoryCategory;
    locationName?: string;
    address?: string;
    latitude?: number | null;
    longitude?: number | null;
    photoFiles?: File[];
    keepPhotoPaths?: string[];
  }) {
    if (editingMemory) {
      const updated = await updateMemory(editingMemory.id, {
        ...data,
        relationshipId,
        createdBy: userId,
      });
      setMemories((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m)),
      );
    } else {
      const created = await createMemory({
        relationshipId,
        title: data.title,
        description: data.description,
        memoryDate: data.memoryDate,
        category: data.category,
        createdBy: userId,
        locationName: data.locationName,
        address: data.address,
        latitude: data.latitude,
        longitude: data.longitude,
        photoFiles: data.photoFiles,
      });
      setMemories((prev) => [created, ...prev]);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingMemory) return;
    try {
      await deleteMemory(deletingMemory.id);
      setMemories((prev) => prev.filter((m) => m.id !== deletingMemory.id));
      if (selectedMemory?.id === deletingMemory.id) {
        setSelectedMemory(null);
      }
    } catch {
      // Ignore
    } finally {
      setDeletingMemory(null);
    }
  }

  return (
    <div className="flex flex-col gap-8 pb-16">
      {/* Top Banner Header */}
      <section className="relative overflow-hidden rounded-3xl border border-deep-burgundy/10 bg-gradient-to-br from-white via-cosmic-cream/60 to-blush-pink/30 p-6 sm:p-10 shadow-sm">
        <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-dusty-rose/30 bg-cosmic-cream/80 px-3 py-1 font-sans text-xs uppercase tracking-widest text-deep-burgundy">
              <FourPointStar className="text-dusty-rose" size={12} />
              <span>Peta &amp; Linimasa Hubungan</span>
            </div>
            <h1 className="mt-2 font-serif text-3xl font-bold tracking-tight text-deep-burgundy sm:text-4xl">
              Love Map
            </h1>
            <p className="max-w-xl font-sans text-sm text-midnight-ink/70 leading-relaxed">
              Jejak langkah perjalanan dan tempat-tempat yang pernah menjadi saksi cerita cinta kalian berdua.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* View Mode Toggle */}
            <div className="flex rounded-full border border-deep-burgundy/15 bg-white p-1 shadow-sm">
              <button
                type="button"
                onClick={() => setViewMode("map")}
                className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 font-sans text-xs font-medium transition ${
                  viewMode === "map"
                    ? "bg-deep-burgundy text-cosmic-cream shadow-sm"
                    : "text-midnight-ink/70 hover:text-deep-burgundy"
                }`}
              >
                <Icon name="map" size={13} />
                <span>Peta</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("timeline")}
                className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 font-sans text-xs font-medium transition ${
                  viewMode === "timeline"
                    ? "bg-deep-burgundy text-cosmic-cream shadow-sm"
                    : "text-midnight-ink/70 hover:text-deep-burgundy"
                }`}
              >
                <Icon name="clock" size={13} />
                <span>Linimasa</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setEditingMemory(null);
                setIsFormOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-full bg-deep-burgundy px-5 py-2.5 font-sans text-sm font-semibold text-cosmic-cream shadow transition hover:bg-dusty-rose active:scale-95"
            >
              <Icon name="plus" size={15} />
              <span>Tambah Kenangan</span>
            </button>
          </div>
        </div>
      </section>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Icon
            name="search"
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-midnight-ink/40"
          />
          <input
            type="text"
            placeholder="Cari kenangan atau lokasi..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-full border border-deep-burgundy/15 bg-white py-2 pl-10 pr-4 font-sans text-xs text-midnight-ink placeholder:text-midnight-ink/40 focus:border-dusty-rose focus:outline-none"
          />
        </div>

        {/* Category Pills (Map mode) */}
        {viewMode === "map" ? (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              className={`rounded-full px-3 py-1 font-sans text-xs font-medium transition shrink-0 ${
                selectedCategory === "all"
                  ? "bg-dusty-rose text-cosmic-cream"
                  : "bg-white/80 text-deep-burgundy hover:bg-blush-pink/40"
              }`}
            >
              Semua
            </button>
            {Object.entries(CATEGORY_NAMES).map(([key, name]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedCategory(key)}
                className={`rounded-full px-3 py-1 font-sans text-xs font-medium transition shrink-0 ${
                  selectedCategory === key
                    ? "bg-dusty-rose text-cosmic-cream"
                    : "bg-white/80 text-deep-burgundy hover:bg-blush-pink/40"
                }`}
              >
                {name}
              </button>
            ))}
          </div>
        ) : (
          /* Sub-filter for Unified Timeline (INT-FR-06) */
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setTimelineFilter("all")}
              className={`rounded-full px-3 py-1 font-sans text-xs font-medium transition shrink-0 ${
                timelineFilter === "all"
                  ? "bg-dusty-rose text-cosmic-cream"
                  : "bg-white/80 text-deep-burgundy hover:bg-blush-pink/40"
              }`}
            >
              Semua Jejak ({unifiedTimelineItems.length})
            </button>
            <button
              type="button"
              onClick={() => setTimelineFilter("memory")}
              className={`rounded-full px-3 py-1 font-sans text-xs font-medium transition shrink-0 ${
                timelineFilter === "memory"
                  ? "bg-dusty-rose text-cosmic-cream"
                  : "bg-white/80 text-deep-burgundy hover:bg-blush-pink/40"
              }`}
            >
              Kenangan ({memories.length})
            </button>
            <button
              type="button"
              onClick={() => setTimelineFilter("message")}
              className={`rounded-full px-3 py-1 font-sans text-xs font-medium transition shrink-0 ${
                timelineFilter === "message"
                  ? "bg-dusty-rose text-cosmic-cream"
                  : "bg-white/80 text-deep-burgundy hover:bg-blush-pink/40"
              }`}
            >
              Pesan ({messages.length})
            </button>
            <button
              type="button"
              onClick={() => setTimelineFilter("reflection")}
              className={`rounded-full px-3 py-1 font-sans text-xs font-medium transition shrink-0 ${
                timelineFilter === "reflection"
                  ? "bg-dusty-rose text-cosmic-cream"
                  : "bg-white/80 text-deep-burgundy hover:bg-blush-pink/40"
              }`}
            >
              Refleksi ({reflections.length})
            </button>
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="flex h-64 items-center justify-center rounded-3xl border border-deep-burgundy/10 bg-white/40">
          <p className="font-sans text-sm text-midnight-ink/60">
            Memuat kenangan Love Map…
          </p>
        </div>
      ) : viewMode === "map" ? (
        /* Peta nyata: titik lokasi kenangan (US-LM-01, US-LM-02, US-LM-04) */
        <section className="flex flex-col gap-4">
          {mapMemories.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-deep-burgundy/20 bg-white/50 px-6 py-14 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-blush-pink/60 text-dusty-rose">
                <Icon name="location" size={26} />
              </span>
              <h3 className="mt-4 font-serif text-xl font-semibold text-deep-burgundy">
                {memories.length === 0
                  ? "Belum ada tempat yang ditandai"
                  : "Kenangan belum punya titik lokasi"}
              </h3>
              <p className="mt-1 max-w-md font-sans text-sm leading-relaxed text-midnight-ink/65">
                {memories.length === 0
                  ? "Simpan kenangan pertama kalian beserta lokasinya, nanti peta ini otomatis menunjukkan tempat yang pernah kalian kunjungi."
                  : `${memories.length} kenangan tersimpan tanpa koordinat, jadi belum bisa muncul di peta. Sunting kenangannya lalu tandai lokasi lewat peta atau GPS.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  setEditingMemory(null);
                  setIsFormOpen(true);
                }}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-deep-burgundy px-5 py-2.5 font-sans text-sm font-semibold text-cosmic-cream shadow transition hover:bg-dusty-rose"
              >
                <Icon name="plus" size={15} />
                Tambah Kenangan
              </button>
            </div>
          ) : (
            <>
              <LeafletMap
                ariaLabel="Peta tempat yang pernah kalian kunjungi"
                points={mapPoints}
                onSelect={(id) => {
                  const target = mapMemories.find((m) => m.id === id);
                  if (target) setSelectedMemory(target);
                }}
                className="h-[420px] sm:h-[520px]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 font-sans text-xs text-midnight-ink/60">
                <span>
                  {mapPoints.length} titik lokasi
                  {memoriesWithoutPoint > 0
                    ? ` · ${memoriesWithoutPoint} kenangan tanpa koordinat`
                    : ""}
                </span>
                <span>
                  {journeyKm > 0
                    ? `~${journeyKm.toFixed(1)} km total jelajah`
                    : "Jelajah pertama tercatat di peta ini"}
                </span>
              </div>

              <p className="font-sans text-[11px] leading-relaxed text-midnight-ink/50">
                Peta dibuka di lokasi kamu sekarang. Tekan “Lihat semua titik”
                kalau ingin melihat seluruh kenangan sekaligus.
              </p>

              {/* Daftar tempat: jalur akses keyboard dari isi peta. */}
              <div className="rounded-3xl border border-deep-burgundy/10 bg-white/70 p-4 sm:p-5">
                <h3 className="font-serif text-base font-semibold text-deep-burgundy">
                  Tempat yang Pernah Dikunjungi
                </h3>
                <ul className="mt-3 flex flex-col divide-y divide-deep-burgundy/10">
                  {mapMemories.map((memory, index) => (
                    <li key={memory.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedMemory(memory)}
                        className="flex w-full items-start gap-3 py-2.5 text-left transition hover:text-dusty-rose"
                      >
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-deep-burgundy font-serif text-[11px] font-bold text-cosmic-cream">
                          {index + 1}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-sans text-sm font-semibold text-deep-burgundy">
                            {memory.location?.locationName ?? memory.title}
                          </span>
                          <span className="font-sans text-[11px] text-midnight-ink/60">
                            {memory.title} · {formatDateID(new Date(memory.memoryDate))}
                          </span>
                          <span className="font-sans text-[11px] text-midnight-ink/45">
                            {formatCoordinates(
                              memory.location!.latitude as number,
                              memory.location!.longitude as number,
                            )}
                          </span>
                        </span>
                        <Icon
                          name="arrow-right"
                          size={14}
                          className="mt-1 shrink-0 text-dusty-rose"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {untaggedMemories.length > 0 ? (
            <div className="rounded-3xl border border-dashed border-deep-burgundy/20 bg-white/60 p-4 sm:p-5">
              <h3 className="font-serif text-base font-semibold text-deep-burgundy">
                Kenangan Belum Bertitik
              </h3>
              <p className="mt-1 font-sans text-xs leading-relaxed text-midnight-ink/60">
                Kenangan ini belum punya koordinat, jadi belum muncul di peta.
                Buka detailnya, pilih Edit, lalu tandai titik lokasinya lewat
                peta atau GPS.
              </p>
              <ul className="mt-3 flex flex-col divide-y divide-deep-burgundy/10">
                {untaggedMemories.map((memory) => (
                  <li key={memory.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedMemory(memory)}
                      className="flex w-full items-start gap-3 py-2.5 text-left transition hover:text-dusty-rose"
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-cosmic-cream font-serif text-[11px] font-bold text-deep-burgundy">
                        ?
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-sans text-sm font-semibold text-deep-burgundy">
                          {memory.location?.locationName ?? memory.title}
                        </span>
                        <span className="font-sans text-[11px] text-midnight-ink/60">
                          {memory.title} · {formatDateID(new Date(memory.memoryDate))}
                        </span>
                      </span>
                      <span className="mt-1 shrink-0 font-sans text-[11px] text-dusty-rose">
                        Atur titik
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : (
        /* Unified Timeline View (INT-FR-06 & US-LM-05) */
        <section className="flex flex-col gap-4">
          <div className="relative border-l-2 border-dusty-rose/30 ml-4 sm:ml-6 flex flex-col gap-6 pl-6 sm:pl-8">
            {unifiedTimelineItems.map((item) => (
              <div key={item.id} className="relative group">
                {/* Dot marker on timeline */}
                <span
                  className={`absolute -left-[31px] sm:-left-[39px] top-1.5 h-4 w-4 rounded-full border-2 border-white shadow-sm transition-transform group-hover:scale-125 ${
                    item.type === "memory"
                      ? "bg-dusty-rose"
                      : item.type === "message"
                        ? "bg-amber-500"
                        : "bg-emerald-600"
                  }`}
                />

                <div
                  onClick={() => {
                    if (item.originalMemory) {
                      setSelectedMemory(item.originalMemory);
                    }
                  }}
                  className={`flex flex-col rounded-2xl border border-deep-burgundy/10 bg-white p-5 shadow-sm transition hover:border-dusty-rose/50 hover:shadow-md ${
                    item.originalMemory ? "cursor-pointer" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-xs font-semibold text-dusty-rose">
                      {formatDateID(new Date(item.date))}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-sans text-[10px] font-medium ${
                        item.type === "memory"
                          ? "bg-cosmic-cream text-deep-burgundy"
                          : item.type === "message"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {item.badge}
                    </span>
                  </div>

                  <h3 className="mt-1 font-serif text-xl font-semibold text-deep-burgundy">
                    {item.title}
                  </h3>

                  {item.locationName ? (
                    <p className="mt-1 flex items-center gap-1 font-sans text-xs text-midnight-ink/60">
                      <Icon name="location" size={12} />
                      {item.locationName}
                    </p>
                  ) : null}

                  {item.authorName ? (
                    <p className="mt-1 font-sans text-xs text-midnight-ink/50">
                      Oleh: {item.authorName}
                    </p>
                  ) : null}

                  <p className="mt-2 font-sans text-sm text-midnight-ink/75 line-clamp-3">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Memory Detail Modal (US-LM-04, US-LM-06) */}
      {selectedMemory ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-ink/60 p-4 backdrop-blur-sm"
          onClick={() => setSelectedMemory(null)}
        >
          <div
            className="relative flex w-full max-w-lg max-h-[85vh] flex-col overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-deep-burgundy/10 pb-4">
              <div>
                <span className="font-hand text-base text-dusty-rose">
                  {CATEGORY_NAMES[selectedMemory.category]} • {formatDateID(new Date(selectedMemory.memoryDate))}
                </span>
                <h2 className="mt-0.5 font-serif text-2xl font-bold text-deep-burgundy">
                  {selectedMemory.title}
                </h2>
                {selectedMemory.location?.locationName ? (
                  <p className="mt-1 flex items-center gap-1 font-sans text-xs text-dusty-rose">
                    <Icon name="location" size={13} />
                    {selectedMemory.location.locationName}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setSelectedMemory(null)}
                className="rounded-full p-2 text-midnight-ink/50 hover:bg-blush-pink/40"
              >
                <Icon name="x" size={18} />
              </button>
            </div>

            {/* Photos */}
            {selectedMemory.photos.length > 0 ? (
              <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
                {selectedMemory.photos.map((p) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={p.id}
                    src={p.storageUrl}
                    alt={selectedMemory.title}
                    className="h-44 w-auto rounded-xl object-cover shadow-sm"
                  />
                ))}
              </div>
            ) : null}

            {/* Description */}
            <p className="mt-4 whitespace-pre-wrap font-sans text-sm leading-relaxed text-midnight-ink/80">
              {selectedMemory.description}
            </p>

            {/* Footer action */}
            <div className="mt-6 flex items-center justify-between border-t border-deep-burgundy/10 pt-4">
              <span className="font-sans text-xs text-midnight-ink/40">
                Ditambahkan {formatRelativeDate(selectedMemory.createdAt)}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const m = selectedMemory;
                    setSelectedMemory(null);
                    setEditingMemory(m);
                    setIsFormOpen(true);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-deep-burgundy/15 px-3 py-1 font-sans text-xs text-deep-burgundy hover:bg-blush-pink/40"
                >
                  <Icon name="edit" size={13} />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const m = selectedMemory;
                    setSelectedMemory(null);
                    setDeletingMemory(m);
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-3 py-1 font-sans text-xs text-rose-700 hover:bg-rose-50"
                >
                  <Icon name="trash" size={13} />
                  Hapus
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Form Modal */}
      <MemoryFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingMemory(null);
        }}
        onSubmit={handleFormSubmit}
        editingMemory={editingMemory}
      />

      {/* Delete Confirm Modal */}
      {deletingMemory ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-ink/60 p-4 backdrop-blur-sm"
        >
          <div className="flex max-w-sm flex-col gap-4 rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="font-serif text-lg font-semibold text-deep-burgundy">
              Hapus Kenangan Ini?
            </h3>
            <p className="font-sans text-sm text-midnight-ink/70 leading-relaxed">
              Kenangan &ldquo;{deletingMemory.title}&rdquo; beserta titik lokasinya akan dihapus dari Love Map kalian.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeletingMemory(null)}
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
