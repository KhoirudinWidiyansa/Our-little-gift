"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  getServerSessionSnapshot,
  getSessionSnapshot,
  subscribeAuthReady,
  getAuthReadySnapshot,
  getServerAuthReadySnapshot,
  login as loginService,
  logout as logoutService,
  subscribeSession,
} from "@/services/auth";
import type { AuthSession, LoginInput } from "@/types";

interface AuthContextValue {
  session: AuthSession | null;
  isLoading: boolean;
  signIn: (input: LoginInput) => Promise<AuthSession>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const emptySubscribe = () => () => {};

export function AuthProvider({ children }: { children: ReactNode }) {
  // Sesi dibaca dari store eksternal (Supabase Auth) agar tidak setState di effect.
  const session = useSyncExternalStore(
    subscribeSession,
    getSessionSnapshot,
    getServerSessionSnapshot,
  );

  // true hanya setelah hydration; mencegah redirect palsu ke /login saat SSR.
  const isHydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  // Sesi awal dimuat asinkron dari Supabase; tunggu sampai siap
  // agar halaman privat tidak salah mengira pengguna belum masuk.
  const authReady = useSyncExternalStore(
    subscribeAuthReady,
    getAuthReadySnapshot,
    getServerAuthReadySnapshot,
  );

  const signIn = useCallback(async (input: LoginInput) => {
    return loginService(input);
  }, []);

  const signOut = useCallback(() => {
    logoutService();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ session, isLoading: !isHydrated || !authReady, signIn, signOut }),
    [session, isHydrated, authReady, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth harus dipakai di dalam AuthProvider.");
  }
  return context;
}
