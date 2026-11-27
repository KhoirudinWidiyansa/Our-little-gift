import type { Metadata } from "next";
import { LoveMapView } from "@/components/love-map/LoveMapView";

export const metadata: Metadata = {
  title: "Love Map — Our Little Universe",
};

export default function LoveMapPage() {
  return <LoveMapView />;
}
