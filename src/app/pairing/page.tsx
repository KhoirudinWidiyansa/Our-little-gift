import type { Metadata } from "next";
import { PairingView } from "@/components/pairing/PairingView";

export const metadata: Metadata = {
  title: "Hubungkan pasangan — Our Little Universe",
  description:
    "Terima undangan privat untuk berbagi satu ruang hubungan yang sama.",
};

// Pairing bergantung pada sesi di klien; navigasi boleh menunggu.
export const instant = false;

export default function PairingPage() {
  return <PairingView />;
}
