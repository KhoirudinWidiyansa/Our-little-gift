import type {
  Memory,
  MemoryCategory,
  MemoryLocation,
  MemoryPhoto,
} from "@/types";

// Penyimpanan kenangan in-memory untuk unit test view (menggantikan
// localStorage mock Fase 1 dan Supabase di Fase 3).

let memories: Memory[] = [];

export function resetMemories(): void {
  memories = [];
}

export async function listMemories(relationshipId: string): Promise<Memory[]> {
  return memories
    .filter((m) => m.relationshipId === relationshipId)
    .sort(
      (a, b) =>
        new Date(b.memoryDate).getTime() - new Date(a.memoryDate).getTime(),
    );
}

export async function getMemory(id: string): Promise<Memory | null> {
  return memories.find((m) => m.id === id) ?? null;
}

export interface CreateMemoryInput {
  relationshipId: string;
  title: string;
  description: string;
  memoryDate: string;
  category: MemoryCategory;
  createdBy: string;
  locationName?: string;
  latitude?: number | null;
  longitude?: number | null;
  address?: string | null;
  photoUrls?: string[];
}

export async function createMemory(input: CreateMemoryInput): Promise<Memory> {
  const now = new Date().toISOString();
  const memoryId = `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  let location: MemoryLocation | null = null;
  if (input.locationName && input.locationName.trim()) {
    location = {
      id: `loc_${Date.now()}`,
      memoryId,
      locationName: input.locationName.trim(),
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      address: input.address?.trim() ?? null,
      createdAt: now,
    };
  }

  const photos: MemoryPhoto[] = (input.photoUrls ?? []).map((url, idx) => ({
    id: `photo_${Date.now()}_${idx}`,
    memoryId,
    storageUrl: url,
    thumbnailUrl: url,
    caption: null,
    uploadedBy: input.createdBy,
    uploadedAt: now,
  }));

  const memory: Memory = {
    id: memoryId,
    relationshipId: input.relationshipId,
    title: input.title.trim(),
    description: input.description.trim(),
    memoryDate: input.memoryDate,
    category: input.category,
    createdBy: input.createdBy,
    location,
    photos,
    createdAt: now,
    updatedAt: now,
  };

  memories = [memory, ...memories];
  return memory;
}

export async function updateMemory(
  id: string,
  input: Partial<CreateMemoryInput>,
): Promise<Memory> {
  const index = memories.findIndex((m) => m.id === id);
  if (index === -1) throw new Error("Kenangan tidak ditemukan.");
  const existing = memories[index];
  const updated: Memory = {
    ...existing,
    title: input.title ? input.title.trim() : existing.title,
    description:
      input.description !== undefined
        ? input.description.trim()
        : existing.description,
    memoryDate: input.memoryDate || existing.memoryDate,
    category: input.category || existing.category,
  };
  memories[index] = updated;
  return updated;
}

export async function deleteMemory(id: string): Promise<boolean> {
  const before = memories.length;
  memories = memories.filter((m) => m.id !== id);
  return memories.length !== before;
}
