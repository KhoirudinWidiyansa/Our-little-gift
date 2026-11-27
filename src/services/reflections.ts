import { assertRelationshipAccess } from "./access";
import { getSupabaseClient } from "@/services/auth";
import type { ISODateString, Reflection } from "@/types";

export const REFLECTION_QUESTIONS = [
  "Momen paling berkesan bersamamu belakangan ini?",
  "Hal apa yang paling membuatmu bahagia saat bersamaku?",
  "Apa satu hal yang paling kamu hargai dari pasanganmu?",
  "Apa rencana atau harapanmu untuk hubungan kita ke depan?",
  "Sesuatu yang ingin kamu sampaikan tapi belum sempat terucapkan?",
  "Pelajaran terbaik apa yang kita petik bersama tahun ini?",
];

// Fase 3: reflections tersimpan di tabel `reflections`. Privasi
// (REF-FR-08) ditegakkan RLS: refleksi privat hanya terlihat penulisnya.

interface ReflectionsRow {
  id: string;
  relationship_id: string;
  author_id: string;
  period: string;
  question: string;
  answer: string;
  is_private: boolean;
  created_at: string;
  updated_at: string;
  author?: { display_name: string } | null;
}

function mapReflectionRow(row: ReflectionsRow): Reflection {
  return {
    id: row.id,
    relationshipId: row.relationship_id,
    authorId: row.author_id,
    authorName: row.author?.display_name ?? undefined,
    period: row.period,
    question: row.question,
    answer: row.answer,
    isPrivate: row.is_private,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const SELECT_WITH_AUTHOR = "*, author:users(display_name)";

export interface CreateReflectionInput {
  relationshipId: string;
  authorId: string;
  authorName?: string;
  period: string;
  question: string;
  answer: string;
  isPrivate?: boolean;
}

export interface UpdateReflectionInput {
  period?: string;
  question?: string;
  answer?: string;
  isPrivate?: boolean;
}

/** Daftar refleksi yang boleh dilihat viewer (RLS menyaring privat). */
export async function getReflections(
  relationshipId: string,
  viewerId?: string,
): Promise<Reflection[]> {
  assertRelationshipAccess(relationshipId);

  const { data, error } = await getSupabaseClient()
    .from("reflections")
    .select(SELECT_WITH_AUTHOR)
    .eq("relationship_id", relationshipId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error("Gagal memuat refleksi.");
  }

  let list = (data as ReflectionsRow[] | null)?.map(mapReflectionRow) ?? [];
  if (viewerId) {
    list = list.filter((r) => !r.isPrivate || r.authorId === viewerId);
  }
  return list;
}

export async function getReflectionById(
  id: string,
  viewerId?: string,
): Promise<Reflection | null> {
  const { data } = await getSupabaseClient()
    .from("reflections")
    .select(SELECT_WITH_AUTHOR)
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  const reflection = mapReflectionRow(data as ReflectionsRow);
  if (reflection.isPrivate && viewerId && reflection.authorId !== viewerId) {
    return null;
  }
  return reflection;
}

export async function createReflection(
  input: CreateReflectionInput,
): Promise<Reflection> {
  assertRelationshipAccess(input.relationshipId);

  const { data, error } = await getSupabaseClient()
    .from("reflections")
    .insert({
      relationship_id: input.relationshipId,
      author_id: input.authorId,
      period: input.period.trim() || "Umum",
      question: input.question.trim(),
      answer: input.answer.trim(),
      is_private: Boolean(input.isPrivate),
    })
    .select(SELECT_WITH_AUTHOR)
    .single();

  if (error || !data) {
    throw new Error("Gagal menyimpan refleksi.");
  }
  return mapReflectionRow(data as ReflectionsRow);
}

export async function updateReflection(
  id: string,
  input: UpdateReflectionInput,
  requesterId?: string,
): Promise<Reflection> {
  const patch: Partial<ReflectionsRow> = {};
  if (input.period !== undefined) patch.period = input.period.trim() || "Umum";
  if (input.question !== undefined) patch.question = input.question.trim();
  if (input.answer !== undefined) patch.answer = input.answer.trim();
  if (input.isPrivate !== undefined) patch.is_private = input.isPrivate;

  let query = getSupabaseClient()
    .from("reflections")
    .update(patch)
    .eq("id", id);
  // Pembuat saja (REF-FR-07); RLS juga menegakkan.
  if (requesterId) query = query.eq("author_id", requesterId);

  const { data, error } = await query.select(SELECT_WITH_AUTHOR).single();

  if (error || !data) {
    throw new Error("Refleksi tidak ditemukan atau bukan milikmu.");
  }
  return mapReflectionRow(data as ReflectionsRow);
}

export async function deleteReflection(
  id: string,
  requesterId?: string,
): Promise<boolean> {
  let query = getSupabaseClient().from("reflections").delete().eq("id", id);
  if (requesterId) query = query.eq("author_id", requesterId);

  const { data, error } = await query.select("id");
  if (error) return false;
  return (data as { id: string }[] | null)?.length === 1;
}

/** Daftar periode unik dari refleksi yang terlihat oleh viewer. */
export async function getReflectionPeriods(
  relationshipId: string,
  viewerId?: string,
): Promise<string[]> {
  const list = await getReflections(relationshipId, viewerId);
  const periods = new Set<string>();
  list.forEach((r) => {
    if (r.period) periods.add(r.period);
  });
  return Array.from(periods);
}

export type { ISODateString };
