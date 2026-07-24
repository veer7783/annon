import { Router } from "express";
import { prisma } from "../lib/prisma";
import { INTERESTS, config, sanitizeDisplayName } from "../config";
import { banCheck } from "../middleware/auth";
import { hashIp } from "../utils/security";
import { detectCountry, countryName } from "../services/geo";
import { v4 as uuidv4 } from "uuid";

export const apiRouter = Router();

apiRouter.use(banCheck);

apiRouter.get("/health", (_req, res) => {
  res.json({ ok: true, service: "anonconnect", ts: Date.now() });
});

apiRouter.get("/config", (_req, res) => {
  res.json({
    recaptchaEnabled: Boolean(config.recaptchaSecret && config.recaptchaSiteKey),
    recaptchaSiteKey: config.recaptchaSiteKey || null,
    maxUploadMb: 2,
  });
});

apiRouter.get("/interests", (_req, res) => {
  res.json({ interests: INTERESTS });
});

apiRouter.get("/geo", async (req, res) => {
  try {
    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      "unknown";
    const geo = await detectCountry({
      ip,
      headers: req.headers as Record<string, string | string[] | undefined>,
    });
    res.json({
      country: geo.code,
      countryName: geo.name,
    });
  } catch {
    res.json({ country: null, countryName: "Unknown" });
  }
});

apiRouter.post("/session", async (req, res) => {
  try {
    const sessionId = (req.body?.sessionId as string) || uuidv4();
    const language = String(req.body?.language || "en").slice(0, 8);
    const displayName = sanitizeDisplayName(req.body?.displayName);
    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      "unknown";

    const geo = await detectCountry({
      ip,
      headers: req.headers as Record<string, string | string[] | undefined>,
    });
    const country = (req.body?.country as string) || geo.code || null;

    const user = await prisma.user.upsert({
      where: { sessionId },
      create: {
        sessionId,
        language,
        ipHash: hashIp(ip),
        country,
        displayName,
      },
      update: {
        ipHash: hashIp(ip),
        country: country || undefined,
        displayName: displayName ?? undefined,
        language,
      },
    });

    res.json({
      sessionId: user.sessionId,
      userId: user.id,
      country: user.country,
      countryName: countryName(user.country),
      displayName: user.displayName,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create session" });
  }
});

apiRouter.get("/stats/public", async (_req, res) => {
  try {
    const [users, chats, active] = await Promise.all([
      prisma.user.count(),
      prisma.chat.count(),
      prisma.chat.count({ where: { endedAt: null } }),
    ]);
    res.json({ totalUsers: users, totalChats: chats, activeChats: active });
  } catch {
    res.json({ totalUsers: 0, totalChats: 0, activeChats: 0 });
  }
});

apiRouter.get("/chat/:chatId/transcript", async (req, res) => {
  try {
    const { chatId } = req.params;
    const sessionId = String(req.query.sessionId || "");
    if (!sessionId) return res.status(400).json({ error: "sessionId required" });

    const user = await prisma.user.findUnique({ where: { sessionId } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const chat = await prisma.chat.findUnique({
      where: { id: chatId },
      include: {
        messages: { orderBy: { createdAt: "asc" }, take: 500 },
      },
    });
    if (!chat) return res.status(404).json({ error: "Chat not found" });
    if (chat.user1Id !== user.id && chat.user2Id !== user.id) {
      return res.status(403).json({ error: "Forbidden" });
    }

    res.json({
      chatId: chat.id,
      startedAt: chat.startedAt,
      endedAt: chat.endedAt,
      messages: chat.messages.map(
        (m: {
          id: string;
          senderId: string;
          content: string;
          msgType: string;
          mediaUrl: string | null;
          createdAt: Date;
        }) => ({
          id: m.id,
          senderId: m.senderId,
          message: m.content,
          type: m.msgType,
          mediaUrl: m.mediaUrl,
          createdAt: m.createdAt,
          self: m.senderId === user.id,
        })
      ),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load transcript" });
  }
});
