"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { useEscapeClose } from "@/lib/use-escape-close";
import { createAudioUrl, revokeAudioUrl } from "@/lib/audio-store";
import {
  MAX_SONG_BYTES,
  SONG_FILE_ACCEPT,
  createSong,
  formatFileSize,
  updateSong,
  validateSongFile,
} from "@/services/songs";
import type { Song } from "@/types";

interface SongUploadModalProps {
  relationshipId: string;
  uploaderId: string;
  onClose: () => void;
  onCreated: (song: Song) => void;
  /** Dipanggil setelah durasi lagu berhasil dibaca di latar belakang. */
  onDurationDetected?: () => void;
}

/** Baca durasi dari file tanpa mengunggah apa pun ke server. */
function readAudioDuration(file: File): Promise<number | null> {
  const url = createAudioUrl(file);
  if (!url || typeof Audio === "undefined") return Promise.resolve(null);

  return new Promise<number | null>((resolve) => {
    const audio = new Audio();
    let settled = false;

    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      audio.removeAttribute("src");
      revokeAudioUrl(url);
      resolve(value);
    };

    const timeoutId = window.setTimeout(() => finish(null), 1500);
    audio.preload = "metadata";
    audio.onloadedmetadata = () =>
      finish(Number.isFinite(audio.duration) ? audio.duration : null);
    audio.onerror = () => finish(null);
    audio.src = url;
  });
}

function titleFromFileName(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export function SongUploadModal({
  relationshipId,
  uploaderId,
  onClose,
  onCreated,
  onDurationDetected,
}: SongUploadModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEscapeClose(!isSubmitting, onClose);

  function handleSelectFile(nextFile: File | null) {
    setFile(nextFile);
    setError(null);
    if (!nextFile) return;

    const fileError = validateSongFile(nextFile);
    if (fileError) {
      setError(fileError);
      return;
    }
    if (!title.trim()) {
      setTitle(titleFromFileName(nextFile.name));
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!file) {
      setError("Pilih file lagu dulu ya.");
      return;
    }
    const fileError = validateSongFile(file);
    if (fileError) {
      setError(fileError);
      return;
    }
    if (!title.trim()) {
      setError("Judul lagu tidak boleh kosong.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const song = await createSong({
        relationshipId,
        uploaderId,
        title,
        notes,
        file,
      });
      onCreated(song);
      onClose();

      // Durasi dibaca setelah lagu tersimpan supaya dialog tidak menunggu.
      void readAudioDuration(file).then(async (duration) => {
        if (!duration) return;
        await updateSong(song.id, { durationSec: Math.round(duration) });
        onDurationDetected?.();
      });
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Lagu gagal disimpan. Coba lagi ya.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className="bg-midnight-ink/45 fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="song-upload-title"
        className="bg-cosmic-cream max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 shadow-xl sm:rounded-3xl sm:p-7"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-dusty-rose font-sans text-[10px] font-semibold tracking-[0.18em] uppercase">
              Lagu Kita
            </p>
            <h2
              id="song-upload-title"
              className="text-deep-burgundy mt-1 font-serif text-2xl font-semibold"
            >
              Unggah Lagu
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Tutup dialog unggah lagu"
            className="border-deep-burgundy/15 text-deep-burgundy hover:bg-blush-pink/40 flex h-11 w-11 items-center justify-center rounded-full border transition disabled:opacity-50"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 flex flex-col gap-4">
          <div>
            <label
              htmlFor="song-file"
              className="text-deep-burgundy font-sans text-xs font-semibold tracking-wide uppercase"
            >
              File lagu
            </label>
            <div className="border-deep-burgundy/25 mt-1.5 rounded-2xl border border-dashed bg-white/70 p-4">
              <input
                ref={fileInputRef}
                id="song-file"
                type="file"
                accept={SONG_FILE_ACCEPT}
                onChange={(event) =>
                  handleSelectFile(event.target.files?.[0] ?? null)
                }
                aria-describedby="song-file-hint"
                className="text-midnight-ink file:bg-deep-burgundy file:text-cosmic-cream block w-full font-sans text-xs file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:px-3.5 file:py-2 file:font-sans file:text-xs file:font-semibold"
              />
              <p
                id="song-file-hint"
                className="text-midnight-ink/60 mt-2 font-sans text-[11px] leading-relaxed"
              >
                mp3, m4a, ogg, atau wav · maksimal{" "}
                {formatFileSize(MAX_SONG_BYTES)} per lagu.
              </p>
              {file ? (
                <p className="text-deep-burgundy mt-1 font-sans text-[11px]">
                  {file.name} · {formatFileSize(file.size)}
                </p>
              ) : null}
            </div>
          </div>

          <div>
            <label
              htmlFor="song-title"
              className="text-deep-burgundy font-sans text-xs font-semibold tracking-wide uppercase"
            >
              Judul lagu
            </label>
            <input
              id="song-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={80}
              placeholder="Contoh: Apple"
              className="border-deep-burgundy/15 text-midnight-ink placeholder:text-midnight-ink/30 focus:border-dusty-rose mt-2 w-full rounded-xl border bg-white px-3.5 py-2.5 font-sans text-sm focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="song-notes"
              className="text-deep-burgundy font-sans text-xs font-semibold tracking-wide uppercase"
            >
              Catatan{" "}
              <span className="font-normal normal-case">(opsional)</span>
            </label>
            <textarea
              id="song-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              maxLength={280}
              placeholder="Ditulis untuk siapa, atau cerita di balik lagu ini…"
              className="border-deep-burgundy/15 text-midnight-ink placeholder:text-midnight-ink/30 focus:border-dusty-rose mt-2 w-full resize-none rounded-xl border bg-white px-3.5 py-2.5 font-sans text-sm focus:outline-none"
            />
          </div>

          {error ? (
            <p
              role="alert"
              className="bg-blush-pink/50 text-deep-burgundy rounded-xl px-3.5 py-2 font-sans text-xs leading-relaxed"
            >
              {error}
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="border-deep-burgundy/20 text-deep-burgundy rounded-full border px-4 py-2.5 font-sans text-sm font-semibold transition hover:bg-white disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="bg-deep-burgundy text-cosmic-cream hover:bg-dusty-rose inline-flex items-center gap-2 rounded-full px-5 py-2.5 font-sans text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon name="upload" size={15} />
              {isSubmitting ? "Menyimpan lagu…" : "Simpan lagu"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
