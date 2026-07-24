import { Server as HttpServer } from "http";
import { Server, Socket } from "socket.io";
import { config, sanitizeDisplayName } from "../config";
import { prisma } from "../lib/prisma";
import {
  MatchmakingService,
  buildQueuedUser,
} from "../services/matchmaking";
import { detectCountry, countryName } from "../services/geo";
import { verifyRecaptcha } from "../services/recaptcha";
import {
  filterProfanity,
  hashIp,
  looksLikeSpam,
  sanitizeMessage,
} from "../utils/security";

interface SocketMeta {
  userId: string;
  sessionId: string;
  displayName?: string | null;
  chatId?: string;
  partnerSocketId?: string;
  country?: string | null;
  countryName?: string | null;
  messageTimestamps: number[];
}

export function createSocketServer(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: config.frontendUrl,
      methods: ["GET", "POST"],
      credentials: true,
    },
    pingInterval: 25000,
    pingTimeout: 20000,
    maxHttpBufferSize: 1e5,
  });

  const meta = new Map<string, SocketMeta>();

  function bindPartners(aId: string, bId: string, chatId: string) {
    const a = meta.get(aId);
    const b = meta.get(bId);
    if (a) {
      a.chatId = chatId;
      a.partnerSocketId = bId;
    }
    if (b) {
      b.chatId = chatId;
      b.partnerSocketId = aId;
    }
  }

  const matchmaking = new MatchmakingService(io, bindPartners);

  io.on("connection", async (socket: Socket) => {
    matchmaking.incrementOnline();
    io.emit("stats", matchmaking.getStats());

    const ip =
      (socket.handshake.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      socket.handshake.address ||
      "unknown";
    const ipHash = hashIp(ip);

    const banned = await prisma.bannedIp.findUnique({ where: { ipHash } });
    if (banned) {
      socket.emit("error_message", { code: "BANNED", message: "Access denied." });
      socket.disconnect(true);
      return;
    }

    const geo = await detectCountry({
      ip,
      headers: socket.handshake.headers as Record<
        string,
        string | string[] | undefined
      >,
    });

    socket.on("user_joined", async (payload: {
      sessionId: string;
      language?: string;
      country?: string;
      displayName?: string;
    }) => {
      try {
        const sessionId = String(payload?.sessionId || "").slice(0, 64);
        if (!sessionId) return;

        const displayName = sanitizeDisplayName(payload?.displayName);
        const country =
          (payload.country || geo.code || null)?.toUpperCase().slice(0, 8) ||
          null;

        let user = await prisma.user.findUnique({ where: { sessionId } });
        if (user?.isBanned) {
          socket.emit("error_message", { code: "BANNED", message: "Access denied." });
          socket.disconnect(true);
          return;
        }

        try {
          user = await prisma.user.upsert({
            where: { sessionId },
            create: {
              sessionId,
              language: (payload.language || "en").slice(0, 8),
              country,
              displayName,
              ipHash,
            },
            update: {
              ipHash,
              country: country || undefined,
              language: payload.language || undefined,
              displayName: displayName !== null ? displayName : undefined,
            },
          });
        } catch (raceErr: unknown) {
          // Concurrent create — load existing
          user = await prisma.user.findUnique({ where: { sessionId } });
          if (!user) throw raceErr;
        }

        if (user.isBanned) {
          socket.emit("error_message", { code: "BANNED", message: "Access denied." });
          socket.disconnect(true);
          return;
        }

        meta.set(socket.id, {
          userId: user.id,
          sessionId,
          displayName: user.displayName,
          country: user.country,
          countryName: countryName(user.country),
          messageTimestamps: [],
        });

        socket.emit("user_joined", {
          userId: user.id,
          sessionId,
          country: user.country,
          countryName: countryName(user.country),
          displayName: user.displayName,
        });
      } catch (err) {
        console.error("user_joined error", err);
        socket.emit("error_message", { message: "Failed to join." });
      }
    });

    socket.on("join_queue", async (payload: {
      interests?: string[];
      language?: string;
      displayName?: string;
      captchaToken?: string;
      sessionId?: string;
      country?: string;
    }) => {
      console.log(`[match] join_queue from ${socket.id}`, {
        interests: payload?.interests,
        hasMeta: meta.has(socket.id),
        country: payload?.country || geo.code,
      });

      let m = meta.get(socket.id);

      // Prefer client-detected country (real public IP), then server geo
      const clientCountry =
        (payload?.country || geo.code || null)?.toUpperCase().slice(0, 8) ||
        null;
      if (clientCountry && m) {
        m.country = clientCountry;
        m.countryName = countryName(clientCountry);
      }

      // Auto-recover session if client skipped / raced user_joined
      if (!m && payload?.sessionId) {
        try {
          const sessionId = String(payload.sessionId).slice(0, 64);
          let user = await prisma.user.findUnique({ where: { sessionId } });
          if (!user) {
            user = await prisma.user.upsert({
              where: { sessionId },
              create: {
                sessionId,
                language: (payload.language || "en").slice(0, 8),
                country: geo.code,
                displayName: sanitizeDisplayName(payload.displayName),
                ipHash,
              },
              update: { ipHash },
            });
          }
          if (user.isBanned) {
            socket.emit("error_message", { code: "BANNED", message: "Access denied." });
            return;
          }
          m = {
            userId: user.id,
            sessionId,
            displayName: user.displayName,
            country: user.country || geo.code,
            countryName: countryName(user.country || geo.code),
            messageTimestamps: [],
          };
          meta.set(socket.id, m);
          console.log(`[match] recovered meta for ${socket.id}`);
        } catch (err) {
          console.error("[match] meta recover failed", err);
        }
      }

      if (!m) {
        console.log(`[match] REJECTED — no session for ${socket.id}`);
        socket.emit("error_message", {
          message: "Session not ready. Refresh and try again.",
        });
        return;
      }

      const captcha = await verifyRecaptcha(payload?.captchaToken, ip);
      if (!captcha.ok) {
        socket.emit("error_message", { message: captcha.message });
        return;
      }

      const displayName =
        sanitizeDisplayName(payload?.displayName) ?? m.displayName ?? null;
      m.displayName = displayName;

      if (m.chatId) {
        await endChat(socket, m, "switched");
      }

      const queued = buildQueuedUser(socket, {
        userId: m.userId,
        sessionId: m.sessionId,
        displayName,
        interests: payload?.interests,
        language: payload?.language,
        country: m.country || clientCountry,
        countryName: m.countryName || countryName(clientCountry),
      });

      // Persist profile in background — don't delay matchmaking
      void prisma.user
        .update({
          where: { id: m.userId },
          data: {
            displayName,
            interests: queued.interests.join(",") || null,
            country: queued.country,
          },
        })
        .catch((err) => console.error("[match] user update failed", err));

      const partner = matchmaking.tryMatch(socket, queued);
      if (partner) {
        const chatId = await matchmaking.createChatAndNotify(queued, partner);
        console.log(`[match] instant pair chat=${chatId}`);
        return;
      }

      matchmaking.enqueue(queued);
      socket.emit("searching", matchmaking.getStats());
      io.emit("stats", matchmaking.getStats());
      // Immediate second pass in case another client joined in the same tick
      void matchmaking.sweep();
    });

    socket.on("send_message", async (payload: {
      chatId: string;
      message?: string;
      type?: "text" | "image";
      mediaUrl?: string;
    }) => {
      const m = meta.get(socket.id);
      if (!m || !m.chatId || m.chatId !== payload?.chatId) return;

      // Match notifies before DB write — wait briefly so FK insert succeeds
      const ready = await matchmaking.waitForChat(m.chatId);
      if (!ready) {
        socket.emit("error_message", { message: "Chat not ready. Try again." });
        return;
      }

      const now = Date.now();
      m.messageTimestamps = m.messageTimestamps.filter((t) => now - t < 10_000);
      if (m.messageTimestamps.length >= config.messageRateLimit) {
        socket.emit("error_message", { message: "Slow down — too many messages." });
        return;
      }
      m.messageTimestamps.push(now);

      const msgType = payload.type === "image" ? "image" : "text";
      let text = "";
      let mediaUrl: string | null = null;

      if (msgType === "image") {
        const url = String(payload.mediaUrl || "");
        if (!url.startsWith("/uploads/")) {
          socket.emit("error_message", { message: "Invalid media." });
          return;
        }
        mediaUrl = url.slice(0, 512);
        text = "[image]";
      } else {
        text = sanitizeMessage(payload.message || "");
        if (!text) return;
        if (looksLikeSpam(text)) {
          socket.emit("error_message", { message: "Message blocked (spam detected)." });
          return;
        }
        text = filterProfanity(text);
      }

      try {
        const msg = await prisma.message.create({
          data: {
            chatId: m.chatId,
            senderId: m.userId,
            content: text,
            msgType,
            mediaUrl,
          },
        });

        const out = {
          id: msg.id,
          chatId: m.chatId,
          senderId: m.userId,
          message: text,
          type: msgType,
          mediaUrl,
          createdAt: msg.createdAt.toISOString(),
        };

        socket.emit("message_received", { ...out, self: true });
        if (m.partnerSocketId) {
          io.to(m.partnerSocketId).emit("message_received", { ...out, self: false });
        }
      } catch (err) {
        console.error("send_message error", err);
      }
    });

    socket.on("typing", (payload: { chatId: string; isTyping: boolean }) => {
      const m = meta.get(socket.id);
      if (!m || !m.partnerSocketId || m.chatId !== payload?.chatId) return;
      io.to(m.partnerSocketId).emit("stranger_typing", {
        isTyping: !!payload.isTyping,
      });
    });

    socket.on("message_read", (payload: { chatId: string; messageId: string }) => {
      const m = meta.get(socket.id);
      if (!m || !m.partnerSocketId || m.chatId !== payload?.chatId) return;
      io.to(m.partnerSocketId).emit("message_read", {
        messageId: payload.messageId,
      });
    });

    socket.on("disconnect_chat", async () => {
      const m = meta.get(socket.id);
      if (!m) return;
      matchmaking.leaveQueue(socket.id);
      await endChat(socket, m, "disconnected");
    });

    socket.on("next_user", async (payload: {
      interests?: string[];
      language?: string;
      displayName?: string;
      captchaToken?: string;
    }) => {
      const m = meta.get(socket.id);
      if (!m) return;
      matchmaking.leaveQueue(socket.id);
      await endChat(socket, m, "next");
      socket.emit("chat_ended", { reason: "next" });
      socket.emit("ready_for_queue");
      if (payload) {
        socket.emit("auto_requeue", payload);
      }
    });

    socket.on("report_user", async (payload: {
      reason: string;
      details?: string;
    }) => {
      const m = meta.get(socket.id);
      if (!m?.chatId) return;

      const chat = await prisma.chat.findUnique({ where: { id: m.chatId } });
      if (!chat) return;
      const reportedId =
        chat.user1Id === m.userId ? chat.user2Id : chat.user1Id;

      await prisma.report.create({
        data: {
          reporterId: m.userId,
          reportedId,
          chatId: m.chatId,
          reason: String(payload?.reason || "other").slice(0, 255),
          details: payload?.details?.slice(0, 1000),
        },
      });

      const count = await prisma.report.count({
        where: {
          reportedId,
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      });
      if (count >= 5) {
        const reported = await prisma.user.findUnique({ where: { id: reportedId } });
        await prisma.user.update({
          where: { id: reportedId },
          data: { isBanned: true, banReason: "Auto-ban: multiple reports" },
        });
        if (reported?.ipHash) {
          await prisma.bannedIp.upsert({
            where: { ipHash: reported.ipHash },
            create: {
              ipHash: reported.ipHash,
              reason: "Auto-ban: multiple reports",
            },
            update: { reason: "Auto-ban: multiple reports" },
          });
        }
      }

      socket.emit("report_submitted", { ok: true });
    });

    socket.on("block_user", async () => {
      const m = meta.get(socket.id);
      if (!m) return;
      await endChat(socket, m, "blocked");
      socket.emit("chat_ended", { reason: "blocked" });
    });

    socket.on("disconnect", async () => {
      matchmaking.decrementOnline();
      matchmaking.leaveQueue(socket.id);
      const m = meta.get(socket.id);
      if (m) {
        await endChat(socket, m, "disconnect");
        meta.delete(socket.id);
      }
      io.emit("stats", matchmaking.getStats());
    });

    async function endChat(
      socketRef: Socket,
      m: SocketMeta,
      reason: string
    ) {
      if (!m.chatId) return;
      const chatId = m.chatId;
      const partnerId = m.partnerSocketId;

      try {
        await prisma.chat.update({
          where: { id: chatId },
          data: { endedAt: new Date() },
        });
      } catch {
        // already ended
      }

      m.chatId = undefined;
      m.partnerSocketId = undefined;

      if (partnerId) {
        const partner = meta.get(partnerId);
        if (partner && partner.chatId === chatId) {
          partner.chatId = undefined;
          partner.partnerSocketId = undefined;
          io.to(partnerId).emit("chat_ended", { reason });
        }
      }

      socketRef.emit("chat_ended", { reason });
    }
  });

  setInterval(() => {
    io.emit("stats", matchmaking.getStats());
  }, 5_000);

  return { io, matchmaking };
}
