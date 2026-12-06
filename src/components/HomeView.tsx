import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ChevronUp,
  Dna,
  FileSearch,
  Globe,
  GraduationCap,
  Landmark,
  Lock,
  PhoneCall,
  QrCode,
  Scale,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  Sparkles,
} from 'lucide-react';
import type { AppView, LocalPreset, RiskLevel } from '../../shared/types.ts';
import { LOCAL_PRESETS } from '../data/presets.ts';
import { splitMessageIntoSegments } from '../lib/apiClient.ts';
import { scrollElementBelowStickyHeader } from '../lib/scroll.ts';

interface HomeViewProps {
  onNavigate: (view: AppView) => void;
  onOpenPresetInAnalyzer: (preset: LocalPreset) => void;
  onOpenQrModal: () => void;
}

const FLOATING_PARTICLES = [
  { top: '12%', left: '14%', size: 'h-1.5 w-1.5', delay: '0s', cls: 'bg-violet-200/80' },
  { top: '20%', left: '84%', size: 'h-1 w-1', delay: '1.1s', cls: 'bg-fuchsia-200/85' },
  { top: '34%', left: '9%', size: 'h-1 w-1', delay: '2.3s', cls: 'bg-purple-200/70' },
  { top: '16%', left: '66%', size: 'h-1.5 w-1.5', delay: '0.6s', cls: 'bg-white/80' },
  { top: '44%', left: '91%', size: 'h-1.5 w-1.5', delay: '1.8s', cls: 'bg-fuchsia-300/75' },
  { top: '62%', left: '16%', size: 'h-1 w-1', delay: '2.9s', cls: 'bg-violet-200/70' },
  { top: '28%', left: '26%', size: 'h-1 w-1', delay: '0.9s', cls: 'bg-white/75' },
  { top: '52%', left: '78%', size: 'h-1 w-1', delay: '3.4s', cls: 'bg-purple-200/80' },
  { top: '24%', left: '42%', size: 'h-1 w-1', delay: '1.5s', cls: 'bg-violet-100/85' },
  { top: '72%', left: '84%', size: 'h-1 w-1', delay: '2.1s', cls: 'bg-fuchsia-200/75' },
  { top: '68%', left: '28%', size: 'h-1.5 w-1.5', delay: '3.8s', cls: 'bg-violet-200/65' },
  { top: '38%', left: '72%', size: 'h-1 w-1', delay: '0.4s', cls: 'bg-white/70' },
];

const HERO_FACTS = [
  {
    value: '5 Sections',
    label: 'Structured Threat Report',
    detail: 'Risk score, Scam DNA, URLs, Verdict & Actions',
  },
  {
    value: '11 Tactics',
    label: 'Scam DNA Taxonomy',
    detail: 'Anchored strictly to verbatim message quotes',
  },
  {
    value: '0 Stored',
    label: 'Transient Privacy Model',
    detail: 'No database retention of submitted SMS texts',
  },
];

const PRESET_ICONS: Record<string, typeof Landmark> = {
  'bank-kyc-scam': Landmark,
  'fake-internship-offer': Briefcase,
  'fake-campus-fee-alert': GraduationCap,
  'legitimate-bank-otp': ShieldCheck,
};

function getRiskVisuals(level: RiskLevel) {
  if (level === 'High Risk') {
    return {
      badge: 'border-rose-500/35 bg-rose-500/15 text-rose-300',
      text: 'text-rose-400',
      stroke: '#F43F5E',
      track: 'rgba(244, 63, 94, 0.2)',
      mark: 'bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/30',
      Icon: ShieldAlert,
    };
  }
  if (level === 'Medium Risk') {
    return {
      badge: 'border-amber-400/35 bg-amber-400/15 text-amber-300',
      text: 'text-amber-300',
      stroke: '#F59E0B',
      track: 'rgba(245, 158, 11, 0.2)',
      mark: 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/30',
      Icon: AlertTriangle,
    };
  }
  return {
    badge: 'border-emerald-400/35 bg-emerald-400/15 text-emerald-300',
    text: 'text-emerald-400',
    stroke: '#10B981',
    track: 'rgba(16, 185, 129, 0.2)',
    mark: 'bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/30',
    Icon: ShieldCheck,
  };
}

interface FeatureItem {
  number: string;
  eyebrow: string;
  title: string;
  description: string;
  bullets: string[];
  Icon: typeof FileSearch;
  accentGradient: string;
  visualType: 'sms' | 'dna' | 'url' | 'verdict' | 'actions';
}

const SECURITY_FEATURES: FeatureItem[] = [
  {
    number: '01',
    eyebrow: 'Hybrid Text & TRAI Sender Telemetry',
    title: 'AI-Powered SMS Analysis',
    description:
      'Combines deterministic Indian TRAI DLT header checks (-S, -T, -P, -G) and personal 10-digit number mismatch rules with structured Gemini analysis to explain exactly why a message is risky.',
    bullets: [
      'Highlights exact suspicious phrases directly inside the submitted message preview.',
      'Flags 10-digit personal mobile numbers impersonating banks, universities, or government bodies.',
      'Transparently falls back to local deterministic analysis if AI services are temporarily unavailable.',
    ],
    Icon: FileSearch,
    accentGradient: 'from-[#8B5CF6] to-[#A855F7]',
    visualType: 'sms',
  },
  {
    number: '02',
    eyebrow: 'Evidence-First Manipulation Breakdown',
    title: 'Scam DNA Detection',
    description:
      'Deconstructs psychological pressure tactics across 11 campus and financial fraud categories. Every detected tactic must cite an exact verbatim substring from the message—eliminating guesswork.',
    bullets: [
      'Detects KYC suspension threats, fake internship fees, exam hall-ticket holds, and false urgency.',
      'Displays exact supporting quote, why the phrasing is suspicious, and potential impact.',
      'Expandable investigation rows keep complex multi-tactic messages easy to scan.',
    ],
    Icon: Dna,
    accentGradient: 'from-[#A855F7] to-[#D946EF]',
    visualType: 'dna',
  },
  {
    number: '03',
    eyebrow: 'SSRF-Hardened Link Inspection',
    title: 'URL Verification and Intelligence',
    description:
      'Extracts embedded links safely as non-clickable text and runs server-side structural inspection, URL shortener detection, brand lookalike analysis, and Google Safe Browsing reputation checks.',
    bullets: [
      'Never renders extracted links as clickable hyperlinks to protect users from accidental taps.',
      'Clearly distinguishes Verified, Suspicious, Malicious, and Unverified states—never faking safety.',
      'Includes per-URL plain-text copy and independent Retry URL Check actions.',
    ],
    Icon: Globe,
    accentGradient: 'from-[#7C3AED] to-[#8B5CF6]',
    visualType: 'url',
  },
  {
    number: '04',
    eyebrow: 'Deduplicated Multi-Signal Reconciliation',
    title: 'Combined Investigation Verdict',
    description:
      'Reconciles deterministic text indicators, Scam DNA tactics, URL intelligence, and sender telemetry into one explainable classification while openly listing verification limitations.',
    bullets: [
      'Deduplicates overlapping triggers so a single suspicious phrase does not double-count risk.',
      'Displays a five-metric signal breakdown alongside concise evidence bullets.',
      'Explicitly notes heuristic boundaries—never claiming guaranteed fraud certainty.',
    ],
    Icon: Scale,
    accentGradient: 'from-[#9333EA] to-[#D946EF]',
    visualType: 'verdict',
  },
  {
    number: '05',
    eyebrow: 'Actionable Guidance & Official Channels',
    title: 'Recommended Safety Actions',
    description:
      'Translates technical findings into immediate, context-specific steps tailored for students and Indian banking users, paired with official national cybercrime reporting pathways.',
    bullets: [
      'Prioritized immediate containment, out-of-band verification, and institutional escalation steps.',
      'Direct references to National Cyber Crime Helpline 1930, cybercrime.gov.in, and Sanchar Saathi Chakshu.',
      'Privacy-first design reminding users never to submit active OTPs, passwords, or UPI PINs.',
    ],
    Icon: ShieldCheck,
    accentGradient: 'from-[#8B5CF6] to-[#10B981]',
    visualType: 'actions',
  },
];

function FeatureSchematic({ type }: { type: FeatureItem['visualType'] }) {
  if (type === 'sms') {
    return (
      <div className="min-w-0 space-y-3 font-mono text-xs">
        <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-violet-300/15 bg-[#0A0820]/80 px-3 py-2.5">
          <span className="text-[#A5A3C7]">Sender Header</span>
          <span className="break-all font-semibold text-rose-300">+91 9820411920 · Personal 10-Digit</span>
        </div>
        <div className="break-words rounded-xl border border-violet-300/15 bg-[#0A0820]/90 p-3.5 font-sans text-xs leading-relaxed text-slate-200 sm:p-4">
          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-semibold text-rose-200 ring-1 ring-rose-400/30">
            URGENT
          </span>
          : Your SBI YONO account{' '}
          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-semibold text-rose-200 ring-1 ring-rose-400/30">
            will be suspended today
          </span>{' '}
          due to incomplete PAN KYC. Update via{' '}
          <span className="break-all rounded bg-amber-400/20 px-1.5 py-0.5 font-semibold text-amber-200 ring-1 ring-amber-400/30">
            http://bit.ly/sbi-kyc99
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div className="min-w-0 rounded-xl border border-violet-300/12 bg-white/[0.03] px-3 py-2.5">
            <p className="font-sans text-[11px] text-[#A5A3C7]">TRAI Match</p>
            <p className="mt-0.5 font-semibold text-rose-300">Mismatch Flagged</p>
          </div>
          <div className="min-w-0 rounded-xl border border-violet-300/12 bg-white/[0.03] px-3 py-2.5">
            <p className="font-sans text-[11px] text-[#A5A3C7]">Highlighted Phrases</p>
            <p className="mt-0.5 font-semibold text-violet-200">6 Exact Spans</p>
          </div>
        </div>
      </div>
    );
  }

  if (type === 'dna') {
    const sampleTactics = [
      { name: 'Brand Impersonation', quote: 'Your SBI YONO account', tone: 'text-rose-300' },
      { name: 'KYC Suspension Threat', quote: 'will be suspended today', tone: 'text-rose-300' },
      { name: 'False Urgency', quote: 'Update immediately', tone: 'text-amber-300' },
    ];
    return (
      <div className="space-y-2.5">
        {sampleTactics.map((tactic, idx) => (
          <div
            key={tactic.name}
            className="rounded-xl border border-violet-300/14 bg-[#0A0820]/85 px-4 py-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-semibold text-violet-400">
                  0{idx + 1}
                </span>
                <span className="font-display text-xs font-bold text-white">{tactic.name}</span>
              </div>
              <span className={`text-[11px] font-semibold ${tactic.tone}`}>Detected</span>
            </div>
            <p className="mt-1.5 font-mono text-[11px] text-[#A5A3C7]">
              Evidence: <span className="text-violet-200">"{tactic.quote}"</span>
            </p>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'url') {
    return (
      <div className="min-w-0 space-y-3">
        <div className="min-w-0 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-3 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Suspicious · Shortener Host</span>
            </span>
            <span className="font-mono text-[11px] text-amber-200/80">Non-clickable</span>
          </div>
          <p className="mt-1.5 break-all font-mono text-xs text-white">http://bit.ly/sbi-kyc99</p>
        </div>
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="min-w-0 rounded-xl border border-violet-300/14 bg-[#0A0820]/85 p-3">
            <p className="text-[11px] text-[#A5A3C7]">Transport</p>
            <p className="mt-0.5 font-semibold text-rose-300">Unencrypted HTTP</p>
          </div>
          <div className="min-w-0 rounded-xl border border-violet-300/14 bg-[#0A0820]/85 p-3">
            <p className="text-[11px] text-[#A5A3C7]">SSRF Guard</p>
            <p className="mt-0.5 font-semibold text-emerald-300">Private IPs Blocked</p>
          </div>
          <div className="col-span-2 min-w-0 rounded-xl border border-slate-400/20 bg-slate-400/10 p-3">
            <div className="flex items-center gap-2 text-[11px] text-slate-200">
              <ShieldQuestion className="h-3.5 w-3.5 shrink-0 text-slate-300" aria-hidden="true" />
              <span>Unverified links are always shown in neutral slate—never falsely green.</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (type === 'verdict') {
    const metrics = [
      { label: 'Rules', val: '4' },
      { label: 'DNA', val: '4' },
      { label: 'URL', val: '2' },
      { label: 'Sender', val: '1' },
      { label: 'Unique', val: '5', highlight: true },
    ];
    return (
      <div className="min-w-0 space-y-3">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {metrics.map((m) => (
            <div
              key={m.label}
              className={`min-w-0 rounded-xl border px-2 py-2.5 text-center ${
                m.highlight
                  ? 'col-span-2 border-violet-400/40 bg-violet-500/20 sm:col-span-1'
                  : 'border-violet-300/14 bg-[#0A0820]/85'
              }`}
            >
              <p className="truncate text-[10px] text-[#A5A3C7]">{m.label}</p>
              <p
                className={`mt-1 font-mono text-base font-bold tabular-nums ${
                  m.highlight ? 'text-violet-200' : 'text-white'
                }`}
              >
                {m.val}
              </p>
            </div>
          ))}
        </div>
        <div className="min-w-0 rounded-xl border border-violet-300/14 bg-[#0A0820]/85 p-3.5 text-xs sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-white">Reconciled Verdict</span>
            <span className="rounded-md border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-300">
              High Risk · 94/100
            </span>
          </div>
          <p className="mt-2 leading-relaxed text-[#A5A3C7]">
            Overlapping text and link triggers are deduplicated and paired with explicit scope
            limitations.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-2.5">
      <div className="flex items-start gap-3 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.07] p-3.5">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
        <div className="min-w-0 text-xs">
          <p className="font-semibold text-white">Verify out-of-band on official apps</p>
          <p className="mt-0.5 text-[#A5A3C7]">
            Open banking or campus ERP portals directly—never from an SMS link.
          </p>
        </div>
      </div>
      <div className="flex items-start gap-3 rounded-xl border border-violet-300/18 bg-[#0A0820]/90 p-3.5">
        <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" aria-hidden="true" />
        <div className="min-w-0 text-xs">
          <p className="font-semibold text-white">National Cyber Crime Helpline · 1930</p>
          <p className="mt-0.5 break-all font-mono text-[11px] text-violet-300">
            cybercrime.gov.in · sancharsaathi.gov.in
          </p>
        </div>
      </div>
    </div>
  );
}

export function HomeView({
  onNavigate,
  onOpenPresetInAnalyzer,
  onOpenQrModal,
}: HomeViewProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(LOCAL_PRESETS[0].id);
  const [demoPickerOpen, setDemoPickerOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const selectedPreset =
    LOCAL_PRESETS.find((preset) => preset.id === selectedPresetId) ?? LOCAL_PRESETS[0];
  const preview = selectedPreset.analysis;
  const riskVisuals = getRiskVisuals(preview.riskLevel);
  const RiskIcon = riskVisuals.Icon;
  const segments = splitMessageIntoSegments(preview.message, preview.highlightedPhrases);
  const primaryUrl = preview.urlIntelligence[0] ?? null;

  // Compact gauge geometry for the floating dashboard preview
  const clampedScore = Math.max(0, Math.min(100, Math.round(preview.riskScore)));
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clampedScore / 100) * circumference;

  const scrollToFeatures = () => {
    const el = document.getElementById('security-features');
    if (!el) return;
    scrollElementBelowStickyHeader(el, {
      extraGapPx: 16,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  return (
    <div className="min-w-0 space-y-14 pb-8 sm:space-y-24">
      {/* HERO SECTION */}
      <section aria-label="Hero" className="relative isolate pt-6 sm:pt-14">
        {/* ATMOSPHERIC DIFFUSED PURPLE LIGHT ARC (Pure layered CSS radial/linear gradients, zero border/stroke) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 z-0 h-[540px] w-[min(1260px,138vw)] -translate-x-1/2 overflow-visible sm:-top-28 sm:h-[620px]"
        >
          {/* Layer 1: Broad upper royal-purple ambient atmosphere breathing smoothly */}
          <div className="animate-arc-bulb-glow absolute -top-20 left-1/2 h-[360px] w-[82%] max-w-[960px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(168,85,247,0.48)_0%,rgba(124,58,237,0.32)_36%,rgba(76,29,149,0.14)_64%,transparent_82%)] blur-3xl" />

          {/* Layer 2: Soft centered lavender-violet crest glow (brightest at apex, fading smoothly) */}
          <div className="animate-arc-bulb-core absolute top-[62px] left-1/2 h-[155px] w-[52%] max-w-[580px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(233,213,255,0.42)_0%,rgba(192,132,252,0.36)_30%,rgba(139,92,246,0.2)_58%,transparent_82%)] blur-3xl sm:top-[70px]" />

          {/* Layer 3: Curved atmospheric light gradient arc masked horizontally & vertically for seamless fade */}
          <div className="hero-arc-fade-x absolute inset-0 overflow-hidden">
            <div className="hero-arc-fade-y absolute inset-0">
              {/* Soft deep-navy interior cushion preserving crisp contrast behind hero text */}
              <div className="hero-arc-interior" />

              {/* Layered diffused violet/purple/lavender curved gradient light bands (no stroke/border) */}
              <div className="hero-arc-band animate-arc-bulb-core" />
            </div>
          </div>

          {/* Layer 4: Twinkling subtle micro-stars in the cosmic dark space */}
          <div className="absolute inset-0">
            {FLOATING_PARTICLES.map((particle, idx) => (
              <span
                key={idx}
                style={{
                  top: particle.top,
                  left: particle.left,
                  animationDelay: particle.delay,
                }}
                className={`animate-star-twinkle absolute rounded-full shadow-[0_0_8px_rgba(233,213,255,0.85)] ${particle.size} ${particle.cls}`}
              />
            ))}
          </div>
        </div>

        {/* Centered Hero Content framed cleanly underneath the glowing purple eclipse arc */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 mx-auto flex max-w-4xl flex-col items-center pt-16 text-center sm:pt-20"
        >
          {/* Glowing violet announcement pill sitting just beneath the eclipse crest */}
          <div className="inline-flex items-center gap-2 rounded-full border border-violet-200/35 bg-[#1B1242]/75 px-4 py-1.5 text-xs font-medium text-violet-100 shadow-[0_0_28px_-2px_rgba(168,85,247,0.75)] backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#E879F9]" aria-hidden="true" />
            <span>AI-Powered SMS Threat Detection</span>
          </div>

          {/* Main headline */}
          <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-white sm:text-6xl lg:text-[66px] lg:leading-[1.06]">
            <span className="bg-gradient-to-b from-white via-[#FAF5FF] to-[#D8B4FE] bg-clip-text text-transparent drop-shadow-[0_4px_28px_rgba(168,85,247,0.35)]">
              Think Before You Click.
            </span>
          </h1>

          {/* Supporting copy */}
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#C7C2E4] sm:text-lg">
            Detect suspicious messages, investigate malicious URLs and understand digital threats
            with AI-powered SMS security.
          </p>

          {/* Primary & Secondary CTA Buttons */}
          <div className="mt-8 flex w-full flex-col items-stretch justify-center gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
            <button
              type="button"
              onClick={() => onNavigate('analyzer')}
              className="btn-cyber-primary inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-7 py-3 text-sm font-semibold text-white whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F0ABFC]"
            >
              <span>Analyze a Message</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={scrollToFeatures}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-violet-200/25 bg-[#130E2E]/75 px-7 py-3 text-sm font-semibold text-white backdrop-blur-md transition-all hover:border-violet-200/50 hover:bg-[#1E1647]/85 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7]"
            >
              <span>Explore Security Features</span>
            </button>
          </div>
        </motion.div>

        {/* FLOATING PRODUCT DASHBOARD PREVIEW (Directly below CTA with animated white-purple top-edge horizon flare) */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
          className="relative isolate z-10 mt-14 sm:mt-16"
        >
          {/* Reference-Matched Animated Top-Edge Horizon Flare hugging the dashboard top border */}
          <div
            aria-hidden="true"
            className="animate-horizon-bloom pointer-events-none absolute -top-20 left-1/2 z-0 h-52 w-[88%] max-w-4xl rounded-full bg-[radial-gradient(ellipse_at_center,rgba(233,213,255,0.68)_0%,rgba(168,85,247,0.52)_28%,rgba(124,58,237,0.22)_56%,transparent_78%)] blur-3xl"
          />
          {/* Tight incandescent white-violet crest gliding smoothly across the dashboard top border */}
          <div
            aria-hidden="true"
            className="animate-edge-sweep pointer-events-none absolute -top-4 left-1/2 z-0 h-14 w-[58%] max-w-xl rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.92)_0%,rgba(216,180,254,0.72)_32%,rgba(168,85,247,0.34)_64%,transparent_84%)] blur-lg"
          />
          {/* Subtle outer glowing glass rim framing the dashboard */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 rounded-3xl border border-violet-300/18 bg-gradient-to-b from-violet-400/14 via-transparent to-transparent sm:-inset-2 sm:rounded-[30px]"
          />

          <div className="relative z-10 w-full min-w-0 overflow-hidden rounded-3xl border border-violet-300/30 bg-[#0A081E]/95 shadow-[0_32px_90px_-24px_rgba(0,0,0,0.95),0_-8px_60px_-18px_rgba(168,85,247,0.65)] backdrop-blur-2xl">
            {/* Animated luminous white-violet hairline light beam on top edge of dashboard */}
            <div aria-hidden="true" className="relative h-[1.5px] w-full overflow-hidden bg-violet-300/15">
              <div className="animate-edge-sweep absolute top-0 left-1/2 h-full w-[55%] bg-gradient-to-r from-transparent via-white to-transparent" />
            </div>

            {/* Subtle internal bottom-right purple ambient glow echoing the reference dashboard card */}
            <div
              aria-hidden="true"
              className="animate-ambient-glow pointer-events-none absolute -right-12 -bottom-20 z-0 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(168,85,247,0.34)_0%,rgba(124,58,237,0.14)_45%,transparent_72%)] blur-3xl"
            />

            {/* Dashboard Window Top Bar */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-2.5 border-b border-violet-200/12 bg-[#120E30]/75 px-4 py-3 sm:gap-3 sm:px-6 sm:py-3.5">
              <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                <div className="hidden items-center gap-1.5 sm:flex" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-300/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                </div>
                <span className="hidden h-4 w-px bg-violet-200/15 sm:block" aria-hidden="true" />
                <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                  <Lock className="h-3.5 w-3.5 shrink-0 text-violet-300" aria-hidden="true" />
                  <span className="truncate font-mono text-[11px] text-violet-100 sm:text-xs">
                    Campus Shield&copy; · Interactive Product Preview
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <span className="hidden text-[11px] text-[#A5A3C7] md:inline">
                  Deterministic Local Sample · Zero API Calls
                </span>
                <button
                  type="button"
                  onClick={() => onOpenPresetInAnalyzer(selectedPreset)}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-violet-400/35 bg-violet-500/20 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-500/30 whitespace-nowrap sm:px-3.5"
                >
                  <span>Open Full Report</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Collapsible Interactive Demo Examples Drawer (^ Expand / Retract) */}
            <div className="relative z-10 border-b border-violet-200/10 bg-[#0E0B27]/75">
              <button
                type="button"
                aria-expanded={demoPickerOpen}
                aria-controls="home-demo-examples-panel"
                onClick={() => setDemoPickerOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#A855F7] sm:px-6"
              >
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                  <span className="font-semibold text-white">Interactive Demo Examples</span>
                  <span className="hidden text-violet-300/40 sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-[#A5A3C7]">
                    Viewing <strong className="text-violet-200">{selectedPreset.label}</strong>
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      selectedPreset.shortTag === 'Low Risk'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {selectedPreset.shortTag}
                  </span>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-violet-300/22 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-violet-100">
                  <span>{demoPickerOpen ? 'Retract' : 'Expand'}</span>
                  <ChevronUp
                    className={`h-3.5 w-3.5 text-violet-300 transition-transform duration-200 ${
                      demoPickerOpen ? 'rotate-0' : 'rotate-180'
                    }`}
                    aria-hidden="true"
                  />
                </span>
              </button>

              {demoPickerOpen && (
                <div
                  id="home-demo-examples-panel"
                  className="border-t border-violet-200/10 px-4 py-3 sm:px-6"
                >
                  <div
                    role="tablist"
                    aria-label="Preview real Indian SMS scenarios"
                    className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4"
                  >
                    {LOCAL_PRESETS.map((preset) => {
                      const isActive = preset.id === selectedPreset.id;
                      const PresetIcon = PRESET_ICONS[preset.id] ?? ShieldCheck;
                      const isLow = preset.shortTag === 'Low Risk';
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setSelectedPresetId(preset.id)}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left transition-all ${
                            isActive
                              ? 'border-violet-400/50 bg-violet-500/18 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                              : 'border-violet-200/10 bg-white/[0.02] text-[#A5A3C7] hover:border-violet-300/25 hover:bg-white/[0.05] hover:text-white'
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <PresetIcon
                              className={`h-4 w-4 shrink-0 ${
                                isActive ? 'text-violet-300' : 'text-[#A5A3C7]'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="truncate text-xs font-semibold">{preset.label}</span>
                          </span>
                          <span
                            className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              isLow
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {preset.shortTag}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Dashboard Main Workspace Grid */}
            <div className="relative z-10 grid min-w-0 gap-4 p-4 lg:grid-cols-12 sm:p-6">
              {/* Left 7 cols: SMS Input Panel + Scam DNA + URL Intelligence */}
              <div className="min-w-0 space-y-4 lg:col-span-7">
                {/* 1. SMS Input Panel */}
                <div className="min-w-0 rounded-2xl border border-slate-700/60 bg-[#0D1122]/95 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                      <FileSearch className="h-3.5 w-3.5 shrink-0 text-[#A855F7]" aria-hidden="true" />
                      <span>SMS Input &amp; Highlighted Phrases</span>
                    </span>
                    <span className="break-all font-mono text-[11px] text-slate-400">
                      Sender: <strong className="text-white">{preview.sender}</strong> ·{' '}
                      {preview.senderAnalysis.headerType}
                    </span>
                  </div>

                  <div className="mt-3 rounded-xl border border-slate-800 bg-[#070B16] p-3.5 font-mono text-xs leading-relaxed text-slate-100 break-words">
                    {segments.map((seg, idx) =>
                      seg.highlighted ? (
                        <mark
                          key={idx}
                          className={`break-words rounded px-1 py-0.5 font-semibold ${riskVisuals.mark}`}
                        >
                          {seg.text}
                        </mark>
                      ) : (
                        <span key={idx}>{seg.text}</span>
                      ),
                    )}
                  </div>
                </div>

                {/* 2. Scam DNA & 3. URL Intelligence side-by-side */}
                <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                  {/* Scam DNA Classification */}
                  <div className="min-w-0 rounded-2xl border border-slate-700/60 bg-[#0D1122]/95 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                        <Dna className="h-3.5 w-3.5 shrink-0 text-[#D946EF]" aria-hidden="true" />
                        <span>Scam DNA</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums">
                        {preview.scamDna.length} detected
                      </span>
                    </div>

                    {preview.scamDna.length === 0 ? (
                      <p className="mt-3 text-xs leading-relaxed text-emerald-300/90">
                        No manipulation tactics supported by this message text.
                      </p>
                    ) : (
                      <ul className="mt-3 min-w-0 space-y-2">
                        {preview.scamDna.slice(0, 3).map((item) => (
                          <li
                            key={item.technique}
                            className="min-w-0 rounded-xl border border-slate-800 bg-[#070B16] px-3 py-2"
                          >
                            <p className="break-words text-xs font-semibold text-white">
                              {item.technique}
                            </p>
                            <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                              "{item.supportingText}"
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* URL Intelligence */}
                  <div className="min-w-0 rounded-2xl border border-slate-700/60 bg-[#0D1122]/95 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                        <Globe className="h-3.5 w-3.5 shrink-0 text-[#8B5CF6]" aria-hidden="true" />
                        <span>URL Intelligence</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-slate-400">
                        {preview.urlIntelligence.length} link
                        {preview.urlIntelligence.length === 1 ? '' : 's'}
                      </span>
                    </div>

                    {!primaryUrl ? (
                      <p className="mt-3 text-xs leading-relaxed text-slate-400">
                        No URLs detected in this message.
                      </p>
                    ) : (
                      <div className="mt-3 min-w-0 space-y-2.5">
                        <div className="min-w-0 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2">
                          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-semibold text-amber-200">
                            <span>{primaryUrl.threatClassification}</span>
                            <span className="text-slate-300">Unverified (Preset)</span>
                          </div>
                          <p className="mt-1 break-all font-mono text-[11px] text-white">
                            {primaryUrl.displayUrl}
                          </p>
                        </div>
                        <p className="break-words text-[11px] leading-relaxed text-slate-400">
                          {primaryUrl.structureSummary}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right 5 cols: Risk Score + Combined Verdict + Recommended Safety Actions */}
              <div className="flex min-w-0 flex-col gap-4 lg:col-span-5">
                {/* 4. Risk Score Visualization */}
                <div className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-slate-700/65 bg-[#0F1426] p-4 sm:gap-4 sm:p-5">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-400">Combined Verdict</p>
                    <div
                      className={`mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-bold ${riskVisuals.badge}`}
                    >
                      <RiskIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{preview.combinedVerdict.classification}</span>
                    </div>
                    <p className="mt-2 font-mono text-[11px] text-slate-400 tabular-nums">
                      {preview.combinedVerdict.signalBreakdown.deduplicatedTriggers} deduplicated
                      triggers
                    </p>
                  </div>

                  {/* Radial Gauge */}
                  <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                    <svg viewBox="0 0 80 80" className="h-20 w-20 -rotate-90" aria-hidden="true">
                      <circle
                        cx="40"
                        cy="40"
                        r={radius}
                        fill="none"
                        stroke={riskVisuals.track}
                        strokeWidth="6.5"
                      />
                      <circle
                        cx="40"
                        cy="40"
                        r={radius}
                        fill="none"
                        stroke={riskVisuals.stroke}
                        strokeWidth="6.5"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        strokeDashoffset={dashOffset}
                        className="transition-[stroke-dashoffset] duration-500 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span
                        className={`font-mono text-xl font-bold leading-none tabular-nums ${riskVisuals.text}`}
                      >
                        {clampedScore}
                      </span>
                      <span className="mt-0.5 font-mono text-[10px] text-slate-400">/100</span>
                    </div>
                  </div>
                </div>

                {/* 5. Investigation Verdict Reasons */}
                <div className="min-w-0 rounded-2xl border border-slate-700/60 bg-[#0D1122]/95 p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                    <Scale className="h-3.5 w-3.5 shrink-0 text-[#A855F7]" aria-hidden="true" />
                    <span>Key Verdict Signals</span>
                  </div>
                  <ul className="mt-2.5 space-y-2 text-xs text-slate-300">
                    {preview.combinedVerdict.keyReasons.slice(0, 2).map((reason, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 break-words leading-relaxed">{reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* 6. Recommended Safety Actions */}
                <div className="mt-auto min-w-0 rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.07] p-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Recommended Safety Action</span>
                  </div>
                  <p className="mt-2 break-words text-xs font-semibold text-white">
                    {preview.safetyActions[0]?.title}
                  </p>
                  <p className="mt-1 break-words text-[11px] leading-relaxed text-slate-300">
                    {preview.safetyActions[0]?.detail}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Three structured glass architecture fact cards sitting cleanly below the dashboard preview (mirrors reference trust strip placement) */}
        <motion.div
          initial={prefersReducedMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 mx-auto mt-10 grid w-full max-w-3xl gap-4 sm:grid-cols-3"
        >
          {HERO_FACTS.map((fact) => (
            <div
              key={fact.label}
              className="glass-panel rounded-2xl px-5 py-5 text-center transition-transform duration-200 hover:-translate-y-0.5 hover:border-violet-300/35"
            >
              <p className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl tabular-nums">
                {fact.value}
              </p>
              <p className="mt-1 text-xs font-semibold text-violet-200">{fact.label}</p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#A5A3C7]">{fact.detail}</p>
            </div>
          ))}
        </motion.div>
      </section>

      {/* FIVE ALTERNATING FEATURE SECTIONS */}
      <section id="security-features" aria-labelledby="features-heading" className="scroll-mt-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold tracking-wider text-violet-300 uppercase">
            Defense-in-Depth Architecture
          </p>
          <h2
            id="features-heading"
            className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
          >
            Five Layers of Explainable SMS Threat Intelligence
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#A5A3C7] sm:text-base">
            Every investigation combines deterministic Indian telecom heuristics, structured AI
            classification, and SSRF-protected URL intelligence—with zero opaque black boxes.
          </p>
        </div>

        <div className="mt-10 space-y-6 sm:mt-14 sm:space-y-12">
          {SECURITY_FEATURES.map((feature, index) => {
            const FeatureIcon = feature.Icon;
            const isReversed = index % 2 === 1;

            return (
              <motion.div
                key={feature.number}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="relative overflow-hidden rounded-3xl border border-slate-700/55 bg-[#0D1122]/92 p-4 shadow-[0_20px_50px_-24px_rgba(2,4,18,0.85)] backdrop-blur-xl sm:p-8 lg:p-10"
              >
                {/* Reference-inspired animated diagonal purple-white corner light beam */}
                <div
                  aria-hidden="true"
                  className="animate-card-beam pointer-events-none absolute -top-24 -right-2 h-72 w-24 rounded-full bg-[linear-gradient(180deg,rgba(255,255,255,0.48)_0%,rgba(216,180,254,0.44)_28%,rgba(139,92,246,0.22)_62%,transparent_100%)] blur-xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-20 h-64 w-64 rounded-full bg-[#8B5CF6]/14 blur-3xl"
                />

                <div className="relative grid min-w-0 items-center gap-5 sm:gap-8 lg:grid-cols-12 lg:gap-10">
                  {/* Narrative Column */}
                  <div className={`min-w-0 lg:col-span-6 ${isReversed ? 'lg:order-2' : 'lg:order-1'}`}>
                    <div className="flex items-center gap-3">
                      <span
                        className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${feature.accentGradient} text-white shadow-[0_0_20px_-4px_rgba(168,85,247,0.75)]`}
                      >
                        <FeatureIcon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-semibold text-violet-300">
                          {feature.number} · {feature.eyebrow}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-3.5 font-display text-xl font-bold tracking-tight text-white sm:mt-4 sm:text-3xl">
                      {feature.title}
                    </h3>

                    <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:mt-3 sm:text-base">
                      {feature.description}
                    </p>

                    <ul className="mt-4 space-y-2 text-sm text-slate-200 sm:mt-5 sm:space-y-2.5">
                      {feature.bullets.map((bullet, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <span
                            className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D946EF]"
                            aria-hidden="true"
                          />
                          <span className="min-w-0 leading-relaxed text-slate-200/95">{bullet}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Neutral-Slate Visual Schematic Column (collapsed cleanly on very narrow phones to reduce scroll fatigue, shown on sm:+) */}
                  <div className={`hidden min-w-0 sm:block lg:col-span-6 ${isReversed ? 'lg:order-1' : 'lg:order-2'}`}>
                    <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-700/60 bg-[#080C18]/95 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] sm:p-5">
                      <FeatureSchematic type={feature.visualType} />
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* BOTTOM CONVERSION BANNER */}
      <section aria-label="Get Started">
        <div className="relative overflow-hidden rounded-3xl border border-violet-300/22 bg-gradient-to-br from-[#191242] via-[#100D2A] to-[#0B0920] px-6 py-12 text-center shadow-[0_24px_70px_-24px_rgba(0,0,0,0.9)] sm:px-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(168,85,247,0.38)_0%,transparent_70%)] blur-3xl"
          />

          <div className="relative mx-auto max-w-2xl">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              Inspect a Suspicious Message in Seconds
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#A5A3C7] sm:text-base">
              Paste an SMS, WhatsApp forward, or test one of the built-in Indian banking and campus
              scenarios right inside your browser—or scan to open on your phone.
            </p>

            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <button
                type="button"
                onClick={() => onNavigate('analyzer')}
                className="btn-cyber-primary inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold text-white whitespace-nowrap"
              >
                <span>Open SMS Analyzer</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenQrModal}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-violet-200/20 bg-white/[0.04] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:border-violet-300/40 hover:bg-white/[0.09] whitespace-nowrap"
              >
                <QrCode className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <span>Scan on Phone</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('safety-guide')}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-violet-200/16 bg-transparent px-5 py-2.5 text-sm font-medium text-[#A5A3C7] transition-colors hover:border-violet-300/30 hover:text-white whitespace-nowrap"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Safety Guide</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
