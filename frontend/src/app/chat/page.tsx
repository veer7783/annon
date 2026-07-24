import type { Metadata } from "next";
import { ChatPageClient } from "@/components/chat/ChatPageClient";

export const metadata: Metadata = {
  title: "Chat",
  description: "Find a stranger and chat anonymously on AnonConnect.",
  robots: { index: false },
};

export default function ChatPage() {
  return <ChatPageClient />;
}
