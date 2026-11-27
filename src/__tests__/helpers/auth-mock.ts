import { vi } from "vitest";
import type { AuthSession, User } from "@/types";

// Sesi tiruan untuk unit test view: AuthProvider & service yang mengimpor
// dari "@/services/auth" memakai modul ini tanpa menyentuh Supabase.

const now = "2026-01-01T00:00:00.000Z";

const user: User = {
  id: "usr_1",
  displayName: "Rangga",
  email: "rangga@test.dev",
  createdAt: now,
  updatedAt: now,
};

const partner: User = {
  id: "user_b",
  displayName: "Alya",
  email: "alya@test.dev",
  createdAt: now,
  updatedAt: now,
};

const session: AuthSession = {
  user,
  partner,
  relationship: {
    id: "rel_1",
    name: "Ruang Uji",
    startDate: "2023-02-14",
    anniversaryDate: "2027-02-14",
    status: "active",
    createdAt: now,
    updatedAt: now,
  },
  membership: {
    id: "mem_1",
    relationshipId: "rel_1",
    userId: user.id,
    role: "member",
    joinedAt: now,
  },
};

const sessionListeners = new Set<() => void>();
const readyListeners = new Set<() => void>();

export function notifySessionChange(): void {
  sessionListeners.forEach((listener) => listener());
}

export const AuthError = class extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
};

export const getSupabaseClient = vi.fn(() => {
  throw new Error("Supabase tidak tersedia di unit test.");
});

export const getSessionSnapshot = vi.fn(() => session);
export const getServerSessionSnapshot = vi.fn(() => null);
export const subscribeSession = vi.fn((listener: () => void) => {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
});

export const getAuthReadySnapshot = vi.fn(() => true);
export const getServerAuthReadySnapshot = vi.fn(() => false);
export const subscribeAuthReady = vi.fn((listener: () => void) => {
  readyListeners.add(listener);
  return () => {
    readyListeners.delete(listener);
  };
});

export const login = vi.fn(async () => session);
export const register = vi.fn(async () => session);
export const refreshSession = vi.fn(async () => session);
export const logout = vi.fn(() => {
  notifySessionChange();
});

export const deriveAnniversaryDate = (startDate: string): string => startDate;
