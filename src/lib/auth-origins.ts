function normalizeOrigin(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes("*")) return null;

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Computes the exact set of trusted Better Auth origins for the current runtime.
 * Never uses wildcard origins (such as `*.vercel.app`).
 */
export function getTrustedOrigins(sourceEnv: NodeJS.ProcessEnv = process.env): string[] {
  const origins = new Set<string>();

  const explicitUrls = [
    sourceEnv.BETTER_AUTH_URL,
    sourceEnv.NEXT_PUBLIC_APP_URL,
  ];

  for (const url of explicitUrls) {
    const normalized = normalizeOrigin(url);
    if (normalized) {
      // Avoid implicitly trusting http://localhost:3000 in production unless explicitly set in BETTER_AUTH_URL
      if (
        sourceEnv.NODE_ENV === "production" &&
        url === sourceEnv.NEXT_PUBLIC_APP_URL &&
        normalized === "http://localhost:3000" &&
        sourceEnv.BETTER_AUTH_URL
      ) {
        continue;
      }
      origins.add(normalized);
    }
  }

  // Optional comma-separated list of additional explicit trusted origins (e.g. custom domains)
  if (sourceEnv.BETTER_AUTH_TRUSTED_ORIGINS) {
    for (const entry of sourceEnv.BETTER_AUTH_TRUSTED_ORIGINS.split(",")) {
      const normalized = normalizeOrigin(entry);
      if (normalized) origins.add(normalized);
    }
  }

  // Vercel runtime-injected deployment hostnames for THIS exact project/deployment only
  const vercelHosts = [
    sourceEnv.VERCEL_URL,
    sourceEnv.VERCEL_BRANCH_URL,
    sourceEnv.VERCEL_PROJECT_PRODUCTION_URL,
  ];
  for (const host of vercelHosts) {
    const normalized = normalizeOrigin(host);
    if (normalized && normalized.startsWith("https://")) {
      origins.add(normalized);
    }
  }

  // Preserve localhost development authentication
  if (sourceEnv.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
  }

  return Array.from(origins);
}

export function isOriginTrusted(
  origin: string,
  sourceEnv: NodeJS.ProcessEnv = process.env
): boolean {
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;
  return getTrustedOrigins(sourceEnv).includes(normalized);
}
