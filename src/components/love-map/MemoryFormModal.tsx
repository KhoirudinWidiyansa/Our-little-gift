"use client";

import { useEffect, useRef, useState } from "react";
import type { Memory, MemoryCategory } from "@/types";
import { Icon } from "@/components/ui/Icon";
import { PhotoUploader } from "@/components/love-map/PhotoUploader";
import { LeafletMap } from "@/components/love-map/LeafletMap";
import { useEscapeClose } from "@/lib/use-escape-close";
import {
  GeoError,
  formatCoordinates,
  getCurrentPosition,
  reverseGeocode,
  type GeoPoint,
} from "@/lib/geo";

interface MemoryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description: string;
    memoryDate: string;
    category: MemoryCategory;
    locationName?: string;
    address?: string;
    latitude?: number | null;
    longitude?: number | null;
    /** File foto baru untuk diunggah ke bucket 'memory_photos'. */
    photoFiles?: File[];
    /** Path foto lama yang dipertahankan saat menyunting. */
    keepPhotoPaths?: string[];
  }) => Promise<void>;
  editingMemory?: Memory | null;
}

const CATEGORY_OPTIONS: { id: MemoryCategory; label: string }[] = [
  { id: "travel", label: "Jalan-Jalan" },
  { id: "food", label: "Kuliner" },
  { id: "everyday", label: "Hari Biasa" },
  { id: "milestone", label: "Momen Penting" },
  { id: "other", label: "Lainnya" },
];

export function MemoryFormModal({
  isOpen,
  onClose,
  onSubmit,
  editingMemory,
}: MemoryFormModalProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [memoryDate, setMemoryDate] = useState("");
  const [category, setCategory] = useState<MemoryCategory>("travel");
  const [locationName, setLocationName] = useState("");
  const [address, setAddress] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [photos, setPhotos] = useState<string[]>([]);
  // File foto baru (paralel dengan ekor `photos`) & path foto lama (paralel penuh).
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoPaths, setPhotoPaths] = useState<(string | null)[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [placeNote, setPlaceNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Mencegah hasil reverse geocode yang terlambat menimpa pilihan terbaru.
  const resolveRequestRef = useRef(0);

  useEffect(() => {
    if (editingMemory) {
      setTitle(editingMemory.title);
      setDescription(editingMemory.description);
      setMemoryDate(editingMemory.memoryDate);
      setCategory(editingMemory.category);
      setLocationName(editingMemory.location?.locationName || "");
      setAddress(editingMemory.location?.address || "");
      setLatitude(editingMemory.location?.latitude ?? null);
      setLongitude(editingMemory.location?.longitude ?? null);
      setPhotos(editingMemory.photos.map((p) => p.storageUrl));
      setPhotoPaths(editingMemory.photos.map((p) => p.storagePath ?? null));
      setPhotoFiles([]);
    } else {
      setTitle("");
      setDescription("");
      setMemoryDate(new Date().toISOString().split("T")[0]);
      setCategory("travel");
      setLocationName("");
      setAddress("");
      setLatitude(null);
      setLongitude(null);
      setPhotos([]);
    }
    setError(null);
    setPlaceNote(null);
    resolveRequestRef.current += 1;
  }, [editingMemory, isOpen]);

  useEscapeClose(isOpen && !isSubmitting, onClose);

  if (!isOpen) return null;

  /** Pasang titik dan terjemahkan koordinatnya jadi nama tempat. */
  async function applyPoint(point: GeoPoint) {
    setLatitude(point.latitude);
    setLongitude(point.longitude);

    const requestId = resolveRequestRef.current + 1;
    resolveRequestRef.current = requestId;
    setPlaceNote("Mencari nama tempat dari koordinat…");

    const place = await reverseGeocode(point.latitude, point.longitude);
    if (resolveRequestRef.current !== requestId) return;

    if (place) {
      setLocationName(place.locationName);
      if (place.address) setAddress(place.address);
      setPlaceNote(null);
    } else {
      setPlaceNote(
        "Nama tempat tidak terbaca otomatis. Isi kolom nama lokasi secara manual.",
      );
    }
  }

  async function handleGetGPS() {
    setError(null);
    setIsLocating(true);
    try {
      await applyPoint(await getCurrentPosition());
    } catch (err) {
      setError(
        err instanceof GeoError
          ? err.message
          : "Gagal membaca lokasi perangkat.",
      );
    } finally {
      setIsLocating(false);
    }
  }

  function handleClearPoint() {
    resolveRequestRef.current += 1;
    setLatitude(null);
    setLongitude(null);
    setPlaceNote(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError("Judul kenangan tidak boleh kosong.");
      return;
    }
    if (!memoryDate) {
      setError("Pilih tanggal kenangan.");
      return;
    }

    try {
      setIsSubmitting(true);
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        memoryDate,
        category,
        locationName: locationName.trim() || undefined,
        address: address.trim() || undefined,
        latitude,
        longitude,
        photoFiles,
        keepPhotoPaths: editingMemory
          ? photoPaths.filter((p): p is string => p !== null)
          : undefined,
      });
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gagal menyimpan kenangan.";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="memory-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-midnight-ink/60 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-lg max-h-[90vh] flex-col overflow-y-auto rounded-3xl border border-deep-burgundy/10 bg-white p-6 shadow-2xl sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-deep-burgundy/10 pb-4">
          <div>
            <h2
              id="memory-form-title"
              className="font-serif text-2xl font-semibold text-deep-burgundy"
            >
              {editingMemory ? "Sunting Kenangan" : "Tambah Kenangan Baru"}
            </h2>
            <p className="mt-1 font-hand text-sm text-dusty-rose">
              Tandai cerita perjalanan hubungan kalian
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form"
            className="rounded-full p-2 text-midnight-ink/50 hover:bg-blush-pink/40 hover:text-deep-burgundy transition"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          {error ? (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-sans text-xs text-rose-700"
            >
              {error}
            </div>
          ) : null}

          {/* Judul & Tanggal */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="memory-title"
                className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy/70 mb-1.5"
              >
                Judul Kenangan *
              </label>
              <input
                id="memory-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Senja di Danau"
                className="w-full rounded-xl border border-deep-burgundy/15 bg-white px-3.5 py-2 font-sans text-sm text-midnight-ink placeholder:text-midnight-ink/30 focus:border-dusty-rose focus:outline-none focus:ring-2 focus:ring-dusty-rose/20"
              />
            </div>

            <div>
              <label
                htmlFor="memory-date"
                className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy/70 mb-1.5"
              >
                Tanggal *
              </label>
              <input
                id="memory-date"
                type="date"
                value={memoryDate}
                onChange={(e) => setMemoryDate(e.target.value)}
                className="w-full rounded-xl border border-deep-burgundy/15 bg-white px-3.5 py-2 font-sans text-sm text-midnight-ink focus:border-dusty-rose focus:outline-none focus:ring-2 focus:ring-dusty-rose/20"
              />
            </div>
          </div>

          {/* Kategori */}
          <div>
            <label className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy/70 mb-1.5">
              Kategori
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setCategory(opt.id)}
                  className={`rounded-full px-3.5 py-1.5 font-sans text-xs transition ${
                    category === opt.id
                      ? "bg-deep-burgundy font-medium text-cosmic-cream shadow-sm"
                      : "border border-deep-burgundy/15 bg-white text-midnight-ink/80 hover:border-dusty-rose/50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Lokasi (US-LM-02): titik peta + nama tempat */}
          <div className="flex flex-col gap-3 rounded-2xl border border-deep-burgundy/10 bg-cosmic-cream/30 p-3.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="memory-location"
                className="font-sans text-xs font-semibold tracking-wider text-deep-burgundy/70 uppercase"
              >
                Nama Lokasi / Tempat
              </label>
              <button
                type="button"
                onClick={handleGetGPS}
                disabled={isLocating}
                className="inline-flex items-center gap-1 font-sans text-xs font-medium text-dusty-rose hover:text-deep-burgundy disabled:opacity-60"
              >
                <Icon name="location" size={13} />
                {isLocating ? "Mencari lokasi…" : "Gunakan GPS"}
              </button>
            </div>
            <input
              id="memory-location"
              type="text"
              value={locationName}
              onChange={(e) => setLocationName(e.target.value)}
              placeholder="Contoh: Pantai Pasir Putih, Kafe Dekat Kanal"
              className="w-full rounded-xl border border-deep-burgundy/15 bg-white px-3.5 py-2 font-sans text-sm text-midnight-ink placeholder:text-midnight-ink/30 focus:border-dusty-rose focus:outline-none"
            />

            <div className="overflow-hidden rounded-2xl border border-deep-burgundy/10">
              <LeafletMap
                ariaLabel="Peta pemilih titik lokasi kenangan. Ketuk peta untuk menandai tempat."
                points={[]}
                pickerValue={
                  latitude !== null && longitude !== null
                    ? { latitude, longitude }
                    : null
                }
                onPick={applyPoint}
                className="h-52"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-sans text-[11px] text-midnight-ink/60">
                {latitude !== null && longitude !== null
                  ? `Titik: ${formatCoordinates(latitude, longitude)}`
                  : "Ketuk peta atau pakai GPS untuk menandai titik lokasi."}
              </span>
              {latitude !== null && longitude !== null ? (
                <button
                  type="button"
                  onClick={handleClearPoint}
                  className="font-sans text-[11px] text-midnight-ink/50 underline underline-offset-2 hover:text-deep-burgundy"
                >
                  Hapus titik
                </button>
              ) : null}
            </div>

            {placeNote ? (
              <p className="font-sans text-[11px] text-dusty-rose">
                {placeNote}
              </p>
            ) : null}
          </div>

          {/* Alamat lengkap */}
          <div>
            <label
              htmlFor="memory-address"
              className="mb-1.5 block font-sans text-xs font-semibold tracking-wider text-deep-burgundy/70 uppercase"
            >
              Alamat (opsional)
            </label>
            <input
              id="memory-address"
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Terisi otomatis dari titik peta"
              className="w-full rounded-xl border border-deep-burgundy/15 bg-white px-3.5 py-2 font-sans text-sm text-midnight-ink placeholder:text-midnight-ink/30 focus:border-dusty-rose focus:outline-none"
            />
          </div>

          {/* Deskripsi */}
          <div>
            <label
              htmlFor="memory-desc"
              className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy/70 mb-1.5"
            >
              Cerita Kenangan
            </label>
            <textarea
              id="memory-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ceritakan momen manis atau hal yang membuat hari itu istimewa..."
              className="w-full rounded-xl border border-deep-burgundy/15 bg-white px-3.5 py-2 font-sans text-sm leading-relaxed text-midnight-ink placeholder:text-midnight-ink/30 focus:border-dusty-rose focus:outline-none focus:ring-2 focus:ring-dusty-rose/20"
            />
          </div>

          {/* Photo Uploader (US-LM-03) */}
          <PhotoUploader
            photos={photos}
            files={photoFiles}
            onChange={(nextPhotos, nextFiles) => {
              setPhotos(nextPhotos);
              setPhotoFiles(nextFiles);
              // Samakan panjang paths: foto baru berpath null.
              setPhotoPaths((prev) => {
                const kept = nextPhotos.slice(0, nextPhotos.length - nextFiles.length);
                const next = kept.map(
                  (_, i) => prev[i] ?? null,
                );
                return [...next, ...Array(nextFiles.length).fill(null)];
              });
            }}
            maxPhotos={4}
          />

          <div className="mt-2 flex items-center justify-end gap-3 border-t border-deep-burgundy/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-full px-5 py-2 font-sans text-sm text-midnight-ink/60 hover:text-midnight-ink"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-full bg-deep-burgundy px-6 py-2.5 font-sans text-sm font-semibold text-cosmic-cream shadow transition hover:bg-dusty-rose disabled:opacity-50"
            >
              {isSubmitting ? "Menyimpan…" : editingMemory ? "Simpan Perubahan" : "Simpan Kenangan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
