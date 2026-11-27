// Akun demo untuk mock auth Fase 1. Bukan rahasia produksi.
// Diganti Supabase Auth di Fase 3.
export interface MockAccount {
  userId: string;
  email: string;
  password: string;
}

export const mockAccounts: MockAccount[] = [
  { userId: "user_a", email: "a@littleuniverse.dev", password: "anniversary" },
  { userId: "user_b", email: "b@littleuniverse.dev", password: "anniversary" },
];
