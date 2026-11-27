import type { Metadata } from "next";
import { HomeView } from "@/components/home/HomeView";

export const metadata: Metadata = {
  title: "Home — Our Little Universe",
  description:
    "Ruang privat untuk dua orang: kenangan, pesan, ide kencan, dan permainan kecil.",
};

// Konten Home bergantung pada sesi di klien; navigasi boleh menunggu.
export const instant = false;

export default function HomePage() {
  return <HomeView />;
}
