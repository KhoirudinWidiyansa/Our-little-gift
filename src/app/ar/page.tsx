import type { Metadata } from "next";
import { ArView } from "@/components/ar/ArView";

export const metadata: Metadata = {
  title: "AR Couple — Our Little Universe",
  description:
    "Pindai marker kucing atau bebek dengan kamera untuk melihat model 3D pasangan dalam AR. Halaman AR dapat diakses tanpa login.",
};

// AR hanya berjalan di klien (kamera + AR.js).
export const instant = false;

export default function ArPage() {
  return <ArView />;
}
