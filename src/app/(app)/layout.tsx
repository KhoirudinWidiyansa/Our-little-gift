import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";

// Halaman privat bergantung pada sesi di klien, jadi navigasi boleh
// menunggu (bukan instant). Menonaktifkan validasi static-shell untuk subtree.
export const instant = false;

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
