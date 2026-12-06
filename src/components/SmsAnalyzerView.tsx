import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  ChevronUp,
  ClipboardPaste,
  Eraser,
  Globe,
  GraduationCap,
  Landmark,
  Lock,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import {
  MAX_MESSAGE_LENGTH,
  MAX_SENDER_LENGTH,
  type AnalysisResponse,
  type AppView,
  type LocalPreset,
  type UrlIntelligenceItem,
} from '../../shared/types.ts';
import { LOCAL_PRESETS } from '../data/presets.ts';
import {
  analyzeSmsMessage,
  ClientApiError,
  reconcileAnalysisAfterUrlRetry,
  verifySingleUrlApi,
} from '../lib/apiClient.ts';
import { AnalysisReport } from './AnalysisReport.tsx';
import { scrollElementBelowStickyHeader } from '../lib/scroll.ts';
import type { ToastTone } from './ToastContainer.tsx';

interface SmsAnalyzerViewProps {
  sender: string;
  message: string;
  onSenderChange: (value: string) => void;
  onMessageChange: (value: string) => void;
  analysisResult: AnalysisResponse | null;
  onAnalysisResultChange: (result: AnalysisResponse | null) => void;
  onAnalysisRecorded?: (result: AnalysisResponse) => void;
  onNavigate?: (view: AppView) => void;
  onOpenQrModal?: () => void;
  onNotify?: (title: string, description?: string, tone?: ToastTone) => void;
  scrollToReportNonce?: number;
}

const PRESET_METADATA: Record<
  string,
  {
    description: string;
    Icon: typeof Landmark;
    iconSurface: string;
    riskBadgeClass: string;
  }
> = {
  'bank-kyc-scam': {
    description: 'Personal mobile number impersonating SBI YONO with an urgent HTTP shortener.',
    Icon: Landmark,
    iconSurface: 'border border-rose-500/30 bg-rose-500/15 text-rose-300',
    riskBadgeClass: 'border border-rose-500/30 bg-rose-500/12 text-rose-300',
  },
  'fake-internship-offer': {
    description: 'High-stipend internship lure demanding an upfront Rs 499 fee within 2 hours.',
    Icon: Briefcase,
    iconSurface: 'border border-rose-500/30 bg-rose-500/15 text-rose-300',
    riskBadgeClass: 'border border-rose-500/30 bg-rose-500/12 text-rose-300',
  },
  'fake-campus-fee-alert': {
    description: 'Promotional -P header threatening exam hall-ticket hold over a Rs 350 fine.',
    Icon: GraduationCap,
    iconSurface: 'border border-amber-400/30 bg-amber-400/15 text-amber-300',
    riskBadgeClass: 'border border-rose-500/30 bg-rose-500/12 text-rose-300',
  },
  'legitimate-bank-otp': {
    description: 'Synthetic transactional -T banking OTP with zero links and clear safety notice.',
    Icon: ShieldCheck,
    iconSurface: 'border border-emerald-400/30 bg-emerald-400/15 text-emerald-300',
    riskBadgeClass: 'border border-emerald-400/30 bg-emerald-400/12 text-emerald-300',
  },
};

export function SmsAnalyzerView({
  sender,
  message,
  onSenderChange,
  onMessageChange,
  analysisResult,
  onAnalysisResultChange,
  onAnalysisRecorded,
  onNavigate,
  onOpenQrModal,
  onNotify,
  scrollToReportNonce = 0,
}: SmsAnalyzerViewProps) {
  const [activePresetId, setActivePresetId] = useState<string | null>(null);
  const [demoExpanded, setDemoExpanded] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<ClientApiError | null>(null);
  const [clipboardNotice, setClipboardNotice] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [retryingUrlIds, setRetryingUrlIds] = useState<Record<string, boolean>>({});
  const [urlRetryErrors, setUrlRetryErrors] = useState<Record<string, string>>({});

  const activeAbortRef = useRef<AbortController | null>(null);
  const activeRequestIdRef = useRef(0);
  const workspaceRef = useRef<HTMLElement | null>(null);
  const messageTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const reportAnchorRef = useRef<HTMLDivElement | null>(null);

  const cancelInFlightAnalysis = () => {
    activeRequestIdRef.current += 1;
    if (activeAbortRef.current) {
      activeAbortRef.current.abort();
      activeAbortRef.current = null;
    }
    setIsAnalyzing(false);
  };

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      activeAbortRef.current?.abort();
    };
  }, []);

  const scrollToElement = (el: HTMLElement | null) => {
    scrollElementBelowStickyHeader(el, { extraGapPx: 16 });
  };

  useEffect(() => {
    if (!scrollToReportNonce || !analysisResult) return;
    const timer = window.setTimeout(() => {
      scrollElementBelowStickyHeader(reportAnchorRef.current, { extraGapPx: 16 });
    }, 260);
    return () => window.clearTimeout(timer);
  }, [scrollToReportNonce, analysisResult]);

  const handleSenderInput = (next: string) => {
    cancelInFlightAnalysis();
    setActivePresetId(null);
    setValidationError(null);
    setApiError(null);
    onSenderChange(next);
    if (analysisResult) {
      onAnalysisResultChange(null);
    }
  };

  const handleMessageInput = (next: string) => {
    cancelInFlightAnalysis();
    setActivePresetId(null);
    setValidationError(null);
    setApiError(null);
    onMessageChange(next);
    if (analysisResult) {
      onAnalysisResultChange(null);
    }
  };

  const handleSelectPreset = (preset: LocalPreset) => {
    // Strictly local deterministic preset load — zero network requests & cancels any pending live call
    cancelInFlightAnalysis();
    setValidationError(null);
    setApiError(null);
    setClipboardNotice(null);
    setUrlRetryErrors({});
    setActivePresetId(preset.id);
    onSenderChange(preset.sender);
    onMessageChange(preset.message);
    onAnalysisResultChange(preset.analysis);
    onAnalysisRecorded?.(preset.analysis);
    onNotify?.(
      `${preset.label} loaded`,
      'Displayed from local pre-cached data with zero external API calls.',
      'info',
    );
    setTimeout(() => scrollToElement(reportAnchorRef.current), 120);
  };

  const handleClear = () => {
    cancelInFlightAnalysis();
    setActivePresetId(null);
    setValidationError(null);
    setApiError(null);
    setClipboardNotice(null);
    setUrlRetryErrors({});
    onSenderChange('');
    onMessageChange('');
    onAnalysisResultChange(null);
  };

  const handlePasteClipboard = async () => {
    setClipboardNotice(null);
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      setClipboardNotice(
        'Direct clipboard read is not supported in this browser. Click inside the message box and press Ctrl+V (or long-press Paste on mobile).',
      );
      return;
    }

    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setClipboardNotice('Your clipboard is empty. Copy an SMS text first, then paste here.');
        return;
      }
      handleMessageInput(text.slice(0, MAX_MESSAGE_LENGTH));
      setClipboardNotice('Pasted from clipboard. Review the text before clicking Analyze Message.');
      onNotify?.(
        'Message pasted from clipboard',
        'Review and remove any real OTPs before analyzing.',
        'info',
      );
    } catch {
      setClipboardNotice(
        'Clipboard access was blocked by browser permissions. Click in the message field below and press Ctrl+V / Cmd+V to paste manually.',
      );
    }
  };

  const runLiveAnalysis = async () => {
    if (isAnalyzing) return;

    const trimmedMsg = message.trim();
    const trimmedSender = sender.trim();

    if (!trimmedMsg) {
      setValidationError('Please enter or paste an SMS or chat message to analyze.');
      messageTextareaRef.current?.focus();
      return;
    }
    if (trimmedMsg.length > MAX_MESSAGE_LENGTH) {
      setValidationError(`Message exceeds the maximum limit of ${MAX_MESSAGE_LENGTH} characters.`);
      return;
    }
    if (trimmedSender.length > MAX_SENDER_LENGTH) {
      setValidationError(`Sender ID exceeds the maximum limit of ${MAX_SENDER_LENGTH} characters.`);
      return;
    }

    const requestId = activeRequestIdRef.current + 1;
    activeRequestIdRef.current = requestId;
    const controller = new AbortController();
    activeAbortRef.current = controller;

    setValidationError(null);
    setApiError(null);
    setActivePresetId(null);
    setUrlRetryErrors({});
    onAnalysisResultChange(null);
    setIsAnalyzing(true);

    try {
      const result = await analyzeSmsMessage(
        {
          sender: trimmedSender,
          message: trimmedMsg,
          verifyUrls: true,
        },
        { signal: controller.signal },
      );
      if (activeRequestIdRef.current !== requestId) return;
      onAnalysisResultChange(result);
      onAnalysisRecorded?.(result);
      onNotify?.(
        `Investigation complete · ${result.riskLevel}`,
        result.source === 'local_fallback'
          ? 'Completed using local deterministic fallback while AI was unavailable.'
          : 'Five-section threat report is ready below.',
        result.source === 'local_fallback' ? 'warning' : 'success',
      );
      setTimeout(() => scrollToElement(reportAnchorRef.current), 140);
    } catch (err) {
      if (activeRequestIdRef.current !== requestId) return;
      if (err instanceof ClientApiError && err.code === 'CLIENT_ABORTED') return;

      if (err instanceof ClientApiError) {
        setApiError(err);
      } else {
        setApiError(
          new ClientApiError({
            code: 'UNKNOWN_ERROR',
            message: 'Unable to complete analysis right now. Please try again.',
            status: 500,
            correlationId: 'unknown',
            retryable: true,
          }),
        );
      }
    } finally {
      if (activeRequestIdRef.current === requestId) {
        activeAbortRef.current = null;
        setIsAnalyzing(false);
      }
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    void runLiveAnalysis();
  };

  const handleRetryUrl = async (urlItem: UrlIntelligenceItem) => {
    if (!analysisResult || retryingUrlIds[urlItem.id]) return;

    const snapshotAnalyzedAt = analysisResult.analyzedAt;
    const snapshotMessage = analysisResult.message;
    setRetryingUrlIds((prev) => ({ ...prev, [urlItem.id]: true }));
    setUrlRetryErrors((prev) => {
      const copy = { ...prev };
      delete copy[urlItem.id];
      return copy;
    });

    try {
      const updated = await verifySingleUrlApi(urlItem.originalUrl);
      if (
        analysisResult.analyzedAt === snapshotAnalyzedAt &&
        analysisResult.message === snapshotMessage
      ) {
        const reconciled = reconcileAnalysisAfterUrlRetry(analysisResult, {
          ...updated,
          id: urlItem.id,
        });
        onAnalysisResultChange(reconciled);
        onNotify?.(
          'URL check updated',
          `${updated.domain}: ${updated.threatClassification}`,
          updated.verificationState === 'verified' ? 'success' : 'warning',
        );
      }
    } catch (err) {
      const msg =
        err instanceof ClientApiError
          ? err.message
          : 'URL verification currently unavailable. This link has not been verified.';
      setUrlRetryErrors((prev) => ({ ...prev, [urlItem.id]: msg }));
    } finally {
      setRetryingUrlIds((prev) => ({ ...prev, [urlItem.id]: false }));
    }
  };

  const activePreset = LOCAL_PRESETS.find((p) => p.id === activePresetId) ?? null;

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      {/* Compact Workspace Header Bar (keeps input form visible above the fold) */}
      <section
        aria-label="SMS Analyzer Workspace Header"
        className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
      >
        <div className="min-w-0">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-300">
            <Sparkles className="h-3.5 w-3.5 text-[#D946EF]" aria-hidden="true" />
            <span>Live SMS &amp; URL Investigation Workspace</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            SMS Threat Analyzer
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#A5A3C7] sm:text-sm">
            Paste a suspicious SMS to inspect TRAI sender headers, Scam DNA tactics, and
            SSRF-protected URL intelligence — zero server message storage.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenQrModal && (
            <button
              type="button"
              onClick={onOpenQrModal}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-900/70 px-3.5 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:border-violet-400/45 hover:bg-slate-800/80 whitespace-nowrap"
            >
              <QrCode className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
              <span>Scan on Phone</span>
            </button>
          )}
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('safety-guide')}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-700/70 bg-slate-900/70 px-3.5 py-1.5 text-xs font-semibold text-slate-300 transition-colors hover:border-violet-400/45 hover:bg-slate-800/80 hover:text-white whitespace-nowrap"
            >
              <BookOpen className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
              <span>Safety Guide</span>
            </button>
          )}
        </div>
      </section>

      {/* Offline Banner */}
      {!isOnline && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-amber-400/35 bg-amber-400/10 px-5 py-4 text-sm text-amber-200"
        >
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <div>
            <p className="font-semibold text-white">You are currently offline</p>
            <p className="mt-0.5 text-amber-200/90">
              Custom live analysis and URL checks require an internet connection. The four local
              demo presets below continue to work offline with zero API calls.
            </p>
          </div>
        </div>
      )}

      {/* Compact Collapsible Interactive Demo Scenarios (^ Expand / Retract) */}
      <section
        aria-labelledby="presets-heading"
        className="overflow-hidden rounded-2xl border border-slate-700/55 bg-[#0D1122]/90 backdrop-blur-xl"
      >
        <button
          type="button"
          aria-expanded={demoExpanded}
          aria-controls="interactive-demo-scenarios-panel"
          onClick={() => setDemoExpanded((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#A855F7] sm:px-6"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="presets-heading" className="font-display text-sm font-bold text-white sm:text-base">
                Interactive Indian Demo Scenarios
              </h2>
              <span className="rounded-md border border-slate-700/70 bg-slate-800/80 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-300">
                {LOCAL_PRESETS.length} Examples · Zero API calls
              </span>
              {activePreset && !demoExpanded && (
                <span className="rounded-md border border-violet-400/30 bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-200">
                  Active: {activePreset.label}
                </span>
              )}
            </div>
          </div>

          <span className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-800/70 px-3 py-1 text-xs font-semibold text-slate-100">
            <span>{demoExpanded ? 'Retract' : 'Expand'}</span>
            <ChevronUp
              className={`h-4 w-4 text-violet-300 transition-transform duration-200 ${
                demoExpanded ? 'rotate-0' : 'rotate-180'
              }`}
              aria-hidden="true"
            />
          </span>
        </button>

        {demoExpanded && (
          <div
            id="interactive-demo-scenarios-panel"
            className="border-t border-violet-200/12 px-4 py-5 sm:px-8 sm:py-6"
          >
            <div
              role="group"
              aria-label="Demo SMS Presets"
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
            >
              {LOCAL_PRESETS.map((preset) => {
                const isSelected = activePresetId === preset.id;
                const meta = PRESET_METADATA[preset.id] ?? {
                  description: 'Inspect pre-cached threat report for this sample message.',
                  Icon: ShieldCheck,
                  iconSurface: 'border border-violet-300/20 bg-violet-500/15 text-violet-200',
                  riskBadgeClass: 'border border-violet-300/20 bg-violet-500/12 text-violet-200',
                };
                const PresetIcon = meta.Icon;

                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectPreset(preset)}
                    className={`group flex flex-col justify-between rounded-2xl border p-5 text-left transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] ${
                      isSelected
                        ? 'border-[#A855F7] bg-[#181340]/90 ring-2 ring-[#A855F7]/25 shadow-[0_14px_34px_-14px_rgba(168,85,247,0.55)]'
                        : 'border-violet-200/14 bg-[#0B0920]/80 hover:-translate-y-0.5 hover:border-violet-300/35 hover:bg-[#17133A]/90'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${meta.iconSurface}`}
                        >
                          <PresetIcon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span
                          className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${meta.riskBadgeClass}`}
                        >
                          {preset.shortTag}
                        </span>
                      </div>

                      <h3 className="mt-4 font-display text-base font-bold text-white group-hover:text-violet-200">
                        {preset.label}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#A5A3C7]">
                        {meta.description}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-violet-200/10 pt-3">
                      <span className="truncate font-mono text-xs text-[#A5A3C7]">
                        {preset.sender}
                      </span>
                      <span className="text-xs font-semibold text-violet-300 whitespace-nowrap group-hover:text-[#D946EF]">
                        {isSelected ? 'Selected' : 'Inspect'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {activePreset?.syntheticNote && (
              <p className="mt-4 text-xs text-[#A5A3C7]">{activePreset.syntheticNote}</p>
            )}
          </div>
        )}
      </section>

      {/* Main Investigation Workspace Form */}
      <section
        ref={workspaceRef}
        aria-label="SMS Message Investigation Workspace"
        className="scroll-mt-24 rounded-3xl border border-slate-700/55 bg-[#0D1122]/92 p-4 shadow-[0_20px_50px_-24px_rgba(2,4,18,0.85)] backdrop-blur-xl sm:scroll-mt-28 sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 pb-4">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-violet-300" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-white">
              SMS &amp; URL Investigation Form
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-400">
            Rate-limited · Server-side keys only
          </span>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="sms-sender-input" className="text-sm font-semibold text-white">
                Sender ID or Phone Number{' '}
                <span className="font-normal text-[#A5A3C7]">(optional)</span>
              </label>
              <span className="font-mono text-xs text-[#A5A3C7] tabular-nums">
                {sender.length} / {MAX_SENDER_LENGTH}
              </span>
            </div>
            <input
              id="sms-sender-input"
              name="sender"
              type="text"
              maxLength={MAX_SENDER_LENGTH}
              value={sender}
              onChange={(e) => handleSenderInput(e.target.value)}
              placeholder="e.g. +91 9820411920, VM-EDUINF-P, or AX-HDFCBK-T"
              className="mt-1.5 block w-full rounded-xl border border-slate-700/80 bg-[#070B16] px-4 py-2.5 font-mono text-sm text-white transition-colors placeholder:font-sans placeholder:text-slate-500 focus:border-[#A855F7] focus:bg-[#090E1C] focus:outline-none focus:ring-3 focus:ring-[#8B5CF6]/25"
            />
            <p className="mt-1 text-xs text-slate-400">
              Evaluates Indian TRAI category suffixes (-S, -T, -P, -G) and personal 10-digit
              impersonation mismatches.
            </p>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor="sms-message-input" className="text-sm font-semibold text-white">
                SMS or Chat Message Content
              </label>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {message.length} / {MAX_MESSAGE_LENGTH}
              </span>
            </div>
            <textarea
              ref={messageTextareaRef}
              id="sms-message-input"
              name="message"
              rows={4}
              maxLength={MAX_MESSAGE_LENGTH}
              value={message}
              onChange={(e) => handleMessageInput(e.target.value)}
              placeholder="Paste the suspicious SMS, WhatsApp, or Telegram message text here..."
              className="mt-1.5 block w-full rounded-xl border border-slate-700/80 bg-[#070B16] px-4 py-3 text-sm leading-relaxed text-white transition-colors placeholder:text-slate-500 focus:border-[#A855F7] focus:bg-[#090E1C] focus:outline-none focus:ring-3 focus:ring-[#8B5CF6]/25"
            />
            <div className="mt-2 flex items-start gap-2 text-xs text-slate-400">
              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <p>
                <strong className="text-slate-200">Privacy notice:</strong> Never submit real
                passwords, active OTPs, bank account numbers, or UPI PINs. Submitted messages are
                processed transiently and never stored in a database.
              </p>
            </div>
          </div>

          {clipboardNotice && (
            <div
              role="status"
              className="rounded-xl border border-violet-300/20 bg-violet-500/10 px-4 py-3 text-xs text-violet-100"
            >
              {clipboardNotice}
            </div>
          )}

          {validationError && (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/15 px-4 py-3 text-sm font-medium text-rose-200"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 border-t border-violet-200/12 pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <button
                type="submit"
                disabled={isAnalyzing}
                className="btn-cyber-primary inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D946EF] whitespace-nowrap shrink-0"
              >
                {isAnalyzing ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Analyzing Message...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" aria-hidden="true" />
                    <span>Analyze Message</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handlePasteClipboard}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-violet-200/20 bg-white/[0.04] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-violet-300/40 hover:bg-white/[0.09] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0"
              >
                <ClipboardPaste className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <span>Paste from Clipboard</span>
              </button>
            </div>

            <button
              type="button"
              disabled={isAnalyzing || (!sender && !message && !analysisResult)}
              onClick={handleClear}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-violet-200/16 bg-white/[0.03] px-4 py-2 text-sm font-medium text-[#A5A3C7] transition-colors hover:border-violet-300/35 hover:bg-white/[0.08] hover:text-white disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0"
            >
              <Eraser className="h-4 w-4" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>
        </form>
      </section>

      {/* Investigation Output Anchor */}
      <div
        id="analysis-results"
        ref={reportAnchorRef}
        className="scroll-mt-24 pt-2 sm:scroll-mt-28 sm:pt-0"
      >
        {/* Loading Skeleton with Indeterminate Progress Indicator */}
        {isAnalyzing && (
          <div
            aria-busy="true"
            aria-label="Running hybrid SMS threat investigation"
            className="glass-panel overflow-hidden rounded-3xl"
          >
            <div className="h-1 w-full overflow-hidden bg-violet-950/80">
              <div className="animate-indeterminate h-full w-1/3 rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#A855F7] to-[#D946EF]" />
            </div>
            <div className="space-y-6 p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="h-3.5 w-44 animate-pulse rounded bg-violet-300/15" />
                  <div className="h-7 w-64 animate-pulse rounded bg-violet-300/20" />
                </div>
                <div className="h-16 w-16 animate-pulse rounded-full bg-violet-300/15" />
              </div>
              <div className="h-24 w-full animate-pulse rounded-2xl bg-violet-300/10" />
              <div className="grid gap-4 md:grid-cols-3">
                <div className="h-24 animate-pulse rounded-2xl bg-violet-300/10" />
                <div className="h-24 animate-pulse rounded-2xl bg-violet-300/10" />
                <div className="h-24 animate-pulse rounded-2xl bg-violet-300/10" />
              </div>
              <p className="text-xs font-medium text-violet-200/85">
                Running deterministic TRAI rules, Gemini Scam DNA classification, and SSRF-protected
                URL reputation checks...
              </p>
            </div>
          </div>
        )}

        {/* API Error State with Retry */}
        {apiError && !isAnalyzing && (
          <div
            role="alert"
            className="rounded-3xl border border-rose-500/35 bg-rose-500/12 p-6 text-rose-100 backdrop-blur-xl"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-base font-bold text-white">
                    Analysis Could Not Be Completed
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-rose-200">{apiError.message}</p>
                  <p className="mt-2 font-mono text-xs text-rose-300/80">
                    Code: {apiError.code} · Reference: {apiError.correlationId}
                    {apiError.retryAfterSeconds
                      ? ` · Retry after ${apiError.retryAfterSeconds}s`
                      : ''}
                  </p>
                </div>
              </div>

              {apiError.retryable && (
                <button
                  type="button"
                  onClick={() => void runLiveAnalysis()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/25 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-rose-500/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300 whitespace-nowrap shrink-0"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  <span>Retry Analysis</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Inline Five-Section Investigation Report */}
        {analysisResult && !isAnalyzing && (
          <AnalysisReport
            result={analysisResult}
            onRetryUrl={handleRetryUrl}
            onRetryFullAnalysis={() => void runLiveAnalysis()}
            retryingUrlIds={retryingUrlIds}
            urlRetryErrors={urlRetryErrors}
            onNotify={onNotify}
          />
        )}

        {/* Refined Empty State when no analysis is active */}
        {!analysisResult && !isAnalyzing && !apiError && (
          <div className="rounded-3xl border border-dashed border-violet-300/22 bg-[#100D2A]/55 p-8 text-center backdrop-blur-md">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
              <Search className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-white">
              Ready for Five-Section Threat Investigation
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-[#A5A3C7]">
              Choose any of the four Indian demo cards above for an instant local walkthrough, or
              paste a custom SMS and click <strong className="text-white">Analyze Message</strong>.
              The full five-section report—SMS Risk Analysis, Scam DNA, URL Intelligence, Combined
              Verdict, and Recommended Safety Actions—will render inline right here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
