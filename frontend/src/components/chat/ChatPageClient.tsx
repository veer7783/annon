"use client";

import dynamic from "next/dynamic";

const ChatApp = dynamic(
  () => import("@/components/chat/ChatApp").then((m) => m.ChatApp),
  {
    ssr: false,
    loading: () => (
      <div className="flex min-h-dvh items-center justify-center text-muted">
        Loading chat…
      </div>
    ),
  }
);

export function ChatPageClient() {
  return <ChatApp />;
}
