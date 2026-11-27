// Kontrak data Fase 1 (mock). Tipe ini menjadi acuan backend di Fase 3.
// Sumber: PRD Bagian 14 (Data Requirements).

export type ISODateString = string;

export type RelationshipStatus = "created" | "active" | "archived";

/** MVP hanya punya satu peran; kedua anggota setara (BR-02, ACC-FR-01). */
export type MembershipRole = "member";

export interface User {
  id: string;
  displayName: string;
  email: string;
  /** Opsional: 'perempuan' | 'laki-laki'; belum dipakai UI. */
  gender?: "perempuan" | "laki-laki" | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface Relationship {
  id: string;
  name: string;
  /** Tanggal mulai hubungan; dasar durasi anniversary (OD-15). */
  startDate: ISODateString;
  /** Tanggal anniversary tahun berjalan (diturunkan dari startDate). */
  anniversaryDate: ISODateString;
  status: RelationshipStatus;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface Membership {
  id: string;
  relationshipId: string;
  userId: string;
  role: MembershipRole;
  joinedAt: ISODateString;
}

/** Sesi login yang dikembalikan service auth (mock di Fase 1). */
export interface AuthSession {
  user: User;
  /** Pasangan dalam relationship yang sama (null bila belum terhubung). */
  partner: User | null;
  /** Null selama pengguna belum menjadi anggota relationship. */
  relationship: Relationship | null;
  /** Null selama pairing lewat undangan belum selesai (US-ACC-02). */
  membership: Membership | null;
}

export interface LoginInput {
  email: string;
  password: string;
}

// --- Love Map / Memory ---

export type MemoryCategory =
  | "travel"
  | "food"
  | "everyday"
  | "milestone"
  | "other";

export interface MemoryLocation {
  id: string;
  memoryId: string;
  locationName: string;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  createdAt: ISODateString;
}

export interface MemoryPhoto {
  id: string;
  memoryId: string;
  /** URL tampilan (signed URL; sementara). */
  storageUrl: string;
  /** Path objek di bucket 'memory_photos' (permanen). */
  storagePath?: string;
  thumbnailUrl: string;
  caption: string | null;
  uploadedBy: string;
  uploadedAt: ISODateString;
}

export interface Memory {
  id: string;
  relationshipId: string;
  title: string;
  description: string;
  memoryDate: ISODateString;
  category: MemoryCategory;
  createdBy: string;
  location: MemoryLocation | null;
  photos: MemoryPhoto[];
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// --- Our Messages ---

export type MessageCategory =
  | "appreciation"
  | "thank_you"
  | "i_miss_you"
  | "special_moment"
  | "just_because"
  | "custom";

export interface Message {
  id: string;
  relationshipId: string;
  senderId: string;
  recipientId: string;
  category: MessageCategory;
  title: string;
  content: string;
  photoUrl: string | null;
  readAt: ISODateString | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// --- Date Randomizer ---

export type DateCategory = "creative" | "adventure" | "chill" | "unexpected";
export type DateBudget = "low" | "medium" | "high";
export type DateEnvironment = "indoor" | "outdoor" | "either";
export type DateIdeaStatus = "draft" | "active";

export interface DateIdea {
  id: string;
  title: string;
  description: string;
  category: DateCategory;
  budget: DateBudget;
  budgetMin: number;
  budgetMax: number;
  durationMinutes: number;
  environment: DateEnvironment;
  instructions: string;
  status: DateIdeaStatus;
}

// --- Home dashboard (ringkasan) ---

export interface HomeOverview {
  latestMemory: Memory | null;
  latestMessage: Message | null;
  dateIdeaOfTheDay: DateIdea | null;
  memoryCount: number;
  messageCount: number;
}

// --- Pairing / undangan pasangan (US-ACC-02) ---

export type InvitationStatus = "active" | "accepted" | "revoked";

export interface Invitation {
  id: string;
  /** Kode pendek yang diketik/ditautkan pasangan. */
  code: string;
  relationshipId: string;
  createdBy: string;
  status: InvitationStatus;
  /** Pengguna yang berhasil menerima undangan. */
  acceptedBy: string | null;
  createdAt: ISODateString;
}

// --- Reflections (REF-FR) ---

export interface Reflection {
  id: string;
  relationshipId: string;
  authorId: string;
  authorName?: string;
  period: string; // e.g. "2026-11", "Minggu Ini", "Bulan Ini"
  question: string;
  answer: string;
  isPrivate: boolean; // privat hanya untuk penulis, atau berbagi dengan pasangan (OD-08)
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// --- Unified Timeline (INT-FR-06) ---

export type TimelineItemType = "memory" | "message" | "reflection";

export interface TimelineItem {
  id: string;
  type: TimelineItemType;
  title: string;
  content: string;
  date: ISODateString;
  authorName?: string;
  badge?: string;
  metadata?: Record<string, unknown>;
}

// --- Lagu Kita (SONG-FR, CR-001) ---

export interface Song {
  id: string;
  relationshipId: string;
  title: string;
  notes: string;
  uploaderId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  /** Null selama metadata audio belum terbaca. */
  durationSec: number | null;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

/** Status lagu yang sedang diputar, dibagikan antar tab di perangkat ini. */
export interface NowPlayingState {
  songId: string;
  userId: string;
  /** Id tab penulis status; mencegah tab mengikuti dirinya sendiri. */
  tabId: string;
  isPlaying: boolean;
  positionSec: number;
  listenTogether: boolean;
  updatedAt: ISODateString;
}
