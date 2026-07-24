import { io, Socket } from "socket.io-client";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:3005";

let socket: Socket | null = null;

export function getApiUrl() {
  return API_URL;
}

export function mediaUrl(path: string | null | undefined) {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${API_URL}${path}`;
}

export function getSocket(): Socket {
  if (!socket) {
    socket = io(API_URL, {
      autoConnect: false,
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 8,
    });
  }
  return socket;
}

export async function fetchGeo() {
  // Prefer browser-side lookup so we get the user's real public IP
  // (backend only sees 127.0.0.1 on localhost / some proxies)
  try {
    const res = await fetch(
      "https://ipapi.co/json/?fields=country_code,country_name",
      { signal: AbortSignal.timeout(3000) }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        country_code?: string;
        country_name?: string;
        error?: boolean;
      };
      if (!data.error && data.country_code) {
        return {
          country: data.country_code.toUpperCase(),
          countryName: data.country_name || data.country_code.toUpperCase(),
        };
      }
    }
  } catch {
    // fall through
  }

  try {
    const res = await fetch(
      "http://ip-api.com/json/?fields=status,country,countryCode",
      { signal: AbortSignal.timeout(3000) }
    );
    if (res.ok) {
      const data = (await res.json()) as {
        status?: string;
        country?: string;
        countryCode?: string;
      };
      if (data.status === "success" && data.countryCode) {
        return {
          country: data.countryCode.toUpperCase(),
          countryName: data.country || data.countryCode.toUpperCase(),
        };
      }
    }
  } catch {
    // fall through to our API
  }

  const res = await fetch(`${API_URL}/api/geo`);
  if (!res.ok) return { country: null, countryName: "Unknown" };
  return res.json() as Promise<{ country: string | null; countryName: string }>;
}

export async function createSession(
  sessionId: string,
  language = "en",
  displayName?: string,
  country?: string | null
) {
  const res = await fetch(`${API_URL}/api/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, language, displayName, country }),
  });
  if (!res.ok) throw new Error("Failed to create session");
  return res.json() as Promise<{
    sessionId: string;
    userId: string;
    country: string | null;
    countryName: string | null;
    displayName: string | null;
  }>;
}

export async function fetchAppConfig() {
  const res = await fetch(`${API_URL}/api/config`);
  if (!res.ok) {
    return { recaptchaEnabled: false, recaptchaSiteKey: null, maxUploadMb: 2 };
  }
  return res.json() as Promise<{
    recaptchaEnabled: boolean;
    recaptchaSiteKey: string | null;
    maxUploadMb: number;
  }>;
}

export async function uploadChatImage(sessionId: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  form.append("sessionId", sessionId);
  const res = await fetch(`${API_URL}/api/upload`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Upload failed");
  }
  return res.json() as Promise<{ ok: boolean; url: string; type: string }>;
}

export async function fetchPublicStats() {
  const res = await fetch(`${API_URL}/api/stats/public`, {
    next: { revalidate: 30 },
  });
  if (!res.ok) return { totalUsers: 0, totalChats: 0, activeChats: 0 };
  return res.json();
}

export async function adminFetch(
  path: string,
  secret: string,
  init?: RequestInit
) {
  const res = await fetch(`${API_URL}/api/admin${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      "x-admin-secret": secret,
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || "Admin request failed");
  }
  return res.json();
}
