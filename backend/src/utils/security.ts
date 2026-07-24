import crypto from "crypto";
import sanitizeHtml from "sanitize-html";
import { Filter } from "bad-words";

const filter = new Filter();

export function hashIp(ip: string): string {
  return crypto.createHash("sha256").update(ip).digest("hex");
}

export function sanitizeMessage(input: string): string {
  const cleaned = sanitizeHtml(input, {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();

  return cleaned.slice(0, 2000);
}

export function filterProfanity(text: string): string {
  try {
    return filter.clean(text);
  } catch {
    return text;
  }
}

export function looksLikeSpam(text: string): boolean {
  const urlCount = (text.match(/https?:\/\//gi) || []).length;
  if (urlCount >= 2) return true;
  if (/(.)\1{8,}/.test(text)) return true;
  if (text.length > 20 && text.replace(/\s/g, "").length / text.length > 0.95) {
    return text.toUpperCase() === text && /[A-Z]/.test(text);
  }
  return false;
}

/** Rough country from Accept-Language / Cloudflare header when available */
export function countryFromHeaders(
  headers: Record<string, string | string[] | undefined>
): string | null {
  const cf = headers["cf-ipcountry"];
  if (typeof cf === "string" && cf.length === 2 && cf !== "XX") {
    return cf.toUpperCase();
  }
  return null;
}

export function parseInterests(raw?: string | string[]): string[] {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw : raw.split(",");
  return [
    ...new Set(
      list
        .map((i) => i.trim().toLowerCase())
        .filter(Boolean)
        .slice(0, 5)
    ),
  ];
}
