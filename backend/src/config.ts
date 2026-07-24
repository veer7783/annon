import dotenv from "dotenv";
dotenv.config();

export const config = {
  port: Number(process.env.PORT) || 3005,
  nodeEnv: process.env.NODE_ENV || "development",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:3006",
  adminSecret: process.env.ADMIN_SECRET || "dev-admin-secret-change-me",
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60_000,
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX) || 100,
  messageRateLimit: Number(process.env.MESSAGE_RATE_LIMIT) || 20,
  matchTimeoutMs: Number(process.env.MATCH_TIMEOUT_MS) || 10_000,
  queueCleanupMs: Number(process.env.QUEUE_CLEANUP_MS) || 30_000,
  geoipEnabled: process.env.GEOIP_ENABLED !== "false",
  recaptchaSecret: process.env.RECAPTCHA_SECRET_KEY || "",
  recaptchaSiteKey: process.env.RECAPTCHA_SITE_KEY || "",
  isProd: process.env.NODE_ENV === "production",
} as const;

export const INTERESTS = [
  "movies",
  "gaming",
  "coding",
  "music",
  "sports",
] as const;

export type Interest = (typeof INTERESTS)[number];

export function sanitizeDisplayName(raw?: string): string | null {
  if (!raw) return null;
  const name = raw
    .trim()
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .slice(0, 24);
  return name.length >= 2 ? name : null;
}
