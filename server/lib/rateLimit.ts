import crypto from 'node:crypto';
import {
  incrementSlidingCounter,
  resetInMemoryStore,
  type RedisStoreOptions,
} from './redisStore.ts';

export interface RateLimitConfig {
  bucket: 'analyze' | 'verify-url' | 'health';
  limit: number;
  windowSeconds: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAtEpochSeconds: number;
  retryAfterSeconds: number;
  backend: 'upstash_redis' | 'memory_fallback';
}

export function resetInMemoryRateLimiter(): void {
  resetInMemoryStore();
}

function hashIdentifier(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 24);
}

export async function enforceRateLimit(
  clientIp: string,
  _sessionKey: string,
  config: RateLimitConfig,
  options?: RedisStoreOptions,
): Promise<RateLimitResult> {
  // Primary ceiling is strictly per hashed client IP so rotating client-supplied
  // X-Client-Session headers cannot bypass server-side rate limits.
  const ipHash = hashIdentifier(clientIp);
  const key = `csa:rl:${config.bucket}:ip:${ipHash}`;

  return incrementSlidingCounter(key, config.limit, config.windowSeconds, options);
}
