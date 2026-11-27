import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MiniGamesView } from "@/components/games/MiniGamesView";
import { AuthProvider } from "@/contexts/AuthContext";

function renderWithAuth(ui: React.ReactElement) {
  return render(<AuthProvider>{ui}</AuthProvider>);
}

describe("MiniGamesView (US-MG-01, US-MG-02, US-MG-03)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("menampilkan daftar 3 mini game (US-MG-01)", () => {
    renderWithAuth(<MiniGamesView />);

    expect(screen.getByText("Mini Games")).toBeInTheDocument();
    expect(screen.getByText("How Well Do You Know Us?")).toBeInTheDocument();
    expect(screen.getByText("Memory Puzzle")).toBeInTheDocument();
    expect(screen.getByText("Catch Our Hearts")).toBeInTheDocument();
  });

  it("dapat memilih dan memulai kuis hubungan (US-MG-02)", async () => {
    renderWithAuth(<MiniGamesView />);

    const playButtons = screen.getAllByRole("button", { name: /main sekarang/i });
    // Tombol pertama adalah kuis
    await userEvent.click(playButtons[0]);

    expect(await screen.findByText(/kuis hubungan kita/i)).toBeInTheDocument();
    expect(screen.getByText(/pertanyaan 1 dari/i)).toBeInTheDocument();
  });

  it("dapat memilih jawaban dan mengunci jawaban", async () => {
    renderWithAuth(<MiniGamesView />);

    const playButtons = screen.getAllByRole("button", { name: /main sekarang/i });
    await userEvent.click(playButtons[0]);

    // Cari opsi A dari teks opsi
    const optionA = await screen.findByText(/\[ Isi sesuai cerita kalian \]/i);
    await userEvent.click(optionA);

    const checkBtn = screen.getByRole("button", { name: /kunci jawaban/i });
    expect(checkBtn).not.toBeDisabled();
    await userEvent.click(checkBtn);

    // Tombol berubah jadi lanjut
    expect(
      await screen.findByRole("button", { name: /lanjut pertanyaan/i }),
    ).toBeInTheDocument();
  });
});
