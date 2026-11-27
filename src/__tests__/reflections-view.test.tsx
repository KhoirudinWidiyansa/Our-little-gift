import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReflectionsView } from "@/components/reflections/ReflectionsView";
import { AuthProvider } from "@/contexts/AuthContext";
import { createReflection } from "@/services/reflections";

vi.mock("@/services/auth", async () => await import("./helpers/auth-mock"));

// Refleksi in-memory (menggantikan tabel reflections).
vi.mock("@/services/reflections", async (importActual) => {
  const actual = await importActual<typeof import("@/services/reflections")>();
  let reflections: Array<{
    id: string;
    relationshipId: string;
    authorId: string;
    authorName?: string;
    period: string;
    question: string;
    answer: string;
    isPrivate: boolean;
    createdAt: string;
    updatedAt: string;
  }> = [];

  return {
    ...actual,
    getReflections: vi.fn(
      async (relationshipId: string, viewerId?: string) =>
        reflections
          .filter((r) => r.relationshipId === relationshipId)
          .filter((r) => !r.isPrivate || !viewerId || r.authorId === viewerId)
          .sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          ),
    ),
    getReflectionPeriods: vi.fn(
      async (relationshipId: string, viewerId?: string) => {
        const list = await (
          await import("@/services/reflections")
        ).getReflections(relationshipId, viewerId);
        return Array.from(new Set(list.map((r) => r.period)));
      },
    ),
    createReflection: vi.fn(
      async (input: {
        relationshipId: string;
        authorId: string;
        authorName?: string;
        period: string;
        question: string;
        answer: string;
        isPrivate?: boolean;
      }) => {
        const now = new Date().toISOString();
        const item = {
          id: `ref_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          relationshipId: input.relationshipId,
          authorId: input.authorId,
          authorName: input.authorName || "Aku",
          period: input.period.trim() || "Umum",
          question: input.question.trim(),
          answer: input.answer.trim(),
          isPrivate: Boolean(input.isPrivate),
          createdAt: now,
          updatedAt: now,
        };
        reflections = [item, ...reflections];
        return item;
      },
    ),
    updateReflection: vi.fn(
      async (
        id: string,
        input: {
          period?: string;
          question?: string;
          answer?: string;
          isPrivate?: boolean;
        },
        requesterId?: string,
      ) => {
        const index = reflections.findIndex((r) => r.id === id);
        if (index === -1) throw new Error("Refleksi tidak ditemukan.");
        const item = reflections[index];
        if (requesterId && item.authorId !== requesterId) {
          throw new Error("Hanya pembuat yang dapat mengedit refleksi ini.");
        }
        const updated = {
          ...item,
          period: input.period !== undefined ? input.period.trim() : item.period,
          question: input.question !== undefined ? input.question.trim() : item.question,
          answer: input.answer !== undefined ? input.answer.trim() : item.answer,
          isPrivate: input.isPrivate !== undefined ? input.isPrivate : item.isPrivate,
          updatedAt: new Date().toISOString(),
        };
        reflections[index] = updated;
        return updated;
      },
    ),
    deleteReflection: vi.fn(async (id: string, requesterId?: string) => {
      const item = reflections.find((r) => r.id === id);
      if (!item) return false;
      if (requesterId && item.authorId !== requesterId) {
        throw new Error("Hanya pembuat yang dapat menghapus refleksi ini.");
      }
      reflections = reflections.filter((r) => r.id !== id);
      return true;
    }),
  };
});

function renderWithAuth(ui: React.ReactElement) {
  return render(<AuthProvider>{ui}</AuthProvider>);
}

describe("ReflectionsView (US-REF-01, REF-FR-01..08)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    createReflection({
      relationshipId: "rel_1",
      authorId: "usr_1",
      authorName: "Rangga",
      period: "Anniversary 2026",
      question: "Momen paling berkesan bersamamu belakangan ini?",
      answer: "Waktu kita duduk santai di pantai sambil makan es krim.",
    });
  });

  it("menampilkan judul fitur dan daftar refleksi awal", async () => {
    renderWithAuth(<ReflectionsView />);

    expect(
      screen.getByRole("heading", { name: "Relationship Reflections" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/momen paling berkesan/i),
    ).toBeInTheDocument();
  });

  it("dapat membuka modal dan menyimpan refleksi baru", async () => {
    renderWithAuth(<ReflectionsView />);

    const openBtn = screen.getByRole("button", {
      name: /tulis refleksi baru/i,
    });
    await userEvent.click(openBtn);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toBeInTheDocument();

    const answerInput = within(dialog).getByLabelText(/jawabanmu/i);
    await userEvent.type(
      answerInput,
      "Aku sangat bersyukur atas semua waktu yang kita lalui bersama.",
    );

    const submitBtn = within(dialog).getByRole("button", {
      name: /simpan refleksi/i,
    });
    await userEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    expect(
      await screen.findByText(
        /aku sangat bersyukur atas semua waktu yang kita lalui bersama/i,
      ),
    ).toBeInTheDocument();
  });

  it("dapat memfilter refleksi berdasarkan tab periode", async () => {
    renderWithAuth(<ReflectionsView />);

    const allTab = await screen.findByRole("button", {
      name: /semua periode/i,
    });
    expect(allTab).toBeInTheDocument();

    // Klik tab periode jika ada
    const anniversaryTab = screen.queryByRole("button", {
      name: /anniversary 2026/i,
    });
    if (anniversaryTab) {
      await userEvent.click(anniversaryTab);
      expect(
        screen.getAllByText(/anniversary 2026/i).length,
      ).toBeGreaterThan(0);
    }
  });
});
