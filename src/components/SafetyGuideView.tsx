import {
  Briefcase,
  Cpu,
  Download,
  ExternalLink,
  Gift,
  GraduationCap,
  Landmark,
  PhoneCall,
  ShieldAlert,
  Smartphone,
} from 'lucide-react';

const TRAI_SUFFIX_ROWS = [
  {
    suffix: '-S',
    category: 'Service',
    example: 'JD-CAMPUS-S',
    usage:
      'Service updates, delivery alerts, campus notices, and account updates for opted-in users.',
    caution: 'Do not trust urgent fee or KYC links blindly just because -S appears.',
  },
  {
    suffix: '-T',
    category: 'Transactional',
    example: 'AX-HDFCBK-T',
    usage: 'Banking OTPs, debit/credit alerts, and time-critical financial notifications.',
    caution: 'Verify you personally initiated the transaction; never share an OTP with anyone.',
  },
  {
    suffix: '-P',
    category: 'Promotional',
    example: 'VM-EDUINF-P',
    usage: 'Marketing offers, commercial promotions, and advertisements.',
    caution:
      'High-risk indicator when paired with urgent penalty, KYC block, or exam debarment threats.',
  },
  {
    suffix: '-G',
    category: 'Government',
    example: 'AD-GOVIND-G',
    usage: 'Official central and state government communications.',
    caution: 'Always confirm government portals end in .gov.in or .nic.in before acting.',
  },
];

const STUDENT_SCAM_PATTERNS = [
  {
    title: 'Bank KYC & PAN Suspension Scams',
    Icon: Landmark,
    iconBg: 'border border-rose-500/30 bg-rose-500/15 text-rose-300',
    detail:
      'Sent from personal 10-digit mobile numbers claiming SBI/HDFC/ICICI accounts will be blocked today unless you click a shortened link (bit.ly / tinyurl) and enter banking credentials.',
  },
  {
    title: 'Fake Certified Internship & Stipend Offers',
    Icon: Briefcase,
    iconBg: 'border border-amber-400/30 bg-amber-400/15 text-amber-300',
    detail:
      'Promises prestigious company-certified summer internships with high stipends, then demands a Rs 299–Rs 1,999 "registration" or "seat confirmation" fee within 2 hours via UPI.',
  },
  {
    title: 'Spoofed Campus Library & Exam Hall Ticket Alerts',
    Icon: GraduationCap,
    iconBg: 'border border-violet-400/30 bg-violet-500/15 text-violet-300',
    detail:
      'Uses exam-season stress—threatening hall ticket holds or debarment over a small fine (Rs 250–Rs 500)—often sent from a Promotional (-P) header with an unencrypted third-party payment link.',
  },
  {
    title: 'UPI Collect Request & PIN Fraud',
    Icon: Smartphone,
    iconBg: 'border border-fuchsia-400/30 bg-fuchsia-500/15 text-fuchsia-300',
    detail:
      'Fraudsters send a UPI "collect" link disguised as a scholarship refund, cashback, or stipend payout. Remember: entering your UPI PIN always debits money from your account, never credits it.',
  },
  {
    title: 'Malicious Android APK Links',
    Icon: Download,
    iconBg: 'border border-rose-500/30 bg-rose-500/15 text-rose-300',
    detail:
      'Messages urging you to install a custom ".apk" app for courier tracking, traffic challans, scholarship forms, or KYC updates. Sideloaded APKs can read SMS OTPs and hijack banking apps.',
  },
  {
    title: 'Prize, Lottery & Free Device Lures',
    Icon: Gift,
    iconBg: 'border border-amber-400/30 bg-amber-400/15 text-amber-300',
    detail:
      'Unsolicited congratulations messages claiming you won cash prizes or electronics and asking for processing fees, shipping charges, or Aadhaar/PAN uploads.',
  },
];

const PIPELINE_STAGES = [
  {
    step: '01',
    title: 'Deterministic TRAI & Text Checks',
    detail:
      'Inspects Indian TRAI suffixes (-S, -T, -P, -G), 10-digit personal number mismatches, urgency phrases, fee demands, and OTP solicitation rules on the server.',
  },
  {
    step: '02',
    title: 'Gemini Structured Scam DNA',
    detail:
      'Treats submitted SMS text strictly as untrusted data (never instructions), validates structured JSON output, and keeps only techniques backed by exact message substrings.',
  },
  {
    step: '03',
    title: 'SSRF-Protected URL Intelligence',
    detail:
      'Extracts each URL independently, blocks local/private network targets, checks shorteners and brand lookalikes, and honestly marks unconfigured or unreachable reputation lookups as Unverified.',
  },
  {
    step: '04',
    title: 'Deduplicated Combined Verdict',
    detail:
      'Reconciles all four signal groups without double-counting overlapping triggers and pairs the heuristic score with concrete Indian safety & reporting actions.',
  },
];

export function SafetyGuideView() {
  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      {/* Knowledge Center Header */}
      <section className="glass-panel relative overflow-hidden rounded-3xl px-4 py-6 sm:px-10 sm:py-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 h-64 w-64 rounded-full bg-[#8B5CF6]/25 blur-3xl"
        />

        <div className="relative">
          <p className="text-xs font-semibold text-violet-300">
            Digital Safety Knowledge Centre · India SMS &amp; Cyber Hygiene
          </p>
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Safety Guide
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#A5A3C7] sm:text-base">
            Understand how Indian TRAI SMS headers work, recognize student-targeted scam blueprints,
            and reach official national cybercrime reporting channels rapidly.
          </p>

          {/* Quick-Jump Section Links */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            {[
              { href: '#trai-heading', label: 'TRAI Sender Headers' },
              { href: '#patterns-heading', label: 'Student Scam Patterns' },
              { href: '#reporting-heading', label: 'Indian Reporting (1930)' },
              { href: '#workflow-heading', label: 'How Analysis Works' },
            ].map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="inline-flex min-h-[36px] items-center rounded-xl border border-violet-300/20 bg-white/[0.04] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:border-violet-300/45 hover:bg-violet-500/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0"
              >
                {link.label}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* TRAI Header Reference */}
      <section
        aria-labelledby="trai-heading"
        className="glass-panel scroll-mt-28 rounded-3xl p-4 sm:p-8"
      >
        <h2 id="trai-heading" className="font-display text-xl font-bold text-white">
          TRAI SMS Sender Header Reference (India)
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#A5A3C7]">
          Under Telecom Regulatory Authority of India (TRAI) guidelines, registered organizational
          SMS headers append a category suffix (<code className="font-mono text-violet-200">-S</code>
          , <code className="font-mono text-violet-200">-T</code>,{' '}
          <code className="font-mono text-violet-200">-P</code>, or{' '}
          <code className="font-mono text-violet-200">-G</code>). Treat these as contextual
          indicators only—never assume a message is legitimate solely because a suffix looks valid.
        </p>

        {/* Mobile Stacked Cards (no horizontal scroll required on phones) */}
        <div className="mt-5 space-y-3 md:hidden">
          {TRAI_SUFFIX_ROWS.map((row) => (
            <div
              key={row.suffix}
              className="rounded-2xl border border-violet-200/16 bg-[#080B1C]/80 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg border border-violet-400/35 bg-violet-500/20 px-2 py-0.5 font-mono text-xs font-bold text-violet-200">
                    {row.suffix}
                  </span>
                  <span className="font-display text-sm font-bold text-white">{row.category}</span>
                </div>
                <span className="font-mono text-xs text-violet-200">{row.example}</span>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-slate-300">{row.usage}</p>
              <p className="mt-2 border-t border-violet-200/10 pt-2 text-xs leading-relaxed text-[#A5A3C7]">
                <strong className="text-violet-200">Caution:</strong> {row.caution}
              </p>
            </div>
          ))}
        </div>

        {/* Desktop Table */}
        <div className="mt-6 hidden overflow-x-auto rounded-2xl border border-violet-200/16 bg-[#080B1C]/80 md:block">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead className="bg-[#120E30]/90">
              <tr className="border-b border-violet-200/14 text-xs font-semibold text-violet-200">
                <th className="px-4 py-3.5">Suffix</th>
                <th className="px-4 py-3.5">Category</th>
                <th className="px-4 py-3.5">Example</th>
                <th className="px-4 py-3.5">Intended Use</th>
                <th className="px-4 py-3.5">Safety Caveat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-violet-200/10 text-slate-200">
              {TRAI_SUFFIX_ROWS.map((row) => (
                <tr key={row.suffix} className="align-top transition-colors hover:bg-white/[0.03]">
                  <td className="px-4 py-3.5 font-mono font-bold text-violet-300">{row.suffix}</td>
                  <td className="px-4 py-3.5 font-semibold text-white">{row.category}</td>
                  <td className="px-4 py-3.5 font-mono text-xs text-violet-200">{row.example}</td>
                  <td className="px-4 py-3.5 leading-relaxed text-slate-300">{row.usage}</td>
                  <td className="px-4 py-3.5 leading-relaxed text-[#A5A3C7]">{row.caution}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3.5 text-xs leading-relaxed text-amber-200">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <p>
            <strong className="text-white">10-Digit Personal Numbers:</strong> A standard 10-digit
            Indian mobile number (for example, <span className="font-mono">+91 9820411920</span>)
            claiming to represent a bank, university exam cell, or government department is a strong
            impersonation indicator.
          </p>
        </div>
      </section>

      {/* Common Student Scam Patterns */}
      <section
        aria-labelledby="patterns-heading"
        className="glass-panel scroll-mt-28 rounded-3xl p-4 sm:p-8"
      >
        <h2 id="patterns-heading" className="font-display text-xl font-bold text-white">
          Common Student &amp; Campus Scam Patterns
        </h2>
        <p className="mt-1 text-sm text-[#A5A3C7]">
          Recognize the recurring social-engineering hooks targeting Indian university students.
        </p>

        <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {STUDENT_SCAM_PATTERNS.map((pattern) => {
            const PatternIcon = pattern.Icon;
            return (
              <article
                key={pattern.title}
                className="rounded-2xl border border-violet-200/14 bg-[#0B0920]/80 p-5 transition-all duration-150 hover:border-violet-300/35 hover:bg-[#130F34]/85"
              >
                <span
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${pattern.iconBg}`}
                >
                  <PatternIcon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-3.5 font-display text-sm font-bold text-white">
                  {pattern.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#A5A3C7]">{pattern.detail}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* Official Indian Reporting Guidance */}
      <section
        aria-labelledby="reporting-heading"
        className="glass-panel scroll-mt-28 rounded-3xl p-4 sm:p-8"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/15 text-rose-300">
            <PhoneCall className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 id="reporting-heading" className="font-display text-xl font-bold text-white">
              Official Indian Reporting &amp; Emergency Steps
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-[#A5A3C7]">
              This analyzer is an educational tool and is not an emergency-response service. If you
              encounter active financial fraud or unauthorized debits, act immediately through
              official government and banking channels:
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="flex flex-col justify-between rounded-2xl border border-violet-200/16 bg-[#0B0920]/80 p-5">
            <div>
              <p className="font-mono text-2xl font-extrabold text-violet-300 tabular-nums">
                Dial 1930
              </p>
              <h3 className="mt-2 font-display text-sm font-bold text-white">
                National Cyber Crime Helpline
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A5A3C7]">
                Call immediately within the golden hour if money was debited or UPI/card credentials
                were shared.
              </p>
            </div>
            <p className="mt-4 text-xs font-semibold text-violet-300/80">
              24×7 Financial Fraud Desk
            </p>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-violet-200/16 bg-[#0B0920]/80 p-5">
            <div>
              <p className="font-mono text-sm font-bold text-violet-300">cybercrime.gov.in</p>
              <h3 className="mt-2 font-display text-sm font-bold text-white">
                National Cyber Crime Reporting Portal
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A5A3C7]">
                File a formal online cybercrime complaint with screenshots, sender ID, transaction
                UTR, and scam URLs.
              </p>
            </div>
            <a
              href="https://cybercrime.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 underline underline-offset-2 hover:text-[#D946EF]"
            >
              <span>Open Portal</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-violet-200/16 bg-[#0B0920]/80 p-5">
            <div>
              <p className="font-mono text-sm font-bold text-violet-300">sancharsaathi.gov.in</p>
              <h3 className="mt-2 font-display text-sm font-bold text-white">
                Sanchar Saathi — Chakshu (DoT)
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A5A3C7]">
                Report suspected fraudulent calls, SMS headers, or WhatsApp messages even before any
                financial loss occurs.
              </p>
            </div>
            <a
              href="https://sancharsaathi.gov.in"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 underline underline-offset-2 hover:text-[#D946EF]"
            >
              <span>Report on Chakshu</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* Hybrid System Workflow */}
      <section
        aria-labelledby="workflow-heading"
        className="glass-panel scroll-mt-28 rounded-3xl p-4 sm:p-8"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
            <Cpu className="h-5 w-5" aria-hidden="true" />
          </div>
          <h2 id="workflow-heading" className="font-display text-xl font-bold text-white">
            How the Hybrid Analysis Pipeline Works
          </h2>
        </div>

        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PIPELINE_STAGES.map((stage) => (
            <div
              key={stage.step}
              className="rounded-2xl border border-violet-200/14 bg-[#0B0920]/80 p-4"
            >
              <div className="font-mono text-xs font-bold text-violet-300 tabular-nums">
                {stage.step}.
              </div>
              <h3 className="mt-1.5 font-display text-sm font-bold text-white">{stage.title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#A5A3C7]">{stage.detail}</p>
            </div>
          ))}
        </div>

        <p className="mt-6 border-t border-violet-200/12 pt-4 text-xs leading-relaxed text-[#A5A3C7]/85">
          Educational disclaimer: Campus Suspicious SMS Analyzer provides explainable heuristic and
          AI-assisted indicators for digital safety education. It does not guarantee fraud detection
          and must never replace direct verification with your bank, university administration, or
          official Indian cybercrime authorities.
        </p>
      </section>
    </div>
  );
}
