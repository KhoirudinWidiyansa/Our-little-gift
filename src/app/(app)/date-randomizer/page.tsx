import type { Metadata } from "next";
import { DateRandomizerView } from "@/components/date-randomizer/DateRandomizerView";

export const metadata: Metadata = {
  title: "Date Randomizer — Our Little Universe",
};

export default function DateRandomizerPage() {
  return <DateRandomizerView />;
}
