/**
 * Penyimpanan file audio di perangkat.
 *
 * Metadata lagu cukup di localStorage, tapi file audio tidak (kuota
 * localStorage ±5 MB), jadi blob disimpan di IndexedDB. Bila IndexedDB tidak
 * tersedia (mode privat ketat, jsdom saat test), dipakai penyimpanan memori
 * supaya aplikasi tidak pecah — dengan konsekuensi file hilang saat reload.
 */

const DB_NAME = "olu-media";
const DB_VERSION = 1;
const STORE_NAME = "audio";

interface StoredAudio {
  id: string;
  blob: Blob;
}

const memoryStore = new Map<string, Blob>();
let dbPromise: Promise<IDBDatabase> | null = null;
let isUnavailable = false;

function hasIndexedDb(): boolean {
  return typeof window !== "undefined" && "indexedDB" in window;
}

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(new Error("Database media sedang dipakai tab lain."));
  }).catch((error: unknown) => {
    dbPromise = null;
    throw error;
  });

  return dbPromise;
}

function runTransaction<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, mode);
        const request = action(transaction.objectStore(STORE_NAME));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        transaction.onabort = () => reject(transaction.error);
      }),
  );
}

/** Simpan (atau ganti) blob audio untuk satu lagu. */
export async function saveAudioBlob(id: string, blob: Blob): Promise<void> {
  if (!hasIndexedDb() || isUnavailable) {
    memoryStore.set(id, blob);
    return;
  }

  try {
    const stored: StoredAudio = { id, blob };
    await runTransaction("readwrite", (store) => store.put(stored));
    memoryStore.delete(id);
  } catch {
    // Kuota penuh / IDB diblokir: simpan di memori agar sesi ini tetap jalan.
    isUnavailable = true;
    memoryStore.set(id, blob);
  }
}

export async function loadAudioBlob(id: string): Promise<Blob | null> {
  if (!hasIndexedDb() || isUnavailable) {
    return memoryStore.get(id) ?? null;
  }

  try {
    const stored = await runTransaction<StoredAudio | undefined>(
      "readonly",
      (store) => store.get(id),
    );
    return stored?.blob ?? memoryStore.get(id) ?? null;
  } catch {
    return memoryStore.get(id) ?? null;
  }
}

export async function deleteAudioBlob(id: string): Promise<void> {
  memoryStore.delete(id);
  if (!hasIndexedDb() || isUnavailable) return;

  try {
    await runTransaction("readwrite", (store) => store.delete(id));
  } catch {
    // Tidak ada yang bisa dilakukan: metadata tetap dihapus oleh pemanggil.
  }
}

/** URL sementara untuk elemen <audio>; null bila browser tidak mendukung. */
export function createAudioUrl(blob: Blob): string | null {
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    return null;
  }
  return URL.createObjectURL(blob);
}

export function revokeAudioUrl(url: string | null): void {
  if (!url) return;
  if (typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
    URL.revokeObjectURL(url);
  }
}

/** Hanya untuk test: bersihkan penyimpanan memori antar kasus uji. */
export function resetAudioMemoryStore(): void {
  memoryStore.clear();
}
