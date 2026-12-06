import type { IncomingMessage, ServerResponse } from 'node:http';
import { API_VERSION } from '../../shared/types.ts';
import { AnalyzeRequestSchema, VerifyUrlRequestSchema } from '../../shared/schemas.ts';
import {
  applyCorsHeaders,
  applySecurityHeaders,
  buildErrorPayload,
  createCorrelationId,
  extractClientIp,
  extractClientSessionKey,
  logServerEvent,
} from './security.ts';
import { enforceRateLimit } from './rateLimit.ts';
import { runHybridAnalysisPipeline, type PipelineDependencies } from './analyzePipeline.ts';
import { GeminiProviderError, resolveConfiguredGeminiModel } from './gemini.ts';
import { inspectSingleUrl, type InspectUrlOptions } from './urlIntel.ts';
import { pingUpstashRedis, type RedisStoreOptions } from './redisStore.ts';

const MAX_ANALYZE_BODY_BYTES = 16 * 1024;
const MAX_VERIFY_URL_BODY_BYTES = 4 * 1024;

type RequestWithOptionalBody = IncomingMessage & { body?: unknown };

class RequestBodyError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function sendJson(res: ServerResponse, statusCode: number, payload: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(
  req: RequestWithOptionalBody,
  maxBytes: number,
): Promise<unknown> {
  // Vercel or Express middleware may pre-parse req.body (and @vercel/node throws via getter on malformed JSON)
  let preParsedBody: unknown;
  try {
    preParsedBody = req.body;
  } catch {
    throw new RequestBodyError(400, 'INVALID_JSON', 'Request body must be valid JSON.');
  }

  if (preParsedBody !== undefined) {
    if (typeof preParsedBody === 'string') {
      if (Buffer.byteLength(preParsedBody, 'utf8') > maxBytes) {
        throw new RequestBodyError(413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds maximum allowed size.');
      }
      if (!preParsedBody.trim()) {
        throw new RequestBodyError(400, 'EMPTY_BODY', 'Request body is required.');
      }
      try {
        return JSON.parse(preParsedBody);
      } catch {
        throw new RequestBodyError(400, 'INVALID_JSON', 'Request body must be valid JSON.');
      }
    }
    if (typeof preParsedBody === 'object' && preParsedBody !== null) {
      const serializedSize = Buffer.byteLength(JSON.stringify(preParsedBody), 'utf8');
      if (serializedSize > maxBytes) {
        throw new RequestBodyError(413, 'PAYLOAD_TOO_LARGE', 'Request payload exceeds maximum allowed size.');
      }
      return preParsedBody;
    }
    throw new RequestBodyError(400, 'INVALID_JSON', 'Request body must be a JSON object.');
  }

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk: Buffer | string) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
      totalBytes += buf.length;
      if (totalBytes > maxBytes) {
        settled = true;
        reject(
          new RequestBodyError(
            413,
            'PAYLOAD_TOO_LARGE',
            'Request payload exceeds maximum allowed size.',
          ),
        );
        req.resume();
        return;
      }
      chunks.push(buf);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        reject(new RequestBodyError(400, 'EMPTY_BODY', 'Request body is required.'));
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new RequestBodyError(400, 'INVALID_JSON', 'Request body must be valid JSON.'));
      }
    });

    req.on('error', () => {
      if (settled) return;
      settled = true;
      reject(new RequestBodyError(400, 'READ_ERROR', 'Failed to read request body.'));
    });
  });
}

export async function handleAnalyzeHttp(
  req: RequestWithOptionalBody,
  res: ServerResponse,
  deps?: PipelineDependencies,
): Promise<void> {
  const correlationId = createCorrelationId();
  applySecurityHeaders(res, true);
  res.setHeader('X-Correlation-Id', correlationId);

  const cors = applyCorsHeaders(req, res);
  if (!cors.allowed) {
    sendJson(
      res,
      403,
      buildErrorPayload('CORS_FORBIDDEN', 'Origin is not permitted.', correlationId, false),
    );
    return;
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(
      res,
      405,
      buildErrorPayload('METHOD_NOT_ALLOWED', 'Only POST requests are supported.', correlationId, false),
    );
    return;
  }

  const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
  if (!contentType.includes('application/json')) {
    sendJson(
      res,
      415,
      buildErrorPayload(
        'UNSUPPORTED_MEDIA_TYPE',
        'Content-Type must be application/json.',
        correlationId,
        false,
      ),
    );
    return;
  }

  const clientIp = extractClientIp(req);
  const sessionKey = extractClientSessionKey(req);
  const rateLimit = await enforceRateLimit(
    clientIp,
    sessionKey,
    {
      bucket: 'analyze',
      limit: 20,
      windowSeconds: 600,
    },
    deps?.redisOptions,
  );

  res.setHeader('X-RateLimit-Limit', String(rateLimit.limit));
  res.setHeader('X-RateLimit-Remaining', String(rateLimit.remaining));
  res.setHeader('X-RateLimit-Reset', String(rateLimit.resetAtEpochSeconds));

  if (!rateLimit.allowed) {
    res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
    logServerEvent('warn', 'analyze_rate_limited', { correlationId, backend: rateLimit.backend });
    sendJson(
      res,
      429,
      buildErrorPayload(
        'RATE_LIMITED',
        'Too many analysis requests. Please wait before trying again.',
        correlationId,
        true,
        rateLimit.retryAfterSeconds,
      ),
    );
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req, MAX_ANALYZE_BODY_BYTES);
  } catch (err) {
    if (err instanceof RequestBodyError) {
      sendJson(
        res,
        err.status,
        buildErrorPayload(err.code, err.message, correlationId, false),
      );
      return;
    }
    sendJson(
      res,
      400,
      buildErrorPayload('INVALID_REQUEST', 'Malformed request body.', correlationId, false),
    );
    return;
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstMsg = parsed.error.issues[0]?.message || 'Invalid request input.';
    sendJson(
      res,
      400,
      buildErrorPayload('VALIDATION_ERROR', firstMsg, correlationId, false),
    );
    return;
  }

  try {
    const result = await runHybridAnalysisPipeline(parsed.data, deps);
    logServerEvent('info', 'analyze_completed', {
      correlationId,
      riskLevel: result.riskLevel,
      urlCount: result.urlIntelligence.length,
      scamDnaCount: result.scamDna.length,
    });
    sendJson(res, 200, result);
  } catch (err) {
    if (err instanceof GeminiProviderError) {
      logServerEvent('warn', 'analyze_provider_error', {
        correlationId,
        code: err.code,
        status: err.httpStatus,
      });
      sendJson(
        res,
        err.httpStatus,
        buildErrorPayload(err.code, err.message, correlationId, err.retryable),
      );
      return;
    }

    logServerEvent('error', 'analyze_unexpected_error', {
      correlationId,
      errorName: err instanceof Error ? err.name : 'UnknownError',
    });
    sendJson(
      res,
      500,
      buildErrorPayload(
        'INTERNAL_ERROR',
        'An unexpected server error occurred while analyzing the message. Please try again.',
        correlationId,
        true,
      ),
    );
  }
}

export async function handleVerifyUrlHttp(
  req: RequestWithOptionalBody,
  res: ServerResponse,
  options?: InspectUrlOptions,
): Promise<void> {
  const correlationId = createCorrelationId();
  applySecurityHeaders(res, true);
  res.setHeader('X-Correlation-Id', correlationId);

  const cors = applyCorsHeaders(req, res);
  if (!cors.allowed) {
    sendJson(
      res,
      403,
      buildErrorPayload('CORS_FORBIDDEN', 'Origin is not permitted.', correlationId, false),
    );
    return;
  }

  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(
      res,
      405,
      buildErrorPayload('METHOD_NOT_ALLOWED', 'Only POST requests are supported.', correlationId, false),
    );
    return;
  }

  const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
  if (!contentType.includes('application/json')) {
    sendJson(
      res,
      415,
      buildErrorPayload(
        'UNSUPPORTED_MEDIA_TYPE',
        'Content-Type must be application/json.',
        correlationId,
        false,
      ),
    );
    return;
  }

  const clientIp = extractClientIp(req);
  const sessionKey = extractClientSessionKey(req);
  const rateLimit = await enforceRateLimit(
    clientIp,
    sessionKey,
    {
      bucket: 'verify-url',
      limit: 30,
      windowSeconds: 600,
    },
    options?.redisOptions,
  );

  res.setHeader('X-RateLimit-Limit', String(rateLimit.limit));
  res.setHeader('X-RateLimit-Remaining', String(rateLimit.remaining));
  res.setHeader('X-RateLimit-Reset', String(rateLimit.resetAtEpochSeconds));

  if (!rateLimit.allowed) {
    res.setHeader('Retry-After', String(rateLimit.retryAfterSeconds));
    sendJson(
      res,
      429,
      buildErrorPayload(
        'RATE_LIMITED',
        'Too many URL verification requests. Please wait before retrying.',
        correlationId,
        true,
        rateLimit.retryAfterSeconds,
      ),
    );
    return;
  }

  let body: unknown;
  try {
    body = await readJsonBody(req, MAX_VERIFY_URL_BODY_BYTES);
  } catch (err) {
    if (err instanceof RequestBodyError) {
      sendJson(
        res,
        err.status,
        buildErrorPayload(err.code, err.message, correlationId, false),
      );
      return;
    }
    sendJson(
      res,
      400,
      buildErrorPayload('INVALID_REQUEST', 'Malformed request body.', correlationId, false),
    );
    return;
  }

  const parsed = VerifyUrlRequestSchema.safeParse(body);
  if (!parsed.success) {
    const firstMsg = parsed.error.issues[0]?.message || 'URL must be a valid http:// or https:// URL.';
    sendJson(
      res,
      400,
      buildErrorPayload('INVALID_URL', firstMsg, correlationId, false),
    );
    return;
  }

  try {
    const urlIntelligence = await inspectSingleUrl(parsed.data.url, {
      bypassUnavailableCache: true,
      ...options,
    });
    logServerEvent('info', 'verify_url_completed', {
      correlationId,
      verificationState: urlIntelligence.verificationState,
      threatClassification: urlIntelligence.threatClassification,
      fromCache: Boolean(urlIntelligence.fromCache),
    });
    sendJson(res, 200, {
      apiVersion: API_VERSION,
      urlIntelligence,
    });
  } catch {
    logServerEvent('error', 'verify_url_unexpected_error', { correlationId });
    sendJson(
      res,
      500,
      buildErrorPayload(
        'INTERNAL_ERROR',
        'URL verification encountered an unexpected error. This link has not been verified.',
        correlationId,
        true,
      ),
    );
  }
}

export function handleApiNotFoundHttp(
  _req: IncomingMessage,
  res: ServerResponse,
): void {
  const correlationId = createCorrelationId();
  applySecurityHeaders(res, true);
  res.setHeader('X-Correlation-Id', correlationId);
  sendJson(
    res,
    404,
    buildErrorPayload('NOT_FOUND', 'API endpoint not found.', correlationId, false),
  );
}

export async function handleHealthHttp(
  req: IncomingMessage,
  res: ServerResponse,
  options?: { redisOptions?: RedisStoreOptions & { bypassCache?: boolean } },
): Promise<void> {
  const correlationId = createCorrelationId();
  applySecurityHeaders(res, true);
  res.setHeader('X-Correlation-Id', correlationId);

  const cors = applyCorsHeaders(req, res);
  if (!cors.allowed) {
    sendJson(
      res,
      403,
      buildErrorPayload('CORS_FORBIDDEN', 'Origin is not permitted.', correlationId, false),
    );
    return;
  }
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    sendJson(
      res,
      405,
      buildErrorPayload('METHOD_NOT_ALLOWED', 'Only GET requests are supported.', correlationId, false),
    );
    return;
  }

  const clientIp = extractClientIp(req);
  const healthLimit = await enforceRateLimit(
    clientIp,
    'health',
    {
      bucket: 'health',
      limit: 60,
      windowSeconds: 60,
    },
    options?.redisOptions,
  );
  res.setHeader('X-RateLimit-Limit', String(healthLimit.limit));
  res.setHeader('X-RateLimit-Remaining', String(healthLimit.remaining));
  res.setHeader('X-RateLimit-Reset', String(healthLimit.resetAtEpochSeconds));

  if (!healthLimit.allowed) {
    res.setHeader('Retry-After', String(healthLimit.retryAfterSeconds));
    sendJson(
      res,
      429,
      buildErrorPayload(
        'RATE_LIMITED',
        'Too many health check requests. Please wait before retrying.',
        correlationId,
        true,
        healthLimit.retryAfterSeconds,
      ),
    );
    return;
  }

  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiConfigured = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');
  let geminiModelValid = false;
  try {
    geminiModelValid = Boolean(resolveConfiguredGeminiModel());
  } catch {
    geminiModelValid = false;
  }

  const safeBrowsingConfigured = Boolean(process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim());
  const virusTotalConfigured = Boolean(process.env.VIRUSTOTAL_API_KEY?.trim());
  const upstashStatus = await pingUpstashRedis(options?.redisOptions);

  sendJson(res, 200, {
    status: 'ok',
    apiVersion: API_VERSION,
    integrations: {
      gemini: {
        status: geminiConfigured && geminiModelValid ? 'configured' : 'not_configured',
      },
      safeBrowsing: {
        status: safeBrowsingConfigured ? 'configured' : 'not_configured',
      },
      virusTotal: {
        status: virusTotalConfigured ? 'configured' : 'skipped',
      },
      upstashRedis: {
        status: upstashStatus,
      },
    },
  });
}
