import type { DateIdea, HomeOverview, Memory, Message } from "@/types";

// Data mock Fase 1 untuk Home. Dipisah dari komponen & diganti API di Fase 3.

export const mockLatestMemory: Memory = {
  id: "memory_1",
  relationshipId: "rel_1",
  title: "Senja di Tepi Danau",
  description:
    "Kita duduk di bangku kayu sampai lampu kota menyala satu per satu. Kamu bilang langitnya mirip lukisan, dan aku setuju—terutama bagian kamu yang ikut berwarna.",
  memoryDate: "2023-11-12",
  category: "travel",
  createdBy: "user_a",
  location: {
    id: "loc_1",
    memoryId: "memory_1",
    locationName: "Tepi Danau",
    latitude: -6.2,
    longitude: 106.8,
    address: null,
    createdAt: "2023-11-12T10:00:00.000Z",
  },
  photos: [],
  createdAt: "2023-11-12T10:00:00.000Z",
  updatedAt: "2023-11-12T10:00:00.000Z",
};

export const mockLatestMessage: Message = {
  id: "message_1",
  relationshipId: "rel_1",
  senderId: "user_b",
  recipientId: "user_a",
  category: "special_moment",
  title: "Sarapan anniversary",
  content:
    "Masih ingat kafe kecil dekat kanal itu? Kucing oranye yang tidur di pangkuanmu? Tahun ini kita sarapan di sana lagi, ya. Aku sudah cek jadwal kereta—bawa syal hijau kesayanganmu.",
  photoUrl: null,
  readAt: null,
  createdAt: "2026-11-04T01:14:00.000Z",
  updatedAt: "2026-11-04T01:14:00.000Z",
};

export const mockDateIdeaOfTheDay: DateIdea = {
  id: "date_1",
  title: "Malam Film & Fondue di Atap",
  description:
    "Makan malam pelan-pelan di balkon: keju hangat, roti sobek, lampu kelap-kelip, dan satu film lama yang diputar ke dinding.",
  category: "chill",
  budget: "medium",
  budgetMin: 100000,
  budgetMax: 200000,
  durationMinutes: 150,
  environment: "outdoor",
  instructions:
    "Siapkan fondue atau cokelat leleh, pilih satu film klasik, dan matikan lampu utama. Selimut wajib.",
  status: "active",
};

export const mockHomeOverview: HomeOverview = {
  latestMemory: mockLatestMemory,
  latestMessage: mockLatestMessage,
  dateIdeaOfTheDay: mockDateIdeaOfTheDay,
  memoryCount: 48,
  messageCount: 12,
};
