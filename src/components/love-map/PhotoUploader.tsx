"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

interface PhotoUploaderProps {
  /** Pratinjau foto (data URL untuk foto baru, signed URL untuk foto lama). */
  photos: string[];
  /** File foto baru yang akan diunggah (paralel dengan ekor `photos`). */
  files: File[];
  onChange: (photos: string[], files: File[]) => void;
  maxPhotos?: number;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/jpg"];

export function PhotoUploader({
  photos,
  files,
  onChange,
  maxPhotos = 4,
}: PhotoUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setError(null);
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    if (photos.length + files.length > maxPhotos) {
      setError(`Maksimal ${maxPhotos} foto per kenangan.`);
      return;
    }

    const validFiles: File[] = [];
    for (const f of files) {
      if (!ALLOWED_TYPES.includes(f.type)) {
        setError("Hanya format JPG, PNG, atau WebP yang didukung.");
        return;
      }
      if (f.size > MAX_FILE_SIZE_BYTES) {
        setError(`Ukuran foto ${f.name} melebihi batas 5MB.`);
        return;
      }
      validFiles.push(f);
    }

    // Simpan File asli untuk diunggah ke bucket; pratinjau tetap data URL.
    Promise.all(
      validFiles.map(
        (file) =>
          new Promise<{ url: string; file: File }>((resolve) => {
            const reader = new FileReader();
            reader.onload = () =>
              resolve({ url: reader.result as string, file });
            reader.readAsDataURL(file);
          }),
      ),
    ).then((loaded) => {
      onChange(
        [...photos, ...loaded.map((item) => item.url)],
        [...files, ...loaded.map((item) => item.file)],
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
    });
  }

  function handleRemovePhoto(index: number) {
    const firstNewIndex = photos.length - files.length;
    const nextFiles =
      index >= firstNewIndex
        ? files.filter((_, i) => i !== index - firstNewIndex)
        : files;
    onChange(
      photos.filter((_, i) => i !== index),
      nextFiles,
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <label className="block font-sans text-xs font-semibold uppercase tracking-wider text-deep-burgundy/70">
        Foto Kenangan (Maks. {maxPhotos})
      </label>

      {error ? (
        <p className="font-sans text-xs text-rose-600 bg-rose-50 p-2 rounded-xl border border-rose-200">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        {photos.map((url, idx) => (
          <div
            key={idx}
            className="group relative h-20 w-20 overflow-hidden rounded-2xl border border-deep-burgundy/15 bg-cosmic-cream"
          >
            <img
              src={url}
              alt={`Kenangan ${idx + 1}`}
              className="h-full w-full object-cover"
            />
            <button
              type="button"
              onClick={() => handleRemovePhoto(idx)}
              aria-label="Hapus foto"
              className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-midnight-ink/80 text-white transition hover:bg-rose-600"
            >
              <Icon name="x" size={12} />
            </button>
          </div>
        ))}

        {photos.length < maxPhotos ? (
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl border border-dashed border-deep-burgundy/30 bg-cosmic-cream/40 text-deep-burgundy transition hover:border-dusty-rose hover:bg-white"
          >
            <Icon name="camera" size={20} />
            <span className="mt-1 font-sans text-[10px] font-medium">+ Foto</span>
          </button>
        ) : null}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={handleFileChange}
        />
      </div>
    </div>
  );
}
