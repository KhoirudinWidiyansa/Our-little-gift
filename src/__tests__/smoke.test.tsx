import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

// Smoke test — verifikasi test runner (Vitest + React Testing Library).
describe("test harness", () => {
  it("renders React components in jsdom", () => {
    render(<div>Our Little Universe</div>);
    expect(screen.getByText("Our Little Universe")).toBeInTheDocument();
  });
});