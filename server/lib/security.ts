import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { API_VERSION, type ApiErrorResponse } from '../../shared/types.ts';

export function createCorrelationId(): string {
  return crypto.randomUUID();
}

const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z\-_]{20,}/g,
  /sk-[0-9A-Za-z]{16,}/g,
  /Bearer\s+[0-9A-Za-z\-._~+/]+=*/gi,
  /https?:\/\/[a-z0-9.-]+\.upstash\.io[^\s"']*/gi,
  /(api[_-]?key|token|secret|password|pin|otp|auth|sig|code)=([^&\s]+)/gi,
];

const PHONE_PATTERN = /(?:\+91[\s-]?)?[6-9]\d{9}\b/g;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const OTP_PATTERN = /\b\d{4,8}\b/g;

export function redactForLogs(input: string): string {
  let out = input;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (match, key) => {
      if (typeof key === 'string' && match.includes('=')) {
        return `${key}=[REDACTED]`;
      }
      return '[REDACTED_SECRET]';
    });
  }
  out = out.replace(EMAIL_PATTERN, '[REDACTED_EMAIL]');
  out = out.replace(PHONE_PATTERN, '[REDACTED_PHONE]');
  out = out.replace(OTP_PATTERN, '[REDACTED_NUM]');
  return out.slice(0, 500);
}

export function logServerEvent(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta: Record<string, unknown> = {},
): void {
  const safeMeta: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    const lowerKey = k.toLowerCase();
    if (
      lowerKey.includes('message') ||
      lowerKey.includes('sms') ||
      lowerKey.includes('body') ||
      lowerKey.includes('key') ||
      lowerKey.includes('token') ||
      lowerKey.includes('secret') ||
      lowerKey.includes('password') ||
      lowerKey.includes('upstash') ||
      lowerKey.includes('redis') ||
      lowerKey.includes('auth') ||
      lowerKey.includes('credential')
    ) {
      safeMeta[k] = '[REDACTED]';
    } else if (k === 'correlationId' && typeof v === 'string') {
      safeMeta[k] = v;
    } else if (typeof v === 'string') {
      safeMeta[k] = redactForLogs(v);
    } else {
      safeMeta[k] = v;
    }
  }

  const record = {
    ts: new Date().toISOString(),
    level,
    event,
    ...safeMeta,
  };

  if (level === 'error') {
    console.error(JSON.stringify(record));
  } else if (level === 'warn') {
    console.warn(JSON.stringify(record));
  } else {
    console.info(JSON.stringify(record));
  }
}

export function getAllowedOrigins(): string[] {
  const raw = process.env.ALLOWED_ORIGINS ?? '';
  const configured = raw
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o.length > 0 && o !== '*');

  if (process.env.APP_URL) {
    try {
      const appOrigin = new URL(process.env.APP_URL).origin;
      if (!configured.includes(appOrigin)) {
        configured.push(appOrigin);
      }
    } catch {
      // Ignore invalid APP_URL placeholder
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    for (const devOrigin of ['http://localhost:3000', 'http://127.0.0.1:3000']) {
      if (!configured.includes(devOrigin)) {
        configured.push(devOrigin);
      }
    }
  }

  return configured;
}

export const PRODUCTION_HTML_CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

export const API_CSP = "default-src 'none'; frame-ancestors 'none'";

export function isOriginAllowed(origin: string | undefined, hostHeader: string | undefined): boolean {
  if (!origin) {
    // Non-CORS same-origin or server-to-server requests omit Origin
    return true;
  }

  // Same-origin check against Host header (HTTPS-only in production)
  if (hostHeader) {
    try {
      const parsed = new URL(origin);
      const isProduction = process.env.NODE_ENV === 'production';
      const protocolAllowed = isProduction
        ? parsed.protocol === 'https:'
        : parsed.protocol === 'https:' || parsed.protocol === 'http:';

      if (protocolAllowed && parsed.host === hostHeader) {
        return true;
      }
    } catch {
      return false;
    }
  }

  const allowed = getAllowedOrigins();
  return allowed.includes(origin);
}

export function applySecurityHeaders(res: ServerResponse, isApiRoute: boolean): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }
  if (isApiRoute) {
    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.setHeader('Content-Security-Policy', API_CSP);
  } else if (process.env.NODE_ENV === 'production') {
    res.setHeader('Content-Security-Policy', PRODUCTION_HTML_CSP);
  }
}

export function applyCorsHeaders(
  req: IncomingMessage,
  res: ServerResponse,
): { allowed: boolean } {
  const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
  const host = typeof req.headers.host === 'string' ? req.headers.host : undefined;

  res.setHeader('Vary', 'Origin');

  if (!origin) {
    return { allowed: true };
  }

  if (!isOriginAllowed(origin, host)) {
    return { allowed: false };
  }

  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Client-Session');
  res.setHeader('Access-Control-Max-Age', '600');
  return { allowed: true };
}

export function extractClientIp(req: IncomingMessage): string {
  const isVercel = process.env.VERCEL === '1' || process.env.VERCEL === 'true';
  const trustProxy = process.env.TRUST_PROXY === 'true' || isVercel;

  if (isVercel) {
    // Prefer Vercel platform-verified header strictly on genuine Vercel deployments
    const vercelIp = req.headers['x-vercel-forwarded-for'];
    if (typeof vercelIp === 'string' && vercelIp.trim()) {
      const parts = vercelIp.split(',').map((p) => p.trim()).filter(Boolean);
      if (parts.length > 0) {
        return parts[0];
      }
    }
  }

  if (trustProxy) {
    // Use rightmost entry appended by trusted reverse proxy, avoiding spoofed leftmost entries
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      const parts = xff.split(',').map((p) => p.trim()).filter(Boolean);
      if (parts.length > 0) {
        return parts[parts.length - 1];
      }
    }
  }

  return req.socket?.remoteAddress || 'unknown';
}

export function extractClientSessionKey(req: IncomingMessage): string {
  const raw = req.headers['x-client-session'];
  if (typeof raw === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(raw.trim())) {
    return raw.trim();
  }
  return 'anon';
}

export function buildErrorPayload(
  code: string,
  message: string,
  correlationId: string,
  retryable: boolean,
  retryAfterSeconds?: number,
): ApiErrorResponse {
  return {
    apiVersion: API_VERSION,
    error: {
      code,
      message,
      correlationId,
      retryable,
      ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
    },
  };
}
