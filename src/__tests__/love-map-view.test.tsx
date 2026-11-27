import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoveMapView } from "@/components/love-map/LoveMapView";
import { AuthProvider } from "@/contexts/AuthContext";
import { createMemory } from "@/services/memories";
import { resetMemories } from "./helpers/memories-mock";

vi.mock("@/services/auth", async () => await import("./helpers/auth-mock"));

// Pesan kini dari Supabase — tidak diuji di unit test view ini.
vi.mock("@/services/messages", () => ({
  listMessages: vi.fn(async () => []),
}));
vi.mock("@/services/reflections", () => ({
  getReflections: vi.fn(async () => []),
}));
vi.mock("@/services/memories", async () => await import("./helpers/memories-mock"));

function renderWithAuth(ui: React.ReactElement) {
  return render(<AuthProvider>{ui}</AuthProvider>);
}

describe("LoveMapView (US-LM-01..06)", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    resetMemories();
    await createMemory({
      relationshipId: "rel_1",
      title: "Senja di Tepi Danau",
      description: "Kita duduk di bangku kayu sampai lampu kota menyala.",
      memoryDate: "2023-11-12",
      category: "travel",
      createdBy: "user_a",
      locationName: "Tepi Danau",
      latitude: -6.2,
      longitude: 106.8,
    });
  });

  it("menampilkan peta dan daftar tempat yang pernah dikunjungi (US-LM-01, US-LM-04)", async () => {
    renderWithAuth(<LoveMapView />);

    expect(screen.getByText("Love Map")).toBeInTheDocument();
    expect(
      await screen.findByText("Tempat yang Pernah Dikunjungi"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("application", { name: /peta tempat yang pernah/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Tepi Danau/i).length).toBeGreaterThan(0);
  });

  it("dapat beralih ke tampilan linimasa (US-LM-05)", async () => {
    renderWithAuth(<LoveMapView />);

    const timelineBtn = screen.getByRole("button", { name: /linimasa/i });
    await userEvent.click(timelineBtn);

    expect(await screen.findByText("Senja di Tepi Danau")).toBeInTheDocument();
  });

  it("dapat membuka modal dan menambah kenangan baru (US-LM-01, US-LM-02)", async () => {
    renderWithAuth(<LoveMapView />);

    const addBtn = screen.getByRole("button", { name: /tambah kenangan/i });
    await userEvent.click(addBtn);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();

    const titleInput = within(dialog).getByLabelText(/judul kenangan/i);
    const locationInput = within(dialog).getByLabelText(/nama lokasi/i);
    const submitBtn = within(dialog).getByRole("button", { name: /simpan kenangan/i });

    await userEvent.type(titleInput, "Piknik Bunga Sakura");
    await userEvent.type(locationInput, "Kebun Raya");
    await userEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    expect(await screen.findByText(/Kebun Raya/i)).toBeInTheDocument();
  });
});
