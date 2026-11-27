import type { Membership, Relationship, User } from "@/types";

// Data mock Fase 1 — dipisah dari komponen agar mudah diganti API asli.
// Nama & tanggal bersifat placeholder sampai pemilik mengisi data sebenarnya.

export const mockUsers: User[] = [
  {
    id: "user_a",
    // Placeholder — ganti dengan nama sebenarnya saat data asli tersedia.
    displayName: "Alya",
    email: "a@littleuniverse.dev",
    createdAt: "2023-02-14T00:00:00.000Z",
    updatedAt: "2023-02-14T00:00:00.000Z",
  },
  {
    id: "user_b",
    displayName: "Rangga",
    email: "b@littleuniverse.dev",
    createdAt: "2023-02-14T00:00:00.000Z",
    updatedAt: "2023-02-14T00:00:00.000Z",
  },
];

export const mockRelationship: Relationship = {
  id: "rel_1",
  name: "Our Little Universe",
  startDate: "2023-02-14",
  anniversaryDate: "2026-02-14",
  status: "active",
  createdAt: "2023-02-14T00:00:00.000Z",
  updatedAt: "2023-02-14T00:00:00.000Z",
};

export const mockMemberships: Membership[] = [
  {
    id: "mem_1",
    relationshipId: mockRelationship.id,
    userId: "user_a",
    role: "member",
    joinedAt: "2023-02-14T00:00:00.000Z",
  },
  // User B belum menjadi anggota: ia bergabung lewat undangan (US-ACC-02).
];

/**
 * Relationship milik pihak lain — hanya untuk menguji penolakan akses
 * lintas relationship (US-ACC-03 / ACC-FR-04). Tidak dipakai UI.
 */
export const mockForeignRelationship: Relationship = {
  id: "rel_foreign",
  name: "Ruang Hubungan Lain",
  startDate: "2024-01-01",
  anniversaryDate: "2027-01-01",
  status: "active",
  createdAt: "2024-01-01T00:00:00.000Z",
  updatedAt: "2024-01-01T00:00:00.000Z",
};
