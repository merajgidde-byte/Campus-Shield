import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  getCachedJson,
  incrementSlidingCounter,
  isUpstashConfigured,
  pingUpstashRedis,
  resetInMemoryStore,
  setCachedJson,
} from '../server/lib/redisStore.ts';
import { enforceRateLimit } from '../server/lib/rateLimit.ts';
import {
  buildUrlReputationCacheKey,
  defaultReputationLookup,
  inspectSingleUrl,
  normalizeUrlForCacheKey,
  URL_CACHE_TTL_CLEAN_SECONDS,
  URL_CACHE_TTL_MALICIOUS_SECONDS,
} from '../server/lib/urlIntel.ts';
import { handleAnalyzeHttp, handleHealthHttp } from '../server/lib/handlers.ts';
import { redactForLogs } from '../server/lib/security.ts';

const PUBLIC_DNS_MOCK = async () => [{ address: '93.184.216.34', family: 4 }];

const SAVED_ENV = {
  UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
  UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
  GOOGLE_SAFE_BROWSING_API_KEY: process.env.GOOGLE_SAFE_BROWSING_API_KEY,
  VIRUSTOTAL_API_KEY: process.env.VIRUSTOTAL_API_KEY,
};

function restoreEnv() {
  for (const [k, v] of Object.entries(SAVED_ENV)) {
    if (v === undefined) {
      delete process.env[k];
    } else {
      process.env[k] = v;
    }
  }
}

function createMockReqRes(body: unknown, headers: Record<string, string> = {}) {
  const req = {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      host: 'localhost:3000',
      ...headers,
    },
    socket: { remoteAddress: '203.0.113.42' },
    body,
  } as unknown as IncomingMessage & { body?: unknown };

  const resHeaders: Record<string, string> = {};
  let rawBody = '';
  const res = {
    statusCode: 200,
    setHeader(name: string, value: string) {
      resHeaders[name.toLowerCase()] = String(value);
    },
    end(chunk?: string) {
      if (chunk) rawBody += chunk;
    },
  } as unknown as ServerResponse;

  return {
    req,
    res,
    getResult: () => ({
      statusCode: res.statusCode,
      headers: resHeaders,
      rawBody,
      json: rawBody ? JSON.parse(rawBody) : null,
    }),
  };
}

function collectFilesRecursive(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(fullPath));
    } else {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Upstash Redis Integration: Rate Limiting, URL Reputation Cache, Fail-Safe Handling & Secret Isolation', () => {
  beforeEach(() => {
    resetInMemoryStore();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.GOOGLE_SAFE_BROWSING_API_KEY;
    delete process.env.VIRUSTOTAL_API_KEY;
  });

  afterEach(() => {
    restoreEnv();
    resetInMemoryStore();
  });

  it('validates server-side Upstash env vars and safely rejects malformed/non-HTTPS/placeholder values', () => {
    assert.equal(isUpstashConfigured(), false);

    process.env.UPSTASH_REDIS_REST_URL = 'not-a-valid-url';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'valid_token_abc123';
    assert.equal(isUpstashConfigured(), false);

    process.env.UPSTASH_REDIS_REST_URL = 'http://insecure.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'valid_token_abc123';
    assert.equal(isUpstashConfigured(), false);

    process.env.UPSTASH_REDIS_REST_URL = 'https://my-campus-redis.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'YOUR_UPSTASH_REDIS_REST_TOKEN';
    assert.equal(isUpstashConfigured(), false);

    process.env.UPSTASH_REDIS_REST_URL = 'https://my-campus-redis.upstash.io/';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'AX123_example_valid_base64_token';
    assert.equal(isUpstashConfigured(), true);
  });

  it('never references UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN in frontend src/ code', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const files = collectFilesRecursive(srcDir);
    assert.ok(files.length > 0);
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      assert.equal(
        content.includes('UPSTASH_REDIS_REST_URL'),
        false,
        `Frontend file ${file} must not reference UPSTASH_REDIS_REST_URL`,
      );
      assert.equal(
        content.includes('UPSTASH_REDIS_REST_TOKEN'),
        false,
        `Frontend file ${file} must not reference UPSTASH_REDIS_REST_TOKEN`,
      );
    }
  });

  it('enforces server-side SMS analysis rate limiting via Upstash REST pipeline and returns 429 on limit exceeded', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://campus-rl.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'AX_test_secret_token_999';

    let redisCounter = 0;
    let capturedAuthHeader = '';
    let capturedEndpoint = '';

    const mockRedisFetch = (async (input: string | URL, init?: RequestInit) => {
      capturedEndpoint = String(input);
      const headers = init?.headers as Record<string, string>;
      capturedAuthHeader = headers?.Authorization ?? '';
      const commands = JSON.parse(String(init?.body ?? '[]')) as Array<Array<string | number>>;
      const responses = commands.map((cmd) => {
        if (cmd[0] === 'INCR') {
          redisCounter += 1;
          return { result: redisCounter };
        }
        if (cmd[0] === 'EXPIRE') {
          return { result: 1 };
        }
        if (cmd[0] === 'TTL') {
          return { result: 540 };
        }
        return { result: null };
      });
      return new Response(JSON.stringify(responses), { status: 200 });
    }) as typeof fetch;

    const mockGeminiCaller = async () =>
      JSON.stringify({
        riskLevel: 'Low Risk',
        riskScore: 10,
        highlightedPhrases: [],
        redFlags: [],
        explanation: 'Normal informational campus announcement with no scam indicators.',
        safeNextStep: 'Verify notice dates on the official campus portal.',
        scamDna: [],
      });

    // Under limit (request #1 -> 200 OK)
    const first = createMockReqRes(
      { sender: 'VM-CAMPUS-S', message: 'Library timings updated to 8 PM on weekdays.', verifyUrls: false },
      { 'x-client-session': 'sess_upstash_test_01' },
    );
    await handleAnalyzeHttp(first.req, first.res, {
      geminiCaller: mockGeminiCaller,
      redisOptions: { fetchFn: mockRedisFetch },
    });
    const firstRes = first.getResult();
    assert.equal(firstRes.statusCode, 200);
    assert.equal(capturedEndpoint, 'https://campus-rl.upstash.io/pipeline');
    assert.equal(capturedAuthHeader, 'Bearer AX_test_secret_token_999');
    assert.equal(firstRes.headers['x-ratelimit-limit'], '20');
    assert.equal(firstRes.headers['x-ratelimit-remaining'], '19');

    // Simulate counter reaching limit (request #21 -> 429 Too Many Requests)
    redisCounter = 20;
    const blocked = createMockReqRes(
      { sender: 'VM-CAMPUS-S', message: 'Another message over rate limit.', verifyUrls: false },
      { 'x-client-session': 'sess_upstash_test_01' },
    );
    await handleAnalyzeHttp(blocked.req, blocked.res, {
      geminiCaller: mockGeminiCaller,
      redisOptions: { fetchFn: mockRedisFetch },
    });
    const blockedRes = blocked.getResult();
    assert.equal(blockedRes.statusCode, 429);
    assert.equal(blockedRes.json.error.code, 'RATE_LIMITED');
    assert.equal(blockedRes.headers['x-ratelimit-remaining'], '0');
    assert.equal(blockedRes.headers['retry-after'], '540');

    // Ensure Redis credentials never appear in browser HTTP response
    assert.equal(blockedRes.rawBody.includes('campus-rl.upstash.io'), false);
    assert.equal(blockedRes.rawBody.includes('AX_test_secret_token_999'), false);
  });

  it('normalizes URLs into identical safe hashed Redis keys while stripping credentials, fragments, and sensitive query values', () => {
    const variants = [
      'HTTPS://Example.ORG:443/portal/notice/?b=2&a=1&token=supersecret1#section',
      'https://user:pass@example.org/portal/notice?a=1&token=differentSecret2&b=2',
      'https://EXAMPLE.org/portal/notice/?a=1&b=2&token=thirdSecret3#top',
    ];

    const normalized = variants.map((v) => normalizeUrlForCacheKey(v));
    assert.equal(normalized[0], normalized[1]);
    assert.equal(normalized[1], normalized[2]);
    assert.equal(normalized[0].includes('supersecret1'), false);
    assert.equal(normalized[0].includes('user:pass'), false);
    assert.equal(normalized[0].includes('#section'), false);

    const keys = variants.map((v) => buildUrlReputationCacheKey(v));
    assert.equal(keys[0], keys[1]);
    assert.equal(keys[1], keys[2]);
    assert.match(keys[0], /^csa:urlrep:[a-f0-9]{32}$/);
    assert.equal(keys[0].includes('example.org'), false);
  });

  it('caches verified URL reputation results in Upstash Redis and reuses them across normalized URL variants', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://campus-cache.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'AX_cache_token_777';
    process.env.GOOGLE_SAFE_BROWSING_API_KEY = 'fake_sb_key';

    const fakeRedisStore = new Map<string, { value: string; ttl: number }>();
    let sbCalls = 0;

    const mockRedisFetch = (async (_input: string | URL, init?: RequestInit) => {
      const commands = JSON.parse(String(init?.body ?? '[]')) as Array<Array<string | number>>;
      const responses = commands.map((cmd) => {
        if (cmd[0] === 'GET') {
          const hit = fakeRedisStore.get(String(cmd[1]));
          return { result: hit ? hit.value : null };
        }
        if (cmd[0] === 'PTTL') {
          const hit = fakeRedisStore.get(String(cmd[1]));
          return { result: hit ? hit.ttl * 1000 : -2 };
        }
        if (cmd[0] === 'SET' && cmd[3] === 'EX') {
          fakeRedisStore.set(String(cmd[1]), { value: String(cmd[2]), ttl: Number(cmd[4]) });
          return { result: 'OK' };
        }
        return { result: null };
      });
      return new Response(JSON.stringify(responses), { status: 200 });
    }) as typeof fetch;

    const mockSbFetch = (async () => {
      sbCalls += 1;
      return new Response(
        JSON.stringify({ matches: [{ threatType: 'SOCIAL_ENGINEERING' }] }),
        { status: 200 },
      );
    }) as typeof fetch;

    const first = await defaultReputationLookup('https://PHISH.example:443/login/?b=2&a=1#frag', {
      fetchFn: mockSbFetch,
      redisOptions: { fetchFn: mockRedisFetch },
    });
    assert.equal(first.status, 'malicious');
    assert.equal(first.fromCache, false);
    assert.equal(sbCalls, 1);

    const expectedKey = buildUrlReputationCacheKey('https://phish.example/login?a=1&b=2');
    const storedEntry = fakeRedisStore.get(expectedKey);
    assert.ok(storedEntry);
    assert.equal(storedEntry.ttl, URL_CACHE_TTL_MALICIOUS_SECONDS);

    // Clear local L1 memory cache to prove the second request reads directly from Upstash Redis
    resetInMemoryStore();

    const second = await defaultReputationLookup('https://phish.example/login?a=1&b=2', {
      fetchFn: mockSbFetch,
      redisOptions: { fetchFn: mockRedisFetch },
    });
    assert.equal(second.status, 'malicious');
    assert.equal(second.fromCache, true);
    assert.equal(sbCalls, 1);
  });

  it('NEVER caches temporary API errors, timeouts, or unverified results and rejects poisoned cache entries', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://campus-safety.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'AX_safety_token_555';
    process.env.GOOGLE_SAFE_BROWSING_API_KEY = 'fake_sb_key';

    const urlCacheWrites: string[] = [];
    const fakeRedisStore = new Map<string, string>();

    const mockRedisFetch = (async (_input: string | URL, init?: RequestInit) => {
      const commands = JSON.parse(String(init?.body ?? '[]')) as Array<Array<string | number>>;
      const responses = commands.map((cmd) => {
        if (cmd[0] === 'GET') {
          return { result: fakeRedisStore.get(String(cmd[1])) ?? null };
        }
        if (cmd[0] === 'SET') {
          const key = String(cmd[1]);
          if (key.startsWith('csa:urlrep:')) {
            urlCacheWrites.push(key);
          }
          fakeRedisStore.set(key, String(cmd[2]));
          return { result: 'OK' };
        }
        return { result: null };
      });
      return new Response(JSON.stringify(responses), { status: 200 });
    }) as typeof fetch;

    // 1. Network timeout / AbortError -> must NOT write to csa:urlrep:* and must return Unverified
    const timeoutInspect = await inspectSingleUrl('https://slow-site.org/check', {
      dnsLookup: PUBLIC_DNS_MOCK,
      redisOptions: { fetchFn: mockRedisFetch },
      fetchFn: (async () => {
        const err = new Error('The operation was aborted');
        err.name = 'AbortError';
        throw err;
      }) as typeof fetch,
    });
    assert.equal(timeoutInspect.verificationState, 'unavailable');
    assert.equal(timeoutInspect.threatClassification, 'Unverified');
    assert.equal(urlCacheWrites.length, 0);

    // 2. HTTP 500 server error -> must NOT write to csa:urlrep:* and must return Unverified
    const errorInspect = await inspectSingleUrl('https://error-site.org/check', {
      dnsLookup: PUBLIC_DNS_MOCK,
      redisOptions: { fetchFn: mockRedisFetch },
      fetchFn: (async () => new Response('Internal error', { status: 500 })) as typeof fetch,
    });
    assert.equal(errorInspect.verificationState, 'unavailable');
    assert.equal(errorInspect.threatClassification, 'Unverified');
    assert.equal(urlCacheWrites.length, 0);

    // 3. Poisoned/unexpected status sitting in Redis must be ignored (never treated as safe)
    const poisonedUrl = 'https://poisoned-cache.org/page';
    const poisonedKey = buildUrlReputationCacheKey(poisonedUrl);
    fakeRedisStore.set(
      poisonedKey,
      JSON.stringify({ status: 'unavailable', provider: 'Google Safe Browsing', detail: 'Temporary error' }),
    );
    resetInMemoryStore();

    let liveCalls = 0;
    const recovered = await defaultReputationLookup(poisonedUrl, {
      redisOptions: { fetchFn: mockRedisFetch },
      fetchFn: (async () => {
        liveCalls += 1;
        return new Response(JSON.stringify({}), { status: 200 });
      }) as typeof fetch,
    });
    assert.equal(liveCalls, 1);
    assert.equal(recovered.status, 'clean');
    assert.equal(recovered.fromCache, false);
    assert.equal(urlCacheWrites.length, 1);
    // Clean verified entry is cached with 1h TTL
    const checkSetTtl = await setCachedJson(
      'csa:test:ttl',
      { ok: true },
      URL_CACHE_TTL_CLEAN_SECONDS,
      { fetchFn: mockRedisFetch },
    );
    assert.equal(checkSetTtl, 'upstash_redis');
  });

  it('handles Upstash Redis failures gracefully (network error, timeout, HTTP 500/401, invalid JSON, Redis command error) without crashing', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://failing-redis.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'AX_fail_token_888';

    const failureModes: Array<{ name: string; fetchFn: typeof fetch }> = [
      {
        name: 'network_error',
        fetchFn: (async () => {
          throw new Error('ECONNREFUSED');
        }) as typeof fetch,
      },
      {
        name: 'timeout_abort',
        fetchFn: (async () => {
          const err = new Error('Timeout');
          err.name = 'AbortError';
          throw err;
        }) as typeof fetch,
      },
      {
        name: 'http_500',
        fetchFn: (async () => new Response('Server Error', { status: 500 })) as typeof fetch,
      },
      {
        name: 'http_401',
        fetchFn: (async () => new Response('Unauthorized', { status: 401 })) as typeof fetch,
      },
      {
        name: 'invalid_json',
        fetchFn: (async () => new Response('not-json{{{', { status: 200 })) as typeof fetch,
      },
      {
        name: 'redis_command_error',
        fetchFn: (async () =>
          new Response(JSON.stringify([{ error: 'NOPERM' }, { error: 'NOPERM' }, { error: 'NOPERM' }]), {
            status: 200,
          })) as typeof fetch,
      },
    ];

    for (const mode of failureModes) {
      resetInMemoryStore();

      // Rate limiter degrades gracefully to memory fallback
      const rl = await enforceRateLimit(
        '198.51.100.10',
        `sess_${mode.name}`,
        { bucket: 'analyze', limit: 5, windowSeconds: 60 },
        { fetchFn: mode.fetchFn },
      );
      assert.equal(rl.allowed, true, `Rate limit should allow first request under ${mode.name}`);
      assert.equal(rl.backend, 'memory_fallback', `Expected memory fallback under ${mode.name}`);

      // Cache read degrades gracefully to miss (no throw)
      const miss = await getCachedJson('csa:urlrep:missing', { fetchFn: mode.fetchFn });
      assert.equal(miss.hit, false);

      // Cache write degrades gracefully to memory fallback (no throw)
      const writeBackend = await setCachedJson(
        `csa:urlrep:${mode.name}`,
        { status: 'clean' },
        60,
        { fetchFn: mode.fetchFn },
      );
      assert.equal(writeBackend, 'memory_fallback');

      // Counter direct check also never returns NaN
      const counter = await incrementSlidingCounter(`csa:test:${mode.name}`, 2, 60, {
        fetchFn: mode.fetchFn,
      });
      assert.equal(Number.isFinite(counter.remaining), true);
      assert.equal(counter.backend, 'memory_fallback');
    }
  });

  it('redacts Upstash REST URLs, Bearer tokens, and emails in server logs', () => {
    const sampleLog =
      'Failed connecting to https://sensitive-instance-123.upstash.io/pipeline for student@example.edu with Authorization: Bearer AX_SUPER_SECRET_TOKEN_XYZ';
    const redacted = redactForLogs(sampleLog);
    assert.equal(redacted.includes('sensitive-instance-123.upstash.io'), false);
    assert.equal(redacted.includes('AX_SUPER_SECRET_TOKEN_XYZ'), false);
    assert.equal(redacted.includes('student@example.edu'), false);
    assert.ok(redacted.includes('[REDACTED_SECRET]'));
    assert.ok(redacted.includes('[REDACTED_EMAIL]'));
  });

  it('prevents rate-limit bypass when a single IP rotates client-supplied X-Client-Session headers', async () => {
    resetInMemoryStore();
    const ip = '198.51.100.77';
    const first = await enforceRateLimit(ip, 'session_alpha_001', {
      bucket: 'analyze',
      limit: 2,
      windowSeconds: 60,
    });
    const second = await enforceRateLimit(ip, 'session_beta_002', {
      bucket: 'analyze',
      limit: 2,
      windowSeconds: 60,
    });
    const third = await enforceRateLimit(ip, 'session_gamma_003', {
      bucket: 'analyze',
      limit: 2,
      windowSeconds: 60,
    });

    assert.equal(first.allowed, true);
    assert.equal(first.remaining, 1);
    assert.equal(second.allowed, true);
    assert.equal(second.remaining, 0);
    assert.equal(third.allowed, false);
    assert.equal(third.remaining, 0);
  });

  it('bounds local L1 cache TTL strictly by remaining Redis PTTL so short cooldowns never stick for 60s', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://pttl-test.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'AX_pttl_token_valid_123';

    let redisGets = 0;
    const mockRedisFetch = (async (_input: string | URL, init?: RequestInit) => {
      const commands = JSON.parse(String(init?.body ?? '[]')) as Array<Array<string | number>>;
      const responses = commands.map((cmd) => {
        if (cmd[0] === 'GET') {
          redisGets += 1;
          return { result: redisGets === 1 ? JSON.stringify({ reason: 'timeout' }) : null };
        }
        if (cmd[0] === 'PTTL') {
          // Only 100ms remaining in Redis -> must NOT be warmed in L1 for 60s
          return { result: 100 };
        }
        return { result: null };
      });
      return new Response(JSON.stringify(responses), { status: 200 });
    }) as typeof fetch;

    const first = await getCachedJson<{ reason: string }>('csa:cooldown:gemini', {
      fetchFn: mockRedisFetch,
    });
    assert.equal(first.hit, true);

    // Second read must NOT serve stale L1 copy since Redis PTTL was <= 250ms
    const second = await getCachedJson<{ reason: string }>('csa:cooldown:gemini', {
      fetchFn: mockRedisFetch,
    });
    assert.equal(second.hit, false);
    assert.equal(redisGets, 2);
  });

  it('reports non-secret integration readiness on /api/health (connected, degraded_fallback, not_configured) with zero credential leakage', async () => {
    process.env.GEMINI_API_KEY = 'AIzaSyFakeTestKeyForHealthCheck12345';
    process.env.GOOGLE_SAFE_BROWSING_API_KEY = 'AIzaSyFakeSafeBrowsingKey12345';
    process.env.UPSTASH_REDIS_REST_URL = 'https://health-check-redis.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'AX_HEALTH_SUPER_SECRET_TOKEN_999';

    // 1. Live PING succeeds -> connected
    const okPingFetch = (async () =>
      new Response(JSON.stringify([{ result: 'PONG' }]), { status: 200 })) as typeof fetch;

    const req1 = { method: 'GET', headers: { host: 'localhost:3000' } } as unknown as IncomingMessage;
    let body1 = '';
    const res1 = {
      statusCode: 200,
      setHeader() {},
      end(chunk?: string) {
        if (chunk) body1 += chunk;
      },
    } as unknown as ServerResponse;

    await handleHealthHttp(req1, res1, { redisOptions: { fetchFn: okPingFetch, bypassCache: true } });
    assert.equal(res1.statusCode, 200);
    const json1 = JSON.parse(body1);
    assert.equal(json1.status, 'ok');
    assert.equal(json1.integrations.gemini.status, 'configured');
    assert.equal(json1.integrations.safeBrowsing.status, 'configured');
    assert.equal(json1.integrations.virusTotal.status, 'skipped');
    assert.equal(json1.integrations.upstashRedis.status, 'connected');
    // Zero credentials or Upstash URL leaked
    assert.equal(body1.includes('health-check-redis.upstash.io'), false);
    assert.equal(body1.includes('AX_HEALTH_SUPER_SECRET_TOKEN_999'), false);
    assert.equal(body1.includes('AIzaSy'), false);

    // 2. PING fails -> degraded_fallback (no crash)
    const failPingFetch = (async () => {
      throw new Error('ECONNREFUSED');
    }) as typeof fetch;
    const degradedStatus = await pingUpstashRedis({ fetchFn: failPingFetch, bypassCache: true });
    assert.equal(degradedStatus, 'degraded_fallback');

    // 3. Upstash unset -> not_configured
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    const unsetStatus = await pingUpstashRedis({ bypassCache: true });
    assert.equal(unsetStatus, 'not_configured');
  });
});
