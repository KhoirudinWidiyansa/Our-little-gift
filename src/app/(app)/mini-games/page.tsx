import type { Metadata } from "next";
import { MiniGamesView } from "@/components/games/MiniGamesView";

export const metadata: Metadata = {
  title: "Mini Games — Our Little Universe",
};

export default function MiniGamesPage() {
  return <MiniGamesView />;
}
