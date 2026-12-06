import type {
  AnalysisResponse,
  ApiErrorResponse,
  UrlIntelligenceItem,
} from '../../shared/types.ts';

// Ephemeral in-memory tab session token (no cookies or localStorage persistence)
function createEphemeralSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `web_${hex}`;
  }
  return `web_${Date.now().toString(36)}_${Math.floor(performance?.now?.() ?? 0).toString(36)}`;
}
const CLIENT_SESSION_ID = createEphemeralSessionId();

export class ClientApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly correlationId: string;
  readonly retryable: boolean;
  readonly retryAfterSeconds?: number;

  constructor(params: {
    code: string;
    message: string;
    status: number;
    correlationId: string;
    retryable: boolean;
    retryAfterSeconds?: number;
  }) {
    super(params.message);
    this.name = 'ClientApiError';
    this.code = params.code;
    this.status = params.status;
    this.correlationId = params.correlationId;
    this.retryable = params.retryable;
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

export interface TextSegment {
  text: string;
  highlighted: boolean;
}

/**
 * Safely splits message text into plain and highlighted segments without any HTML injection.
 * Only exact substrings present in the message are highlighted.
 */
export function splitMessageIntoSegments(
  message: string,
  highlightedPhrases: string[],
): TextSegment[] {
  if (!message) return [];
  const validPhrases = Array.from(
    new Set(
      highlightedPhrases
        .map((p) => p.trim())
        .filter((p) => p.length >= 2 && message.includes(p)),
    ),
  ).sort((a, b) => b.length - a.length);

  if (validPhrases.length === 0) {
    return [{ text: message, highlighted: false }];
  }

  const ranges: Array<{ start: number; end: number }> = [];
  for (const phrase of validPhrases) {
    let searchFrom = 0;
    while (searchFrom < message.length) {
      const idx = message.indexOf(phrase, searchFrom);
      if (idx === -1) break;
      const start = idx;
      const end = idx + phrase.length;
      const overlaps = ranges.some((r) => start < r.end && end > r.start);
      if (!overlaps) {
        ranges.push({ start, end });
      }
      searchFrom = end;
    }
  }

  if (ranges.length === 0) {
    return [{ text: message, highlighted: false }];
  }

  ranges.sort((a, b) => a.start - b.start);

  const segments: TextSegment[] = [];
  let cursor = 0;
  for (const range of ranges) {
    if (range.start > cursor) {
      segments.push({ text: message.slice(cursor, range.start), highlighted: false });
    }
    segments.push({ text: message.slice(range.start, range.end), highlighted: true });
    cursor = range.end;
  }
  if (cursor < message.length) {
    segments.push({ text: message.slice(cursor), highlighted: false });
  }

  return segments;
}

async function parseErrorResponse(response: Response): Promise<ClientApiError> {
  const headerCorrelation = response.headers.get('X-Correlation-Id') || 'unavailable';
  const retryAfterHeader = response.headers.get('Retry-After');
  const parsedRetryAfter = retryAfterHeader ? Number(retryAfterHeader) : undefined;

  try {
    const body = (await response.json()) as Partial<ApiErrorResponse>;
    if (body?.error?.message) {
      return new ClientApiError({
        code: body.error.code || `HTTP_${response.status}`,
        message: body.error.message,
        status: response.status,
        correlationId: body.error.correlationId || headerCorrelation,
        retryable: Boolean(body.error.retryable),
        retryAfterSeconds: body.error.retryAfterSeconds ?? parsedRetryAfter,
      });
    }
  } catch {
    // Fall back to generic message when response body is not JSON
  }

  if (response.status === 429) {
    return new ClientApiError({
      code: 'RATE_LIMITED',
      message: 'Too many requests in a short window. Please wait before trying again.',
      status: 429,
      correlationId: headerCorrelation,
      retryable: true,
      retryAfterSeconds: parsedRetryAfter,
    });
  }

  return new ClientApiError({
    code: `HTTP_${response.status}`,
    message: 'The analysis service could not complete this request. Please retry shortly.',
    status: response.status,
    correlationId: headerCorrelation,
    retryable: response.status >= 500,
  });
}

function isAbortError(err: unknown): boolean {
  return (
    (typeof DOMException !== 'undefined' && err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

function scoreToRiskLevelClient(score: number): AnalysisResponse['riskLevel'] {
  if (score >= 65) return 'High Risk';
  if (score >= 35) return 'Medium Risk';
  return 'Low Risk';
}

const UNVERIFIED_URL_LIMITATION =
  'One or more URLs could not be verified against external threat-intelligence databases and remain Unverified.';
const CACHED_URL_LIMITATION =
  'One or more URL reputation results were served from shared server cache within their freshness window to avoid redundant provider queries.';

/**
 * Re-synchronizes Section 1 (Risk Banner), Section 3 (URL Intelligence), and Section 4 (Combined Verdict)
 * whenever a user retries an individual URL check via /api/verify-url.
 */
export function reconcileAnalysisAfterUrlRetry(
  current: AnalysisResponse,
  updatedUrl: UrlIntelligenceItem,
): AnalysisResponse {
  const previousUrl = current.urlIntelligence.find((item) => item.id === updatedUrl.id);
  const nextUrls = current.urlIntelligence.map((item) =>
    item.id === updatedUrl.id ? { ...updatedUrl, id: item.id } : item,
  );

  let nextScore = current.riskScore;
  let nextUrlSignals = current.combinedVerdict.signalBreakdown.urlSignals;
  let nextDeduplicatedTriggers = current.combinedVerdict.signalBreakdown.deduplicatedTriggers;
  const nextKeyReasons = [...current.combinedVerdict.keyReasons];

  const wasMalicious = previousUrl?.threatClassification === 'Malicious';
  const isNowMalicious = updatedUrl.threatClassification === 'Malicious';

  if (!wasMalicious && isNowMalicious) {
    nextScore = Math.min(100, Math.max(current.riskScore + 30, 75));
    nextUrlSignals += 1;
    nextDeduplicatedTriggers += 1;
    const maliciousReason = `URL ${updatedUrl.domain} flagged as Malicious by threat intelligence (${updatedUrl.reputationProvider ?? 'provider'}).`;
    if (!nextKeyReasons.includes(maliciousReason)) {
      nextKeyReasons.unshift(maliciousReason);
    }
  }

  const nextRiskLevel = scoreToRiskLevelClient(nextScore);

  const anyStillUnverified = nextUrls.some(
    (u) => u.verificationState === 'unavailable' || u.verificationState === 'not_configured',
  );
  const anyCachedVerified = nextUrls.some(
    (u) => Boolean(u.fromCache) && u.verificationState === 'verified',
  );

  let nextLimitations = current.combinedVerdict.verificationLimitations.filter(
    (item) => item !== UNVERIFIED_URL_LIMITATION,
  );
  if (anyStillUnverified) {
    nextLimitations = [...nextLimitations, UNVERIFIED_URL_LIMITATION];
  }
  if (anyCachedVerified && !nextLimitations.includes(CACHED_URL_LIMITATION)) {
    nextLimitations = [...nextLimitations, CACHED_URL_LIMITATION];
  }

  return {
    ...current,
    riskLevel: nextRiskLevel,
    riskScore: nextScore,
    urlIntelligence: nextUrls,
    combinedVerdict: {
      ...current.combinedVerdict,
      classification: nextRiskLevel,
      riskScore: nextScore,
      keyReasons: nextKeyReasons.slice(0, 6),
      signalBreakdown: {
        ...current.combinedVerdict.signalBreakdown,
        urlSignals: nextUrlSignals,
        deduplicatedTriggers: nextDeduplicatedTriggers,
      },
      verificationLimitations: nextLimitations,
    },
  };
}

export async function analyzeSmsMessage(
  payload: { sender: string; message: string; verifyUrls?: boolean },
  options: { timeoutMs?: number; fetchFn?: typeof fetch; signal?: AbortSignal } = {},
): Promise<AnalysisResponse> {
  const fetchFn = options.fetchFn ?? fetch;
  // 28s browser timeout sits safely above the 20.4s server Gemini ceiling + URL/Redis checks
  const timeoutMs = options.timeoutMs ?? 28000;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ClientApiError({
      code: 'OFFLINE',
      message:
        'You appear to be offline. Live analysis requires an internet connection, though the four local demo presets remain available.',
      status: 0,
      correlationId: 'offline',
      retryable: true,
    });
  }

  const controller = new AbortController();
  let abortedByTimeout = false;
  let abortedExternally = false;

  const handleExternalAbort = () => {
    abortedExternally = true;
    controller.abort();
  };

  if (options.signal) {
    if (options.signal.aborted) {
      throw new ClientApiError({
        code: 'CLIENT_ABORTED',
        message: 'Analysis request was cancelled.',
        status: 0,
        correlationId: 'cancelled',
        retryable: false,
      });
    }
    options.signal.addEventListener('abort', handleExternalAbort, { once: true });
  }

  const timer = setTimeout(() => {
    abortedByTimeout = true;
    controller.abort();
  }, timeoutMs);

  try {
    const response = await fetchFn('/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Session': CLIENT_SESSION_ID,
      },
      body: JSON.stringify({
        sender: payload.sender,
        message: payload.message,
        verifyUrls: payload.verifyUrls ?? true,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw await parseErrorResponse(response);
    }

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new ClientApiError({
        code: 'INVALID_RESPONSE_JSON',
        message: 'Received an unreadable response from the analysis server. Please retry.',
        status: 502,
        correlationId: response.headers.get('X-Correlation-Id') || 'unavailable',
        retryable: true,
      });
    }

    if (
      !data ||
      typeof data !== 'object' ||
      !('riskLevel' in data) ||
      !('combinedVerdict' in data)
    ) {
      throw new ClientApiError({
        code: 'INVALID_RESPONSE_SCHEMA',
        message: 'Analysis response was incomplete. Please retry.',
        status: 502,
        correlationId: response.headers.get('X-Correlation-Id') || 'unavailable',
        retryable: true,
      });
    }

    return data as AnalysisResponse;
  } catch (err) {
    if (err instanceof ClientApiError) {
      throw err;
    }
    if (abortedExternally) {
      throw new ClientApiError({
        code: 'CLIENT_ABORTED',
        message: 'Analysis request was cancelled.',
        status: 0,
        correlationId: 'cancelled',
        retryable: false,
      });
    }
    if (abortedByTimeout || isAbortError(err)) {
      throw new ClientApiError({
        code: 'CLIENT_TIMEOUT',
        message: 'The analysis request timed out. Please check your connection and retry.',
        status: 504,
        correlationId: 'timeout',
        retryable: true,
      });
    }
    throw new ClientApiError({
      code: 'NETWORK_ERROR',
      message: 'Could not reach the analysis server. Please check your network and retry.',
      status: 0,
      correlationId: 'network',
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
    if (options.signal) {
      options.signal.removeEventListener('abort', handleExternalAbort);
    }
  }
}

export async function verifySingleUrlApi(
  url: string,
  options: { timeoutMs?: number; fetchFn?: typeof fetch } = {},
): Promise<UrlIntelligenceItem> {
  const fetchFn = options.fetchFn ?? fetch;
  const timeoutMs = options.timeoutMs ?? 12000;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchFn('/api/verify-url', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Session': CLIENT_SESSION_ID,
      },
      body: JSON.stringify({ url }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw await parseErrorResponse(response);
    }

    const data = (await response.json()) as { urlIntelligence?: UrlIntelligenceItem };
    if (!data?.urlIntelligence) {
      throw new ClientApiError({
        code: 'INVALID_RESPONSE_SCHEMA',
        message: 'URL verification returned an incomplete payload.',
        status: 502,
        correlationId: response.headers.get('X-Correlation-Id') || 'unavailable',
        retryable: true,
      });
    }

    return data.urlIntelligence;
  } catch (err) {
    if (err instanceof ClientApiError) {
      throw err;
    }
    if (isAbortError(err)) {
      throw new ClientApiError({
        code: 'CLIENT_TIMEOUT',
        message: 'URL verification timed out. This link has not been verified.',
        status: 504,
        correlationId: 'timeout',
        retryable: true,
      });
    }
    throw new ClientApiError({
      code: 'NETWORK_ERROR',
      message: 'URL verification currently unavailable. This link has not been verified.',
      status: 0,
      correlationId: 'network',
      retryable: true,
    });
  } finally {
    clearTimeout(timer);
  }
}

export function isNativeAndroidMode(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as Window & { isNativeAndroidApp?: boolean }).isNativeAndroidApp);
}
