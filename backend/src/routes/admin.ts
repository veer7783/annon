import { Router } from "express";
import { prisma } from "../lib/prisma";
import { adminAuth } from "../middleware/auth";

export const adminRouter = Router();
adminRouter.use(adminAuth);

adminRouter.get("/dashboard", async (_req, res) => {
  const now = new Date();
  const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const [totalUsers, activeChats, pendingReports, bannedIps, messagesToday, chatsToday] =
    await Promise.all([
      prisma.user.count(),
      prisma.chat.count({ where: { endedAt: null } }),
      prisma.report.count({ where: { status: "pending" } }),
      prisma.bannedIp.count(),
      prisma.message.count({ where: { createdAt: { gte: dayAgo } } }),
      prisma.chat.count({ where: { startedAt: { gte: dayAgo } } }),
    ]);

  res.json({
    totalUsers,
    activeChats,
    pendingReports,
    bannedIps,
    messagesToday,
    chatsToday,
  });
});

adminRouter.get("/reports", async (req, res) => {
  const status = String(req.query.status || "pending");
  const reports = await prisma.report.findMany({
    where: status === "all" ? undefined : { status },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      reporter: { select: { id: true, sessionId: true, country: true } },
      reported: { select: { id: true, sessionId: true, country: true, isBanned: true } },
    },
  });
  res.json({ reports });
});

adminRouter.patch("/reports/:id", async (req, res) => {
  const status = String(req.body?.status || "reviewed");
  const report = await prisma.report.update({
    where: { id: req.params.id },
    data: { status },
  });
  res.json({ report });
});

adminRouter.get("/users", async (_req, res) => {
  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      sessionId: true,
      country: true,
      interests: true,
      isBanned: true,
      banReason: true,
      createdAt: true,
    },
  });
  res.json({ users });
});

adminRouter.get("/chats", async (_req, res) => {
  const chats = await prisma.chat.findMany({
    where: { endedAt: null },
    orderBy: { startedAt: "desc" },
    take: 50,
    include: {
      _count: { select: { messages: true } },
      user1: { select: { id: true, country: true } },
      user2: { select: { id: true, country: true } },
    },
  });
  res.json({ chats });
});

adminRouter.get("/banned", async (_req, res) => {
  const [ips, users] = await Promise.all([
    prisma.bannedIp.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.user.findMany({
      where: { isBanned: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: {
        id: true,
        sessionId: true,
        country: true,
        banReason: true,
        ipHash: true,
        updatedAt: true,
      },
    }),
  ]);
  res.json({ ips, users });
});

adminRouter.post("/ban", async (req, res) => {
  const { userId, reason } = req.body || {};
  if (!userId) return res.status(400).json({ error: "userId required" });

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      isBanned: true,
      banReason: String(reason || "Banned by admin").slice(0, 255),
    },
  });

  if (user.ipHash) {
    await prisma.bannedIp.upsert({
      where: { ipHash: user.ipHash },
      create: {
        ipHash: user.ipHash,
        reason: String(reason || "Banned by admin").slice(0, 255),
      },
      update: { reason: String(reason || "Banned by admin").slice(0, 255) },
    });
  }

  res.json({ ok: true, user });
});

adminRouter.post("/unban", async (req, res) => {
  const { userId, ipHash } = req.body || {};
  if (userId) {
    await prisma.user.update({
      where: { id: userId },
      data: { isBanned: false, banReason: null },
    });
  }
  if (ipHash) {
    await prisma.bannedIp.deleteMany({ where: { ipHash } });
  }
  res.json({ ok: true });
});

adminRouter.get("/analytics", async (_req, res) => {
  const days = 14;
  const since = new Date();
  since.setDate(since.getDate() - days);

  const chats = await prisma.chat.findMany({
    where: { startedAt: { gte: since } },
    select: { startedAt: true, endedAt: true },
  });

  const byDay: Record<string, { users: number; chats: number; duration: number; count: number }> = {};
  for (let i = 0; i < days; i++) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    byDay[key] = { users: 0, chats: 0, duration: 0, count: 0 };
  }

  for (const c of chats) {
    const key = c.startedAt.toISOString().slice(0, 10);
    if (!byDay[key]) byDay[key] = { users: 0, chats: 0, duration: 0, count: 0 };
    byDay[key].chats += 1;
    if (c.endedAt) {
      byDay[key].duration += (c.endedAt.getTime() - c.startedAt.getTime()) / 1000;
      byDay[key].count += 1;
    }
  }

  const users = await prisma.user.groupBy({
    by: ["country"],
    _count: { country: true },
    orderBy: { _count: { country: "desc" } },
    take: 20,
  });

  const peakHours = Array.from({ length: 24 }, (_, h) => ({ hour: h, chats: 0 }));
  for (const c of chats) {
    peakHours[c.startedAt.getUTCHours()].chats += 1;
  }

  res.json({
    daily: Object.entries(byDay)
      .map(([date, v]) => ({
        date,
        chats: v.chats,
        avgDurationSec: v.count ? Math.round(v.duration / v.count) : 0,
      }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    countries: users.map((u: { country: string | null; _count: { country: number } }) => ({
      country: u.country || "Unknown",
      count: u._count.country,
    })),
    peakHours,
  });
});
