import { mockMemberships, mockUsers } from "@/mocks/data";
import type { Membership, User } from "@/types";

/**
 * Penyimpanan keanggotaan Fase 1 (mock, localStorage).
 * Baseline dari mock + anggota yang bergabung lewat undangan saat runtime.
 * Diganti query Supabase di Fase 3.
 */
const MEMBERSHIPS_STORAGE_KEY = "olu.memberships.v1";

function readStoredMemberships(): Membership[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(MEMBERSHIPS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Membership[]) : [];
  } catch {
    return [];
  }
}

function writeStoredMemberships(memberships: Membership[]): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MEMBERSHIPS_STORAGE_KEY, JSON.stringify(memberships));
}

/** Semua keanggotaan: mock baseline + yang bergabung saat runtime. */
export function allMemberships(): Membership[] {
  return [...mockMemberships, ...readStoredMemberships()];
}

export function addStoredMembership(membership: Membership): void {
  const stored = readStoredMemberships();
  const next = stored.filter((item) => item.id !== membership.id);
  next.push(membership);
  writeStoredMemberships(next);
}

export function findMembershipForUser(userId: string): Membership | null {
  return allMemberships().find((item) => item.userId === userId) ?? null;
}

/** Daftar pengguna anggota sebuah relationship. */
export function getMembersOfRelationship(relationshipId: string): User[] {
  return allMemberships()
    .filter((item) => item.relationshipId === relationshipId)
    .map((item) => mockUsers.find((user) => user.id === item.userId))
    .filter((user): user is User => Boolean(user));
}
