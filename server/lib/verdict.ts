import type {
  CombinedVerdict,
  RiskLevel,
  SafetyActionItem,
  ScamDnaItem,
  ScamDnaTechnique,
  UrlIntelligenceItem,
} from '../../shared/types.ts';
import type { CanonicalTriggerKey, DeterministicAnalysisResult } from './deterministic.ts';
import type { SanitizedModelAnalysis } from './gemini.ts';

const SCAM_DNA_TO_CANONICAL_KEY: Record<ScamDnaTechnique, { key: CanonicalTriggerKey; weight: number }> = {
  'Authority Impersonation': { key: 'authority_impersonation', weight: 18 },
  'Brand Impersonation': { key: 'brand_impersonation', weight: 20 },
  'False Urgency': { key: 'false_urgency', weight: 18 },
  'Financial Manipulation': { key: 'financial_manipulation', weight: 22 },
  'Credential Harvesting': { key: 'credential_harvesting', weight: 26 },
  'OTP / PIN Solicitation': { key: 'otp_pin_solicitation', weight: 34 },
  'Upfront Payment Fraud': { key: 'upfront_payment_fee', weight: 28 },
  'Fake Internship Recruitment': { key: 'fake_internship', weight: 22 },
  'KYC / Account Suspension Threat': { key: 'kyc_account_suspension', weight: 28 },
  'Fake University Notification': { key: 'fake_university_notice', weight: 24 },
  'Prize / Reward Manipulation': { key: 'prize_reward_lure', weight: 20 },
};

export function scoreToRiskLevel(score: number): RiskLevel {
  if (score >= 65) return 'High Risk';
  if (score >= 35) return 'Medium Risk';
  return 'Low Risk';
}

export interface VerdictOptions {
  isLocalFallback?: boolean;
  mergedScamDna?: ScamDnaItem[];
}

export function buildCombinedVerdict(
  deterministic: DeterministicAnalysisResult,
  model: SanitizedModelAnalysis | null,
  urlIntelligence: UrlIntelligenceItem[],
  options: VerdictOptions = {},
): {
  riskLevel: RiskLevel;
  riskScore: number;
  combinedVerdict: CombinedVerdict;
  mergedHighlightedPhrases: string[];
  mergedRedFlags: string[];
  safetyActions: SafetyActionItem[];
} {
  const effectiveScamDna = options.mergedScamDna ?? model?.scamDna ?? deterministic.localScamDna;

  // Canonical map prevents double-counting overlapping deterministic, Scam DNA, URL, and sender signals.
  const triggerWeights = new Map<CanonicalTriggerKey, { weight: number; reason: string }>();

  const registerTrigger = (key: CanonicalTriggerKey, weight: number, reason: string) => {
    const existing = triggerWeights.get(key);
    if (!existing) {
      triggerWeights.set(key, { weight, reason });
    } else if (weight > existing.weight) {
      triggerWeights.set(key, { weight, reason: existing.reason });
    }
  };

  // 1. Deterministic SMS & Sender signals
  for (const t of deterministic.triggers) {
    registerTrigger(t.key, t.weight, t.reason);
  }

  // 2. Evidence-backed Scam DNA signals (deduplicated against deterministic triggers)
  for (const dna of effectiveScamDna) {
    const mapped = SCAM_DNA_TO_CANONICAL_KEY[dna.technique];
    if (mapped) {
      registerTrigger(mapped.key, mapped.weight, `${dna.technique}: ${dna.whySuspicious}`);
    }
  }

  // 3. URL Intelligence signals (deduplicated across multiple URLs so repeat traits don't double-count)
  let urlSignalCount = 0;
  for (const u of urlIntelligence) {
    if (u.threatClassification === 'Malicious') {
      urlSignalCount += 1;
      registerTrigger(
        'url_malicious_reputation',
        45,
        `URL ${u.domain} flagged as Malicious by threat intelligence (${u.reputationProvider ?? 'provider'}).`,
      );
    }
    if (u.isShortened) {
      urlSignalCount += 1;
      registerTrigger(
        'url_shortened',
        16,
        `Contains shortened URL (${u.shortenerProvider ?? u.domain}) hiding the real destination.`,
      );
    }
    if (!u.httpsAvailable) {
      urlSignalCount += 1;
      registerTrigger(
        'url_http_unencrypted',
        12,
        `Uses unencrypted HTTP link (${u.domain}); sensitive actions should never occur over HTTP.`,
      );
    }
    if (u.brandImpersonationSignal) {
      urlSignalCount += 1;
      registerTrigger('url_brand_lookalike', 22, u.brandImpersonationSignal);
    }
    if (u.verificationState === 'blocked_ssrf') {
      urlSignalCount += 1;
      registerTrigger(
        'url_brand_lookalike',
        20,
        `URL destination (${u.domain}) points to a local or non-public address blocked by safety rules.`,
      );
    }
    const structuralAnomalies = (u.localSignals ?? []).filter(
      (s) =>
        s.includes('Punycode') ||
        s.includes('raw IP address') ||
        s.includes('Deeply nested subdomain') ||
        s.includes('high-abuse top-level domain') ||
        s.includes('embedded user-info'),
    );
    if (structuralAnomalies.length > 0) {
      urlSignalCount += 1;
      registerTrigger('url_structural_anomaly', 18, structuralAnomalies[0]);
    }
  }

  // Compute deduplicated heuristic score (capped smoothly at 100)
  let deduplicatedWeightSum = 0;
  for (const entry of triggerWeights.values()) {
    deduplicatedWeightSum += entry.weight;
  }
  const deterministicEvidenceScore = Math.min(100, deduplicatedWeightSum);

  // Reconcile model judgement with deduplicated evidence score while preventing prompt-injection suppression
  let finalScore: number;
  if (!model || options.isLocalFallback) {
    finalScore = deterministicEvidenceScore;
  } else if (triggerWeights.size === 0) {
    finalScore = Math.min(model.riskScore, 34);
  } else {
    const blended = Math.round(deterministicEvidenceScore * 0.6 + model.riskScore * 0.4);
    finalScore = Math.max(blended, Math.min(deterministicEvidenceScore, 95));
  }

  finalScore = Math.max(0, Math.min(100, Math.round(finalScore)));
  const finalRiskLevel = scoreToRiskLevel(finalScore);

  const keyReasons: string[] = Array.from(triggerWeights.values())
    .sort((a, b) => b.weight - a.weight)
    .map((entry) => entry.reason)
    .slice(0, 6);

  if (keyReasons.length === 0) {
    keyReasons.push(
      'No strong scam indicators, suspicious URLs, or credential solicitation patterns were detected in the message text.',
    );
  }

  const verificationLimitations: string[] = [
    'Risk score is an explainable heuristic and AI model estimate, not a mathematical probability of fraud.',
  ];

  if (options.isLocalFallback || !model) {
    verificationLimitations.push(
      'Primary Gemini AI contextual analysis was temporarily unavailable; this report reflects deterministic local Scam DNA, TRAI sender, and URL intelligence checks only.',
    );
  }

  const hasUnavailableUrl = urlIntelligence.some(
    (u) => u.verificationState === 'unavailable' || u.verificationState === 'not_configured',
  );
  if (hasUnavailableUrl) {
    verificationLimitations.push(
      'One or more URLs could not be verified against external threat-intelligence databases and remain Unverified.',
    );
  }

  const hasCachedUrl = urlIntelligence.some((u) => u.fromCache && u.verificationState === 'verified');
  if (hasCachedUrl) {
    verificationLimitations.push(
      'One or more URL reputation results were served from shared server cache within their freshness window to avoid redundant provider queries.',
    );
  }

  const hasHttpsUrl = urlIntelligence.some((u) => u.httpsAvailable);
  if (hasHttpsUrl) {
    verificationLimitations.push(
      'HTTPS availability only indicates encrypted transport and does not confirm that a website is legitimate.',
    );
  }

  if (deterministic.senderAnalysis.suffixCode) {
    verificationLimitations.push(
      `A valid TRAI header suffix (${deterministic.senderAnalysis.suffixCode}) is a contextual signal only and not standalone proof of legitimacy.`,
    );
  }

  if (!deterministic.senderAnalysis.rawSender) {
    verificationLimitations.push(
      'No sender ID or phone number was provided, so TRAI sender header validation could not be performed.',
    );
  }

  const mergedHighlightedPhrases = Array.from(
    new Set([
      ...deterministic.highlightedPhrases,
      ...(model?.highlightedPhrases ?? []),
      ...effectiveScamDna.map((d) => d.supportingText),
    ]),
  ).slice(0, 14);

  const mergedRedFlags = Array.from(
    new Set([...deterministic.redFlags, ...(model?.redFlags ?? [])]),
  ).slice(0, 10);

  const safetyActions = buildContextSafetyActions(
    finalRiskLevel,
    triggerWeights,
    effectiveScamDna,
    urlIntelligence,
  );

  return {
    riskLevel: finalRiskLevel,
    riskScore: finalScore,
    mergedHighlightedPhrases,
    mergedRedFlags,
    safetyActions,
    combinedVerdict: {
      classification: finalRiskLevel,
      riskScore: finalScore,
      keyReasons,
      signalBreakdown: {
        deterministicIndicators: deterministic.triggers.length,
        scamDnaTechniques: effectiveScamDna.length,
        urlSignals: urlSignalCount,
        senderSignals: deterministic.senderAnalysis.riskIndicators.length,
        deduplicatedTriggers: triggerWeights.size,
      },
      verificationLimitations,
    },
  };
}

function buildContextSafetyActions(
  riskLevel: RiskLevel,
  triggers: Map<CanonicalTriggerKey, { weight: number; reason: string }>,
  scamDna: ScamDnaItem[],
  urls: UrlIntelligenceItem[],
): SafetyActionItem[] {
  const actions: SafetyActionItem[] = [];

  if (riskLevel === 'High Risk' || riskLevel === 'Medium Risk') {
    actions.push({
      title: 'Do not click links, download APKs, or reply to this sender',
      detail:
        urls.length > 0
          ? 'Avoid opening any link from this message or entering personal, banking, or campus credentials on pages reached from SMS.'
          : 'Do not respond, call back numbers listed inside the message, or act under artificial time pressure.',
      category: 'immediate',
    });
  }

  actions.push({
    title: 'Never share OTPs, passwords, CVV, or UPI PINs with anyone',
    detail:
      'No bank officer, university staff member, recruiter, or support desk ever needs your OTP or UPI PIN. Entering a UPI PIN always authorizes debiting money—never receiving money.',
    category: 'immediate',
  });

  const isCampusRelated =
    triggers.has('fake_university_notice') ||
    triggers.has('fake_internship') ||
    scamDna.some(
      (d) =>
        d.technique === 'Fake University Notification' ||
        d.technique === 'Fake Internship Recruitment',
    );

  if (isCampusRelated) {
    actions.push({
      title: 'Verify directly with official university portals or placement cell',
      detail:
        'Check fee dues, exam hall tickets, or internship drives only by typing your official university website directly or contacting the campus accounts/placement office in person.',
      category: 'verification',
    });
  } else {
    actions.push({
      title: 'Verify independently through official bank or institutional channels',
      detail:
        'Open your official banking app from your phone home screen or call the customer care number printed on the back of your bank card—never a number sent in a suspicious SMS.',
      category: 'verification',
    });
  }

  actions.push({
    title: 'Report suspected cyber fraud in India (1930 & cybercrime.gov.in)',
    detail:
      'If money was lost or credentials were compromised, immediately call the National Cyber Crime Helpline 1930 and register a complaint at https://cybercrime.gov.in. You can also report suspected scam SMS/headers on Sanchar Saathi Chakshu (https://sancharsaathi.gov.in).',
    category: 'reporting',
  });

  return actions;
}
