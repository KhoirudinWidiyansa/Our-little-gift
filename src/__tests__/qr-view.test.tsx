import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QrCodeView } from "@/components/qr/QrCodeView";
import { AuthProvider } from "@/contexts/AuthContext";

function renderWithAuth(ui: React.ReactElement) {
  return render(<AuthProvider>{ui}</AuthProvider>);
}

describe("QrCodeView (US-HOME-01, QR-FR-02..04)", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("menampilkan heading dan kartu QR untuk halaman utama", async () => {
    renderWithAuth(<QrCodeView />);

    expect(
      screen.getByRole("heading", { name: "QR Code & Anniversary Card" }),
    ).toBeInTheDocument();

    expect(
      await screen.findByRole("heading", { name: "Our Little Universe" }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(/ruang kenangan, pesan, dan rencana cinta kita/i),
    ).toBeInTheDocument();
  });

  it("tidak lagi menampilkan QR untuk halaman AR", () => {
    renderWithAuth(<QrCodeView />);

    expect(
      screen.queryByRole("heading", { name: "Our AR Universe" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /qr a: halaman ar/i }),
    ).not.toBeInTheDocument();
  });

  it("dapat memicu fungsi cetak fisik", async () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});

    renderWithAuth(<QrCodeView />);

    const printBtn = screen.getByRole("button", { name: /cetak kartu fisik/i });
    await userEvent.click(printBtn);

    expect(printSpy).toHaveBeenCalled();
    printSpy.mockRestore();
  });
});
