import { isIP } from "node:net";
import { getEnv } from "./env";

export interface ValidatedUrlResult {
  valid: true;
  normalizedUrl: string;
  domain: string;
}

export interface InvalidUrlResult {
  valid: false;
  error: string;
}

const LOCAL_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.azure.com",
  "169.254.169.254",
]);

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const cleaned = rawIp.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  const version = isIP(cleaned);

  if (version === 4) {
    const octets = cleaned.split(".").map((n) => Number.parseInt(n, 10));
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return true;
    const [a, b] = octets;

    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // Carrier-grade NAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (version === 6) {
    if (cleaned === "::" || cleaned === "::1") return true;
    if (cleaned.startsWith("fe80:") || cleaned.startsWith("fc") || cleaned.startsWith("fd")) {
      return true;
    }
    if (cleaned.startsWith("::ffff:")) {
      const mapped = cleaned.slice(7);
      const hexPair = mapped.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
      if (hexPair) {
        const hi = Number.parseInt(hexPair[1], 16);
        const lo = Number.parseInt(hexPair[2], 16);
        const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
        return isPrivateOrReservedIp(ipv4);
      }
      return isPrivateOrReservedIp(mapped);
    }
    return false;
  }

  return false;
}

export function isLocalOrPrivateHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/\.$/, "");
  if (LOCAL_HOSTNAMES.has(lower) || lower.endsWith(".local") || lower.endsWith(".internal")) {
    return true;
  }
  return isPrivateOrReservedIp(lower);
}

export function validateTargetUrl(rawUrl: string): ValidatedUrlResult | InvalidUrlResult {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: "URL is required." };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: "Enter a valid URL including http:// or https://." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, error: "Only http:// and https:// URLs are supported." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: "URLs with embedded credentials are not permitted." };
  }

  const hostname = parsed.hostname.toLowerCase();
  const { ALLOW_LOCALHOST_TARGETS } = getEnv();

  if (isLocalOrPrivateHostname(hostname) && !ALLOW_LOCALHOST_TARGETS) {
    return {
      valid: false,
      error: "Testing private network or localhost targets is disabled in this environment.",
    };
  }

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    domain: hostname,
  };
}
