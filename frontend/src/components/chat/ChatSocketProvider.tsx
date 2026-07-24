"use client";

import { createContext, useContext } from "react";
import { useChatSocket } from "@/hooks/useChatSocket";

type ChatActions = ReturnType<typeof useChatSocket>;

const ChatSocketContext = createContext<ChatActions | null>(null);

export function ChatSocketProvider({ children }: { children: React.ReactNode }) {
  const actions = useChatSocket();
  return (
    <ChatSocketContext.Provider value={actions}>
      {children}
    </ChatSocketContext.Provider>
  );
}

export function useChatActions() {
  const ctx = useContext(ChatSocketContext);
  if (!ctx) throw new Error("useChatActions must be used within ChatSocketProvider");
  return ctx;
}
