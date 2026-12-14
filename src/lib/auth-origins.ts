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

// Strictly matches Vercel deployment hostnames belonging ONLY to this SitePilot project & team scope
// (never matches arbitrary *.vercel.app projects).
const SITEPILOT_VERCEL_DEPLOYMENT_HOST_PATTERN =
  /^sitepilot(?:-[a-z0-9]+)*-students-fc40\.vercel\.app$/i;

function extractRequestOrigin(request?: Request): {
  servingOrigin: string | null;
  servingHost: string | null;
  headerOrigin: string | null;
} {
  if (!request) {
    return { servingOrigin: null, servingHost: null, headerOrigin: null };
  }

  const headerOrigin = request.headers.get("origin") || null;
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const hostHeader = request.headers.get("host")?.trim();
  let urlHost: string | null = null;
  try {
    urlHost = new URL(request.url).host;
  } catch {
    urlHost = null;
  }

  const servingHost = forwardedHost || hostHeader || urlHost;
  if (!servingHost) {
    return { servingOrigin: null, servingHost: null, headerOrigin };
  }

  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto =
    forwardedProto === "http" || forwardedProto === "https"
      ? forwardedProto
      : servingHost.startsWith("localhost") || servingHost.startsWith("127.0.0.1")
        ? "http"
        : "https";

  return {
    servingOrigin: normalizeOrigin(`${proto}://${servingHost}`),
    servingHost,
    headerOrigin,
  };
}

/**
 * Computes the exact set of trusted Better Auth origins for the current runtime and request.
 * Never uses wildcard origins (such as `*.vercel.app`) or allows arbitrary origins.
 */
export function getTrustedOrigins(
  sourceEnv: NodeJS.ProcessEnv = process.env,
  request?: Request
): string[] {
  const origins = new Set<string>();

  const explicitUrls = [
    sourceEnv.BETTER_AUTH_URL,
    sourceEnv.NEXT_PUBLIC_APP_URL,
  ];

  for (const url of explicitUrls) {
    const normalized = normalizeOrigin(url);
    if (normalized) {
      // Avoid implicitly trusting http://localhost:3000 in production when BETTER_AUTH_URL is configured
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

  // Vercel runtime-injected deployment hostnames for THIS exact project/deployment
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

  // Support legitimate same-origin SitePilot Vercel deployment URLs even when Vercel system env vars
  // are omitted or differ from an aliased deployment hostname (strictly scoped to this project+team).
  const { servingOrigin, servingHost, headerOrigin } = extractRequestOrigin(request);
  if (
    servingOrigin &&
    servingOrigin.startsWith("https://") &&
    servingHost &&
    SITEPILOT_VERCEL_DEPLOYMENT_HOST_PATTERN.test(servingHost)
  ) {
    origins.add(servingOrigin);
  }

  // Preserve localhost development authentication
  if (sourceEnv.NODE_ENV !== "production") {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
  }

  const resolved = Array.from(origins);

  // Safe diagnostic logging for auth origin troubleshooting (never logs secrets, cookies, or tokens)
  if (request && sourceEnv.NODE_ENV === "production") {
    console.info("[auth:origin]", {
      requestOrigin: headerOrigin,
      servingHost,
      resolvedTrustedOrigins: resolved,
      vercelEnvPresent: {
        VERCEL_URL: Boolean(sourceEnv.VERCEL_URL),
        VERCEL_BRANCH_URL: Boolean(sourceEnv.VERCEL_BRANCH_URL),
        VERCEL_PROJECT_PRODUCTION_URL: Boolean(sourceEnv.VERCEL_PROJECT_PRODUCTION_URL),
      },
    });
  }

  return resolved;
}

export function isOriginTrusted(
  origin: string,
  sourceEnv: NodeJS.ProcessEnv = process.env,
  request?: Request
): boolean {
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;
  return getTrustedOrigins(sourceEnv, request).includes(normalized);
}
