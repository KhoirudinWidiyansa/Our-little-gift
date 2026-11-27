import type { Metadata } from "next";
import { MessagesView } from "@/components/messages/MessagesView";

export const metadata: Metadata = {
  title: "Our Messages — Our Little Universe",
};

export default function MessagesPage() {
  return <MessagesView />;
}
