import {
  AuthError,
  getSupabaseClient,
  mapMembershipRow,
  mapRelationshipRow,
  refreshSession,
} from "@/services/auth";
import type { Membership, Relationship } from "@/types";

// Fase 3: pembuatan ruang hubungan oleh anggota pertama (US-ACC-02).
// Baru setelah ruang ada, undangan privat dapat dibuat untuk pasangan.

export interface CreateRelationshipInput {
  name: string;
  /** Tanggal mulai hubungan (YYYY-MM-DD); dasar perhitungan anniversary. */
  startDate: string;
}

export interface CreatedRelationship {
  relationship: Relationship;
  membership: Membership;
}

/**
 * Buat relationship baru dan jadikan pengguna saat ini anggotanya.
 * UUID dibuat di klien dan insert dilakukan tanpa `return=representation`:
 * PostgREST membaca kembali baris hasil insert memakai policy SELECT, dan
 * relationship baru belum terlihat (belum ada membership) — memicu error
 * "new row violates row-level security policy" palsu.
 */
export async function createRelationship(
  input: CreateRelationshipInput,
): Promise<CreatedRelationship> {
  const supabase = getSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new AuthError("Masuk dulu untuk membuat ruang hubungan.");
  }

  const name = input.name.trim();
  if (name.length < 2) {
    throw new AuthError("Nama ruang hubungan minimal 2 karakter.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) {
    throw new AuthError("Tanggal mulai tidak valid.");
  }

  const relationshipId = crypto.randomUUID();

  const { error: relationshipError } = await supabase
    .from("relationships")
    .insert({
      id: relationshipId,
      name,
      start_date: input.startDate,
    });

  if (relationshipError) {
    throw new AuthError("Tidak dapat membuat ruang hubungan. Coba lagi.");
  }

  const { data: membershipRow, error: membershipError } = await supabase
    .from("memberships")
    .insert({
      relationship_id: relationshipId,
      user_id: user.id,
    })
    .select("*")
    .single();

  if (membershipError || !membershipRow) {
    throw new AuthError("Tidak dapat bergabung ke ruang baru. Coba lagi.");
  }

  // Baru sekarang relationship terlihat (is_relationship_member = true).
  const { data: relationshipRow } = await supabase
    .from("relationships")
    .select("*")
    .eq("id", relationshipId)
    .single();

  if (!relationshipRow) {
    throw new AuthError("Ruang hubungan dibuat, tetapi gagal dimuat. Coba lagi.");
  }

  await refreshSession();
  return {
    relationship: mapRelationshipRow(relationshipRow),
    membership: mapMembershipRow(membershipRow),
  };
}
