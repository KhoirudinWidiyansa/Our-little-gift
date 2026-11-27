import { getSupabaseClient } from "@/services/auth";
import type { NowPlayingState, Song } from "@/types";
import { createAudioUrl } from "@/lib/audio-store";

// Metadata lagu di tabel songs, file audio di bucket Storage 'songs',
// dan status pemutaran tetap di localStorage (antar-tab perangkat ini).
const NOW_PLAYING_STORAGE_KEY = "olu.now_playing.v1";

/** Batas ukuran per lagu; cukup untuk lagu 3–5 menit tanpa WAV mentah. */
export const MAX_SONG_BYTES = 20 * 1024 * 1024;

export const ACCEPTED_AUDIO_EXTENSIONS = [
  ".mp3",
  ".m4a",
  ".ogg",
  ".wav",
] as const;

export const ACCEPTED_AUDIO_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "audio/ogg",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
] as const;

/** Dipakai untuk atribut `accept` pada input file. */
export const SONG_FILE_ACCEPT =
  ".mp3,.m4a,.ogg,.wav,audio/mpeg,audio/mp4,audio/ogg,audio/wav";

export interface SongFileLike {
  name: string;
  size: number;
  type: string;
}

export interface CreateSongInput {
  relationshipId: string;
  title: string;
  notes?: string;
  uploaderId: string;
  file: File;
  durationSec?: number | null;
}

export interface UpdateSongInput {
  title?: string;
  notes?: string;
  durationSec?: number | null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    return `${mb.toLocaleString("id-ID", {
      maximumFractionDigits: 1,
      minimumFractionDigits: 1,
    })} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** 198 → "3:18"; null → "--:--". */
export function formatAudioDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) {
    return "--:--";
  }
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

/** Pesan kesalahan ramah, atau null bila file memenuhi syarat. */
export function validateSongFile(file: SongFileLike): string | null {
  const lowerName = file.name.toLowerCase();
  const hasKnownExtension = ACCEPTED_AUDIO_EXTENSIONS.some((ext) =>
    lowerName.endsWith(ext),
  );
  const hasKnownType = (ACCEPTED_AUDIO_TYPES as readonly string[]).includes(
    file.type,
  );

  if (!hasKnownExtension && !hasKnownType) {
    return "Format belum didukung. Pilih file mp3, m4a, ogg, atau wav.";
  }
  if (file.size <= 0) {
    return "File ini kosong. Coba pilih file lagu yang lain.";
  }
  if (file.size > MAX_SONG_BYTES) {
    return `Ukuran file ${formatFileSize(file.size)} melebihi batas ${formatFileSize(MAX_SONG_BYTES)} per lagu.`;
  }
  return null;
}

interface SongsRow {
  id: string;
  relationship_id: string;
  title: string;
  notes: string;
  uploader_id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  duration_sec: number | null;
  storage_path: string;
  created_at: string;
  updated_at: string;
}

function mapSongRow(row: SongsRow): Song {
  return {
    id: row.id,
    relationshipId: row.relationship_id,
    title: row.title,
    notes: row.notes,
    uploaderId: row.uploader_id,
    fileName: row.file_name,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    durationSec: row.duration_sec,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Path objek di bucket 'songs': /{relationship_id}/{song_id}/{fileName}. */
function songStoragePath(relationshipId: string, songId: string, fileName: string): string {
  return `${relationshipId}/${songId}/${fileName}`;
}

/** Daftar lagu, terbaru dulu. */
export async function listSongs(relationshipId: string): Promise<Song[]> {
  const { data, error } = await getSupabaseClient()
    .from("songs")
    .select("*")
    .eq("relationship_id", relationshipId)
    .order("created_at", { ascending: false });
  if (error) {
    throw new Error("Gagal memuat daftar lagu.");
  }
  return ((data as SongsRow[] | null) ?? []).map(mapSongRow);
}

export async function getSong(id: string): Promise<Song | null> {
  const { data } = await getSupabaseClient()
    .from("songs")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return data ? mapSongRow(data as SongsRow) : null;
}

export async function createSong(input: CreateSongInput): Promise<Song> {
  const title = input.title.trim();
  if (!title) {
    throw new Error("Judul lagu tidak boleh kosong.");
  }

  const fileError = validateSongFile(input.file);
  if (fileError) {
    throw new Error(fileError);
  }

  const songId = crypto.randomUUID();
  const storagePath = songStoragePath(
    input.relationshipId,
    songId,
    input.file.name,
  );
  const supabase = getSupabaseClient();

  // Unggah audio ke Storage privat terlebih dahulu.
  const { error: uploadError } = await supabase.storage
    .from("songs")
    .upload(storagePath, input.file, {
      contentType: input.file.type || "audio/mpeg",
      cacheControl: "3600",
    });
  if (uploadError) {
    throw new Error("Gagal mengunggah file lagu. Coba lagi.");
  }

  const { data, error } = await supabase
    .from("songs")
    .insert({
      id: songId,
      relationship_id: input.relationshipId,
      title,
      notes: input.notes?.trim() ?? "",
      uploader_id: input.uploaderId,
      file_name: input.file.name,
      mime_type: input.file.type || "audio/mpeg",
      size_bytes: input.file.size,
      duration_sec:
        typeof input.durationSec === "number" &&
        Number.isFinite(input.durationSec)
          ? Math.round(input.durationSec)
          : null,
      storage_path: storagePath,
    })
    .select("*")
    .single();

  if (error || !data) {
    // Rollback: jangan sisakan objek audio yatim di bucket.
    await supabase.storage.from("songs").remove([storagePath]);
    throw new Error("Gagal menyimpan metadata lagu.");
  }

  return mapSongRow(data as SongsRow);
}

export async function updateSong(
  id: string,
  patch: UpdateSongInput,
): Promise<Song | null> {
  const current = await getSong(id);
  if (!current) return null;

  const title = patch.title === undefined ? current.title : patch.title.trim();
  if (!title) {
    throw new Error("Judul lagu tidak boleh kosong.");
  }

  const { data, error } = await getSupabaseClient()
    .from("songs")
    .update({
      title,
      notes: patch.notes === undefined ? current.notes : patch.notes.trim(),
      duration_sec:
        patch.durationSec === undefined
          ? current.durationSec
          : patch.durationSec,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !data) return null;
  return mapSongRow(data as SongsRow);
}

export async function deleteSong(id: string): Promise<void> {
  const { data } = await getSupabaseClient()
    .from("songs")
    .delete()
    .eq("id", id)
    .select("storage_path");

  const removed = (data as { storage_path: string }[] | null) ?? [];
  if (removed.length === 1) {
    await getSupabaseClient()
      .storage.from("songs")
      .remove([removed[0].storage_path]);
  }

  const playing = getPlaybackState();
  if (playing?.songId === id) {
    setPlaybackState(null);
  }
}

/** URL `blob:` sementara untuk memutar lagu; null bila file tidak ada. */
export async function getSongAudioUrl(id: string): Promise<string | null> {
  const current = await getSong(id);
  if (!current) return null;
  const path = [
    current.relationshipId,
    current.id,
    current.fileName,
  ].join("/");
  const { data, error } = await getSupabaseClient()
    .storage.from("songs")
    .download(path);
  if (error || !data) return null;
  return createAudioUrl(data);
}

export function getPlaybackState(): NowPlayingState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(NOW_PLAYING_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as NowPlayingState;
    if (!parsed || typeof parsed.songId !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setPlaybackState(state: NowPlayingState | null): void {
  if (typeof window === "undefined") return;
  try {
    if (state === null) {
      window.localStorage.removeItem(NOW_PLAYING_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(NOW_PLAYING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Status pemutaran bersifat sementara; gagal menyimpan bukan masalah.
  }
}

/**
 * Ikuti perubahan status dari tab lain (event `storage` hanya terkirim ke tab
 * lain, jadi tab penulis tidak memicu dirinya sendiri).
 */
export function subscribePlaybackState(
  listener: (state: NowPlayingState | null) => void,
): () => void {
  if (typeof window === "undefined") return () => {};

  const handler = (event: StorageEvent) => {
    if (event.key !== NOW_PLAYING_STORAGE_KEY) return;
    listener(getPlaybackState());
  };

  window.addEventListener("storage", handler);
  return () => window.removeEventListener("storage", handler);
}

/** Id unik per tab, dipakai agar tab tidak mengikuti statusnya sendiri. */
export function createTabId(): string {
  return `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
