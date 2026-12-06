import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Dna,
  ExternalLink,
  FileSearch,
  Globe,
  Info,
  PhoneCall,
  RefreshCw,
  Scale,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
} from 'lucide-react';
import type {
  AnalysisResponse,
  RiskLevel,
  UrlIntelligenceItem,
  UrlThreatClassification,
} from '../../shared/types.ts';
import { splitMessageIntoSegments } from '../lib/apiClient.ts';
import type { ToastTone } from './ToastContainer.tsx';

interface AnalysisReportProps {
  result: AnalysisResponse;
  onRetryUrl: (urlItem: UrlIntelligenceItem) => Promise<void>;
  onRetryFullAnalysis?: () => void;
  retryingUrlIds: Record<string, boolean>;
  urlRetryErrors: Record<string, string>;
  onNotify?: (title: string, description?: string, tone?: ToastTone) => void;
}

function getRiskPalette(riskLevel: RiskLevel): {
  headerBg: string;
  headerBorder: string;
  iconBox: string;
  text: string;
  stroke: string;
  trackStroke: string;
  markBg: string;
  indicatorDot: string;
  verdictBadge: string;
  Icon: typeof ShieldAlert;
} {
  if (riskLevel === 'High Risk') {
    return {
      headerBg: 'bg-gradient-to-r from-rose-500/18 via-rose-500/10 to-transparent',
      headerBorder: 'border-rose-500/25',
      iconBox: 'border border-rose-400/35 bg-rose-500/20 text-rose-300',
      text: 'text-rose-400',
      stroke: '#F43F5E',
      trackStroke: 'rgba(244, 63, 94, 0.22)',
      markBg: 'bg-rose-500/22 text-rose-200 ring-1 ring-rose-400/35',
      indicatorDot: 'bg-rose-400',
      verdictBadge: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
      Icon: ShieldAlert,
    };
  }
  if (riskLevel === 'Medium Risk') {
    return {
      headerBg: 'bg-gradient-to-r from-amber-400/18 via-amber-400/10 to-transparent',
      headerBorder: 'border-amber-400/25',
      iconBox: 'border border-amber-400/35 bg-amber-400/20 text-amber-300',
      text: 'text-amber-300',
      stroke: '#F59E0B',
      trackStroke: 'rgba(245, 158, 11, 0.22)',
      markBg: 'bg-amber-400/22 text-amber-200 ring-1 ring-amber-400/35',
      indicatorDot: 'bg-amber-400',
      verdictBadge: 'border-amber-400/35 bg-amber-400/15 text-amber-300',
      Icon: AlertTriangle,
    };
  }
  return {
    headerBg: 'bg-gradient-to-r from-emerald-500/18 via-emerald-500/10 to-transparent',
    headerBorder: 'border-emerald-400/25',
    iconBox: 'border border-emerald-400/35 bg-emerald-500/20 text-emerald-300',
    text: 'text-emerald-400',
    stroke: '#10B981',
    trackStroke: 'rgba(16, 185, 129, 0.22)',
    markBg: 'bg-emerald-500/22 text-emerald-200 ring-1 ring-emerald-400/35',
    indicatorDot: 'bg-emerald-400',
    verdictBadge: 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300',
    Icon: ShieldCheck,
  };
}

function getUrlThreatPalette(classification: UrlThreatClassification): {
  bannerBg: string;
  bannerBorder: string;
  text: string;
  Icon: typeof ShieldAlert;
} {
  switch (classification) {
    case 'Malicious':
      return {
        bannerBg: 'bg-rose-500/12',
        bannerBorder: 'border-rose-500/28',
        text: 'text-rose-300',
        Icon: ShieldAlert,
      };
    case 'Suspicious':
      return {
        bannerBg: 'bg-amber-400/12',
        bannerBorder: 'border-amber-400/28',
        text: 'text-amber-300',
        Icon: AlertTriangle,
      };
    case 'No Known Threat Detected':
      return {
        bannerBg: 'bg-emerald-500/12',
        bannerBorder: 'border-emerald-400/28',
        text: 'text-emerald-300',
        Icon: ShieldCheck,
      };
    default:
      // Unverified — strictly neutral slate, never green
      return {
        bannerBg: 'bg-slate-400/10',
        bannerBorder: 'border-slate-400/25',
        text: 'text-slate-200',
        Icon: ShieldQuestion,
      };
  }
}

function RiskScoreGauge({
  score,
  stroke,
  trackStroke,
  textClass,
}: {
  score: number;
  stroke: string;
  trackStroke: string;
  textClass: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
      <svg viewBox="0 0 84 84" className="h-24 w-24 -rotate-90" aria-hidden="true">
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke={trackStroke}
          strokeWidth="7"
        />
        <circle
          cx="42"
          cy="42"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-mono text-2xl font-bold leading-none tabular-nums ${textClass}`}>
          {clamped}
        </span>
        <span className="mt-0.5 font-mono text-[11px] font-medium text-[#A5A3C7] tabular-nums">
          / 100
        </span>
      </div>
    </div>
  );
}

export function AnalysisReport({
  result,
  onRetryUrl,
  onRetryFullAnalysis,
  retryingUrlIds,
  urlRetryErrors,
  onNotify,
}: AnalysisReportProps) {
  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});
  const [copiedUrlId, setCopiedUrlId] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  // Open the first Scam DNA card by default when a new result arrives
  useEffect(() => {
    if (result.scamDna.length > 0) {
      setExpandedCards({ [result.scamDna[0].technique]: true });
    } else {
      setExpandedCards({});
    }
    setCopiedSummary(false);
  }, [result.analyzedAt, result.message, result.scamDna]);

  const riskPalette = getRiskPalette(result.riskLevel);
  const RiskIcon = riskPalette.Icon;
  const segments = splitMessageIntoSegments(result.message, result.highlightedPhrases);

  const allExpanded =
    result.scamDna.length > 0 &&
    result.scamDna.every((item) => Boolean(expandedCards[item.technique]));

  const toggleAllScamDna = () => {
    if (allExpanded) {
      setExpandedCards({});
    } else {
      const next: Record<string, boolean> = {};
      for (const item of result.scamDna) {
        next[item.technique] = true;
      }
      setExpandedCards(next);
    }
  };

  const toggleSingleCard = (technique: string) => {
    setExpandedCards((prev) => ({ ...prev, [technique]: !prev[technique] }));
  };

  const handleCopyUrl = async (item: UrlIntelligenceItem) => {
    try {
      await navigator.clipboard.writeText(item.displayUrl);
      setCopiedUrlId(item.id);
      onNotify?.('URL copied as plain text', item.domain, 'info');
      setTimeout(() => setCopiedUrlId(null), 1800);
    } catch {
      setCopiedUrlId(null);
    }
  };

  const handleCopySummary = async () => {
    const summaryLines = [
      `Campus Shield© — SMS Threat Report`,
      `Verdict: ${result.combinedVerdict.classification} (${result.riskLevel} · ${result.riskScore}/100)`,
      `Sender: ${result.sender || 'Not provided'} (${result.senderAnalysis.headerType})`,
      `Summary: ${result.explanation}`,
      result.scamDna.length > 0
        ? `Scam DNA (${result.scamDna.length}): ${result.scamDna.map((d) => d.technique).join(', ')}`
        : `Scam DNA: None detected`,
      result.urlIntelligence.length > 0
        ? `URLs (${result.urlIntelligence.length}): ${result.urlIntelligence.map((u) => `${u.domain} [${u.threatClassification}]`).join('; ')}`
        : `URLs: None detected`,
      `Recommended Next Step: ${result.safeNextStep}`,
      `Note: Heuristic & AI-assisted educational analysis — verify directly via official channels (India Cyber Helpline: 1930).`,
    ];

    try {
      await navigator.clipboard.writeText(summaryLines.join('\n'));
      setCopiedSummary(true);
      onNotify?.('Report summary copied', 'Plain-text threat summary copied to clipboard.', 'success');
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      setCopiedSummary(false);
    }
  };

  const sourceLabel =
    result.source === 'preset_local'
      ? 'Local Demo Preset (Zero API Calls)'
      : result.source === 'local_fallback'
        ? 'Local Deterministic Fallback (AI Unavailable)'
        : 'Live Hybrid Threat Analysis';

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="min-w-0 space-y-6 sm:space-y-8"
      aria-live="polite"
    >
      {/* Transparent AI Fallback Notice (only shown when Gemini hits quota/timeout) */}
      {result.source === 'local_fallback' && result.fallbackNotice && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-amber-400/35 bg-amber-400/12 px-6 py-4 text-sm text-amber-200 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            <div>
              <p className="font-semibold text-white">Local Deterministic Fallback Active</p>
              <p className="mt-0.5 text-sm leading-relaxed text-amber-200/90">
                {result.fallbackNotice}
              </p>
            </div>
          </div>
          {onRetryFullAnalysis && (
            <button
              type="button"
              onClick={onRetryFullAnalysis}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-4 py-2 text-xs font-semibold text-amber-100 transition-colors hover:bg-amber-400/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retry Full AI Analysis</span>
            </button>
          )}
        </div>
      )}

      {/* SECTION 1 — SMS Risk Analysis */}
      <section
        aria-labelledby="section-1-heading"
        className="scroll-mt-24 overflow-hidden rounded-3xl border border-slate-700/55 bg-[#0D1122]/94 shadow-[0_20px_50px_-24px_rgba(2,4,18,0.85)] backdrop-blur-xl sm:scroll-mt-28"
      >
        {/* Executive Risk Banner */}
        <div
          className={`flex flex-col gap-5 border-b ${riskPalette.headerBorder} ${riskPalette.headerBg} px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8 sm:py-6`}
        >
          <div className="flex min-w-0 items-start gap-3.5 sm:gap-4">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl sm:h-12 sm:w-12 ${riskPalette.iconBox}`}
            >
              <RiskIcon className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400">
                Section 1 · SMS Risk Analysis · {sourceLabel}
              </p>
              <h2
                id="section-1-heading"
                className={`mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl ${riskPalette.text}`}
              >
                {result.riskLevel}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Explainable heuristic and model score — not a probability of fraud.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start sm:self-center">
            <button
              type="button"
              onClick={() => void handleCopySummary()}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-600/70 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-violet-400/50 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0"
            >
              {copiedSummary ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span>Summary Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
                  <span>Copy Summary</span>
                </>
              )}
            </button>
            <RiskScoreGauge
              score={result.riskScore}
              stroke={riskPalette.stroke}
              trackStroke={riskPalette.trackStroke}
              textClass={riskPalette.text}
            />
          </div>
        </div>

        <div className="divide-y divide-slate-800/85 px-4 sm:px-8">
          {/* Message Preview with Exact Highlighted Phrases */}
          <div className="py-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <FileSearch className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                <span>Message Preview with Highlighted Suspicious Phrases</span>
              </span>
              <span>
                Sender:{' '}
                <strong className="font-mono font-semibold text-white">
                  {result.sender || 'Not provided'}
                </strong>{' '}
                · {result.senderAnalysis.headerType}
              </span>
            </div>

            <div className="mt-3 rounded-2xl border border-slate-700/75 bg-[#070B16] p-4 font-mono text-sm leading-relaxed text-slate-100 break-words sm:p-5">
              {segments.map((seg, idx) =>
                seg.highlighted ? (
                  <mark
                    key={idx}
                    className={`rounded px-1.5 py-0.5 font-semibold ${riskPalette.markBg}`}
                  >
                    {seg.text}
                  </mark>
                ) : (
                  <span key={idx}>{seg.text}</span>
                ),
              )}
            </div>

            {result.senderAnalysis.notes.length > 0 && (
              <p className="mt-3 text-xs leading-relaxed text-[#A5A3C7]">
                {result.senderAnalysis.notes.join(' ')}
              </p>
            )}
          </div>

          {/* Explanation & Immediate Safe Action */}
          <div className="grid gap-6 py-6 md:grid-cols-2">
            <div>
              <h3 className="font-display text-sm font-bold text-white">
                Plain-Language Explanation
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{result.explanation}</p>
            </div>
            <div>
              <h3 className="font-display text-sm font-bold text-white">Immediate Safe Action</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{result.safeNextStep}</p>
            </div>
          </div>

          {/* Detected Indicators */}
          <div className="py-6">
            <h3 className="font-display text-sm font-bold text-white">
              Detected Indicators{' '}
              <span className="font-mono font-medium text-[#A5A3C7] tabular-nums">
                ({result.redFlags.length})
              </span>
            </h3>
            {result.redFlags.length === 0 ? (
              <p className="mt-2 text-sm text-[#A5A3C7]">
                No suspicious red-flag indicators were triggered in this message text. Always still
                verify whether you personally initiated the referenced activity.
              </p>
            ) : (
              <ul className="mt-3 grid gap-2.5 text-sm text-slate-200">
                {result.redFlags.map((flag, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <span
                      className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${riskPalette.indicatorDot}`}
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed">{flag}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* SECTION 2 — Scam DNA */}
      <section
        aria-labelledby="section-2-heading"
        className="scroll-mt-24 rounded-3xl border border-slate-700/55 bg-[#0D1122]/94 p-4 shadow-[0_20px_50px_-24px_rgba(2,4,18,0.85)] backdrop-blur-xl sm:scroll-mt-28 sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/15 text-fuchsia-300">
              <Dna className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400">
                Section 2 · Evidence-Backed Manipulation Breakdown
              </p>
              <h2
                id="section-2-heading"
                className="mt-0.5 font-display text-xl font-bold text-white"
              >
                Scam DNA
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Every detected tactic is strictly tied to an exact verbatim substring from the
                submitted message.
              </p>
            </div>
          </div>

          {result.scamDna.length > 0 && (
            <button
              type="button"
              onClick={toggleAllScamDna}
              className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-700/80 bg-slate-900/75 px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-violet-400/45 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0"
            >
              {allExpanded ? 'Collapse All' : 'Expand All'}
            </button>
          )}
        </div>

        {result.scamDna.length === 0 ? (
          <div className="mt-5 rounded-2xl border border-slate-800 bg-[#070B16] p-5 text-sm text-slate-400">
            No Scam DNA manipulation techniques were supported by the text of this message.
          </div>
        ) : (
          <div className="mt-6 divide-y divide-slate-800/90 overflow-hidden rounded-2xl border border-slate-700/65 bg-[#090D1A]">
            {result.scamDna.map((item, idx) => {
              const isOpen = Boolean(expandedCards[item.technique]);
              const panelId = `scam-dna-panel-${item.technique.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
              return (
                <div key={item.technique}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleSingleCard(item.technique)}
                    className="flex min-h-[58px] w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.04] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#A855F7]"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-2">
                        <span className="font-mono text-xs font-semibold text-violet-300 tabular-nums">
                          0{idx + 1}.
                        </span>
                        <span className="font-display text-sm font-bold text-white">
                          {item.technique}
                        </span>
                        <span className="text-xs font-medium text-rose-300">· {item.status}</span>
                      </div>
                      <div className="mt-1 truncate text-xs text-[#A5A3C7]">
                        Exact evidence:{' '}
                        <span className="font-mono text-violet-200">"{item.supportingText}"</span>
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp
                        className="h-4 w-4 shrink-0 text-violet-300"
                        aria-hidden="true"
                      />
                    ) : (
                      <ChevronDown
                        className="h-4 w-4 shrink-0 text-[#A5A3C7]"
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  {isOpen && (
                    <div
                      id={panelId}
                      className="border-t border-violet-200/12 bg-[#080B1C]/85 px-4 py-4 text-sm sm:px-5 sm:py-5"
                    >
                      <dl className="grid min-w-0 gap-4 sm:grid-cols-3 sm:gap-5">
                        <div className="min-w-0">
                          <dt className="text-xs font-semibold text-violet-300">
                            Exact Supporting Quote
                          </dt>
                          <dd className="mt-1.5 break-words font-mono text-xs leading-relaxed text-white">
                            "{item.supportingText}"
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs font-semibold text-violet-300">
                            Why It Is Suspicious
                          </dt>
                          <dd className="mt-1.5 break-words text-sm leading-relaxed text-slate-300">
                            {item.whySuspicious}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-xs font-semibold text-violet-300">
                            Potential Impact
                          </dt>
                          <dd className="mt-1.5 break-words text-sm leading-relaxed text-slate-300">
                            {item.potentialImpact}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 3 — URL Intelligence */}
      <section
        aria-labelledby="section-3-heading"
        className="scroll-mt-24 rounded-3xl border border-slate-700/55 bg-[#0D1122]/94 p-4 shadow-[0_20px_50px_-24px_rgba(2,4,18,0.85)] backdrop-blur-xl sm:scroll-mt-28 sm:p-8"
      >
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
            <Globe className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-400">
              Section 3 · Link Structure, Reputation &amp; SSRF-Protected Inspection
            </p>
            <h2
              id="section-3-heading"
              className="mt-0.5 font-display text-xl font-bold text-white"
            >
              URL Intelligence
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Extracted URLs are displayed as non-clickable text for safety. HTTPS or an unavailable
              check never means a link is safe.
            </p>
          </div>
        </div>

        {result.urlIntelligence.length === 0 ? (
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-slate-800 bg-[#070B16] p-5 text-sm text-slate-400">
            <Globe className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <span>No URLs detected in this message.</span>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            {result.urlIntelligence.map((urlItem) => {
              const threatPalette = getUrlThreatPalette(urlItem.threatClassification);
              const ThreatIcon = threatPalette.Icon;
              const isRetrying = Boolean(retryingUrlIds[urlItem.id]);
              const retryError = urlRetryErrors[urlItem.id];
              const isUnavailable =
                urlItem.verificationState === 'unavailable' ||
                urlItem.verificationState === 'not_configured';

              return (
                <div
                  key={urlItem.id}
                  className="overflow-hidden rounded-2xl border border-slate-700/65 bg-[#090D1A]"
                >
                  {/* URL Classification Header Strip */}
                  <div
                    className={`flex flex-col gap-3 border-b ${threatPalette.bannerBorder} ${threatPalette.bannerBg} px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5`}
                  >
                    <div className="min-w-0">
                      <div
                        className={`flex flex-wrap items-center gap-2 text-sm font-bold ${threatPalette.text}`}
                      >
                        <ThreatIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{urlItem.threatClassification}</span>
                        <span className="font-normal text-[#A5A3C7]">
                          ·{' '}
                          {urlItem.verificationState === 'verified'
                            ? `Verified${urlItem.reputationProvider ? ` via ${urlItem.reputationProvider}` : ''}`
                            : urlItem.verificationState === 'blocked_ssrf'
                              ? 'Blocked (SSRF Guard)'
                              : 'Unverified'}
                        </span>
                      </div>
                      <p className="mt-1.5 break-all font-mono text-xs font-medium text-white sm:text-sm">
                        {urlItem.displayUrl}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCopyUrl(urlItem)}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-violet-200/20 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0"
                      >
                        {copiedUrlId === urlItem.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                            <span>Copy URL</span>
                          </>
                        )}
                      </button>

                      {urlItem.retryable && (
                        <button
                          type="button"
                          disabled={isRetrying}
                          onClick={() => void onRetryUrl(urlItem)}
                          className="btn-cyber-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D946EF] whitespace-nowrap shrink-0"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${isRetrying ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                          />
                          <span>{isRetrying ? 'Checking...' : 'Retry URL Check'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-5">
                    {isUnavailable && (
                      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-slate-400/25 bg-slate-400/10 px-4 py-3 text-xs font-medium text-slate-200">
                        <ShieldQuestion
                          className="mt-0.5 h-4 w-4 shrink-0 text-slate-300"
                          aria-hidden="true"
                        />
                        <span>
                          URL verification currently unavailable. This link has not been verified.
                        </span>
                      </div>
                    )}

                    {urlItem.verificationState === 'blocked_ssrf' && (
                      <div className="mb-4 rounded-xl border border-rose-500/35 bg-rose-500/15 px-4 py-3 text-xs font-medium text-rose-200">
                        {urlItem.statusMessage}
                      </div>
                    )}

                    {retryError && (
                      <div className="mb-4 text-xs font-medium text-rose-300">{retryError}</div>
                    )}

                    <dl className="grid min-w-0 gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                      <div className="min-w-0">
                        <dt className="text-xs font-medium text-[#A5A3C7]">Domain</dt>
                        <dd className="mt-1 break-all font-mono text-sm font-medium text-white">
                          {urlItem.domain}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs font-medium text-[#A5A3C7]">URL Structure</dt>
                        <dd className="mt-1 break-words text-slate-200">{urlItem.structureSummary}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs font-medium text-[#A5A3C7]">Shortened Link</dt>
                        <dd className="mt-1 break-words text-slate-200">
                          {urlItem.isShortened
                            ? `Yes · ${urlItem.shortenerProvider ?? urlItem.domain}`
                            : 'No'}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs font-medium text-[#A5A3C7]">HTTPS Availability</dt>
                        <dd className="mt-1 break-words text-slate-200">
                          {urlItem.httpsAvailable
                            ? 'HTTPS present (encryption only — does not prove legitimacy)'
                            : 'No HTTPS (unencrypted HTTP)'}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs font-medium text-[#A5A3C7]">
                          Reputation Result{urlItem.fromCache ? ' · Cached' : ''}
                        </dt>
                        <dd className="mt-1 break-words text-slate-200">{urlItem.reputationResult}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs font-medium text-[#A5A3C7]">
                          Verified Redirect Destination
                        </dt>
                        <dd className="mt-1 break-all font-mono text-xs text-slate-200">
                          {urlItem.redirectDestination
                            ? urlItem.redirectDestination
                            : urlItem.redirectStatus === 'not_applicable'
                              ? 'Not a shortened link'
                              : urlItem.redirectStatus === 'blocked_ssrf'
                                ? 'Blocked by server SSRF protection'
                                : 'Unverified (destination not followed)'}
                        </dd>
                      </div>
                      <div className="min-w-0 sm:col-span-2 lg:col-span-3">
                        <dt className="text-xs font-medium text-[#A5A3C7]">
                          Brand Impersonation Signal
                        </dt>
                        <dd className="mt-1 break-words text-slate-200">
                          {urlItem.brandImpersonationSignal ??
                            'No domain/path brand mismatch flagged.'}
                        </dd>
                      </div>
                      {urlItem.localSignals && urlItem.localSignals.length > 0 && (
                        <div className="min-w-0 border-t border-violet-200/10 pt-3 sm:col-span-2 lg:col-span-3">
                          <dt className="text-xs font-medium text-[#A5A3C7]">
                            Local URL Intelligence Signals (Zero-API Structural Checks)
                          </dt>
                          <dd className="mt-1 break-words text-xs leading-relaxed text-slate-300">
                            {urlItem.localSignals.join(' · ')}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 4 — Combined Investigation Verdict */}
      <section
        aria-labelledby="section-4-heading"
        className="scroll-mt-24 rounded-3xl border border-slate-700/55 bg-[#0D1122]/94 p-4 shadow-[0_20px_50px_-24px_rgba(2,4,18,0.85)] backdrop-blur-xl sm:scroll-mt-28 sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
              <Scale className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-slate-400">
                Section 4 · Deduplicated Multi-Signal Reconciliation
              </p>
              <h2
                id="section-4-heading"
                className="mt-0.5 font-display text-xl font-bold text-white"
              >
                Combined Investigation Verdict
              </h2>
            </div>
          </div>

          <div
            className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold tabular-nums ${riskPalette.verdictBadge}`}
          >
            <RiskIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {result.combinedVerdict.classification} · {result.combinedVerdict.riskScore} / 100
            </span>
          </div>
        </div>

        {/* Clean 5-Metric Signal Breakdown Grid */}
        <div className="mt-6 grid grid-cols-2 divide-y divide-slate-800/90 overflow-hidden rounded-2xl border border-slate-700/65 bg-[#070B16] sm:grid-cols-5 sm:divide-x sm:divide-y-0">
          <div className="p-4">
            <p className="text-xs text-[#A5A3C7]">Deterministic Rules</p>
            <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {result.combinedVerdict.signalBreakdown.deterministicIndicators}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#A5A3C7]">Scam DNA Tactics</p>
            <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {result.combinedVerdict.signalBreakdown.scamDnaTechniques}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#A5A3C7]">URL Signals</p>
            <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {result.combinedVerdict.signalBreakdown.urlSignals}
            </p>
          </div>
          <div className="p-4">
            <p className="text-xs text-[#A5A3C7]">Sender Signals</p>
            <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {result.combinedVerdict.signalBreakdown.senderSignals}
            </p>
          </div>
          <div className="col-span-2 bg-violet-500/10 p-4 sm:col-span-1">
            <p className="text-xs text-violet-200">Unique Scored</p>
            <p className="mt-1 font-mono text-xl font-bold text-violet-300 tabular-nums">
              {result.combinedVerdict.signalBreakdown.deduplicatedTriggers}
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="font-display text-sm font-bold text-white">
              Evidence Supporting This Verdict
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-200">
              {result.combinedVerdict.keyReasons.map((reason, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span
                    className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${riskPalette.indicatorDot}`}
                    aria-hidden="true"
                  />
                  <span className="leading-relaxed">{reason}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#070B16] p-5">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
              <Info className="h-4 w-4 text-slate-400" aria-hidden="true" />
              <span>Verification Limitations &amp; Uncertainty</span>
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-400">
              {result.combinedVerdict.verificationLimitations.map((limitation, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500"
                    aria-hidden="true"
                  />
                  <span className="leading-relaxed">{limitation}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* SECTION 5 — Recommended Safety Actions */}
      <section
        aria-labelledby="section-5-heading"
        className="scroll-mt-24 rounded-3xl border border-slate-700/55 bg-[#0D1122]/94 p-4 shadow-[0_20px_50px_-24px_rgba(2,4,18,0.85)] backdrop-blur-xl sm:scroll-mt-28 sm:p-8"
      >
        <div className="flex min-w-0 items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/15 text-emerald-300">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-400">
              Section 5 · Context-Specific Next Steps &amp; Indian Reporting Channels
            </p>
            <h2
              id="section-5-heading"
              className="mt-0.5 font-display text-xl font-bold text-white"
            >
              Recommended Safety Actions
            </h2>
          </div>
        </div>

        <ol className="mt-6 grid gap-4 md:grid-cols-2">
          {result.safetyActions.map((action, idx) => (
            <li
              key={idx}
              className="flex items-start gap-3.5 rounded-2xl border border-slate-800 bg-[#090D1A] p-4"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-violet-400/35 bg-violet-500/20 font-mono text-xs font-bold text-violet-200 tabular-nums">
                {idx + 1}
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-sm font-bold text-white">{action.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-300">{action.detail}</p>
              </div>
            </li>
          ))}
        </ol>

        {/* Authoritative Indian Cyber Reporting Band */}
        <div className="mt-6 overflow-hidden rounded-2xl border border-violet-300/20 bg-gradient-to-br from-[#16113A] via-[#100D2A] to-[#080B1C] p-5 text-white sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <PhoneCall className="mt-0.5 h-5 w-5 shrink-0 text-violet-300" aria-hidden="true" />
              <div>
                <p className="font-display text-sm font-bold text-white">
                  Official Indian Cybercrime Reporting Channels
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#A5A3C7]">
                  National Cyber Crime Helpline:{' '}
                  <strong className="font-mono text-white">1930</strong> · Online Portal:{' '}
                  <a
                    href="https://cybercrime.gov.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-violet-300 underline underline-offset-2 hover:text-white"
                  >
                    <span>cybercrime.gov.in</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>{' '}
                  · Fraud SMS Reporting:{' '}
                  <a
                    href="https://sancharsaathi.gov.in"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-violet-300 underline underline-offset-2 hover:text-white"
                  >
                    <span>sancharsaathi.gov.in (Chakshu)</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </p>
              </div>
            </div>
          </div>
          <p className="mt-4 border-t border-violet-200/12 pt-3 text-xs leading-relaxed text-[#A5A3C7]/85">
            {result.disclaimer}
          </p>
        </div>
      </section>
    </motion.div>
  );
}
