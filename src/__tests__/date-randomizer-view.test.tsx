import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DateRandomizerView } from "@/components/date-randomizer/DateRandomizerView";
import { AuthProvider } from "@/contexts/AuthContext";
import { listMemories } from "@/services/memories";
import { resetMemories } from "./helpers/memories-mock";

vi.mock("@/services/auth", async () => await import("./helpers/auth-mock"));
vi.mock("@/services/memories", async () => await import("./helpers/memories-mock"));

// Katalog & wishlist/riwayat in-memory (menggantikan date_ideas/date_history).
vi.mock("@/services/date-randomizer", async () => {
  const dateIdeasData = (await import("@/data/date-ideas.json")).default as Array<{
    id: string;
    title: string;
    description: string;
    category: "Chill" | "Creative" | "Adventure" | "Unexpected";
    mood: string[];
    budget_min: number;
    budget_max: number;
    duration_hours: number;
    environment: "indoor" | "outdoor";
    instructions: string;
    tags: string[];
  }>;
  const ideas = dateIdeasData;
  let wishlist: string[] = [];
  const history: Array<{
    id: string;
    relationshipId: string;
    dateIdeaId: string;
    title: string;
    category: string;
    status: "saved" | "completed";
    completedDate?: string;
    memoryId?: string;
    createdBy: string;
    createdAt: string;
  }> = [];

  const filter = (
    criteria: {
      category?: string;
      mood?: string;
      maxBudget?: number;
      maxDuration?: number;
      environment?: string;
    },
    list: typeof ideas,
  ) =>
    list.filter((item) => {
      if (criteria.category && criteria.category !== "all" && item.category !== criteria.category) return false;
      if (criteria.mood && criteria.mood !== "all" && !item.mood.includes(criteria.mood)) return false;
      if (criteria.maxBudget !== undefined && criteria.maxBudget > 0 && item.budget_min > criteria.maxBudget) return false;
      if (criteria.maxDuration !== undefined && criteria.maxDuration > 0 && item.duration_hours > criteria.maxDuration) return false;
      if (criteria.environment && criteria.environment !== "all" && item.environment !== criteria.environment) return false;
      return true;
    });

  return {
    getAllDateIdeas: async () => ideas,
    filterDateIdeas: filter as unknown as (
      criteria: {
        category?: string;
        mood?: string;
        maxBudget?: number;
        maxDuration?: number;
        environment?: string;
      },
      list: typeof ideas,
    ) => typeof ideas,
    getRandomDateIdea: async (
      criteria: {
        category?: string;
        mood?: string;
        maxBudget?: number;
        maxDuration?: number;
        environment?: string;
      },
      excludeId?: string,
    ) => {
      const filtered = filter(criteria, ideas);
      const pool = filtered.filter((i) => i.id !== excludeId);
      const candidates = pool.length > 0 ? pool : filtered;
      return candidates[Math.floor(Math.random() * candidates.length)] ?? null;
    },
    isWishlisted: async (_rel: string, ideaId: string) => wishlist.includes(ideaId),
    toggleWishlist: async (_rel: string, ideaId: string) => {
      if (wishlist.includes(ideaId)) {
        wishlist = wishlist.filter((id) => id !== ideaId);
        return false;
      }
      wishlist.push(ideaId);
      return true;
    },
    listWishlistIdeas: async (_rel: string) => ideas.filter((i) => wishlist.includes(i.id)),
    listDateHistory: async (_rel: string) => history,
    completeDateAndCreateMemory: async (params: {
      relationshipId: string;
      dateIdea: (typeof ideas)[number];
      userId: string;
      notes?: string;
      location?: {
        latitude: number;
        longitude: number;
        locationName: string;
        address?: string | null;
      } | null;
    }) => {
      const { createMemory } = await import("@/services/memories");
      const today = new Date().toISOString().split("T")[0];
      const memory = await createMemory({
        relationshipId: params.relationshipId,
        title: `Date: ${params.dateIdea.title}`,
        description: params.notes || params.dateIdea.description,
        memoryDate: today,
        category: params.dateIdea.category === "Chill" ? "everyday" : "travel",
        createdBy: params.userId,
        locationName: params.location ? params.location.locationName : params.dateIdea.environment === "outdoor" ? "Outdoor Date" : "Rumah",
        latitude: params.location?.latitude ?? null,
        longitude: params.location?.longitude ?? null,
        address: params.location?.address ?? null,
      });
      const entry = {
        id: `dh_${Date.now()}`,
        relationshipId: params.relationshipId,
        dateIdeaId: params.dateIdea.id,
        title: params.dateIdea.title,
        category: params.dateIdea.category,
        status: "completed" as const,
        completedDate: today,
        memoryId: memory.id,
        createdBy: params.userId,
        createdAt: new Date().toISOString(),
      };
      history.unshift(entry);
      return entry;
    },
  };
});

function renderWithAuth(ui: React.ReactElement) {
  return render(<AuthProvider>{ui}</AuthProvider>);
}

function stubGeolocation(latitude: number, longitude: number) {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      getCurrentPosition: (success: PositionCallback) =>
        success({
          coords: { latitude, longitude },
        } as GeolocationPosition),
    },
  });
}

describe("DateRandomizerView (US-DR-01..04)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemories();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("offline"))),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (navigator as { geolocation?: Geolocation }).geolocation;
  });

  it("menampilkan judul fitur dan kartu ide kencan teracak (US-DR-01)", async () => {
    renderWithAuth(<DateRandomizerView />);

    expect(screen.getByText("Date Randomizer")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: /acak ide lain/i })).toBeInTheDocument();
  });

  it("dapat menyimpan ide ke wishlist (US-DR-02)", async () => {
    renderWithAuth(<DateRandomizerView />);

    const wishlistBtn = await screen.findByRole("button", { name: /simpan wishlist/i });
    await userEvent.click(wishlistBtn);

    expect(await screen.findByText("Tersimpan")).toBeInTheDocument();

    const wishlistTab = screen.getByRole("button", { name: /wishlist/i });
    await userEvent.click(wishlistTab);

    expect(await screen.findByRole("heading", { name: /wishlist ide kencan/i })).toBeInTheDocument();
  });

  it("dapat menandai kencan selesai dan membuat kenangan di Love Map (US-DR-03, US-DR-04)", async () => {
    stubGeolocation(-6.9175, 107.6191);
    renderWithAuth(<DateRandomizerView />);

    const completeBtn = await screen.findByRole("button", { name: /tandai selesai/i });
    await userEvent.click(completeBtn);

    expect(
      await screen.findByText(/selesai dan tersimpan di love map/i),
    ).toBeInTheDocument();
  });

  it("mencatat titik lokasi pengguna saat tombol selesai diklik (US-DR-04)", async () => {
    stubGeolocation(-6.9175, 107.6191);
    renderWithAuth(<DateRandomizerView />);

    const completeBtn = await screen.findByRole("button", {
      name: /tandai selesai/i,
    });
    await userEvent.click(completeBtn);

    await waitFor(async () => {
      const memories = await listMemories("rel_1");
      expect(memories).toHaveLength(1);
    });

    const [memory] = await listMemories("rel_1");
    expect(memory.location?.latitude).toBe(-6.9175);
    expect(memory.location?.longitude).toBe(107.6191);
    // Nama tempat cadangan dipakai saat reverse geocode tidak tersedia.
    expect(memory.location?.locationName).toMatch(/titik kencan/i);
  });
});
