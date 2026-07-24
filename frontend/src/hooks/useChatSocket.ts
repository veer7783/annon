"use client";

import { useEffect, useRef, useCallback } from "react";
import { getSocket, createSession, fetchGeo } from "@/services/api";
import {
  getOrCreateSessionId,
  loadSavedName,
  useChatStore,
  type ChatMessage,
} from "@/store/chatStore";

/** Wires Socket.IO to Zustand for the chat experience */
export function useChatSocket() {
  const listenersReady = useRef(false);

  const setSession = useChatStore((s) => s.setSession);
  const setCountry = useChatStore((s) => s.setCountry);
  const setDisplayName = useChatStore((s) => s.setDisplayName);
  const setSearching = useChatStore((s) => s.setSearching);
  const setMatched = useChatStore((s) => s.setMatched);
  const addMessage = useChatStore((s) => s.addMessage);
  const setTyping = useChatStore((s) => s.setTyping);
  const setStats = useChatStore((s) => s.setStats);
  const setError = useChatStore((s) => s.setError);
  const endChat = useChatStore((s) => s.partnerDisconnected);
  const markRead = useChatStore((s) => s.markRead);
  const language = useChatStore((s) => s.language);

  useEffect(() => {
    const socket = getSocket();
    let cancelled = false;

    const onUserJoined = (data: {
      sessionId: string;
      userId: string;
      country?: string | null;
      countryName?: string | null;
      displayName?: string | null;
    }) => {
      setSession({
        sessionId: data.sessionId,
        userId: data.userId,
        country: data.country,
        countryName: data.countryName,
        displayName: data.displayName,
      });
    };

    const onStats = (stats: {
      usersOnline: number;
      avgWaitSeconds: number;
      inQueue?: number;
    }) => setStats(stats);

    const onSearching = (stats: {
      usersOnline?: number;
      avgWaitSeconds?: number;
      inQueue?: number;
    }) => {
      const st = useChatStore.getState();
      if (st.phase === "chatting" && st.chatId) {
        setStats({
          usersOnline: stats.usersOnline ?? st.usersOnline,
          avgWaitSeconds: stats.avgWaitSeconds ?? st.avgWaitSeconds,
          inQueue: stats.inQueue ?? st.inQueue,
        });
        return;
      }
      setSearching(stats);
    };

    const onMatched = (data: {
      chatId: string;
      stranger: {
        id: string;
        displayName?: string;
        country: string | null;
        countryName?: string | null;
        interests: string[];
        language: string;
      };
      sharedInterests?: string[];
    }) => {
      // Unlock chat UI first — system line can follow
      try {
        const stranger = data?.stranger || {
          id: "unknown",
          country: null,
          countryName: null,
          interests: [],
          language: "en",
        };
        setMatched({
          chatId: data.chatId,
          stranger,
          sharedInterests: data.sharedInterests || [],
        });
        queueMicrotask(() => {
          addMessage({
            id: `sys-connect-${data.chatId}`,
            chatId: data.chatId,
            senderId: "system",
            type: "system",
            message: "You're now talking to a stranger from",
            createdAt: new Date().toISOString(),
            self: false,
          });
        });
      } catch (err) {
        console.error("match handler error", err);
        useChatStore.getState().ensureChatting(data?.chatId);
      }
    };

    const onMessage = (msg: ChatMessage) => {
      const st = useChatStore.getState();
      // Messages mean we're in a chat — never stay on "Connecting…"
      if (st.phase !== "chatting" && msg.chatId) {
        st.ensureChatting(msg.chatId);
      }
      addMessage(msg);
      if (!msg.self) {
        const { chatId } = useChatStore.getState();
        if (chatId) {
          socket.emit("message_read", { chatId, messageId: msg.id });
        }
      }
    };

    const onRead = (payload: { messageId: string }) => markRead(payload.messageId);
    const onTyping = (p: { isTyping: boolean }) => setTyping(!!p.isTyping);
    const onEnded = (payload?: { reason?: string }) => {
      const reason = payload?.reason || "disconnected";
      // Don't bounce to setup — stay on chat shell
      if (reason === "next" || reason === "switched") return;
      endChat(reason);
    };
    const onError = (p: { message?: string }) =>
      setError(p.message || "Something went wrong");

    async function boot() {
      const sessionId = getOrCreateSessionId();
      const savedName = loadSavedName();
      if (savedName) setDisplayName(savedName);

      try {
        // Detect country in the browser first (real public IP)
        const geo = await fetchGeo();
        if (cancelled) return;
        if (geo.country || geo.countryName) {
          setCountry(geo.country, geo.countryName);
        }

        const session = await createSession(
          sessionId,
          language,
          savedName || undefined,
          geo.country
        );
        if (cancelled) return;
        setSession({
          ...session,
          country: geo.country || session.country,
          countryName: geo.countryName || session.countryName,
        });
      } catch {
        setError("Could not reach server. Check your connection.");
        return;
      }

      if (!socket.connected) socket.connect();
      const state = useChatStore.getState();
      socket.emit("user_joined", {
        sessionId,
        language,
        displayName: state.displayName || undefined,
        country: state.country || undefined,
      });

      if (!listenersReady.current) {
        listenersReady.current = true;
        socket.on("user_joined", onUserJoined);
        socket.on("searching", onSearching);
        socket.on("stats", onStats);
        socket.on("stranger_connected", onMatched);
        socket.on("match_found", onMatched);
        socket.on("message_received", onMessage);
        socket.on("message_read", onRead);
        socket.on("stranger_typing", onTyping);
        socket.on("chat_ended", onEnded);
        socket.on("error_message", onError);
      }
    }

    void boot();

    return () => {
      cancelled = true;
      socket.off("user_joined", onUserJoined);
      socket.off("searching", onSearching);
      socket.off("stats", onStats);
      socket.off("stranger_connected", onMatched);
      socket.off("match_found", onMatched);
      socket.off("message_received", onMessage);
      socket.off("message_read", onRead);
      socket.off("stranger_typing", onTyping);
      socket.off("chat_ended", onEnded);
      socket.off("error_message", onError);
      listenersReady.current = false;
    };
  }, [
    language,
    setSession,
    setCountry,
    setDisplayName,
    setSearching,
    setMatched,
    addMessage,
    setTyping,
    setStats,
    setError,
    endChat,
    markRead,
  ]);

  const joinQueue = useCallback(
    (interests: string[], opts?: { captchaToken?: string; displayName?: string }) => {
      const socket = getSocket();
      const state = useChatStore.getState();
      setSearching();
      setError(null);

      const emitJoin = () => {
        const sessionId = state.sessionId || getOrCreateSessionId();
        socket.emit("user_joined", {
          sessionId,
          language: state.language,
          displayName: opts?.displayName ?? state.displayName,
          country: state.country || undefined,
        });
        // Join immediately — server recovers session if user_joined is still in flight
        socket.emit("join_queue", {
          sessionId,
          interests,
          language: state.language,
          displayName: opts?.displayName ?? state.displayName,
          captchaToken: opts?.captchaToken,
          country: state.country || undefined,
        });
      };

      if (!socket.connected) {
        socket.connect();
        socket.once("connect", emitJoin);
      } else {
        emitJoin();
      }
    },
    [setSearching, setError]
  );

  const sendMessage = useCallback((message: string) => {
    const { chatId } = useChatStore.getState();
    if (!chatId || !message.trim()) return;
    getSocket().emit("send_message", { chatId, message, type: "text" });
  }, []);

  const sendImage = useCallback((mediaUrlPath: string) => {
    const { chatId } = useChatStore.getState();
    if (!chatId || !mediaUrlPath) return;
    getSocket().emit("send_message", {
      chatId,
      type: "image",
      mediaUrl: mediaUrlPath,
    });
  }, []);

  const setTypingStatus = useCallback((isTyping: boolean) => {
    const { chatId } = useChatStore.getState();
    if (!chatId) return;
    getSocket().emit("typing", { chatId, isTyping });
  }, []);

  const disconnectChat = useCallback(() => {
    getSocket().emit("disconnect_chat");
    // Stay on chat screen immediately (server will also emit chat_ended)
    useChatStore.getState().partnerDisconnected("you_left");
  }, []);

  const nextUser = useCallback(
    (interests: string[], captchaToken?: string) => {
      const state = useChatStore.getState();
      getSocket().emit("disconnect_chat");
      getSocket().emit("next_user", {
        interests,
        displayName: state.displayName,
      });
      setSearching();
      const sessionId = state.sessionId || getOrCreateSessionId();
      const socket = getSocket();
      const emitJoin = () => {
        socket.emit("user_joined", {
          sessionId,
          language: state.language,
          displayName: state.displayName,
          country: state.country || undefined,
        });
        socket.emit("join_queue", {
          sessionId,
          interests,
          language: state.language,
          displayName: state.displayName,
          captchaToken,
          country: state.country || undefined,
        });
      };
      if (!socket.connected) {
        socket.connect();
        socket.once("connect", emitJoin);
      } else {
        emitJoin();
      }
    },
    [setSearching]
  );

  const reportUser = useCallback((reason: string, details?: string) => {
    getSocket().emit("report_user", { reason, details });
  }, []);

  const blockUser = useCallback(() => {
    getSocket().emit("block_user");
    useChatStore.getState().partnerDisconnected("blocked");
  }, []);

  return {
    joinQueue,
    sendMessage,
    sendImage,
    setTypingStatus,
    disconnectChat,
    nextUser,
    reportUser,
    blockUser,
  };
}
