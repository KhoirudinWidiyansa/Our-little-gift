import {
  AuthError,
  getSupabaseClient,
  getSessionSnapshot,
  mapInvitationRow,
  mapMembershipRow,
  refreshSession,
} from "@/services/auth";
import type { Invitation, Membership } from "@/types";

// Fase 3: undangan privat disimpan di PostgreSQL (tabel invitations).
// Kode dibuat otomatis oleh default kolom (generate_invitation_code).
// Aturan tetap: satu undangan aktif per relationship, sekali pakai,
// dan ditolak setelah relationship terisi dua anggota (ACC-FR-03, BR-02).

const MAX_MEMBERS = 2;

/** Undangan aktif sebuah relationship (hanya anggota yang boleh melihat). */
export async function getActiveInvitation(
  relationshipId: string,
): Promise<Invitation | null> {
  const supabase = getSupabaseClient();
  const { data } = await supabase
    .from("invitations")
    .select("*")
    .eq("relationship_id", relationshipId)
    .eq("status", "active")
    .maybeSingle();
  return data ? mapInvitationRow(data) : null;
}

/**
 * Buat undangan privat. Idempoten: bila sudah ada undangan aktif,
 * undangan yang sama dikembalikan. Ditolak saat relationship penuh.
 */
export async function createInvitation(
  relationshipId: string,
): Promise<Invitation> {
  const supabase = getSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new AuthError("Masuk dulu untuk membuat undangan.");
  }

  const membership = getSessionSnapshot()?.membership ?? null;
  if (!membership || membership.relationshipId !== relationshipId) {
    throw new AuthError(
      "Kamu tidak memiliki akses ke ruang hubungan ini.",
    );
  }

  const { count } = await supabase
    .from("memberships")
    .select("id", { count: "exact", head: true })
    .eq("relationship_id", relationshipId);
  if ((count ?? 0) >= MAX_MEMBERS) {
    throw new AuthError("Ruang hubungan sudah terisi dua orang.");
  }

  const existing = await getActiveInvitation(relationshipId);
  if (existing) return existing;

  const { data, error } = await supabase
    .from("invitations")
    .insert({ relationship_id: relationshipId, created_by: user.id })
    .select("*")
    .single();

  if (error || !data) {
    throw new AuthError("Tidak dapat membuat undangan saat ini.");
  }
  return mapInvitationRow(data);
}

/**
 * Terima undangan berdasarkan kode — dijalankan via RPC Postgres
 * `accept_invitation` (migrasi 005) agar klaim undangan + keanggotaan
 * terjadi atomik di server, tanpa jebakan return=representation.
 */
export async function acceptInvitation(
  codeInput: string,
): Promise<{ membership: Membership }> {
  const supabase = getSupabaseClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new AuthError("Masuk dulu untuk menerima undangan.");
  }

  const { data: relationshipId, error } = await supabase.rpc(
    "accept_invitation",
    { p_code: codeInput },
  );

  if (error || !relationshipId) {
    // RPC melempar pesan domain yang ramah (005) — pakai apa adanya.
    const message = error?.message ?? "Undangan sudah tidak dapat dipakai.";
    if (
      message.includes("Kode undangan") ||
      message.includes("Undangan sudah") ||
      message.includes("sudah menjadi anggota") ||
      message.includes("sudah terisi dua orang") ||
      message.includes("Masuk dulu")
    ) {
      throw new AuthError(message);
    }
    throw new AuthError("Tidak dapat menerima undangan saat ini.");
  }

  await refreshSession();

  // Ambil membership yang baru dibuat untuk dikembalikan.
  const { data: membershipRow } = await supabase
    .from("memberships")
    .select("*")
    .eq("user_id", user.id)
    .eq("relationship_id", relationshipId)
    .single();

  if (!membershipRow) {
    throw new AuthError("Undangan diterima, tetapi keanggotaan gagal dimuat.");
  }

  return { membership: mapMembershipRow(membershipRow) };
}
