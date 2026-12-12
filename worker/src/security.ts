import { createHash, timingSafeEqual } from "node:crypto";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const LOCAL_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata.azure.com",
  "169.254.169.254",
]);

export function verifySharedSecret(provided: string | string[] | undefined, expected: string): boolean {
  if (typeof provided !== "string" || !provided || !expected) {
    return false;
  }

  const providedDigest = createHash("sha256").update(provided).digest();
  const expectedDigest = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedDigest, expectedDigest);
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const cleaned = rawIp.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  const version = isIP(cleaned);

  if (version === 4) {
    const octets = cleaned.split(".").map((n) => Number.parseInt(n, 10));
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) return true;
    const [a, b] = octets;

    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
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

export function validateTargetUrl(
  rawUrl: string,
  allowLocalhost: boolean
): { valid: true; url: string; origin: string; hostname: string } | { valid: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, error: "Invalid URL format." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, error: "Only http:// and https:// URLs are permitted." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: "URLs with embedded credentials are not permitted." };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (isLocalOrPrivateHostname(hostname) && !allowLocalhost) {
    return {
      valid: false,
      error: "Testing private network or localhost targets is disabled in this environment.",
    };
  }

  return {
    valid: true,
    url: parsed.toString(),
    origin: parsed.origin,
    hostname,
  };
}

/**
 * Resolves DNS for a target URL when `allowLocalhost` is false, blocking DNS-rebinding
 * or public domains that resolve to private/loopback/metadata IP addresses.
 */
export async function resolveAndVerifyTargetUrl(
  rawUrl: string,
  allowLocalhost: boolean
): Promise<{ valid: true; url: string; origin: string } | { valid: false; error: string }> {
  const syntactic = validateTargetUrl(rawUrl, allowLocalhost);
  if (!syntactic.valid) {
    return syntactic;
  }

  if (allowLocalhost || isIP(syntactic.hostname.replace(/^\[|\]$/g, ""))) {
    return { valid: true, url: syntactic.url, origin: syntactic.origin };
  }

  try {
    const records = await lookup(syntactic.hostname, { all: true });
    if (records.length === 0) {
      return { valid: false, error: `DNS lookup returned no addresses for ${syntactic.hostname}.` };
    }
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return {
          valid: false,
          error: `Blocked target ${syntactic.hostname}: resolved to restricted IP address.`,
        };
      }
    }
  } catch {
    return { valid: false, error: `Unable to resolve host ${syntactic.hostname}.` };
  }

  return { valid: true, url: syntactic.url, origin: syntactic.origin };
}
