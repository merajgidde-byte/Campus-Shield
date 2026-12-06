import { z } from 'zod';
import {
  MAX_MESSAGE_LENGTH,
  MAX_SENDER_LENGTH,
  RISK_LEVELS,
  SCAM_DNA_TECHNIQUES,
  URL_THREAT_CLASSIFICATIONS,
} from './types.ts';

export const AnalyzeRequestSchema = z.object({
  sender: z
    .string()
    .max(MAX_SENDER_LENGTH, `Sender ID must be at most ${MAX_SENDER_LENGTH} characters.`)
    .optional()
    .default('')
    .transform((v) => v.trim()),
  message: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length > 0, { message: 'Message text is required for analysis.' })
    .refine((v) => v.length <= MAX_MESSAGE_LENGTH, {
      message: `Message must be at most ${MAX_MESSAGE_LENGTH} characters.`,
    }),
  verifyUrls: z.boolean().optional().default(true),
});

export type AnalyzeRequestInput = z.infer<typeof AnalyzeRequestSchema>;

const URL_DISALLOWED_CHARS_REGEX = /[\s\u0000-\u001f\u007f]/;

/**
 * Validates that a submitted URL is syntactically well-formed and uses an
 * http:// or https:// scheme with a non-empty hostname.
 * Intentionally keeps syntax validation separate from SSRF host/IP blocking
 * so valid private/loopback URLs still reach SSRF protection cleanly.
 */
export function isValidHttpUrlSyntax(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || URL_DISALLOWED_CHARS_REGEX.test(trimmed)) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }

  const hostname = parsed.hostname;
  if (!hostname || hostname.startsWith('.') || hostname.includes('..')) {
    return false;
  }

  return true;
}

export const VerifyUrlRequestSchema = z.object({
  url: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? 'URL is required.'
          : 'URL must be a valid http:// or https:// URL.',
    })
    .trim()
    .min(1, 'URL cannot be empty.')
    .max(2048, 'URL exceeds maximum allowed length.')
    .refine(isValidHttpUrlSyntax, {
      message: 'URL must be a valid http:// or https:// URL.',
    }),
});

export type VerifyUrlRequestInput = z.infer<typeof VerifyUrlRequestSchema>;

export const GeminiScamDnaItemSchema = z.object({
  technique: z.string(),
  status: z.string().optional().default('Detected'),
  supportingText: z.string(),
  whySuspicious: z.string(),
  potentialImpact: z.string(),
});

export const GeminiModelOutputSchema = z.object({
  riskLevel: z.enum(RISK_LEVELS),
  riskScore: z.number().min(0).max(100),
  highlightedPhrases: z.array(z.string()).default([]),
  redFlags: z.array(z.string()).default([]),
  explanation: z.string().min(10).max(1000),
  safeNextStep: z.string().min(5).max(500),
  scamDna: z.array(GeminiScamDnaItemSchema).default([]),
});

export type GeminiModelOutput = z.infer<typeof GeminiModelOutputSchema>;

export const UrlIntelligenceItemSchema = z.object({
  id: z.string(),
  originalUrl: z.string(),
  displayUrl: z.string(),
  domain: z.string(),
  protocol: z.string(),
  structureSummary: z.string(),
  isShortened: z.boolean(),
  shortenerProvider: z.string().nullable(),
  httpsAvailable: z.boolean(),
  reputationResult: z.string(),
  reputationProvider: z.string().nullable(),
  brandImpersonationSignal: z.string().nullable(),
  redirectDestination: z.string().nullable(),
  redirectStatus: z.enum(['verified', 'unverified', 'blocked_ssrf', 'not_applicable']),
  threatClassification: z.enum(URL_THREAT_CLASSIFICATIONS),
  verificationState: z.enum(['verified', 'unavailable', 'not_configured', 'blocked_ssrf']),
  statusMessage: z.string(),
  retryable: z.boolean(),
});

export const ScamDnaItemSchema = z.object({
  technique: z.enum(SCAM_DNA_TECHNIQUES),
  status: z.literal('Detected'),
  supportingText: z.string().min(1),
  whySuspicious: z.string().min(1),
  potentialImpact: z.string().min(1),
});

export const STANDARD_DISCLAIMER =
  'Risk score is an explainable heuristic and AI model estimate, not a mathematical probability of fraud. This educational tool cannot guarantee fraud detection and is not an emergency-response service or substitute for official verification.';
