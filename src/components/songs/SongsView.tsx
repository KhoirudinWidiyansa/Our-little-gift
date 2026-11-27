"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { SongUploadModal } from "@/components/songs/SongUploadModal";
import { useAuth } from "@/contexts/AuthContext";
import { revokeAudioUrl } from "@/lib/audio-store";
import { useEscapeClose } from "@/lib/use-escape-close";
import { formatDateID, formatRelativeDate } from "@/lib/date";
import {
  createTabId,
  deleteSong,
  formatAudioDuration,
  formatFileSize,
  getSongAudioUrl,
  listSongs,
  setPlaybackState,
  subscribePlaybackState,
  updateSong,
} from "@/services/songs";
import type { NowPlayingState, Song } from "@/types";

type SongFilter = "all" | "mine" | "partner";

/** Selisih posisi (detik) yang masih dianggap "sedang di titik yang sama". */
const FOLLOW_TOLERANCE_SEC = 2;

export function SongsView() {
  const { session } = useAuth();
  // Fallback ke relationship demo, sama seperti view lain saat sesi belum ada.
  const relationshipId = session?.relationship?.id || "rel_1";
  const currentUserId = session?.user.id || "user_a";
  const partnerName = session?.partner?.displayName ?? "Pasangan";

  const [songs, setSongs] = useState<Song[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<SongFilter>("all");
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [currentId, setCurrentId] = useState<string | null>(null);
  const [audioSource, setAudioSource] = useState<{
    songId: string;
    url: string | null;
  } | null>(null);
  const [audioFailure, setAudioFailure] = useState<{
    songId: string;
    message: string;
  } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [listenTogether, setListenTogether] = useState(false);
  const [remoteState, setRemoteState] = useState<NowPlayingState | null>(null);

  const [pendingDelete, setPendingDelete] = useState<Song | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tabIdRef = useRef(createTabId());
  const startAtRef = useRef<number | null>(null);
  const shouldPlayRef = useRef(false);
  const suppressBroadcastRef = useRef(false);
  const lastBroadcastSecondRef = useRef(-1);
  const currentIdRef = useRef<string | null>(null);
  const listenTogetherRef = useRef(false);
  // Hanya tab "pemimpin" yang menyiarkan posisi; tab pengikut tidak, supaya
  // dua tab tidak saling menarik posisi bolak-balik (echo).
  const isLeaderRef = useRef(true);

  useEscapeClose(pendingDelete !== null && !isDeleting, () =>
    setPendingDelete(null),
  );

  const refreshSongs = useCallback(async () => {
    if (!relationshipId) return;
    try {
      const next = await listSongs(relationshipId);
      setSongs(next);
      setLoadError(null);
    } catch {
      setLoadError("Daftar lagu gagal dimuat. Coba muat ulang halaman ini.");
    } finally {
      setIsLoading(false);
    }
  }, [relationshipId]);

  useEffect(() => {
    // Dijadwalkan sesudah commit: pengambilan data tidak menahan render awal.
    const timer = window.setTimeout(() => {
      void refreshSongs();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshSongs]);

  useEffect(() => {
    currentIdRef.current = currentId;
  }, [currentId]);

  useEffect(() => {
    listenTogetherRef.current = listenTogether;
  }, [listenTogether]);

  // Ambil file audio lagu yang dipilih, lalu bebaskan URL-nya saat berganti.
  useEffect(() => {
    if (!currentId) return;

    let isActive = true;
    let createdUrl: string | null = null;

    void getSongAudioUrl(currentId).then((url) => {
      if (!isActive) {
        revokeAudioUrl(url);
        return;
      }
      createdUrl = url;
      setAudioSource({ songId: currentId, url });
      if (!url) {
        setAudioFailure({
          songId: currentId,
          message:
            "File audio lagu ini tidak ditemukan di perangkat ini. Coba unggah ulang.",
        });
      }
    });

    return () => {
      isActive = false;
      revokeAudioUrl(createdUrl);
    };
  }, [currentId]);

  const audioUrl = audioSource?.songId === currentId ? audioSource.url : null;
  const audioError =
    audioFailure?.songId === currentId ? audioFailure.message : null;

  // Terapkan posisi awal / autoplay setelah sumber audio siap.
  useEffect(() => {
    const element = audioRef.current;
    if (!element || !audioUrl) return;

    const startAt = startAtRef.current;
    if (startAt !== null) {
      element.currentTime = Math.min(startAt, element.duration || startAt);
      startAtRef.current = null;
    }
    element.volume = volume;
    if (shouldPlayRef.current) {
      void element.play().catch(() => {
        setIsPlaying(false);
      });
    }
    // `volume` sengaja tidak masuk daftar: perubahan volume ditangani terpisah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [audioUrl]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  const broadcast = useCallback(
    (
      position: number,
      options: { together?: boolean; force?: boolean } = {},
    ) => {
      if (!currentIdRef.current || !currentUserId) return;
      if (suppressBroadcastRef.current) return;
      if (!isLeaderRef.current && !options.force) return;

      setPlaybackState({
        songId: currentIdRef.current,
        userId: currentUserId,
        tabId: tabIdRef.current,
        isPlaying: !audioRef.current?.paused,
        positionSec: Math.max(0, Math.round(position)),
        listenTogether: options.together ?? listenTogetherRef.current,
        updatedAt: new Date().toISOString(),
      });
    },
    [currentUserId],
  );

  /** Nyalakan/matikan sinkronisasi; langsung diberitahukan ke tab lain. */
  function toggleListenTogether() {
    const next = !listenTogether;
    setListenTogether(next);
    listenTogetherRef.current = next;
    isLeaderRef.current = true;
    broadcast(audioRef.current?.currentTime ?? positionSec, {
      together: next,
      force: true,
    });
  }

  // Kabari tab lain secara berkala selama lagu berjalan.
  useEffect(() => {
    if (!isPlaying || !currentId) return;

    const timer = window.setInterval(() => {
      const element = audioRef.current;
      if (element && isLeaderRef.current) broadcast(element.currentTime);
    }, 4000);

    return () => window.clearInterval(timer);
  }, [isPlaying, currentId, broadcast]);

  const applyRemoteState = useCallback((state: NowPlayingState) => {
    isLeaderRef.current = false;
    suppressBroadcastRef.current = true;
    window.setTimeout(() => {
      suppressBroadcastRef.current = false;
    }, 600);

    if (state.songId !== currentIdRef.current) {
      startAtRef.current = state.positionSec;
      shouldPlayRef.current = state.isPlaying;
      setPositionSec(state.positionSec);
      setCurrentId(state.songId);
      return;
    }

    const element = audioRef.current;
    if (!element) return;

    if (
      Math.abs(element.currentTime - state.positionSec) > FOLLOW_TOLERANCE_SEC
    ) {
      element.currentTime = state.positionSec;
    }
    setPositionSec(state.positionSec);
    if (state.isPlaying) {
      void element.play().catch(() => setIsPlaying(false));
    } else {
      element.pause();
    }
  }, []);

  // Ikuti status dari tab lain bila "Putar untuk berdua" aktif.
  useEffect(() => {
    return subscribePlaybackState((state) => {
      if (!state || state.tabId === tabIdRef.current) return;
      setRemoteState(state);
      if (!listenTogetherRef.current || !state.listenTogether) return;
      applyRemoteState(state);
    });
  }, [applyRemoteState]);

  const currentSong = useMemo(
    () => songs.find((song) => song.id === currentId) ?? null,
    [songs, currentId],
  );

  const remoteSong = useMemo(
    () =>
      remoteState
        ? (songs.find((song) => song.id === remoteState.songId) ?? null)
        : null,
    [songs, remoteState],
  );

  const visibleSongs = useMemo(() => {
    if (filter === "mine") {
      return songs.filter((song) => song.uploaderId === currentUserId);
    }
    if (filter === "partner") {
      return songs.filter((song) => song.uploaderId !== currentUserId);
    }
    return songs;
  }, [songs, filter, currentUserId]);

  const uploaderName = useCallback(
    (uploaderId: string) =>
      uploaderId === currentUserId ? "Aku" : partnerName,
    [currentUserId, partnerName],
  );

  const currentIndex = useMemo(
    () => songs.findIndex((song) => song.id === currentId),
    [songs, currentId],
  );

  /** Pilih lagu (memuat sumber audionya); lagu yang sama berarti play/pause. */
  function playSong(song: Song, fromSec = 0) {
    if (song.id === currentId) {
      togglePlay();
      return;
    }
    playFromLibrary(song, fromSec);
  }

  function playFromLibrary(song: Song, fromSec = 0) {
    isLeaderRef.current = true;
    startAtRef.current = fromSec;
    shouldPlayRef.current = true;
    setPositionSec(fromSec);
    setDurationSec(song.durationSec ?? 0);
    setCurrentId(song.id);
  }

  function togglePlay() {
    const element = audioRef.current;
    if (!element || !currentId) return;
    isLeaderRef.current = true;
    if (element.paused) {
      void element.play().catch(() => setIsPlaying(false));
    } else {
      element.pause();
    }
  }

  function playAdjacent(direction: 1 | -1) {
    if (songs.length === 0) return;
    const nextIndex =
      currentIndex === -1
        ? 0
        : (currentIndex + direction + songs.length) % songs.length;
    const nextSong = songs[nextIndex];
    if (!nextSong) return;
    playFromLibrary(nextSong);
  }

  function handleSeek(value: number) {
    const element = audioRef.current;
    isLeaderRef.current = true;
    setPositionSec(value);
    if (!element) return;
    element.currentTime = value;
    lastBroadcastSecondRef.current = -1;
    broadcast(value, { force: true });
  }

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setIsDeleting(true);

    try {
      await deleteSong(pendingDelete.id);
      if (pendingDelete.id === currentId) {
        audioRef.current?.pause();
        setCurrentId(null);
        setIsPlaying(false);
        setPositionSec(0);
        setDurationSec(0);
      }
      if (remoteState?.songId === pendingDelete.id) {
        setRemoteState(null);
      }
      setNotice(`Lagu “${pendingDelete.title}” sudah dihapus.`);
      setPendingDelete(null);
      await refreshSongs();
    } catch {
      setNotice("Lagu gagal dihapus. Coba lagi ya.");
    } finally {
      setIsDeleting(false);
    }
  }

  const totalBytes = songs.reduce((sum, song) => sum + song.sizeBytes, 0);
  const showRemoteBanner =
    remoteState !== null &&
    remoteSong !== null &&
    !(listenTogether && remoteState.songId === currentId);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <section className="border-deep-burgundy/10 from-blush-pink/45 via-cosmic-cream to-stardust-gold/20 rounded-[28px] border bg-gradient-to-br px-5 py-6 sm:px-7 sm:py-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <p className="text-dusty-rose font-sans text-[10px] font-semibold tracking-[0.18em] uppercase">
              Lagu Kita
            </p>
            <h1 className="text-deep-burgundy mt-1.5 font-serif text-3xl font-semibold sm:text-4xl">
              Our Songs
            </h1>
            <p className="text-midnight-ink/70 mt-2 max-w-lg font-sans text-sm leading-relaxed">
              Semua lagu yang kalian tulis dan rekam sendiri, di satu tempat.
              Unggah, putar, dan dengarkan berdua.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleListenTogether}
              aria-pressed={listenTogether}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 font-sans text-xs font-semibold transition ${
                listenTogether
                  ? "border-dusty-rose bg-dusty-rose text-cosmic-cream"
                  : "border-deep-burgundy/20 text-deep-burgundy bg-white/80 hover:bg-white"
              }`}
            >
              <Icon name="volume" size={15} />
              {listenTogether ? "Dengar bersama: aktif" : "Putar untuk berdua"}
            </button>
            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="bg-deep-burgundy text-cosmic-cream hover:bg-dusty-rose inline-flex min-h-11 items-center gap-2 rounded-full px-5 font-sans text-xs font-semibold transition"
            >
              <Icon name="upload" size={15} />
              Unggah Lagu
            </button>
          </div>
        </div>
      </section>

      <div className="border-deep-burgundy/20 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed bg-white/60 px-4 py-3">
        <p className="text-midnight-ink/65 font-sans text-[11px] leading-relaxed">
          File tersimpan di perangkat ini, jadi kamu dan pasangan bisa membuka
          library yang sama dari browser ini.
        </p>
        <span className="text-midnight-ink/50 font-sans text-[11px]">
          {songs.length} lagu · {formatFileSize(totalBytes)}
        </span>
      </div>

      {notice ? (
        <p
          role="status"
          className="bg-blush-pink/45 text-deep-burgundy rounded-xl px-4 py-2.5 font-sans text-xs"
        >
          {notice}
        </p>
      ) : null}

      {showRemoteBanner && remoteState && remoteSong ? (
        <div className="border-deep-burgundy/25 flex flex-wrap items-center gap-3 rounded-2xl border border-dashed bg-white/80 px-4 py-3">
          <span
            aria-hidden="true"
            className="bg-dusty-rose h-2 w-2 shrink-0 rounded-full shadow-[0_0_0_4px_rgba(168,93,117,0.16)]"
          />
          <p className="text-midnight-ink/75 min-w-[12rem] flex-1 font-sans text-xs leading-relaxed">
            <span className="text-deep-burgundy font-semibold">
              {uploaderName(remoteState.userId)}
            </span>{" "}
            sedang memutar{" "}
            <span className="text-deep-burgundy font-semibold">
              {remoteSong.title}
            </span>
            {remoteState.isPlaying ? "" : " (dijeda)"}.
          </p>
          <button
            type="button"
            onClick={() => {
              setListenTogether(true);
              applyRemoteState(remoteState);
            }}
            className="border-deep-burgundy/20 text-deep-burgundy hover:bg-blush-pink/30 inline-flex min-h-11 items-center gap-2 rounded-full border bg-white px-4 font-sans text-xs font-semibold transition"
          >
            Ikut mendengar
          </button>
        </div>
      ) : null}

      <div
        role="group"
        aria-label="Saring lagu"
        className="flex flex-wrap items-center gap-2"
      >
        {(
          [
            { value: "all", label: "Semua" },
            { value: "mine", label: "Punyaku" },
            { value: "partner", label: "Punya pasangan" },
          ] as const
        ).map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={filter === option.value}
            onClick={() => setFilter(option.value)}
            className={`min-h-11 rounded-full border px-4 py-2 font-sans text-xs transition ${
              filter === option.value
                ? "border-deep-burgundy bg-deep-burgundy text-cosmic-cream"
                : "border-deep-burgundy/15 text-midnight-ink/70 bg-white/70 hover:bg-white"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="border-deep-burgundy/10 text-midnight-ink/60 rounded-2xl border bg-white/70 px-4 py-6 text-center font-sans text-sm">
          Memuat lagu kalian…
        </p>
      ) : loadError ? (
        <p
          role="alert"
          className="border-dusty-rose/40 bg-blush-pink/30 text-deep-burgundy rounded-2xl border px-4 py-6 text-center font-sans text-sm"
        >
          {loadError}
        </p>
      ) : songs.length === 0 ? (
        <div className="border-deep-burgundy/25 flex flex-col items-center justify-center rounded-3xl border border-dashed bg-white/60 px-6 py-14 text-center">
          <span className="bg-blush-pink/60 text-dusty-rose flex h-14 w-14 items-center justify-center rounded-full">
            <Icon name="music" size={24} />
          </span>
          <h2 className="text-deep-burgundy mt-4 font-serif text-xl font-semibold">
            Belum ada lagu di sini
          </h2>
          <p className="text-midnight-ink/65 mt-1 max-w-sm font-sans text-sm leading-relaxed">
            Unggah lagu original pertama kalian — mp3, m4a, ogg, atau wav —
            nanti pasangan bisa ikut mendengarkan.
          </p>
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="bg-deep-burgundy text-cosmic-cream hover:bg-dusty-rose mt-5 inline-flex min-h-11 items-center gap-2 rounded-full px-5 font-sans text-sm font-semibold transition"
          >
            <Icon name="plus" size={15} />
            Unggah Lagu
          </button>
        </div>
      ) : visibleSongs.length === 0 ? (
        <p className="border-deep-burgundy/10 text-midnight-ink/60 rounded-2xl border bg-white/70 px-4 py-6 text-center font-sans text-sm">
          Belum ada lagu untuk saringan ini.
        </p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {visibleSongs.map((song) => {
            const isCurrent = song.id === currentId;
            const isSongPlaying = isCurrent && isPlaying;

            return (
              <li
                key={song.id}
                className={`flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 transition ${
                  isCurrent
                    ? "border-dusty-rose/55 bg-blush-pink/25"
                    : "border-deep-burgundy/10 bg-white/80"
                }`}
              >
                <button
                  type="button"
                  onClick={() => playSong(song)}
                  aria-label={
                    isSongPlaying ? `Jeda ${song.title}` : `Putar ${song.title}`
                  }
                  className={`text-cosmic-cream flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${
                    isCurrent ? "bg-dusty-rose" : "bg-deep-burgundy"
                  } hover:opacity-90`}
                >
                  <Icon
                    name={isSongPlaying ? "pause" : "play"}
                    size={16}
                    filled={!isSongPlaying}
                  />
                </button>

                <div className="min-w-0 flex-1">
                  <p className="text-deep-burgundy truncate font-sans text-sm font-semibold">
                    {song.title}
                  </p>
                  <p className="text-midnight-ink/60 mt-0.5 font-sans text-[11px]">
                    {uploaderName(song.uploaderId)} ·{" "}
                    {formatRelativeDate(song.createdAt)} ·{" "}
                    {formatAudioDuration(song.durationSec)}
                  </p>
                  {song.notes ? (
                    <p className="text-midnight-ink/55 mt-1 line-clamp-2 font-sans text-[11px] leading-relaxed">
                      {song.notes}
                    </p>
                  ) : null}
                </div>

                {isSongPlaying ? (
                  <span className="bg-stardust-gold/35 text-deep-burgundy rounded-full px-2.5 py-1 font-sans text-[10px] font-semibold">
                    sedang diputar
                  </span>
                ) : null}

                <button
                  type="button"
                  onClick={() => setPendingDelete(song)}
                  aria-label={`Hapus ${song.title}`}
                  className="border-deep-burgundy/15 text-midnight-ink/60 hover:border-dusty-rose/50 hover:text-dusty-rose flex h-11 w-11 items-center justify-center rounded-full border transition"
                >
                  <Icon name="trash" size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {currentSong ? (
        <section
          aria-label="Pemutar lagu"
          className="border-deep-burgundy/15 rounded-3xl border bg-white/90 px-4 py-4 shadow-sm"
        >
          <audio
            ref={audioRef}
            src={audioUrl ?? undefined}
            preload="metadata"
            onPlay={() => {
              setIsPlaying(true);
              broadcast(audioRef.current?.currentTime ?? 0, { force: true });
            }}
            onPause={() => {
              setIsPlaying(false);
              broadcast(audioRef.current?.currentTime ?? 0, { force: true });
            }}
            onTimeUpdate={() => {
              const element = audioRef.current;
              if (!element) return;
              setPositionSec(element.currentTime);
              const second = Math.floor(element.currentTime);
              if (Math.abs(second - lastBroadcastSecondRef.current) >= 2) {
                lastBroadcastSecondRef.current = second;
                broadcast(element.currentTime);
              }
            }}
            onLoadedMetadata={() => {
              const element = audioRef.current;
              if (!element) return;
              const nextDuration = Number.isFinite(element.duration)
                ? element.duration
                : 0;
              setDurationSec(nextDuration);
              if (
                currentSong.durationSec === null &&
                nextDuration > 0 &&
                Number.isFinite(nextDuration)
              ) {
                void updateSong(currentSong.id, {
                  durationSec: Math.round(nextDuration),
                }).then(() => refreshSongs());
              }
            }}
            onEnded={() => {
              setIsPlaying(false);
              if (currentIndex >= 0 && currentIndex < songs.length - 1) {
                playAdjacent(1);
              } else {
                setPositionSec(durationSec);
                broadcast(durationSec);
              }
            }}
            className="sr-only"
          />

          <div className="flex flex-wrap items-center gap-3">
            <span
              aria-hidden="true"
              className="from-deep-burgundy to-dusty-rose text-cosmic-cream flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br font-serif text-base"
            >
              {currentSong.title.slice(0, 1).toUpperCase()}
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-deep-burgundy truncate font-sans text-sm font-semibold">
                {currentSong.title}
              </p>
              <p className="text-midnight-ink/55 truncate font-sans text-[11px]">
                {uploaderName(currentSong.uploaderId)} ·{" "}
                {formatDateID(new Date(currentSong.createdAt))}
              </p>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => playAdjacent(-1)}
                disabled={songs.length < 2}
                aria-label="Lagu sebelumnya"
                className="text-deep-burgundy hover:bg-blush-pink/40 flex h-11 w-11 items-center justify-center rounded-full transition disabled:opacity-40"
              >
                <Icon name="skip-back" size={16} filled />
              </button>
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Jeda lagu" : "Putar lagu"}
                className="bg-deep-burgundy text-cosmic-cream hover:bg-dusty-rose flex h-11 w-11 items-center justify-center rounded-full transition"
              >
                <Icon
                  name={isPlaying ? "pause" : "play"}
                  size={17}
                  filled={!isPlaying}
                />
              </button>
              <button
                type="button"
                onClick={() => playAdjacent(1)}
                disabled={songs.length < 2}
                aria-label="Lagu berikutnya"
                className="text-deep-burgundy hover:bg-blush-pink/40 flex h-11 w-11 items-center justify-center rounded-full transition disabled:opacity-40"
              >
                <Icon name="skip-forward" size={16} filled />
              </button>
            </div>

            <span className="text-midnight-ink/55 font-sans text-[11px] tabular-nums">
              {formatAudioDuration(Math.floor(positionSec))} /{" "}
              {formatAudioDuration(
                durationSec > 0 ? Math.floor(durationSec) : null,
              )}
            </span>

            <label className="text-midnight-ink/55 flex items-center gap-2 font-sans text-[11px]">
              <Icon name="volume" size={14} />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(event) => setVolume(Number(event.target.value))}
                aria-label="Volume"
                className="accent-dusty-rose h-1 w-20"
              />
            </label>
          </div>

          <div className="mt-3">
            <label htmlFor="song-seek" className="sr-only">
              Posisi lagu
            </label>
            <input
              id="song-seek"
              type="range"
              min={0}
              max={durationSec > 0 ? durationSec : 0}
              step={1}
              value={Math.min(positionSec, durationSec > 0 ? durationSec : 0)}
              onChange={(event) => handleSeek(Number(event.target.value))}
              className="accent-dusty-rose h-1.5 w-full"
            />
          </div>

          {audioError ? (
            <p
              role="alert"
              className="bg-blush-pink/40 text-deep-burgundy mt-2 rounded-xl px-3 py-2 font-sans text-[11px]"
            >
              {audioError}
            </p>
          ) : null}

          {listenTogether ? (
            <p className="text-midnight-ink/55 mt-2 font-sans text-[11px]">
              Dengar bersama aktif — play, jeda, dan geser posisi ikut
              tersinkron ke tab pasangan di perangkat ini.
            </p>
          ) : null}
        </section>
      ) : null}

      {isUploadOpen ? (
        <SongUploadModal
          relationshipId={relationshipId}
          uploaderId={currentUserId}
          onClose={() => setIsUploadOpen(false)}
          onCreated={(song) => {
            setNotice(`Lagu “${song.title}” tersimpan di library kalian.`);
            void refreshSongs();
          }}
          onDurationDetected={() => void refreshSongs()}
        />
      ) : null}

      {pendingDelete ? (
        <div
          className="bg-midnight-ink/45 fixed inset-0 z-50 flex items-center justify-center p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget && !isDeleting) {
              setPendingDelete(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="song-delete-title"
            className="bg-cosmic-cream w-full max-w-sm rounded-3xl p-6 shadow-xl"
          >
            <h2
              id="song-delete-title"
              className="text-deep-burgundy font-serif text-xl font-semibold"
            >
              Hapus lagu ini?
            </h2>
            <p className="text-midnight-ink/70 mt-2 font-sans text-sm leading-relaxed">
              “{pendingDelete.title}” akan dihapus dari library kalian beserta
              file audionya. Tindakan ini tidak bisa dibatalkan.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                disabled={isDeleting}
                className="border-deep-burgundy/20 text-deep-burgundy rounded-full border px-4 py-2.5 font-sans text-sm font-semibold transition hover:bg-white disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="bg-dusty-rose text-cosmic-cream hover:bg-deep-burgundy rounded-full px-4 py-2.5 font-sans text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isDeleting ? "Menghapus…" : "Hapus lagu"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
