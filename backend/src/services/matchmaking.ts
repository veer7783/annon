import { Server, Socket } from "socket.io";
import { v4 as uuidv4 } from "uuid";
import { prisma } from "../lib/prisma";
import { config } from "../config";
import { parseInterests } from "../utils/security";

export interface QueuedUser {
  socketId: string;
  userId: string;
  sessionId: string;
  displayName: string | null;
  interests: string[];
  language: string;
  country: string | null;
  countryName: string | null;
  joinedAt: number;
  fallbackAt: number;
}

/**
 * In-memory matchmaking (single Node process / shared hosting).
 * Priority: shared interests → same language → anyone after short wait.
 */
export class MatchmakingService {
  /** Flat waiting list — source of truth */
  private waiting: QueuedUser[] = [];
  private onlineCount = 0;
  private waitSamples: number[] = [];
  /** Resolves when chat row is written (allows early match notify) */
  private chatReady = new Map<string, Promise<boolean>>();

  constructor(
    private io: Server,
    private onPaired?: (aSocketId: string, bSocketId: string, chatId: string) => void
  ) {
    setInterval(() => this.cleanupStale(), config.queueCleanupMs);
    // Fast sweep so two waiters pair within ~0.5s even if instant tryMatch missed
    setInterval(() => void this.sweep(), 500);
  }

  getOnlineCount(): number {
    return this.onlineCount;
  }

  getQueueCount(): number {
    return this.waiting.length;
  }

  incrementOnline() {
    this.onlineCount += 1;
  }

  decrementOnline() {
    this.onlineCount = Math.max(0, this.onlineCount - 1);
  }

  getAvgWaitSeconds(): number {
    if (this.waitSamples.length === 0) return 3;
    const sum = this.waitSamples.reduce((a, b) => a + b, 0);
    return Math.max(1, Math.round(sum / this.waitSamples.length / 1000));
  }

  getStats() {
    return {
      usersOnline: this.onlineCount,
      inQueue: this.waiting.length,
      avgWaitSeconds: this.getAvgWaitSeconds(),
    };
  }

  /** Await DB chat create after early match_found (no-op if already ready). */
  async waitForChat(chatId: string, timeoutMs = 4000): Promise<boolean> {
    const pending = this.chatReady.get(chatId);
    if (!pending) return true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        pending,
        new Promise<boolean>((resolve) => {
          timer = setTimeout(() => resolve(false), timeoutMs);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private recordWait(ms: number) {
    this.waitSamples.push(ms);
    if (this.waitSamples.length > 100) this.waitSamples.shift();
  }

  leaveQueue(socketId: string): void {
    this.waiting = this.waiting.filter((u) => u.socketId !== socketId);
  }

  isQueued(socketId: string): boolean {
    return this.waiting.some((u) => u.socketId === socketId);
  }

  enqueue(user: QueuedUser): void {
    this.leaveQueue(user.socketId);
    this.waiting.push(user);
    console.log(
      `[match] queued ${user.displayName || user.sessionId.slice(0, 8)} interests=${user.interests.join(",") || "none"} waiting=${this.waiting.length}`
    );
  }

  /**
   * Find a partner for `user` (user should NOT be in the waiting list yet,
   * or will be ignored via socketId). Removes partner from queue if found.
   */
  tryMatch(_socket: Socket, user: QueuedUser): QueuedUser | null {
    const partner = this.findPartner(user);
    if (!partner) return null;
    this.leaveQueue(partner.socketId);
    return partner;
  }

  private findPartner(user: QueuedUser): QueuedUser | null {
    const others = this.waiting.filter((u) => u.socketId !== user.socketId);
    if (others.length === 0) return null;

    const interests =
      user.interests.length > 0 ? user.interests : ["random"];

    // 1) Shared interest + same language
    const interestLang = others.find(
      (o) =>
        o.language === user.language &&
        o.interests.some((i) => interests.includes(i))
    );
    if (interestLang) return interestLang;

    // 2) Shared interest any language
    const interestAny = others.find((o) =>
      o.interests.some((i) => interests.includes(i))
    );
    if (interestAny) return interestAny;

    // 3) Anyone else waiting (Omegle-style — don't block on interests)
    return others[0] || null;
  }

  /** Pair any two waiting users (called on interval + after enqueue). */
  async sweep(): Promise<void> {
    if (this.waiting.length < 2) return;

    // Copy snapshot to avoid mutation issues while iterating
    const snapshot = [...this.waiting];
    const used = new Set<string>();

    for (const user of snapshot) {
      if (used.has(user.socketId)) continue;
      if (!this.isQueued(user.socketId)) continue;

      const partner = this.findPartner(user);
      if (!partner || used.has(partner.socketId)) continue;

      used.add(user.socketId);
      used.add(partner.socketId);
      this.leaveQueue(user.socketId);
      this.leaveQueue(partner.socketId);

      console.log(
        `[match] paired ${user.socketId.slice(0, 6)} ↔ ${partner.socketId.slice(0, 6)} (queue was ${snapshot.length})`
      );
      await this.createChatAndNotify(user, partner);
    }
  }

  private cleanupStale() {
    const now = Date.now();
    const maxAge = 5 * 60_000;
    const before = this.waiting.length;
    this.waiting = this.waiting.filter((u) => now - u.joinedAt <= maxAge);
    if (this.waiting.length !== before) {
      console.log(`[match] cleaned stale waiters → ${this.waiting.length}`);
    }
  }

  async createChatAndNotify(
    a: QueuedUser,
    b: QueuedUser
  ): Promise<string | null> {
    this.leaveQueue(a.socketId);
    this.leaveQueue(b.socketId);

    const shared = a.interests.filter((i) => b.interests.includes(i));
    this.recordWait(Math.abs(Date.now() - a.joinedAt));

    // Pre-assign id so we can unlock both UIs before DB round-trip finishes
    const chatId = uuidv4();
    let settleReady!: (ok: boolean) => void;
    const readyPromise = new Promise<boolean>((resolve) => {
      settleReady = resolve;
    });
    this.chatReady.set(chatId, readyPromise);

    const payloadA = {
      chatId,
      stranger: {
        id: b.userId,
        displayName: b.displayName || "Anonymous",
        country: b.country,
        countryName: b.countryName,
        interests: b.interests,
        language: b.language,
      },
      sharedInterests: shared,
    };
    const payloadB = {
      chatId,
      stranger: {
        id: a.userId,
        displayName: a.displayName || "Anonymous",
        country: a.country,
        countryName: a.countryName,
        interests: a.interests,
        language: a.language,
      },
      sharedInterests: shared,
    };

    // Notify clients immediately — chat send screen should appear at once
    this.onPaired?.(a.socketId, b.socketId, chatId);
    this.io.to(a.socketId).emit("stranger_connected", payloadA);
    this.io.to(a.socketId).emit("match_found", payloadA);
    this.io.to(b.socketId).emit("stranger_connected", payloadB);
    this.io.to(b.socketId).emit("match_found", payloadB);
    this.io.emit("stats", this.getStats());

    try {
      await prisma.chat.create({
        data: {
          id: chatId,
          user1Id: a.userId,
          user2Id: b.userId,
          interests: shared.join(",") || null,
        },
      });
      settleReady(true);
      return chatId;
    } catch (err) {
      console.error("Failed to create chat", err);
      settleReady(false);
      this.io.to(a.socketId).emit("chat_ended", { reason: "error" });
      this.io.to(b.socketId).emit("chat_ended", { reason: "error" });
      this.enqueue(a);
      this.enqueue(b);
      return null;
    } finally {
      setTimeout(() => this.chatReady.delete(chatId), 8_000);
    }
  }
}

export function buildQueuedUser(
  socket: Socket,
  data: {
    userId: string;
    sessionId: string;
    displayName?: string | null;
    interests?: string[] | string;
    language?: string;
    country?: string | null;
    countryName?: string | null;
  }
): QueuedUser {
  const now = Date.now();
  const parsed = parseInterests(data.interests);
  return {
    socketId: socket.id,
    userId: data.userId,
    sessionId: data.sessionId,
    displayName: data.displayName ?? null,
    interests: parsed.length > 0 ? parsed : ["random"],
    language: (data.language || "en").slice(0, 8),
    country: data.country ?? null,
    countryName: data.countryName ?? null,
    joinedAt: now,
    // Prefer interest match for a few seconds, then anyone
    fallbackAt: now + Math.min(config.matchTimeoutMs, 5000),
  };
}
