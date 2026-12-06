import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ClipboardPaste,
  Clock,
  Inbox,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import {
  MAX_MESSAGE_LENGTH,
  type AnalysisResponse,
  type RiskLevel,
} from '../../shared/types.ts';
import { isNativeAndroidMode } from '../lib/apiClient.ts';
import type { ToastTone } from './ToastContainer.tsx';

export interface SessionHistoryEntry {
  id: string;
  sender: string;
  message: string;
  riskLevel: RiskLevel;
  riskScore: number;
  analyzedAt: string;
  source: AnalysisResponse['source'];
  urlCount: number;
  scamDnaCount: number;
  analysis: AnalysisResponse;
}

interface MyMessagesViewProps {
  sessionHistory: SessionHistoryEntry[];
  onLoadMessageIntoAnalyzer: (sender: string, message: string) => void;
  onInspectHistoryEntry: (entry: SessionHistoryEntry) => void;
  onClearSessionHistory: () => void;
  onGoToAnalyzer: () => void;
  onNotify?: (title: string, description?: string, tone?: ToastTone) => void;
}

type RiskFilter = 'All' | RiskLevel;

const RISK_FILTERS: RiskFilter[] = ['All', 'High Risk', 'Medium Risk', 'Low Risk'];

function formatSessionTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getRiskIndicator(level: RiskLevel): {
  text: string;
  surface: string;
  border: string;
  Icon: typeof ShieldAlert;
} {
  if (level === 'High Risk') {
    return {
      text: 'text-rose-300',
      surface: 'bg-rose-500/15',
      border: 'border-rose-500/35',
      Icon: ShieldAlert,
    };
  }
  if (level === 'Medium Risk') {
    return {
      text: 'text-amber-300',
      surface: 'bg-amber-400/15',
      border: 'border-amber-400/35',
      Icon: AlertTriangle,
    };
  }
  return {
    text: 'text-emerald-300',
    surface: 'bg-emerald-500/15',
    border: 'border-emerald-400/35',
    Icon: ShieldCheck,
  };
}

export function MyMessagesView({
  sessionHistory,
  onLoadMessageIntoAnalyzer,
  onInspectHistoryEntry,
  onClearSessionHistory,
  onGoToAnalyzer,
  onNotify,
}: MyMessagesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('All');

  const [manualSender, setManualSender] = useState('');
  const [manualText, setManualText] = useState('');
  const [clipboardFeedback, setClipboardFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const nativeMode = isNativeAndroidMode();

  const filterCounts = useMemo(() => {
    const counts: Record<RiskFilter, number> = {
      All: sessionHistory.length,
      'High Risk': 0,
      'Medium Risk': 0,
      'Low Risk': 0,
    };
    for (const item of sessionHistory) {
      counts[item.riskLevel] += 1;
    }
    return counts;
  }, [sessionHistory]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessionHistory.filter((entry) => {
      if (riskFilter !== 'All' && entry.riskLevel !== riskFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.sender.toLowerCase().includes(q) ||
        entry.message.toLowerCase().includes(q) ||
        entry.riskLevel.toLowerCase().includes(q) ||
        entry.analysis.scamDna.some((dna) => dna.technique.toLowerCase().includes(q))
      );
    });
  }, [sessionHistory, riskFilter, searchQuery]);

  const handleReadClipboard = async () => {
    setClipboardFeedback(null);
    setErrorMsg(null);

    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      setClipboardFeedback(
        'Your browser does not support automatic clipboard reading. Paste the message directly into the text box below instead.',
      );
      return;
    }

    try {
      const copied = await navigator.clipboard.readText();
      if (!copied.trim()) {
        setClipboardFeedback(
          'No text was found on your clipboard. Copy a suspicious SMS first, then try again or paste below.',
        );
        return;
      }
      setManualText(copied.slice(0, MAX_MESSAGE_LENGTH));
      setClipboardFeedback(
        'Clipboard text loaded below. Review it to remove any active OTPs or passwords, then open it in SMS Analyzer.',
      );
      onNotify?.('Clipboard message loaded', 'Review before sending to SMS Analyzer.', 'info');
    } catch {
      setClipboardFeedback(
        'Clipboard permission was denied by the browser. Use the manual paste field below (Ctrl+V / Cmd+V or long-press Paste) as a safe fallback.',
      );
    }
  };

  const handleOpenInAnalyzer = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = manualText.trim();
    if (!cleaned) {
      setErrorMsg('Paste or type a message first before loading it into the SMS Analyzer.');
      return;
    }
    setErrorMsg(null);
    onLoadMessageIntoAnalyzer(manualSender.trim(), cleaned.slice(0, MAX_MESSAGE_LENGTH));
  };

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      {/* Page Header */}
      <section className="glass-panel relative overflow-hidden rounded-3xl px-4 py-6 sm:px-8 sm:py-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 h-60 w-60 rounded-full bg-[#8B5CF6]/20 blur-3xl"
        />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-violet-300">
              Session Inspection Log &amp; Privacy-First Intake
            </p>
            <h1 className="mt-1.5 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              My Messages
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#A5A3C7] sm:text-base">
              Review messages checked during this browser session or import a new suspicious SMS via
              the secure web clipboard route.
            </p>
          </div>

          {sessionHistory.length > 0 && (
            <button
              type="button"
              onClick={onClearSessionHistory}
              className="inline-flex min-h-[40px] items-center gap-2 self-start rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-200 transition-colors hover:bg-rose-500/20 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300 whitespace-nowrap shrink-0 sm:self-auto"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Session History</span>
            </button>
          )}
        </div>
      </section>

      {/* Ephemeral Session History Section */}
      <section
        aria-labelledby="session-history-heading"
        className="glass-panel rounded-3xl p-4 sm:p-8"
      >
        <div className="flex flex-col gap-4 border-b border-violet-200/12 pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h2
              id="session-history-heading"
              className="font-display text-lg font-bold text-white"
            >
              Checked Messages (Current Tab Only)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#A5A3C7]">
              Held strictly in temporary browser memory for this session — never written to a
              database or persistent storage, and cleared automatically when you refresh.
            </p>
          </div>

          {/* Interactive Risk Category Segmented Filter */}
          <div
            role="group"
            aria-label="Filter messages by risk level"
            className="flex w-full flex-wrap items-center gap-1 rounded-xl border border-violet-200/14 bg-[#080B1C]/80 p-1 lg:w-auto"
          >
            {RISK_FILTERS.map((filter) => {
              const active = riskFilter === filter;
              return (
                <button
                  key={filter}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRiskFilter(filter)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-violet-500/25 text-white ring-1 ring-violet-400/40'
                      : 'text-[#A5A3C7] hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  <span>{filter}</span>
                  <span className="font-mono text-[11px] text-violet-300/80 tabular-nums">
                    {filterCounts[filter]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Search Input */}
        <div className="mt-5">
          <label htmlFor="history-search-input" className="sr-only">
            Search checked messages by sender, text, or scam tactic
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#A5A3C7]"
              aria-hidden="true"
            />
            <input
              id="history-search-input"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by sender ID, message text, or detected Scam DNA tactic..."
              className="block w-full rounded-xl border border-violet-300/20 bg-[#080B1C]/85 py-2.5 pr-4 pl-10 text-sm text-white transition-colors placeholder:text-[#A5A3C7]/60 focus:border-[#A855F7] focus:bg-[#0B0E24] focus:outline-none focus:ring-3 focus:ring-[#8B5CF6]/25"
            />
          </div>
        </div>

        {/* History List or Empty States */}
        {sessionHistory.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-violet-300/20 bg-[#0B0920]/60 px-6 py-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
              <Inbox className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-base font-bold text-white">
              No messages inspected in this session yet
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-[#A5A3C7]">
              Run a live SMS analysis or select one of the four Indian demo presets to see your
              session investigation cards appear here.
            </p>
            <button
              type="button"
              onClick={onGoToAnalyzer}
              className="btn-cyber-primary mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0"
            >
              <span>Go to SMS Analyzer</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : filteredHistory.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-violet-200/12 bg-[#0B0920]/60 px-6 py-8 text-center text-sm text-[#A5A3C7]">
            No checked messages match your current search or risk filter.
          </div>
        ) : (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {filteredHistory.map((entry) => {
              const risk = getRiskIndicator(entry.riskLevel);
              const RiskIcon = risk.Icon;
              const sourceText =
                entry.source === 'preset_local'
                  ? 'Local Preset'
                  : entry.source === 'local_fallback'
                    ? 'Local Fallback'
                    : 'Live Hybrid';

              return (
                <article
                  key={entry.id}
                  className="flex min-w-0 flex-col justify-between rounded-2xl border border-violet-200/14 bg-[#0B0920]/80 p-4 transition-all duration-150 hover:border-violet-300/35 hover:bg-[#130F34]/90 sm:p-5"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-start justify-between gap-2.5 sm:flex-nowrap sm:gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-mono text-sm font-semibold text-white">
                          {entry.sender || 'No sender provided'}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[#A5A3C7]">
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span className="tabular-nums">{formatSessionTime(entry.analyzedAt)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{sourceText}</span>
                        </div>
                      </div>

                      <div
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border ${risk.border} ${risk.surface} px-2.5 py-1 text-xs font-bold tabular-nums ${risk.text}`}
                      >
                        <RiskIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {entry.riskLevel} · {entry.riskScore}
                        </span>
                      </div>
                    </div>

                    <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-300">
                      {entry.message}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-violet-200/10 pt-3.5">
                    <span className="text-xs text-[#A5A3C7] tabular-nums">
                      {entry.scamDnaCount} Scam DNA · {entry.urlCount}{' '}
                      {entry.urlCount === 1 ? 'URL' : 'URLs'}
                    </span>

                    <button
                      type="button"
                      onClick={() => onInspectHistoryEntry(entry)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300 transition-colors hover:text-[#D946EF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap"
                    >
                      <span>Open Full Report</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Native Android Mode OR Browser Privacy + Clipboard Import Route */}
      {nativeMode ? (
        <section className="glass-panel rounded-3xl p-6 sm:p-8">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
              <Smartphone className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Android Native Inbox Layer Ready
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#A5A3C7]">
                In Android native mode, this view displays only locally read, on-device masked inbox
                entries provided by the native Android layer after explicit user permission. Raw
                inboxes are never uploaded.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <div className="grid min-w-0 gap-6 lg:grid-cols-12">
          {/* Browser Sandbox Explanation */}
          <section className="glass-panel min-w-0 rounded-3xl p-4 sm:p-7 lg:col-span-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-white">
              Why Browsers Cannot Read Your SMS Inbox
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Web browsers run inside an operating-system sandbox and intentionally block websites
              from reading your device SMS database. Campus Shield never requests SMS inbox
              permissions on the web and never simulates fake inbox access.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#A5A3C7]">
              To inspect a message from your phone or desktop messaging app, copy one suspicious
              SMS and import it via the clipboard route on the right. Only the single message you
              explicitly submit is analyzed.
            </p>
          </section>

          {/* Clipboard Import Route */}
          <section
            aria-labelledby="clipboard-route-heading"
            className="glass-panel min-w-0 rounded-3xl p-4 sm:p-7 lg:col-span-7"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2
                  id="clipboard-route-heading"
                  className="font-display text-lg font-bold text-white"
                >
                  Clipboard Import Route
                </h2>
                <p className="mt-0.5 text-sm text-[#A5A3C7]">
                  Import a copied message, review it for sensitive codes, then open it in the
                  analyzer.
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleReadClipboard()}
                className="btn-cyber-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0"
              >
                <ClipboardPaste className="h-4 w-4" aria-hidden="true" />
                <span>Paste from Clipboard</span>
              </button>
            </div>

            {clipboardFeedback && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-violet-300/20 bg-violet-500/10 px-4 py-3 text-xs leading-relaxed text-violet-100"
              >
                {clipboardFeedback}
              </div>
            )}

            <form onSubmit={handleOpenInAnalyzer} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="clipboard-sender"
                  className="text-sm font-semibold text-white"
                >
                  Sender ID or Phone Number{' '}
                  <span className="font-normal text-[#A5A3C7]">(optional)</span>
                </label>
                <input
                  id="clipboard-sender"
                  type="text"
                  maxLength={64}
                  value={manualSender}
                  onChange={(e) => setManualSender(e.target.value)}
                  placeholder="e.g. +91 9820411920 or VM-EDUINF-P"
                  className="mt-1.5 block w-full rounded-xl border border-violet-300/20 bg-[#080B1C]/85 px-3.5 py-2.5 font-mono text-sm text-white placeholder:font-sans placeholder:text-[#A5A3C7]/60 focus:border-[#A855F7] focus:bg-[#0B0E24] focus:outline-none focus:ring-3 focus:ring-[#8B5CF6]/25"
                />
              </div>

              <div>
                <label
                  htmlFor="clipboard-fallback-text"
                  className="text-sm font-semibold text-white"
                >
                  Pasted Message Preview{' '}
                  <span className="font-normal text-[#A5A3C7]">(manual paste fallback)</span>
                </label>
                <textarea
                  id="clipboard-fallback-text"
                  rows={4}
                  maxLength={MAX_MESSAGE_LENGTH}
                  value={manualText}
                  onChange={(e) => {
                    setManualText(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Click 'Paste from Clipboard' above, or paste directly here using Ctrl+V / long-press Paste..."
                  className="mt-1.5 block w-full rounded-xl border border-violet-300/20 bg-[#080B1C]/85 px-3.5 py-3 text-sm leading-relaxed text-white placeholder:text-[#A5A3C7]/60 focus:border-[#A855F7] focus:bg-[#0B0E24] focus:outline-none focus:ring-3 focus:ring-[#8B5CF6]/25"
                />
                <p className="mt-1.5 text-xs text-[#A5A3C7]">
                  Remove real passwords, active OTPs, or account numbers before submitting.
                </p>
              </div>

              {errorMsg && (
                <p role="alert" className="text-sm font-medium text-rose-300">
                  {errorMsg}
                </p>
              )}

              <div className="pt-1">
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-violet-400/40 bg-violet-500/18 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0"
                >
                  <span>Load into SMS Analyzer</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
