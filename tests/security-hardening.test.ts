import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  API_CSP,
  PRODUCTION_HTML_CSP,
  applySecurityHeaders,
  extractClientIp,
  isOriginAllowed,
} from '../server/lib/security.ts';
import { incrementSlidingCounter, resetInMemoryStore } from '../server/lib/redisStore.ts';
import { handleApiNotFoundHttp, handleHealthHttp } from '../server/lib/handlers.ts';
import { analyzeWithGemini, maskSensitiveTextForAi } from '../server/lib/gemini.ts';
import { runHybridAnalysisPipeline } from '../server/lib/analyzePipeline.ts';
import { resetInMemoryRateLimiter } from '../server/lib/rateLimit.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ENV_KEYS = [
  'NODE_ENV',
  'VERCEL',
  'TRUST_PROXY',
  'ALLOWED_ORIGINS',
  'APP_URL',
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
  'GEMINI_API_KEY',
  'GEMINI_MODEL',
] as const;

const savedEnv: Record<string, string | undefined> = {};

function snapshotEnv(): void {
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
  }
}

function restoreEnv(): void {
  for (const key of ENV_KEYS) {
    const val = savedEnv[key];
    if (val === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = val;
    }
  }
}

function makeMockReq(params: {
  method?: string;
  headers?: Record<string, string>;
  remoteAddress?: string;
}): http.IncomingMessage {
  return {
    method: params.method ?? 'GET',
    headers: params.headers ?? {},
    socket: { remoteAddress: params.remoteAddress ?? '198.51.100.42' },
  } as unknown as http.IncomingMessage;
}

function makeMockRes() {
  const headers: Record<string, string | string[]> = {};
  let body = '';
  const res = {
    statusCode: 200,
    setHeader(name: string, value: string | string[]) {
      headers[name.toLowerCase()] = value;
    },
    getHeader(name: string) {
      return headers[name.toLowerCase()];
    },
    end(chunk?: string) {
      if (chunk) body += chunk;
    },
  } as unknown as http.ServerResponse;
  return { res, headers, getBody: () => body };
}

describe('Security Hardening Regression Suite', () => {
  beforeEach(() => {
    snapshotEnv();
    resetInMemoryStore();
    resetInMemoryRateLimiter();
  });

  afterEach(() => {
    restoreEnv();
    resetInMemoryStore();
    resetInMemoryRateLimiter();
  });

  describe('FIX 1 — Vercel proxy-header trust in extractClientIp()', () => {
    it('trusts x-vercel-forwarded-for strictly when VERCEL=1 or VERCEL=true', () => {
      process.env.VERCEL = '1';
      delete process.env.TRUST_PROXY;

      const req = makeMockReq({
        headers: {
          'x-vercel-forwarded-for': '203.0.113.10, 203.0.113.99',
          'x-forwarded-for': '198.51.100.77',
        },
        remoteAddress: '10.0.0.5',
      });
      assert.equal(extractClientIp(req), '203.0.113.10');

      process.env.VERCEL = 'true';
      assert.equal(extractClientIp(req), '203.0.113.10');
    });

    it('ignores spoofed x-vercel-forwarded-for on non-Vercel deployments even when TRUST_PROXY=true', () => {
      delete process.env.VERCEL;
      process.env.TRUST_PROXY = 'true';

      const req = makeMockReq({
        headers: {
          'x-vercel-forwarded-for': '1.2.3.4',
          'x-forwarded-for': '5.6.7.8, 203.0.113.55',
        },
        remoteAddress: '10.0.0.8',
      });
      // Must ignore spoofed x-vercel-forwarded-for AND leftmost spoofed XFF; uses rightmost trusted proxy hop
      assert.equal(extractClientIp(req), '203.0.113.55');

      // Non-true VERCEL values like "0" or "false" must NOT enable Vercel header trust
      process.env.VERCEL = '0';
      assert.equal(extractClientIp(req), '203.0.113.55');

      process.env.VERCEL = 'false';
      assert.equal(extractClientIp(req), '203.0.113.55');
    });

    it('ignores both forwarding headers when neither VERCEL nor TRUST_PROXY is enabled', () => {
      delete process.env.VERCEL;
      process.env.TRUST_PROXY = 'false';

      const req = makeMockReq({
        headers: {
          'x-vercel-forwarded-for': '1.2.3.4',
          'x-forwarded-for': '5.6.7.8, 203.0.113.55',
        },
        remoteAddress: '198.51.100.91',
      });
      assert.equal(extractClientIp(req), '198.51.100.91');
    });
  });

  describe('FIX 2 — Redis TTL recovery in incrementSlidingCounter()', () => {
    beforeEach(() => {
      process.env.UPSTASH_REDIS_REST_URL = 'https://mock-ttl-recovery.upstash.io';
      process.env.UPSTASH_REDIS_REST_TOKEN = 'AX_mock_ttl_token_valid_999';
    });

    it('1. handles normal INCR + EXPIRE NX with positive TTL and no extra recovery call', async () => {
      const pipelineCalls: Array<Array<Array<string | number>>> = [];
      const mockFetch = (async (_url: string | URL, init?: RequestInit) => {
        const cmds = JSON.parse(String(init?.body ?? '[]')) as Array<Array<string | number>>;
        pipelineCalls.push(cmds);
        return new Response(
          JSON.stringify([{ result: 1 }, { result: 1 }, { result: 600 }]),
          { status: 200 },
        );
      }) as typeof fetch;

      const res = await incrementSlidingCounter('csa:rl:test:normal', 10, 600, {
        fetchFn: mockFetch,
      });

      assert.equal(res.backend, 'upstash_redis');
      assert.equal(res.allowed, true);
      assert.equal(res.remaining, 9);
      assert.equal(pipelineCalls.length, 1);
    });

    it('2. preserves existing active TTL without issuing recovery EXPIRE', async () => {
      const pipelineCalls: Array<Array<Array<string | number>>> = [];
      const mockFetch = (async (_url: string | URL, init?: RequestInit) => {
        const cmds = JSON.parse(String(init?.body ?? '[]')) as Array<Array<string | number>>;
        pipelineCalls.push(cmds);
        return new Response(
          JSON.stringify([{ result: 5 }, { result: 0 }, { result: 245 }]),
          { status: 200 },
        );
      }) as typeof fetch;

      const beforeSec = Math.floor(Date.now() / 1000);
      const res = await incrementSlidingCounter('csa:rl:test:existing', 10, 600, {
        fetchFn: mockFetch,
      });

      assert.equal(res.backend, 'upstash_redis');
      assert.equal(res.allowed, true);
      assert.equal(res.remaining, 5);
      assert.equal(pipelineCalls.length, 1);
      assert.ok(res.resetAtEpochSeconds >= beforeSec + 245 && res.resetAtEpochSeconds <= beforeSec + 247);
    });

    it('3. detects rawTtl === -1 and issues explicit EXPIRE recovery without weakening count', async () => {
      const pipelineCalls: Array<Array<Array<string | number>>> = [];
      const mockFetch = (async (_url: string | URL, init?: RequestInit) => {
        const cmds = JSON.parse(String(init?.body ?? '[]')) as Array<Array<string | number>>;
        pipelineCalls.push(cmds);
        if (pipelineCalls.length === 1) {
          return new Response(
            JSON.stringify([{ result: 11 }, { error: 'ERR syntax' }, { result: -1 }]),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify([{ result: 1 }]), { status: 200 });
      }) as typeof fetch;

      const res = await incrementSlidingCounter('csa:rl:test:missing-ttl', 10, 600, {
        fetchFn: mockFetch,
      });

      assert.equal(res.backend, 'upstash_redis');
      assert.equal(res.allowed, false);
      assert.equal(res.remaining, 0);
      assert.equal(res.retryAfterSeconds, 600);
      assert.equal(pipelineCalls.length, 2);
      assert.deepEqual(pipelineCalls[1], [['EXPIRE', 'csa:rl:test:missing-ttl', 600]]);
    });

    it('4. handles EXPIRE recovery failure safely while still enforcing rate-limit verdict', async () => {
      const pipelineCalls: Array<Array<Array<string | number>>> = [];
      const mockFetch = (async (_url: string | URL, init?: RequestInit) => {
        const cmds = JSON.parse(String(init?.body ?? '[]')) as Array<Array<string | number>>;
        pipelineCalls.push(cmds);
        if (pipelineCalls.length === 1) {
          return new Response(
            JSON.stringify([{ result: 12 }, { result: 0 }, { result: -1 }]),
            { status: 200 },
          );
        }
        return new Response('Upstream error', { status: 500 });
      }) as typeof fetch;

      const res = await incrementSlidingCounter('csa:rl:test:recovery-fail', 10, 300, {
        fetchFn: mockFetch,
      });

      assert.equal(res.backend, 'upstash_redis');
      assert.equal(res.allowed, false);
      assert.equal(res.remaining, 0);
      assert.equal(res.retryAfterSeconds, 300);
      assert.equal(pipelineCalls.length, 2);
    });

    it('5. degrades safely to memory_fallback when Upstash is unavailable', async () => {
      const mockFetch = (async () => {
        throw new Error('ECONNRESET');
      }) as typeof fetch;

      const res = await incrementSlidingCounter('csa:rl:test:outage', 5, 120, {
        fetchFn: mockFetch,
      });

      assert.equal(res.backend, 'memory_fallback');
      assert.equal(res.allowed, true);
      assert.equal(res.remaining, 4);
    });
  });

  describe('FIX 3 — Production HTTPS origin enforcement in isOriginAllowed()', () => {
    it('requires https: for same-origin Host matching in production and rejects http: downgrade', () => {
      process.env.NODE_ENV = 'production';
      delete process.env.ALLOWED_ORIGINS;
      delete process.env.APP_URL;

      assert.equal(
        isOriginAllowed('https://campus-shield-tau.vercel.app', 'campus-shield-tau.vercel.app'),
        true,
      );
      assert.equal(
        isOriginAllowed('http://campus-shield-tau.vercel.app', 'campus-shield-tau.vercel.app'),
        false,
      );
      assert.equal(
        isOriginAllowed('https://evil.example', 'campus-shield-tau.vercel.app'),
        false,
      );
    });

    it('preserves explicit ALLOWED_ORIGINS allowlisting without wildcard and allows http: in development', () => {
      process.env.NODE_ENV = 'production';
      process.env.ALLOWED_ORIGINS = '*, https://preview.campusshield.example';
      delete process.env.APP_URL;

      assert.equal(
        isOriginAllowed('https://preview.campusshield.example', 'campus-shield-tau.vercel.app'),
        true,
      );
      assert.equal(
        isOriginAllowed('https://unlisted.example', 'campus-shield-tau.vercel.app'),
        false,
      );

      // Development preserves local http same-origin behavior
      process.env.NODE_ENV = 'development';
      assert.equal(isOriginAllowed('http://localhost:3000', 'localhost:3000'), true);
      assert.equal(isOriginAllowed('http://evil.example', 'localhost:3000'), false);
    });
  });

  describe('FIX 4 — Standalone Express security headers in applySecurityHeaders()', () => {
    it('emits X-Frame-Options: DENY and production HTML CSP on standalone HTML routes', () => {
      process.env.NODE_ENV = 'production';
      const { res, headers } = makeMockRes();

      applySecurityHeaders(res, false);
      assert.equal(headers['x-content-type-options'], 'nosniff');
      assert.equal(headers['x-frame-options'], 'DENY');
      assert.equal(headers['referrer-policy'], 'strict-origin-when-cross-origin');
      assert.equal(headers['permissions-policy'], 'camera=(), microphone=(), geolocation=()');
      assert.equal(
        headers['strict-transport-security'],
        'max-age=63072000; includeSubDomains; preload',
      );
      assert.equal(headers['content-security-policy'], PRODUCTION_HTML_CSP);
      assert.equal(headers['cache-control'], undefined);
    });

    it('keeps local development HTML usable while still setting X-Frame-Options: DENY', () => {
      process.env.NODE_ENV = 'development';
      const { res, headers } = makeMockRes();

      applySecurityHeaders(res, false);
      assert.equal(headers['x-frame-options'], 'DENY');
      assert.equal(headers['x-content-type-options'], 'nosniff');
      assert.equal(headers['content-security-policy'], undefined);
      assert.equal(headers['strict-transport-security'], undefined);
    });

    it('emits API CSP, no-store Cache-Control, and X-Frame-Options: DENY on API routes without duplicates', () => {
      process.env.NODE_ENV = 'production';
      const { res, headers } = makeMockRes();

      applySecurityHeaders(res, true);
      applySecurityHeaders(res, true);
      assert.equal(headers['x-frame-options'], 'DENY');
      assert.equal(headers['cache-control'], 'no-store, max-age=0');
      assert.equal(headers['content-security-policy'], API_CSP);
    });
  });

  describe('FIX 5 — Correlation ID & structured error consistency on /api/health and unknown /api/*', () => {
    it('returns X-Correlation-Id and structured JSON on /api/health 403, 405, and 429 while preserving 200 payload', async () => {
      process.env.NODE_ENV = 'production';
      delete process.env.ALLOWED_ORIGINS;
      delete process.env.APP_URL;

      // 403 CORS_FORBIDDEN
      const corsRes = makeMockRes();
      await handleHealthHttp(
        makeMockReq({
          method: 'GET',
          headers: {
            host: 'campus-shield-tau.vercel.app',
            origin: 'https://untrusted.example',
          },
        }),
        corsRes.res,
      );
      assert.equal(corsRes.res.statusCode, 403);
      const corsJson = JSON.parse(corsRes.getBody());
      assert.equal(corsJson.apiVersion, '1.0');
      assert.equal(corsJson.error.code, 'CORS_FORBIDDEN');
      assert.match(corsJson.error.correlationId, UUID_REGEX);
      assert.equal(corsRes.headers['x-correlation-id'], corsJson.error.correlationId);

      // 405 METHOD_NOT_ALLOWED (structured JSON, not empty)
      const methodRes = makeMockRes();
      await handleHealthHttp(
        makeMockReq({
          method: 'POST',
          headers: { host: 'campus-shield-tau.vercel.app' },
        }),
        methodRes.res,
      );
      assert.equal(methodRes.res.statusCode, 405);
      assert.equal(methodRes.headers['allow'], 'GET, OPTIONS');
      const methodJson = JSON.parse(methodRes.getBody());
      assert.equal(methodJson.apiVersion, '1.0');
      assert.equal(methodJson.error.code, 'METHOD_NOT_ALLOWED');
      assert.match(methodJson.error.correlationId, UUID_REGEX);
      assert.equal(methodRes.headers['x-correlation-id'], methodJson.error.correlationId);

      // 200 OK preserves existing contract fields + X-Correlation-Id
      const okRes = makeMockRes();
      await handleHealthHttp(
        makeMockReq({
          method: 'GET',
          headers: { host: 'campus-shield-tau.vercel.app' },
          remoteAddress: '198.51.100.12',
        }),
        okRes.res,
      );
      assert.equal(okRes.res.statusCode, 200);
      assert.match(String(okRes.headers['x-correlation-id']), UUID_REGEX);
      const okJson = JSON.parse(okRes.getBody());
      assert.equal(okJson.status, 'ok');
      assert.equal(okJson.apiVersion, '1.0');
      assert.ok(okJson.integrations.gemini);
      assert.ok(okJson.integrations.safeBrowsing);
      assert.ok(okJson.integrations.virusTotal);
      assert.ok(okJson.integrations.upstashRedis);

      // 429 RATE_LIMITED (61st request from same IP within 60s)
      let rateRes = makeMockRes();
      for (let i = 0; i < 60; i++) {
        rateRes = makeMockRes();
        await handleHealthHttp(
          makeMockReq({
            method: 'GET',
            headers: { host: 'campus-shield-tau.vercel.app' },
            remoteAddress: '198.51.100.12',
          }),
          rateRes.res,
        );
      }
      assert.equal(rateRes.res.statusCode, 429);
      assert.ok(Number(rateRes.headers['retry-after']) >= 1);
      const rateJson = JSON.parse(rateRes.getBody());
      assert.equal(rateJson.apiVersion, '1.0');
      assert.equal(rateJson.error.code, 'RATE_LIMITED');
      assert.equal(rateJson.error.retryable, true);
      assert.match(rateJson.error.correlationId, UUID_REGEX);
      assert.equal(rateRes.headers['x-correlation-id'], rateJson.error.correlationId);
    });

    it('returns structured JSON 404 with a UUID correlationId on unknown /api/* routes', () => {
      const notFound = makeMockRes();
      handleApiNotFoundHttp(makeMockReq({ method: 'GET' }), notFound.res);

      assert.equal(notFound.res.statusCode, 404);
      const body = JSON.parse(notFound.getBody());
      assert.equal(body.apiVersion, '1.0');
      assert.equal(body.error.code, 'NOT_FOUND');
      assert.notEqual(body.error.correlationId, 'none');
      assert.match(body.error.correlationId, UUID_REGEX);
      assert.equal(notFound.headers['x-correlation-id'], body.error.correlationId);
      assert.equal(notFound.headers['cache-control'], 'no-store, max-age=0');
    });
  });

  describe('FIX 6 — PII masking before Gemini in maskSensitiveTextForAi() and analyzeWithGemini()', () => {
    it('masks Indian PAN, emails, 12-digit IDs, 16-digit cards, and multiple values while keeping ordinary text intact', () => {
      // 1. Indian PAN identifier
      assert.equal(
        maskSensitiveTextForAi('Update PAN ABCDE1234F today to avoid freeze.'),
        'Update PAN [REDACTED_PAN] today to avoid freeze.',
      );

      // 2. Email address
      assert.equal(
        maskSensitiveTextForAi('Send confirmation to student.demo+1@campus.edu.in now.'),
        'Send confirmation to [REDACTED_EMAIL] now.',
      );

      // 3. 12-digit identifiers (spaced, hyphenated, contiguous)
      assert.equal(
        maskSensitiveTextForAi('Aadhaar 1234 5678 9012 and 2345-6789-0123 and 345678901234'),
        'Aadhaar [MASKED_ID] and [MASKED_ID] and [MASKED_ID]',
      );

      // 4. 16-digit card-like numbers (spaced, hyphenated, contiguous)
      assert.equal(
        maskSensitiveTextForAi('Card 4111 2222 3333 4444 or 5555-6666-7777-8888 or 4000123456789010'),
        'Card [MASKED_CARD] or [MASKED_CARD] or [MASKED_CARD]',
      );

      // 5. Multiple sensitive values in one message
      const combined =
        'URGENT: Verify PAN PQRSX9876K, Aadhaar 9988 7766 5544, card 4111-2222-3333-4444, and email user.test@example.org immediately.';
      const maskedCombined = maskSensitiveTextForAi(combined);
      assert.ok(!maskedCombined.includes('PQRSX9876K'));
      assert.ok(!maskedCombined.includes('9988 7766 5544'));
      assert.ok(!maskedCombined.includes('4111-2222-3333-4444'));
      assert.ok(!maskedCombined.includes('user.test@example.org'));
      assert.ok(maskedCombined.includes('[REDACTED_PAN]'));
      assert.ok(maskedCombined.includes('[MASKED_ID]'));
      assert.ok(maskedCombined.includes('[MASKED_CARD]'));
      assert.ok(maskedCombined.includes('[REDACTED_EMAIL]'));
      assert.ok(maskedCombined.includes('URGENT: Verify PAN'));

      // 6. Ordinary text remains unchanged
      const ordinary = 'URGENT: Pay Rs 499 registration fee within 2 hours to confirm your internship slot.';
      assert.equal(maskSensitiveTextForAi(ordinary), ordinary);
    });

    it('masks PII before forwarding userPrompt to Gemini while preserving the original message in pipeline output', async () => {
      const originalMessage =
        'URGENT: Verify PAN ABCDE1234F and email student@example.org with card 4111 2222 3333 4444 or ID 1234 5678 9012 today.';
      let capturedPrompt = '';

      const mockCaller = async ({ userPrompt }: { userPrompt: string }) => {
        capturedPrompt = userPrompt;
        return JSON.stringify({
          riskLevel: 'High Risk',
          riskScore: 85,
          highlightedPhrases: ['URGENT'],
          redFlags: ['Requests sensitive identity and payment credentials urgently.'],
          explanation: 'This message asks for sensitive financial and identity credentials urgently.',
          safeNextStep: 'Do not reply or share personal identifiers.',
          scamDna: [
            {
              technique: 'False Urgency',
              status: 'Detected',
              supportingText: 'URGENT',
              whySuspicious: 'Pressures immediate compliance.',
              potentialImpact: 'Identity and financial theft.',
            },
          ],
        });
      };

      await analyzeWithGemini('+91 9820411920', originalMessage, { caller: mockCaller });
      assert.ok(!capturedPrompt.includes('ABCDE1234F'));
      assert.ok(!capturedPrompt.includes('student@example.org'));
      assert.ok(!capturedPrompt.includes('4111 2222 3333 4444'));
      assert.ok(!capturedPrompt.includes('1234 5678 9012'));
      assert.ok(capturedPrompt.includes('[REDACTED_PAN]'));
      assert.ok(capturedPrompt.includes('[REDACTED_EMAIL]'));
      assert.ok(capturedPrompt.includes('[MASKED_CARD]'));
      assert.ok(capturedPrompt.includes('[MASKED_ID]'));

      // Pipeline returns original message intact for UI state
      const pipelineResult = await runHybridAnalysisPipeline(
        { sender: '+91 9820411920', message: originalMessage, verifyUrls: false },
        { geminiCaller: mockCaller },
      );
      assert.equal(pipelineResult.message, originalMessage);
    });
  });
});
