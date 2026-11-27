import { getSessionSnapshot } from "@/services/auth";

/** Error otorisasi: pemanggil bukan anggota relationship yang diminta. */
export class AccessDeniedError extends Error {
  constructor(message = "Kamu tidak memiliki akses ke ruang hubungan ini.") {
    super(message);
    this.name = "AccessDeniedError";
  }
}

/**
 * Otorisasi sisi klien (mock ACC-FR-04 / US-ACC-03): service hanya melayani
 * relationship tempat sesi saat ini menjadi anggota. Permintaan dengan ID
 * relationship milik pihak lain — termasuk hasil manipulasi ID — ditolak.
 * Fase 3: digantikan validasi backend + RLS yang sesungguhnya.
 */
export function assertRelationshipAccess(relationshipId: string): string {
  const session = getSessionSnapshot();
  const membership = session?.membership ?? null;

  if (
    !session ||
    !membership ||
    membership.relationshipId !== relationshipId
  ) {
    throw new AccessDeniedError();
  }

  return session.user.id;
}
