import { createClient } from "@/utils/supabase/client";
import type {
  AuthSession,
  Invitation,
  LoginInput,
  Membership,
  Relationship,
  User,
} from "@/types";
import type { SupabaseClient } from "@supabase/supabase-js";

// Fase 3: auth sungguhan lewat Supabase Auth + profil/relationship dari
// PostgreSQL. Kontrak eksternal (AuthError, snapshot sesi, subscribe)
// dipertahankan agar AuthContext & halaman tidak berubah drastis.

/** Error domain auth agar UI bisa menampilkan pesan yang ramah. */
export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AuthError";
  }
}

// --- Klien Supabase (singleton lazy agar aman saat SSR) ---

let clientInstance: SupabaseClient | null = null;

/** Klien Supabase browser bersama untuk service auth & pairing. */
export function getSupabaseClient(): SupabaseClient {
  if (!clientInstance) {
    clientInstance = createClient();
  }
  return clientInstance;
}

// --- Pemetaan baris DB (snake_case) → tipe domain (camelCase) ---

interface UsersRow {
  id: string;
  email: string;
  display_name: string;
  gender: string | null;
  created_at: string;
  updated_at: string;
}

interface MembershipsRow {
  id: string;
  relationship_id: string;
  user_id: string;
  role: Membership["role"];
  joined_at: string;
}

interface InvitationsRow {
  id: string;
  code: string;
  relationship_id: string;
  created_by: string;
  status: Invitation["status"];
  accepted_by: string | null;
  created_at: string;
}

interface RelationshipsRow {
  id: string;
  name: string;
  start_date: string;
  status: Relationship["status"];
  created_at: string;
  updated_at: string;
}

export function mapUserRow(row: UsersRow): User {
  return {
    id: row.id,
    displayName: row.display_name,
    email: row.email,
    gender: (row.gender as User["gender"]) ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapMembershipRow(row: MembershipsRow): Membership {
  return {
    id: row.id,
    relationshipId: row.relationship_id,
    userId: row.user_id,
    role: row.role,
    joinedAt: row.joined_at,
  };
}

/** Anniversary tahun berjalan (atau berikutnya) dari tanggal mulai hubungan. */
export function deriveAnniversaryDate(
  startDate: string,
  today: Date = new Date(),
): string {
  const start = new Date(`${startDate}T00:00:00`);
  const todayDay = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const candidate = (year: number) =>
    Date.UTC(year, start.getMonth(), start.getDate());
  let year = today.getFullYear();
  if (candidate(year) < todayDay) year += 1;
  return new Date(candidate(year)).toISOString().slice(0, 10);
}

export function mapInvitationRow(row: InvitationsRow): Invitation {
  return {
    id: row.id,
    code: row.code,
    relationshipId: row.relationship_id,
    createdBy: row.created_by,
    status: row.status,
    acceptedBy: row.accepted_by ?? null,
    createdAt: row.created_at,
  };
}

export function mapRelationshipRow(row: RelationshipsRow): Relationship {
  return {
    id: row.id,
    name: row.name,
    startDate: row.start_date,
    anniversaryDate: deriveAnniversaryDate(row.start_date),
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// --- Session store (cache + subscription untuk useSyncExternalStore) ---

const listeners = new Set<() => void>();
let cachedSession: AuthSession | null = null;

const readyListeners = new Set<() => void>();
let authReady = false;

/** Beri tahu pelanggan sesi bahwa data turunannya berubah. */
export function notifySessionChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

/** Dipakai AuthContext agar sesi reaktif tanpa setState di dalam effect. */
export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Snapshot sesi untuk klien; null sampai auth selesai dimuat/verifikasi. */
export function getSessionSnapshot(): AuthSession | null {
  return cachedSession;
}

/** Snapshot saat SSR/hydration: belum ada sesi. */
export function getServerSessionSnapshot(): null {
  return null;
}

// Status kesiapan auth: false sampai pemuatan sesi pertama selesai.
export function subscribeAuthReady(listener: () => void): () => void {
  readyListeners.add(listener);
  return () => {
    readyListeners.delete(listener);
  };
}

export function getAuthReadySnapshot(): boolean {
  return authReady;
}

export function getServerAuthReadySnapshot(): boolean {
  return false;
}

function markAuthReady(): void {
  if (authReady) return;
  authReady = true;
  for (const listener of readyListeners) {
    listener();
  }
}

/** Bangun sesi lengkap (profil, membership, relationship, partner) dari DB. */
async function buildSessionFor(userId: string): Promise<AuthSession | null> {
  const supabase = getSupabaseClient();

  const [profileResult, membershipResult] = await Promise.all([
    supabase.from("users").select("*").eq("id", userId).maybeSingle(),
    supabase.from("memberships").select("*").eq("user_id", userId).maybeSingle(),
  ]);

  const profileRow = profileResult.data as UsersRow | null;
  if (!profileRow) return null;

  const membershipRow = membershipResult.data as MembershipsRow | null;
  if (!membershipRow) {
    return { user: mapUserRow(profileRow), partner: null, relationship: null, membership: null };
  }

  const [relationshipResult, partnerResult] = await Promise.all([
    supabase
      .from("relationships")
      .select("*")
      .eq("id", membershipRow.relationship_id)
      .maybeSingle(),
    supabase
      .from("memberships")
      .select("user:users(*)")
      .eq("relationship_id", membershipRow.relationship_id)
      .neq("user_id", userId)
      .maybeSingle(),
  ]);

  const relationshipRow = relationshipResult.data as RelationshipsRow | null;
  const partnerRow = partnerResult.data as { user: UsersRow | null } | null;

  return {
    user: mapUserRow(profileRow),
    partner: partnerRow?.user ? mapUserRow(partnerRow.user) : null,
    relationship: relationshipRow ? mapRelationshipRow(relationshipRow) : null,
    membership: mapMembershipRow(membershipRow),
  };
}

/** Muat ulang sesi dari DB (mis. setelah pairing berubah). */
export async function refreshSession(): Promise<AuthSession | null> {
  const { data } = await getSupabaseClient().auth.getUser();
  if (!data.user) {
    cachedSession = null;
    notifySessionChange();
    return null;
  }
  cachedSession = await buildSessionFor(data.user.id);
  markAuthReady();
  notifySessionChange();
  return cachedSession;
}

function setCachedSession(session: AuthSession | null): void {
  cachedSession = session;
  markAuthReady();
  notifySessionChange();
}

/** Login via Supabase Auth, lalu susun sesi lengkap dari DB. */
export async function login(input: LoginInput): Promise<AuthSession> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email: input.email.trim(),
    password: input.password,
  });

  if (error || !data.user) {
    throw new AuthError("Email atau kata sandi salah.");
  }

  const session = await buildSessionFor(data.user.id);
  if (!session) {
    await supabase.auth.signOut();
    throw new AuthError("Akun belum terhubung ke ruang hubungan.");
  }

  setCachedSession(session);
  return session;
}

export interface RegisterInput extends LoginInput {
  displayName: string;
}

/** Daftar akun baru. Profil dibuat otomatis oleh trigger `on_auth_user_created`. */
export async function register(input: RegisterInput): Promise<AuthSession> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: { display_name: input.displayName.trim() },
    },
  });

  if (error) {
    if (error.status === 422 || /already|registered/i.test(error.message)) {
      throw new AuthError("Email sudah terdaftar. Coba masuk.");
    }
    throw new AuthError("Tidak dapat mendaftar saat ini. Coba lagi.");
  }
  if (!data.user) {
    throw new AuthError("Pendaftaran gagal. Coba lagi.");
  }

  // Konfirmasi email aktif: belum ada sesi sampai pengguna memverifikasi.
  if (!data.session) {
    throw new AuthError(
      "Pendaftaran berhasil. Cek email untuk verifikasi, lalu masuk.",
    );
  }

  const session = await buildSessionFor(data.user.id);
  if (!session) {
    throw new AuthError("Pendaftaran gagal memuat profil. Coba lagi.");
  }

  setCachedSession(session);
  return session;
}

/** Hapus sesi lokal & Supabase Auth. */
export function logout(): void {
  if (typeof window === "undefined") return;
  cachedSession = null;
  notifySessionChange();
  void getSupabaseClient().auth.signOut();
}

// --- Inisialisasi sekali di klien: muat sesi tersimpan + pantau perubahan ---

if (typeof window !== "undefined") {
  const supabase = getSupabaseClient();

  void supabase.auth.getSession().then(async ({ data }) => {
    if (data.session?.user) {
      cachedSession = await buildSessionFor(data.session.user.id);
    }
    markAuthReady();
    notifySessionChange();
  });

  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "SIGNED_OUT" || !session?.user) {
      cachedSession = null;
      markAuthReady();
      notifySessionChange();
      return;
    }
    void buildSessionFor(session.user.id).then((built) => {
      setCachedSession(built);
    });
  });
}
