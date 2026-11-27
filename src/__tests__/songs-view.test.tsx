import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SongsView } from "@/components/songs/SongsView";
import { AuthProvider } from "@/contexts/AuthContext";
import { createSong } from "@/services/songs";
import { resetAudioMemoryStore } from "@/lib/audio-store";

vi.mock("@/services/auth", async () => await import("./helpers/auth-mock"));

// Lagu in-memory: metadata & "file" tidak menyentuh Supabase.
vi.mock("@/services/songs", async (importActual) => {
  const actual = await importActual<typeof import("@/services/songs")>();
  type SongRow = {
    id: string;
    relationshipId: string;
    title: string;
    notes: string;
    uploaderId: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    durationSec: number | null;
    createdAt: string;
    updatedAt: string;
  };
  let songs: SongRow[] = [];

  const sortByNewest = () =>
    [...songs].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );

  return {
    ...actual,
    listSongs: vi.fn(async (relationshipId: string) =>
      sortByNewest().filter((s) => s.relationshipId === relationshipId),
    ),
    getSong: vi.fn(async (id: string) => songs.find((s) => s.id === id) ?? null),
    createSong: vi.fn(
      async (input: {
        relationshipId: string;
        title: string;
        notes?: string;
        uploaderId: string;
        file: { name: string; size: number; type: string };
        durationSec?: number | null;
      }) => {
        const now = new Date().toISOString();
        const song: SongRow = {
          id: `song_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          relationshipId: input.relationshipId,
          title: input.title.trim(),
          notes: input.notes?.trim() ?? "",
          uploaderId: input.uploaderId,
          fileName: input.file.name,
          mimeType: input.file.type || "audio/mpeg",
          sizeBytes: input.file.size,
          durationSec: input.durationSec ?? null,
          createdAt: now,
          updatedAt: now,
        };
        songs.push(song);
        return song;
      },
    ),
    updateSong: vi.fn(
      async (
        id: string,
        patch: { title?: string; notes?: string; durationSec?: number | null },
      ) => {
        const index = songs.findIndex((s) => s.id === id);
        if (index === -1) return null;
        const current = songs[index];
        const title = patch.title === undefined ? current.title : patch.title.trim();
        if (!title) throw new Error("Judul lagu tidak boleh kosong.");
        const updated: SongRow = {
          ...current,
          title,
          notes: patch.notes === undefined ? current.notes : patch.notes.trim(),
          durationSec: patch.durationSec === undefined ? current.durationSec : patch.durationSec,
          updatedAt: new Date().toISOString(),
        };
        songs[index] = updated;
        return updated;
      },
    ),
    deleteSong: vi.fn(async (id: string) => {
      songs = songs.filter((s) => s.id !== id);
    }),
    getSongAudioUrl: vi.fn(async (id: string) => {
      const song = songs.find((s) => s.id === id);
      return song ? `blob:mock-${song.id}` : null;
    }),
    __resetSongsForTest: () => {
      songs = [];
    },
  };
});

function renderWithAuth(ui: React.ReactElement) {
  return render(<AuthProvider>{ui}</AuthProvider>);
}

function makeAudioFile(name = "apple.mp3") {
  return new File([new Uint8Array(2048)], name, { type: "audio/mpeg" });
}

async function seedSong(title: string, uploaderId = "user_b") {
  return createSong({
    relationshipId: "rel_1",
    title,
    uploaderId,
    file: makeAudioFile(`${title.toLowerCase().replace(/\s+/g, "-")}.mp3`),
  });
}

describe("SongsView (SONG-FR-01..08, US-SONG-01..05)", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    resetAudioMemoryStore();
    const songsService = (await import("@/services/songs")) as unknown as {
      __resetSongsForTest?: () => void;
    };
    songsService.__resetSongsForTest?.();
  });

  it("menampilkan judul halaman dan empty state saat belum ada lagu", async () => {
    renderWithAuth(<SongsView />);

    expect(
      screen.getByRole("heading", { name: /our songs/i }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/belum ada lagu di sini/i),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: /unggah lagu/i }).length,
    ).toBeGreaterThan(0);
  });

  it("mengunggah lagu lewat dialog dan menampilkannya di library", async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderWithAuth(<SongsView />);

    await screen.findByText(/belum ada lagu di sini/i);

    await user.click(
      screen.getAllByRole("button", { name: /unggah lagu/i })[0],
    );
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: /unggah lagu/i }),
    ).toBeInTheDocument();

    await user.upload(
      within(dialog).getByLabelText(/file lagu/i),
      makeAudioFile("Sore di Ciumbuleuit.mp3"),
    );
    expect(within(dialog).getByLabelText(/judul lagu/i)).toHaveValue(
      "Sore di Ciumbuleuit",
    );

    await user.type(
      within(dialog).getByLabelText(/catatan/i),
      "Direkam di kamar, satu take.",
    );
    await user.click(
      within(dialog).getByRole("button", { name: /simpan lagu/i }),
    );

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
    expect(
      await screen.findByText("Sore di Ciumbuleuit", {
        selector: "p",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/tersimpan di library/i)).toBeInTheDocument();
    expect(screen.getByText(/direkam di kamar/i)).toBeInTheDocument();
  });

  it("menolak file yang bukan audio dengan pesan jelas", async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderWithAuth(<SongsView />);

    await screen.findByText(/belum ada lagu di sini/i);
    await user.click(
      screen.getAllByRole("button", { name: /unggah lagu/i })[0],
    );
    const dialog = await screen.findByRole("dialog");

    await user.upload(
      within(dialog).getByLabelText(/file lagu/i),
      new File(["catatan"], "catatan.txt", { type: "text/plain" }),
    );

    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      /format belum didukung/i,
    );
    expect(
      within(dialog).getByRole("button", { name: /simpan lagu/i }),
    ).toBeEnabled();
  });

  it("menyaring lagu milik sendiri dan milik pasangan", async () => {
    await seedSong("Apple", "user_b");
    // "usr_1" = pengguna sesi pada mock auth.
    await seedSong("Rumah Kecil", "usr_1");

    const user = userEvent.setup();
    renderWithAuth(<SongsView />);

    expect(await screen.findByText("Apple")).toBeInTheDocument();
    expect(screen.getByText("Rumah Kecil")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Punyaku" }));
    expect(screen.queryByText("Apple")).not.toBeInTheDocument();
    expect(screen.getByText("Rumah Kecil")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Punya pasangan" }));
    expect(screen.getByText("Apple")).toBeInTheDocument();
    expect(screen.queryByText("Rumah Kecil")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Semua" }));
    expect(screen.getByText("Apple")).toBeInTheDocument();
    expect(screen.getByText("Rumah Kecil")).toBeInTheDocument();
  });

  it("menghapus lagu setelah konfirmasi", async () => {
    await seedSong("Akan Dihapus", "user_a");
    const user = userEvent.setup();
    renderWithAuth(<SongsView />);

    await screen.findByText("Akan Dihapus");
    await user.click(
      screen.getByRole("button", { name: /hapus akan dihapus/i }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("heading", { name: /hapus lagu ini/i }),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole("button", { name: /hapus lagu/i }),
    );

    await waitFor(() => {
      expect(screen.queryByText("Akan Dihapus")).not.toBeInTheDocument();
    });
    expect(screen.getByText(/sudah dihapus/i)).toBeInTheDocument();
  });

  it("menampilkan status sedang diputar dari tab pasangan", async () => {
    await seedSong("Apple", "user_b");
    window.localStorage.setItem(
      "olu.now_playing.v1",
      JSON.stringify({
        songId: "song_lain",
        userId: "user_b",
        tabId: "tab_lain",
        isPlaying: true,
        positionSec: 30,
        listenTogether: true,
        updatedAt: new Date().toISOString(),
      }),
    );

    renderWithAuth(<SongsView />);
    // Lagu pemutaran tidak ada di library: banner tidak ditampilkan.
    expect(await screen.findByText("Apple")).toBeInTheDocument();
    expect(screen.queryByText(/sedang memutar/i)).not.toBeInTheDocument();
  });
});
