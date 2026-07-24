import { countryFromHeaders } from "../utils/security";
import { config } from "../config";

const COUNTRY_NAMES: Record<string, string> = {
  US: "United States",
  IN: "India",
  GB: "United Kingdom",
  CA: "Canada",
  AU: "Australia",
  DE: "Germany",
  FR: "France",
  BR: "Brazil",
  JP: "Japan",
  KR: "South Korea",
  PK: "Pakistan",
  BD: "Bangladesh",
  AE: "United Arab Emirates",
  SA: "Saudi Arabia",
  SG: "Singapore",
  NL: "Netherlands",
  ES: "Spain",
  IT: "Italy",
  RU: "Russia",
  CN: "China",
  MX: "Mexico",
  NG: "Nigeria",
  ZA: "South Africa",
  PH: "Philippines",
  ID: "Indonesia",
  TR: "Turkey",
  PL: "Poland",
  SE: "Sweden",
  NO: "Norway",
  DK: "Denmark",
  FI: "Finland",
  IE: "Ireland",
  NZ: "New Zealand",
  MY: "Malaysia",
  TH: "Thailand",
  VN: "Vietnam",
  EG: "Egypt",
  AR: "Argentina",
  CL: "Chile",
  CO: "Colombia",
  PT: "Portugal",
  UA: "Ukraine",
  IL: "Israel",
  CH: "Switzerland",
  AT: "Austria",
  BE: "Belgium",
};

export function countryName(code: string | null | undefined): string {
  if (!code) return "Unknown";
  return COUNTRY_NAMES[code.toUpperCase()] || code.toUpperCase();
}

/**
 * Detect country from CDN headers first, then free IP API.
 * For private/local IPs, query without IP so the host's public IP is used
 * (helps local/dev; production should see real client IPs via proxy).
 */
const cache = new Map<string, { code: string; at: number }>();

function isPrivateIp(ip: string) {
  return (
    !ip ||
    ip === "unknown" ||
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("192.168.") ||
    ip.startsWith("10.") ||
    ip.startsWith("172.16.") ||
    ip.startsWith("172.17.") ||
    ip.startsWith("172.18.") ||
    ip.startsWith("172.19.") ||
    ip.startsWith("172.2") ||
    ip.startsWith("172.3")
  );
}

export async function detectCountry(opts: {
  ip: string;
  headers: Record<string, string | string[] | undefined>;
}): Promise<{ code: string | null; name: string }> {
  const fromHeader = countryFromHeaders(opts.headers);
  if (fromHeader) {
    return { code: fromHeader, name: countryName(fromHeader) };
  }

  if (!config.geoipEnabled) {
    return { code: null, name: "Unknown" };
  }

  const ip = opts.ip.replace("::ffff:", "");
  const lookupKey = isPrivateIp(ip) ? "__public__" : ip;

  const cached = cache.get(lookupKey);
  if (cached && Date.now() - cached.at < 60 * 60_000) {
    return { code: cached.code, name: countryName(cached.code) };
  }

  try {
    const url = isPrivateIp(ip)
      ? "http://ip-api.com/json/?fields=status,countryCode"
      : `http://ip-api.com/json/${encodeURIComponent(ip)}?fields=status,countryCode`;
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
    const data = (await res.json()) as {
      status?: string;
      countryCode?: string;
    };
    if (data.status === "success" && data.countryCode) {
      const code = data.countryCode.toUpperCase();
      cache.set(lookupKey, { code, at: Date.now() });
      return { code, name: countryName(code) };
    }
  } catch {
    // ignore
  }

  return { code: null, name: "Unknown" };
}
