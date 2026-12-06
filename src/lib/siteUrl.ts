export const DEFAULT_WEBSITE_URL = 'https://campus-shield-tau.vercel.app';

function normalizeHttpsUrl(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function isInternalOrLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.run.app')
  );
}

/**
 * Resolves the canonical public website URL for QR codes and shareable links.
 * Priority:
 *  1. Explicitly configured public HTTPS URL (`VITE_PUBLIC_SITE_URL`).
 *  2. Current browser HTTPS origin when deployed on a public domain.
 *  3. Default production website URL (`https://campus-shield-tau.vercel.app`).
 */
export function getWebsiteUrl(options?: {
  configuredUrl?: string;
  currentOrigin?: string;
}): string {
  const envConfigured =
    options?.configuredUrl !== undefined
      ? options.configuredUrl
      : (typeof import.meta !== 'undefined' &&
          (import.meta.env?.VITE_PUBLIC_SITE_URL as string | undefined)) ||
        undefined;

  const configured = normalizeHttpsUrl(envConfigured);
  if (configured) {
    return configured;
  }

  const origin =
    options?.currentOrigin !== undefined
      ? options.currentOrigin
      : typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : undefined;

  if (origin) {
    try {
      const parsed = new URL(origin);
      if (parsed.protocol === 'https:' && !isInternalOrLocalHost(parsed.hostname)) {
        return parsed.origin;
      }
    } catch {
      // Fall through to default public website URL.
    }
  }

  return DEFAULT_WEBSITE_URL;
}
