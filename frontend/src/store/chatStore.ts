import { create } from "zustand";

export type ChatMode = "text" | "voice" | "video";
/** setup = first screen; searching/chatting/disconnected stay on chat shell */
export type AppPhase =
  | "idle"
  | "setup"
  | "searching"
  | "chatting"
  | "disconnected";

export interface ChatMessage {
  id: string;
  chatId: string;
  senderId: string;
  message: string;
  type?: "text" | "image" | "system";
  mediaUrl?: string | null;
  createdAt: string;
  self: boolean;
  read?: boolean;
}

export interface Stranger {
  id: string;
  displayName?: string;
  country: string | null;
  countryName?: string | null;
  interests: string[];
  language: string;
}

interface ChatState {
  sessionId: string | null;
  userId: string | null;
  country: string | null;
  countryName: string | null;
  displayName: string;
  phase: AppPhase;
  mode: ChatMode;
  interests: string[];
  language: string;
  chatId: string | null;
  stranger: Stranger | null;
  sharedInterests: string[];
  messages: ChatMessage[];
  strangerTyping: boolean;
  usersOnline: number;
  inQueue: number;
  avgWaitSeconds: number;
  error: string | null;
  disconnectReason: string | null;
  setSession: (s: {
    sessionId: string;
    userId: string;
    country?: string | null;
    countryName?: string | null;
    displayName?: string | null;
  }) => void;
  setDisplayName: (n: string) => void;
  setPhase: (p: AppPhase) => void;
  setMode: (m: ChatMode) => void;
  setInterests: (i: string[]) => void;
  setLanguage: (l: string) => void;
  setCountry: (c: string | null, name?: string | null) => void;
  setSearching: (stats?: {
    usersOnline?: number;
    avgWaitSeconds?: number;
    inQueue?: number;
  }) => void;
  setMatched: (data: {
    chatId: string;
    stranger: Stranger;
    sharedInterests: string[];
  }) => void;
  addMessage: (m: ChatMessage) => void;
  markRead: (messageId: string) => void;
  setTyping: (v: boolean) => void;
  setStats: (s: {
    usersOnline: number;
    avgWaitSeconds: number;
    inQueue?: number;
  }) => void;
  setError: (e: string | null) => void;
  /** Partner left / you ended — stay on chat screen */
  partnerDisconnected: (reason?: string) => void;
  ensureChatting: (chatId: string) => void;
  resetMessages: () => void;
}

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "";
  const key = "anonconnect_session";
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(key, id);
  }
  return id;
}

function loadSavedName(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("anonconnect_name") || "";
}

export const useChatStore = create<ChatState>((set) => ({
  sessionId: null,
  userId: null,
  country: null,
  countryName: null,
  displayName: "",
  phase: "idle",
  mode: "text",
  interests: [],
  language: "en",
  chatId: null,
  stranger: null,
  sharedInterests: [],
  messages: [],
  strangerTyping: false,
  usersOnline: 0,
  inQueue: 0,
  avgWaitSeconds: 3,
  error: null,
  disconnectReason: null,

  setSession: (s) =>
    set((st) => ({
      sessionId: s.sessionId,
      userId: s.userId,
      country: s.country ?? st.country,
      countryName: s.countryName ?? st.countryName,
      displayName: (s.displayName ?? st.displayName) || loadSavedName(),
    })),
  setDisplayName: (displayName) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("anonconnect_name", displayName);
    }
    set({ displayName });
  },
  setPhase: (phase) => set({ phase }),
  setMode: (mode) => set({ mode }),
  setInterests: (interests) => set({ interests }),
  setLanguage: (language) => set({ language }),
  setCountry: (country, countryName) =>
    set({ country, countryName: countryName ?? null }),
  setSearching: (stats) =>
    set((st) => {
      // Ignore late "searching" events once a chat is active
      if (st.phase === "chatting" && st.chatId) {
        return {
          usersOnline: stats?.usersOnline ?? st.usersOnline,
          inQueue: stats?.inQueue ?? st.inQueue,
          avgWaitSeconds: stats?.avgWaitSeconds ?? st.avgWaitSeconds,
        };
      }
      return {
        phase: "searching" as const,
        chatId: null,
        stranger: null,
        messages: [],
        strangerTyping: false,
        disconnectReason: null,
        usersOnline: stats?.usersOnline ?? st.usersOnline,
        inQueue: stats?.inQueue ?? st.inQueue,
        avgWaitSeconds: stats?.avgWaitSeconds ?? st.avgWaitSeconds,
      };
    }),
  setMatched: (data) =>
    set({
      phase: "chatting",
      chatId: data.chatId,
      stranger: data.stranger,
      sharedInterests: data.sharedInterests,
      messages: [],
      strangerTyping: false,
      error: null,
      disconnectReason: null,
    }),
  /** If messages arrive before match UI updates, force chatting mode */
  ensureChatting: (chatId: string) =>
    set((st) => {
      if (st.phase === "chatting" && st.chatId) return st;
      return {
        phase: "chatting" as const,
        chatId: chatId || st.chatId,
        strangerTyping: false,
        disconnectReason: null,
      };
    }),
  addMessage: (m) => set((st) => ({ messages: [...st.messages, m] })),
  markRead: (messageId) =>
    set((st) => ({
      messages: st.messages.map((msg) =>
        msg.id === messageId ? { ...msg, read: true } : msg
      ),
    })),
  setTyping: (strangerTyping) => set({ strangerTyping }),
  setStats: (s) =>
    set({
      usersOnline: s.usersOnline,
      avgWaitSeconds: s.avgWaitSeconds,
      inQueue: s.inQueue ?? 0,
    }),
  setError: (error) => set({ error }),
  partnerDisconnected: (reason) =>
    set((st) => {
      if (st.phase !== "chatting" && st.phase !== "disconnected") {
        return {
          phase: "disconnected" as const,
          chatId: null,
          strangerTyping: false,
          disconnectReason: reason || "disconnected",
        };
      }
      const notice: ChatMessage = {
        id: `sys-${Date.now()}`,
        chatId: st.chatId || "",
        senderId: "system",
        message:
          reason === "blocked"
            ? "You blocked this stranger."
            : reason === "you_left"
              ? "You disconnected."
              : reason === "next" || reason === "switched"
                ? "Looking for someone new…"
                : "Stranger has disconnected.",
        type: "system",
        createdAt: new Date().toISOString(),
        self: false,
      };
      // Don't spam system lines if already disconnected
      const msgs =
        st.phase === "disconnected"
          ? st.messages
          : [...st.messages, notice];
      return {
        phase: "disconnected" as const,
        chatId: null,
        strangerTyping: false,
        disconnectReason: reason || "disconnected",
        messages: msgs,
      };
    }),
  resetMessages: () => set({ messages: [] }),
}));

export { getOrCreateSessionId, loadSavedName };

export const INTEREST_OPTIONS = [
  { id: "movies", label: "Movies" },
  { id: "gaming", label: "Gaming" },
  { id: "coding", label: "Coding" },
  { id: "music", label: "Music" },
  { id: "sports", label: "Sports" },
] as const;
