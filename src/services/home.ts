import { assertRelationshipAccess } from "@/services/access";
import { getSupabaseClient } from "@/services/auth";
import { listMemories } from "@/services/memories";
import { listMessages } from "@/services/messages";
import type { DateIdea, HomeOverview } from "@/types";

// Fase 3: seluruh ringkasan Home dibaca dari Supabase (kenangan, pesan,
// dan ide kencan harian dari tabel date_ideas). Otorisasi tetap dua lapis:
// RLS di DB + assertRelationshipAccess di klien.

interface DateIdeasRow {
  id: string;
  title: string;
  description: string;
  category: DateIdea["category"];
  budget: DateIdea["budget"];
  budget_min: number;
  budget_max: number;
  duration_minutes: number;
  environment: DateIdea["environment"];
  instructions: string;
}

function mapIdeaRow(row: DateIdeasRow): DateIdea {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    budget: row.budget,
    budgetMin: row.budget_min,
    budgetMax: row.budget_max,
    durationMinutes: row.duration_minutes,
    environment: row.environment,
    instructions: row.instructions,
    status: "active",
  };
}

/** Ide kencan acak dari katalog DB; null bila katalog kosong/gagal. */
async function pickDateIdeaOfTheDay(): Promise<DateIdea | null> {
  const { data } = await getSupabaseClient()
    .from("date_ideas")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(25);
  const rows = (data as DateIdeasRow[] | null) ?? [];
  if (!rows.length) return null;
  return mapIdeaRow(rows[Math.floor(Math.random() * rows.length)]);
}

/**
 * Ringkasan Home, terbatas pada relationship milik sesi (US-ACC-03).
 * Kegagalan bagian non-kritis (mis. katalog) tidak mematikan Home.
 */
export async function getHomeOverview(
  relationshipId: string,
): Promise<HomeOverview> {
  // Menegakkan akses: ID relationship lain berasal dari pihak lain → ditolak.
  assertRelationshipAccess(relationshipId);

  const [memories, messages, dateIdeaOfTheDay] = await Promise.all([
    listMemories(relationshipId).catch(() => []),
    listMessages(relationshipId).catch(() => []),
    pickDateIdeaOfTheDay().catch(() => null),
  ]);

  return {
    latestMemory: memories[0] ?? null,
    latestMessage: messages[0] ?? null,
    dateIdeaOfTheDay,
    memoryCount: memories.length,
    messageCount: messages.length,
  };
}
