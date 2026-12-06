import dns from 'node:dns';
import net from 'node:net';

export interface DnsRecord {
  address: string;
  family: number;
}

export type DnsLookupFn = (hostname: string) => Promise<DnsRecord[]>;

export interface SsrfValidationResult {
  allowed: boolean;
  reason?: string;
  normalizedUrl?: string;
  hostname?: string;
  resolvedIps?: string[];
}

const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'access_token',
  'auth',
  'apikey',
  'api_key',
  'key',
  'otp',
  'pin',
  'password',
  'passwd',
  'secret',
  'session',
  'sid',
  'sig',
  'signature',
  'code',
  'upi',
  'pa',
  'pn',
]);

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata.goog',
  'metadata',
  '169.254.169.254',
  '0.0.0.0',
]);

const BLOCKED_HOSTNAME_SUFFIXES = [
  '.localhost',
  '.local',
  '.internal',
  '.lan',
  '.home.arpa',
  '.intranet',
  '.corp',
];

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    value = (value << 8) + num;
  }
  return value >>> 0;
}

export function isPrivateOrReservedIpv4(ip: string): boolean {
  const num = ipv4ToInt(ip);
  if (num === null) return true;

  const first = (num >>> 24) & 0xff;
  const second = (num >>> 16) & 0xff;
  const third = (num >>> 8) & 0xff;

  if (first === 0) return true; // 0.0.0.0/8 current network
  if (first === 10) return true; // 10.0.0.0/8 RFC1918
  if (first === 100 && second >= 64 && second <= 127) return true; // 100.64.0.0/10 CGNAT
  if (first === 127) return true; // 127.0.0.0/8 loopback
  if (first === 169 && second === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (first === 172 && second >= 16 && second <= 31) return true; // 172.16.0.0/12 RFC1918
  if (first === 192 && second === 0 && third === 0) return true; // 192.0.0.0/24 IETF protocol
  if (first === 192 && second === 0 && third === 2) return true; // 192.0.2.0/24 TEST-NET-1
  if (first === 192 && second === 168) return true; // 192.168.0.0/16 RFC1918
  if (first === 198 && (second === 18 || second === 19)) return true; // 198.18.0.0/15 benchmark
  if (first === 198 && second === 51 && third === 100) return true; // 198.51.100.0/24 TEST-NET-2
  if (first === 203 && second === 0 && third === 113) return true; // 203.0.113.0/24 TEST-NET-3
  if (first >= 224) return true; // 224.0.0.0/4 multicast & 240.0.0.0/4 reserved / broadcast

  return false;
}

export function isPrivateOrReservedIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];

  if (ip === '::' || ip === '::1') return true;

  // Handle IPv4-mapped (::ffff:...) and IPv4-compatible (::127.0.0.1) IPv6 addresses
  if (ip.startsWith('::ffff:')) {
    const tail = ip.slice('::ffff:'.length);
    if (net.isIPv4(tail)) {
      return isPrivateOrReservedIpv4(tail);
    }
    const hexMatch = tail.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const mapped = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateOrReservedIpv4(mapped);
    }
    return true;
  }

  // Block IPv4-compatible IPv6 (e.g. ::127.0.0.1 or canonical ::7f00:1) and NAT64 prefixes (64:ff9b::/96)
  if (ip.startsWith('::')) {
    const rest = ip.slice(2);
    if (net.isIPv4(rest)) {
      return isPrivateOrReservedIpv4(rest);
    }
    const compatHex = rest.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (compatHex) {
      const hi = parseInt(compatHex[1], 16);
      const lo = parseInt(compatHex[2], 16);
      const mapped = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateOrReservedIpv4(mapped);
    }
  }
  if (ip.startsWith('64:ff9b:') || ip.startsWith('0064:ff9b:')) {
    return true;
  }

  // Unique local fc00::/7 (fc.. or fd..)
  if (/^f[cd][0-9a-f]{2}:/.test(ip) || ip.startsWith('fc00:') || ip.startsWith('fd00:')) {
    return true;
  }

  // Link-local fe80::/10 (fe80..febf)
  if (/^fe[89ab][0-9a-f]:/.test(ip)) {
    return true;
  }

  // Multicast ff00::/8
  if (ip.startsWith('ff')) {
    return true;
  }

  // Documentation 2001:db8::/32
  if (ip.startsWith('2001:db8:') || ip.startsWith('2001:0db8:')) {
    return true;
  }

  // Loopback expanded form 0:0:0:0:0:0:0:1 or unspecified 0:0:0:0:0:0:0:0
  if (/^(0+:){7}(0|1)$/.test(ip)) {
    return true;
  }

  return false;
}

export function isBlockedIp(ip: string): boolean {
  const cleaned = ip.replace(/^\[|\]$/g, '');
  const version = net.isIP(cleaned);
  if (version === 4) {
    return isPrivateOrReservedIpv4(cleaned);
  }
  if (version === 6) {
    return isPrivateOrReservedIpv6(cleaned);
  }
  return true;
}

function looksLikeNumericObfuscatedHost(hostname: string): boolean {
  // Block single-integer decimal IPs (e.g. 2130706433), hex IPs (0x7f000001), or octal dotted IPs (0177.0.0.1)
  if (/^\d+$/.test(hostname)) return true;
  if (/^0x[0-9a-f]+$/i.test(hostname)) return true;
  const parts = hostname.split('.');
  if (parts.length === 4 && parts.some((p) => /^0\d+/.test(p) || /^0x/i.test(p))) {
    return true;
  }
  return false;
}

export function sanitizeUrlForDisplay(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    // Strip any embedded user:pass credentials
    parsed.username = '';
    parsed.password = '';

    // Redact sensitive query parameters
    if (parsed.searchParams) {
      for (const [key] of Array.from(parsed.searchParams.entries())) {
        if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
          parsed.searchParams.set(key, '[REDACTED]');
        }
      }
    }
    return parsed.toString();
  } catch {
    return rawUrl.replace(/\/\/[^/@\s]+@/, '//[REDACTED]@');
  }
}

export async function defaultDnsLookup(hostname: string): Promise<DnsRecord[]> {
  const results = await dns.promises.lookup(hostname, { all: true, verbatim: true });
  return results.map((r) => ({ address: r.address, family: r.family }));
}

export async function validatePublicHttpUrl(
  rawUrl: string,
  options: { resolveDns?: boolean; dnsLookup?: DnsLookupFn } = {},
): Promise<SsrfValidationResult> {
  const resolveDns = options.resolveDns ?? true;
  const lookupFn = options.dnsLookup ?? defaultDnsLookup;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { allowed: false, reason: 'Malformed URL syntax.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      allowed: false,
      reason: `Disallowed URL scheme (${parsed.protocol}). Only http and https are permitted.`,
    };
  }

  // Strip embedded credentials
  parsed.username = '';
  parsed.password = '';

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!hostname) {
    return { allowed: false, reason: 'Missing hostname.' };
  }

  if (
    BLOCKED_HOSTNAMES.has(hostname) ||
    BLOCKED_HOSTNAME_SUFFIXES.some((suffix) => hostname.endsWith(suffix))
  ) {
    return {
      allowed: false,
      reason: 'Local, loopback, or internal network hostnames are blocked.',
      hostname,
    };
  }

  if (looksLikeNumericObfuscatedHost(hostname)) {
    return {
      allowed: false,
      reason: 'Obfuscated numeric or non-standard IP hostnames are blocked.',
      hostname,
    };
  }

  const unbracketed = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(unbracketed) !== 0) {
    if (isBlockedIp(unbracketed)) {
      return {
        allowed: false,
        reason: 'Private, loopback, link-local, or reserved IP address is blocked.',
        hostname,
      };
    }
    return {
      allowed: true,
      normalizedUrl: parsed.toString(),
      hostname,
      resolvedIps: [unbracketed],
    };
  }

  if (!hostname.includes('.')) {
    return {
      allowed: false,
      reason: 'Single-label internal hostnames are blocked.',
      hostname,
    };
  }

  if (!resolveDns) {
    return {
      allowed: true,
      normalizedUrl: parsed.toString(),
      hostname,
    };
  }

  try {
    const records = await lookupFn(hostname);
    if (!records || records.length === 0) {
      return {
        allowed: false,
        reason: 'DNS resolution returned no addresses.',
        hostname,
      };
    }

    for (const rec of records) {
      if (isBlockedIp(rec.address)) {
        return {
          allowed: false,
          reason: 'Domain resolves to a private, loopback, link-local, or reserved IP address.',
          hostname,
        };
      }
    }

    return {
      allowed: true,
      normalizedUrl: parsed.toString(),
      hostname,
      resolvedIps: records.map((r) => r.address),
    };
  } catch {
    return {
      allowed: false,
      reason: 'DNS resolution failed or timed out; destination cannot be safely verified.',
      hostname,
    };
  }
}

export async function safeResolveRedirect(
  rawUrl: string,
  options: {
    enabled?: boolean;
    maxHops?: number;
    timeoutMs?: number;
    dnsLookup?: DnsLookupFn;
    fetchFn?: typeof fetch;
  } = {},
): Promise<{
  status: 'verified' | 'unverified' | 'blocked_ssrf';
  destination: string | null;
  reason?: string;
}> {
  const enabled = options.enabled ?? process.env.ENABLE_SAFE_REDIRECT_RESOLUTION === 'true';
  const maxHops = options.maxHops ?? 3;
  const timeoutMs = options.timeoutMs ?? 4000;
  const dnsLookup = options.dnsLookup ?? defaultDnsLookup;
  const fetchFn = options.fetchFn ?? fetch;

  const initialCheck = await validatePublicHttpUrl(rawUrl, { resolveDns: true, dnsLookup });
  if (!initialCheck.allowed || !initialCheck.normalizedUrl) {
    return {
      status: 'blocked_ssrf',
      destination: null,
      reason: initialCheck.reason,
    };
  }

  if (!enabled) {
    return {
      status: 'unverified',
      destination: null,
      reason: 'Server-side redirect following is disabled by policy; destination remains unverified.',
    };
  }

  let currentUrl = initialCheck.normalizedUrl;

  for (let hop = 0; hop < maxHops; hop++) {
    // Re-validate DNS immediately before each hop to defend against DNS rebinding
    const hopCheck = await validatePublicHttpUrl(currentUrl, { resolveDns: true, dnsLookup });
    if (!hopCheck.allowed || !hopCheck.normalizedUrl) {
      return {
        status: 'blocked_ssrf',
        destination: null,
        reason: hopCheck.reason ?? 'Redirect hop failed SSRF validation.',
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchFn(hopCheck.normalizedUrl, {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'CampusSMSAnalyzer-URLInspector/1.0',
        },
      });

      // Discard body if any
      if (response.body) {
        try {
          await response.body.cancel();
        } catch {
          // ignore
        }
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) {
          return { status: 'unverified', destination: null };
        }
        let nextUrl: string;
        try {
          nextUrl = new URL(location, hopCheck.normalizedUrl).toString();
        } catch {
          return { status: 'blocked_ssrf', destination: null, reason: 'Malformed redirect location.' };
        }

        const nextCheck = await validatePublicHttpUrl(nextUrl, { resolveDns: true, dnsLookup });
        if (!nextCheck.allowed || !nextCheck.normalizedUrl) {
          return {
            status: 'blocked_ssrf',
            destination: null,
            reason: nextCheck.reason ?? 'Redirect target blocked by SSRF rules.',
          };
        }

        currentUrl = nextCheck.normalizedUrl;
        continue;
      }

      return {
        status: 'verified',
        destination: sanitizeUrlForDisplay(currentUrl),
      };
    } catch {
      return {
        status: 'unverified',
        destination: null,
        reason: 'Redirect inspection timed out or could not reach remote host.',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    status: 'unverified',
    destination: null,
    reason: 'Maximum redirect hop limit reached before final destination.',
  };
}
