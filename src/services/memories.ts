import { assertRelationshipAccess } from "@/services/access";
import { getSupabaseClient } from "@/services/auth";
import type {
  Memory,
  MemoryCategory,
  MemoryLocation,
  MemoryPhoto,
} from "@/types";

// Fase 3: kenangan tersimpan di tabel memories + memory_locations +
// memory_photos (Supabase). RLS menjamin isolasi antar relationship.

interface MemoriesRow {
  id: string;
  relationship_id: string;
  created_by: string;
  title: string;
  description: string;
  memory_date: string;
  category: MemoryCategory;
  created_at: string;
  updated_at: string;
  memory_locations: MemoryLocationsRow[] | MemoryLocationsRow;
  memory_photos: MemoryPhotosRow[] | MemoryPhotosRow;
}

/** Ambil elemen pertama dari hasil embed PostgREST (array atau objek tunggal). */
function firstChild<T>(value: T[] | T | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

interface MemoryLocationsRow {
  id: string;
  memory_id: string;
  location_name: string;
  latitude: number | null;
  longitude: number | null;
  address: string | null;
  created_at: string;
}

interface MemoryPhotosRow {
  id: string;
  memory_id: string;
  /** Path objek di bucket 'memory_photos'. */
  storage_url: string;
  thumbnail_url: string | null;
  caption: string | null;
  uploaded_by: string;
  created_at: string;
}

/**
 * Ubah path foto menjadi URL tampilan via signed URL bucket privat
 * 'memory_photos' (masa berlaku 1 jam; dimuat ulang setiap list dimuat).
 */
async function signPhotoUrls(paths: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (!paths.length) return map;
  const { data } = await getSupabaseClient()
    .storage.from("memory_photos")
    .createSignedUrls(paths, 60 * 60);
  for (const item of data ?? []) {
    if (!item.error && item.signedUrl && item.path) {
      map.set(item.path, item.signedUrl);
    }
  }
  return map;
}

async function mapMemoryRow(row: MemoriesRow): Promise<Memory> {
  // PostgREST mengembalikan relasi satu-satu (memory_id UNIQUE) sebagai
  // objek, bukan array — terima keduanya.
  const locationRow = firstChild(row.memory_locations);
  const location: MemoryLocation | null = locationRow
    ? {
        id: locationRow.id,
        memoryId: locationRow.memory_id,
        locationName: locationRow.location_name,
        latitude: locationRow.latitude,
        longitude: locationRow.longitude,
        address: locationRow.address,
        createdAt: locationRow.created_at,
      }
    : null;

  const photoRows = firstChild(row.memory_photos)
    ? ([] as MemoryPhotosRow[]).concat(row.memory_photos as MemoryPhotosRow[])
    : [];
  const signedUrls = await signPhotoUrls(photoRows.map((p) => p.storage_url));
  const photos: MemoryPhoto[] = photoRows.map((p) => ({
    id: p.id,
    memoryId: p.memory_id,
    storageUrl: signedUrls.get(p.storage_url) ?? "",
    storagePath: p.storage_url,
    thumbnailUrl: signedUrls.get(p.storage_url) ?? "",
    caption: p.caption,
    uploadedBy: p.uploaded_by,
    uploadedAt: p.created_at,
  }));

  return {
    id: row.id,
    relationshipId: row.relationship_id,
    title: row.title,
    description: row.description,
    memoryDate: row.memory_date,
    category: row.category,
    createdBy: row.created_by,
    location,
    photos,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const SELECT_WITH_CHILDREN =
  "*, memory_locations(*), memory_photos(*)";

/** Kenangan terbaru dulu. */
export async function listMemories(
  relationshipId: string,
): Promise<Memory[]> {
  assertRelationshipAccess(relationshipId);

  const { data, error } = await getSupabaseClient()
    .from("memories")
    .select(SELECT_WITH_CHILDREN)
    .eq("relationship_id", relationshipId)
    .order("memory_date", { ascending: false });

  if (error) {
    throw new Error("Gagal memuat kenangan.");
  }
  return await Promise.all(
    ((data as MemoriesRow[] | null) ?? []).map(mapMemoryRow),
  );
}

export async function getMemory(id: string): Promise<Memory | null> {
  const { data } = await getSupabaseClient()
    .from("memories")
    .select(SELECT_WITH_CHILDREN)
    .eq("id", id)
    .maybeSingle();
  return data ? await mapMemoryRow(data as MemoriesRow) : null;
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
  /** File foto baru untuk diunggah ke bucket 'memory_photos'. */
  photoFiles?: File[];
  /** Path foto lama yang dipertahankan saat menyunting. */
  keepPhotoPaths?: string[];
}

const PHOTO_BUCKET = "memory_photos";
const MAX_PHOTO_FILE_BYTES = 5 * 1024 * 1024;

/** Ekstensi aman untuk nama objek di bucket. */
function photoExtension(file: File): string {
  const fromName = file.name.includes(".")
    ? file.name.split(".").pop()!
    : "";
  const known = ["jpg", "jpeg", "png", "webp"];
  return known.includes(fromName.toLowerCase()) ? fromName.toLowerCase() : "jpg";
}

/** Unggah satu file foto ke bucket 'memory_photos'; kembalikan path-nya. */
async function uploadPhoto(
  relationshipId: string,
  memoryId: string,
  file: File,
): Promise<string> {
  if (file.size > MAX_PHOTO_FILE_BYTES) {
    throw new Error("Ukuran foto melebihi batas 5MB.");
  }
  const path = `${relationshipId}/${memoryId}/${crypto.randomUUID()}.${photoExtension(file)}`;
  const { error } = await getSupabaseClient()
    .storage.from(PHOTO_BUCKET)
    .upload(path, file, { contentType: file.type || "image/jpeg" });
  if (error) {
    throw new Error("Gagal mengunggah foto. Coba lagi.");
  }
  return path;
}

/** Simpan baris foto dari daftar path yang sudah terunggah. */
async function insertPhotoRows(
  memoryId: string,
  uploadedBy: string,
  paths: string[],
): Promise<void> {
  if (!paths.length) return;
  const { error } = await getSupabaseClient()
    .from("memory_photos")
    .insert(
      paths.map((path) => ({
        memory_id: memoryId,
        storage_url: path,
        uploaded_by: uploadedBy,
      })),
    );
  if (error) throw new Error("Gagal menyimpan foto kenangan.");
}

/** Hapus objek foto di bucket (abaikan kegagalan per objek). */
async function removePhotoObjects(paths: string[]): Promise<void> {
  if (!paths.length) return;
  await getSupabaseClient().storage.from(PHOTO_BUCKET).remove(paths);
}

/**
 * Terapkan set foto final untuk sebuah kenangan:
 * - path yang tidak ada di keepPaths dihapus (baris + objek bucket);
 * - file baru diunggah lalu barisnya dibuat.
 */
async function applyPhotoSet(
  relationshipId: string,
  memoryId: string,
  uploadedBy: string,
  keepPaths: string[],
  newFiles: File[],
): Promise<void> {
  const supabase = getSupabaseClient();
  const { data: existingRows } = await supabase
    .from("memory_photos")
    .select("id, storage_url")
    .eq("memory_id", memoryId);

  const keep = new Set(keepPaths);
  const removedPaths: string[] = [];
  const removedIds: string[] = [];
  for (const row of (existingRows as { id: string; storage_url: string }[] | null) ?? []) {
    if (!keep.has(row.storage_url)) {
      removedIds.push(row.id);
      removedPaths.push(row.storage_url);
    }
  }
  if (removedIds.length) {
    await supabase.from("memory_photos").delete().in("id", removedIds);
    await removePhotoObjects(removedPaths);
  }

  const uploaded: string[] = [];
  for (const file of newFiles) {
    uploaded.push(await uploadPhoto(relationshipId, memoryId, file));
  }
  await insertPhotoRows(memoryId, uploadedBy, uploaded);
}

async function upsertLocation(
  memoryId: string,
  input: {
    locationName?: string;
    latitude?: number | null;
    longitude?: number | null;
    address?: string | null;
  },
): Promise<void> {
  const supabase = getSupabaseClient();
  const hasLocation = Boolean(input.locationName?.trim());
  await supabase
    .from("memory_locations")
    .delete()
    .eq("memory_id", memoryId);
  if (!hasLocation) return;
  const { error } = await supabase.from("memory_locations").insert({
    memory_id: memoryId,
    location_name: input.locationName!.trim(),
    latitude: input.latitude ?? null,
    longitude: input.longitude ?? null,
    address: input.address?.trim() ?? null,
  });
  if (error) throw new Error("Gagal menyimpan lokasi kenangan.");
}

export async function createMemory(
  input: CreateMemoryInput,
): Promise<Memory> {
  if (!input.title.trim()) {
    throw new Error("Judul kenangan tidak boleh kosong.");
  }
  if (!input.memoryDate) {
    throw new Error("Tanggal kenangan wajib diisi.");
  }

  const memoryId = crypto.randomUUID();
  const supabase = getSupabaseClient();

  // Insert tanpa returning: baris belum terlihat sampai lokasi ikut dibuat.
  const { error } = await supabase.from("memories").insert({
    id: memoryId,
    relationship_id: input.relationshipId,
    created_by: input.createdBy,
    title: input.title.trim(),
    description: input.description.trim(),
    memory_date: input.memoryDate,
    category: input.category,
  });
  if (error) {
    throw new Error("Gagal menyimpan kenangan.");
  }

  await upsertLocation(memoryId, input);

  // Unggah foto ke bucket lalu simpan barisnya; gagal → rollback kenangan.
  const uploadedPaths: string[] = [];
  try {
    for (const file of input.photoFiles ?? []) {
      uploadedPaths.push(
        await uploadPhoto(input.relationshipId, memoryId, file),
      );
    }
  } catch (err) {
    await removePhotoObjects(uploadedPaths);
    await supabase.from("memories").delete().eq("id", memoryId);
    throw err;
  }
  await insertPhotoRows(memoryId, input.createdBy, uploadedPaths);

  const created = await getMemory(memoryId);
  if (!created) {
    throw new Error("Kenangan tersimpan, tetapi gagal dimuat.");
  }
  return created;
}

export interface UpdateMemoryInput
  extends Partial<Omit<CreateMemoryInput, "relationshipId">> {
  /** Dibutuhkan bila ada foto baru untuk diunggah. */
  relationshipId?: string;
}

export async function updateMemory(
  id: string,
  input: UpdateMemoryInput,
): Promise<Memory> {
  const supabase = getSupabaseClient();

  const patch: Partial<MemoriesRow> = {};
  if (input.title !== undefined) {
    if (!input.title.trim()) {
      throw new Error("Judul kenangan tidak boleh kosong.");
    }
    patch.title = input.title.trim();
  }
  if (input.description !== undefined) {
    patch.description = input.description.trim();
  }
  if (input.memoryDate) patch.memory_date = input.memoryDate;
  if (input.category) patch.category = input.category;

  if (Object.keys(patch).length > 0) {
    const { error } = await supabase
      .from("memories")
      .update(patch)
      .eq("id", id);
    if (error) throw new Error("Kenangan tidak ditemukan atau bukan milikmu.");
  }

  if (
    input.locationName !== undefined ||
    input.latitude !== undefined ||
    input.longitude !== undefined ||
    input.address !== undefined
  ) {
    await upsertLocation(id, input);
  }
  if (input.photoFiles !== undefined || input.keepPhotoPaths !== undefined) {
    await applyPhotoSet(
      input.relationshipId ?? "",
      id,
      input.createdBy ?? "",
      input.keepPhotoPaths ?? [],
      input.photoFiles ?? [],
    );
  }

  const updated = await getMemory(id);
  if (!updated) {
    throw new Error("Kenangan tidak ditemukan.");
  }
  return updated;
}

export async function deleteMemory(id: string): Promise<boolean> {
  // Tabel anak terhapus otomatis (ON DELETE CASCADE).
  const { data, error } = await getSupabaseClient()
    .from("memories")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) return false;
  return (data as { id: string }[] | null)?.length === 1;
}
