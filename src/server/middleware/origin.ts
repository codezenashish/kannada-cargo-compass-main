export interface ResolveOriginOptions {
  trustProxy?: boolean;
}

const VALID_HOST_PATTERN = /^[a-z0-9.-]+(?::\d{1,5})?$/i;

function normalizeHostHeader(raw: string | undefined | null): string | null {
  const candidate = raw?.split(",")[0]?.trim();
  if (!candidate) return null;
  // Bracketed IPv6 literal with optional port ([::1]:5173) or validated hostname[:port]
  if (candidate.startsWith("[")) {
    return /^\[[0-9a-f:.]+\](?::\d{1,5})?$/i.test(candidate) ? candidate.toLowerCase() : null;
  }
  return VALID_HOST_PATTERN.test(candidate) ? candidate.toLowerCase() : null;
}

function normalizeProtoHeader(raw: string | undefined | null): "http:" | "https:" | null {
  const proto = raw?.split(",")[0]?.trim().toLowerCase().replace(/:$/, "");
  if (proto === "http") return "http:";
  if (proto === "https") return "https:";
  return null;
}

export function parseAllowedOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  const origins: string[] = [];
  for (const part of raw.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    try {
      origins.push(new URL(trimmed).origin);
    } catch {
      // Ignore malformed configured origin entries rather than crashing startup.
    }
  }
  return origins;
}

/**
 * Resolves the canonical origin of an incoming request while preventing X-Forwarded-Host
 * spoofing unless behind a trusted reverse proxy (or matching Host in local Vite dev proxy).
 */
export function resolveRequestOrigin(
  requestUrl: string,
  headers: Headers,
  options: ResolveOriginOptions = {},
): string | null {
  try {
    const parsedUrl = new URL(requestUrl);
    const trustProxy = options.trustProxy ?? false;
    const directHost = normalizeHostHeader(headers.get("host"));
    const forwardedHost = normalizeHostHeader(headers.get("x-forwarded-host"));
    const forwardedProto = normalizeProtoHeader(headers.get("x-forwarded-proto"));

    const canUseForwardedHost =
      forwardedHost !== null &&
      (trustProxy || (directHost !== null && forwardedHost === directHost));

    const host = canUseForwardedHost ? forwardedHost : directHost;
    const proto = trustProxy && forwardedProto ? forwardedProto : parsedUrl.protocol;

    if (host) {
      return new URL(`${proto}//${host}`).origin;
    }
    return parsedUrl.origin;
  } catch {
    return null;
  }
}

export function normalizeOrigin(candidate: string): string | null {
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function isTrustedOrigin(
  candidate: string,
  requestOrigin: string | null,
  allowedOrigins: ReadonlyArray<string>,
): boolean {
  const normalized = normalizeOrigin(candidate);
  if (!normalized) return false;
  if (requestOrigin && normalized === requestOrigin) return true;
  return allowedOrigins.includes(normalized);
}

export function validateMutatingRequestOrigin(
  requestUrl: string,
  headers: Headers,
  allowedOrigins: ReadonlyArray<string>,
  options: ResolveOriginOptions = {},
): { ok: true; matchedOrigin: string | null } | { ok: false; reason: string } {
  const requestOrigin = resolveRequestOrigin(requestUrl, headers, options);
  const originHeader = headers.get("origin");
  const refererHeader = headers.get("referer");
  const fetchSite = headers.get("sec-fetch-site")?.toLowerCase();

  if (originHeader) {
    if (!isTrustedOrigin(originHeader, requestOrigin, allowedOrigins)) {
      return { ok: false, reason: "Origin not allowed" };
    }
    return { ok: true, matchedOrigin: normalizeOrigin(originHeader) };
  }

  if (refererHeader) {
    if (!isTrustedOrigin(refererHeader, requestOrigin, allowedOrigins)) {
      return { ok: false, reason: "Referer origin not allowed" };
    }
    return { ok: true, matchedOrigin: normalizeOrigin(refererHeader) };
  }

  if (fetchSite === "cross-site") {
    return { ok: false, reason: "Cross-site request rejected" };
  }

  return { ok: true, matchedOrigin: null };
}
