import { getSupabaseClient, getSessionSnapshot } from "@/services/auth";
import type { ISODateString } from "@/types";

// Fase 3: katalog dimuat dari tabel `date_ideas` (di-cache sekali per load);
// wishlist & riwayat tersimpan di tabel `date_history` (status
// 'wishlist' / 'completed'). UUID ide dari DB dipakai sebagai date_idea_id.

export interface DateIdeaItem {
  id: string;
  title: string;
  description: string;
  category: "Chill" | "Creative" | "Adventure" | "Unexpected";
  mood: string[];
  budget_min: number;
  budget_max: number;
  duration_hours: number;
  environment: "indoor" | "outdoor";
  instructions: string;
  tags: string[];
}

export type DateHistoryStatus = "saved" | "planned" | "completed" | "cancelled";

export interface DateHistoryEntry {
  id: string;
  relationshipId: string;
  dateIdeaId: string;
  title: string;
  category: string;
  status: DateHistoryStatus;
  completedDate?: string;
  memoryId?: string;
  createdBy: string;
  createdAt: ISODateString;
}

interface DateIdeasRow {
  id: string;
  title: string;
  description: string;
  category: "chill" | "creative" | "adventure" | "unexpected";
  budget: "low" | "medium" | "high";
  budget_min: number;
  budget_max: number;
  duration_minutes: number;
  environment: "indoor" | "outdoor" | "either";
  instructions: string;
  mood: string[];
  tags: string[];
}

function capitalizeCategory(
  category: DateIdeasRow["category"],
): DateIdeaItem["category"] {
  return (category.charAt(0).toUpperCase() + category.slice(1)) as DateIdeaItem["category"];
}

function mapIdeaRow(row: DateIdeasRow): DateIdeaItem {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: capitalizeCategory(row.category),
    mood: row.mood ?? [],
    budget_min: row.budget_min,
    budget_max: row.budget_max,
    duration_hours: Math.max(1, Math.round(row.duration_minutes / 60)),
    environment: row.environment === "either" ? "outdoor" : row.environment,
    instructions: row.instructions,
    tags: row.tags ?? [],
  };
}

// --- Katalog (cache modul; dimuat dari DB sekali per halaman) ---

let catalogCache: DateIdeaItem[] | null = null;
let catalogError: unknown = null;

/** Muat seluruh katalog dari DB (hasil di-cache). */
export async function getAllDateIdeas(): Promise<DateIdeaItem[]> {
  if (catalogCache) return catalogCache;
  if (catalogError) throw catalogError;

  const { data, error } = await getSupabaseClient()
    .from("date_ideas")
    .select("*")
    .order("created_at", { ascending: true });

  if (error || !data) {
    catalogError = error ?? new Error("Katalog kencan kosong.");
    throw catalogError;
  }
  catalogCache = (data as DateIdeasRow[]).map(mapIdeaRow);
  return catalogCache;
}

export interface DateFilterCriteria {
  category?: string; // "all" or specific
  mood?: string; // "all" or specific
  maxBudget?: number; // e.g. 50000, 100000, 200000, or undefined
  maxDuration?: number; // e.g. 2, 3, 5 hours
  environment?: "indoor" | "outdoor" | "all";
}

export function filterDateIdeas(
  criteria: DateFilterCriteria,
  ideas: DateIdeaItem[],
): DateIdeaItem[] {
  return ideas.filter((item) => {
    // Kategori
    if (criteria.category && criteria.category !== "all" && item.category !== criteria.category) {
      return false;
    }
    // Mood
    if (criteria.mood && criteria.mood !== "all" && !item.mood.includes(criteria.mood)) {
      return false;
    }
    // Budget (DR-FR-12: cegah hasil tak sesuai filter)
    if (criteria.maxBudget !== undefined && criteria.maxBudget > 0) {
      if (item.budget_min > criteria.maxBudget) return false;
    }
    // Durasi
    if (criteria.maxDuration !== undefined && criteria.maxDuration > 0) {
      if (item.duration_hours > criteria.maxDuration) return false;
    }
    // Environment
    if (criteria.environment && criteria.environment !== "all" && item.environment !== criteria.environment) {
      return false;
    }
    return true;
  });
}

export async function getRandomDateIdea(
  criteria: DateFilterCriteria,
  excludeId?: string,
): Promise<DateIdeaItem | null> {
  const all = await getAllDateIdeas();
  const filtered = filterDateIdeas(criteria, all);
  if (!filtered.length) return null;

  const pool = filtered.filter((i) => i.id !== excludeId);
  const candidates = pool.length > 0 ? pool : filtered;
  const randomIndex = Math.floor(Math.random() * candidates.length);
  return candidates[randomIndex];
}

// --- Wishlist & riwayat (tabel date_history) ---

interface DateHistoryRow {
  id: string;
  relationship_id: string;
  date_idea_id: string | null;
  title: string;
  status: "wishlist" | "completed";
  notes: string | null;
  completed_at: string | null;
  memory_id: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

function mapHistoryRow(row: DateHistoryRow, ideas: DateIdeaItem[]): DateHistoryEntry {
  const idea = row.date_idea_id ? ideas.find((i) => i.id === row.date_idea_id) : undefined;
  return {
    id: row.id,
    relationshipId: row.relationship_id,
    dateIdeaId: row.date_idea_id ?? "",
    title: row.title,
    category: idea?.category ?? "Unknown",
    status: row.status === "wishlist" ? "saved" : "completed",
    completedDate: row.completed_at
      ? row.completed_at.split("T")[0]
      : undefined,
    memoryId: row.memory_id ?? undefined,
    createdBy: row.created_by ?? "",
    createdAt: row.created_at,
  };
}

function requireSessionUser(): string {
  const userId = getSessionSnapshot()?.user.id;
  if (!userId) throw new Error("Masuk dulu untuk mengatur wishlist kencan.");
  return userId;
}

/** Cek wishlist dari DB; gagal muat katalog dianggap tidak ada di wishlist. */
export async function isWishlisted(
  relationshipId: string,
  dateIdeaId: string,
): Promise<boolean> {
  const { data } = await getSupabaseClient()
    .from("date_history")
    .select("id")
    .eq("relationship_id", relationshipId)
    .eq("date_idea_id", dateIdeaId)
    .eq("status", "wishlist")
    .maybeSingle();
  return Boolean(data);
}

/** Tambah/hapus wishlist. Mengembalikan status wishlist terbaru. */
export async function toggleWishlist(
  relationshipId: string,
  dateIdeaId: string,
): Promise<boolean> {
  const userId = requireSessionUser();
  const ideas = await getAllDateIdeas();
  const idea = ideas.find((i) => i.id === dateIdeaId);
  if (!idea) throw new Error("Ide kencan tidak dikenal.");

  const supabase = getSupabaseClient();
  const wishlisted = await isWishlisted(relationshipId, dateIdeaId);

  if (wishlisted) {
    const { error } = await supabase
      .from("date_history")
      .delete()
      .eq("relationship_id", relationshipId)
      .eq("date_idea_id", dateIdeaId)
      .eq("status", "wishlist");
    if (error) throw new Error("Gagal menghapus dari wishlist.");
    return false;
  }

  const { error } = await supabase.from("date_history").insert({
    relationship_id: relationshipId,
    date_idea_id: dateIdeaId,
    title: idea.title,
    status: "wishlist",
    created_by: userId,
  });
  if (error) throw new Error("Gagal menyimpan ke wishlist.");
  return true;
}

/** Daftar ide yang ada di wishlist (dipetakan dari katalog). */
export async function listWishlistIdeas(
  relationshipId: string,
): Promise<DateIdeaItem[]> {
  const [ideas, rows] = await Promise.all([
    getAllDateIdeas(),
    getSupabaseClient()
      .from("date_history")
      .select("*")
      .eq("relationship_id", relationshipId)
      .eq("status", "wishlist"),
  ]);
  const wishlistIds = new Set(
    ((rows.data as DateHistoryRow[] | null) ?? [])
      .map((r) => r.date_idea_id)
      .filter((id): id is string => Boolean(id)),
  );
  return ideas.filter((idea) => wishlistIds.has(idea.id));
}

/** Riwayat kencan yang sudah dituntaskan. */
export async function listDateHistory(
  relationshipId: string,
): Promise<DateHistoryEntry[]> {
  const [ideas, { data, error }] = await Promise.all([
    getAllDateIdeas(),
    getSupabaseClient()
      .from("date_history")
      .select("*")
      .eq("relationship_id", relationshipId)
      .eq("status", "completed")
      .order("completed_at", { ascending: false }),
  ]);
  if (error) throw new Error("Gagal memuat riwayat kencan.");
  return ((data as DateHistoryRow[] | null) ?? []).map((row) =>
    mapHistoryRow(row, ideas),
  );
}

export interface DateCompletionLocation {
  latitude: number;
  longitude: number;
  locationName: string;
  address?: string | null;
}

export async function completeDateAndCreateMemory(params: {
  historyId?: string;
  relationshipId: string;
  dateIdea: DateIdeaItem;
  userId: string;
  notes?: string;
  /** Titik lokasi pengguna saat kencan ditandai selesai. */
  location?: DateCompletionLocation | null;
}): Promise<DateHistoryEntry> {
  const { createMemory } = await import("@/services/memories");
  const today = new Date().toISOString().split("T")[0];
  const supabase = getSupabaseClient();

  // INT-FR-04: Otomatis buat Memory di Love Map saat Date completed!
  const createdMem = await createMemory({
    relationshipId: params.relationshipId,
    title: `Date: ${params.dateIdea.title}`,
    description: params.notes || params.dateIdea.description,
    memoryDate: today,
    category: params.dateIdea.category === "Chill" ? "everyday" : "travel",
    createdBy: params.userId,
    locationName: params.location
      ? params.location.locationName
      : params.dateIdea.environment === "outdoor"
        ? "Outdoor Date"
        : "Rumah",
    latitude: params.location?.latitude ?? null,
    longitude: params.location?.longitude ?? null,
    address: params.location?.address ?? null,
  });

  // Naikkan status wishlist jadi completed bila ada; kalau tidak, buat baru.
  const { data: existingWishlist } = await supabase
    .from("date_history")
    .select("id")
    .eq("relationship_id", params.relationshipId)
    .eq("date_idea_id", params.dateIdea.id)
    .eq("status", "wishlist")
    .maybeSingle();

  if (existingWishlist) {
    const { data, error } = await supabase
      .from("date_history")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
        memory_id: createdMem.id,
      })
      .eq("id", existingWishlist.id)
      .select("*")
      .single();
    if (error || !data) {
      throw new Error("Gagal mencatat riwayat kencan.");
    }
    return mapHistoryRow(data as DateHistoryRow, [params.dateIdea] as DateIdeaItem[]);
  }

  const { data, error } = await supabase
    .from("date_history")
    .insert({
      relationship_id: params.relationshipId,
      date_idea_id: params.dateIdea.id,
      title: params.dateIdea.title,
      status: "completed",
      completed_at: new Date().toISOString(),
      memory_id: createdMem.id,
      created_by: params.userId,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error("Gagal mencatat riwayat kencan.");
  }
  return mapHistoryRow(data as DateHistoryRow, [params.dateIdea] as DateIdeaItem[]);
}
