/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { QrCode } from 'lucide-react';
import type { AnalysisResponse, AppView, LocalPreset } from '../shared/types.ts';
import { CampusShieldMark, Header } from './components/Header.tsx';
import { HomeView } from './components/HomeView.tsx';
import { ScanOnPhoneModal } from './components/ScanOnPhoneModal.tsx';
import { SmsAnalyzerView } from './components/SmsAnalyzerView.tsx';
import { MyMessagesView, type SessionHistoryEntry } from './components/MyMessagesView.tsx';
import { MobileWebView } from './components/MobileWebView.tsx';
import { SafetyGuideView } from './components/SafetyGuideView.tsx';
import { ToastContainer, type ToastItem, type ToastTone } from './components/ToastContainer.tsx';

const MAX_SESSION_HISTORY = 25;

const VIEW_TO_PATH: Record<AppView, string> = {
  home: '/',
  analyzer: '/analyzer',
  messages: '/messages',
  'safety-guide': '/safety-guide',
  'mobile-web': '/mobile-web',
};

const VIEW_TO_TITLE: Record<AppView, string> = {
  home: 'Campus Shield — Intelligent SMS & URL Threat Intelligence',
  analyzer: 'SMS Analyzer — Campus Shield',
  messages: 'My Messages — Campus Shield',
  'safety-guide': 'Safety Guide — Campus Shield',
  'mobile-web': 'Mobile Web — Campus Shield',
};

function resolveViewFromPath(pathname: string): AppView {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/analyzer') return 'analyzer';
  if (normalized === '/messages') return 'messages';
  if (normalized === '/safety-guide') return 'safety-guide';
  if (normalized === '/mobile-web' || normalized === '/get-app') return 'mobile-web';
  return 'home';
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() =>
    typeof window !== 'undefined' ? resolveViewFromPath(window.location.pathname) : 'home',
  );
  const [qrModalOpen, setQrModalOpen] = useState(false);

  const [sender, setSender] = useState('');
  const [message, setMessage] = useState('');
  const [analysisResult, setAnalysisResult] = useState<AnalysisResponse | null>(null);
  const [scrollToReportNonce, setScrollToReportNonce] = useState(0);

  // Ephemeral in-memory tab history only (never persisted to localStorage or any backend DB)
  const [sessionHistory, setSessionHistory] = useState<SessionHistoryEntry[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const prefersReducedMotion = useReducedMotion();

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, tone: ToastTone = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, title, description, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    [],
  );

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = VIEW_TO_TITLE[activeView];
    }
  }, [activeView]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      setActiveView(resolveViewFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigate = useCallback(
    (view: AppView, options?: { skipScrollTop?: boolean }) => {
      setActiveView(view);
      if (typeof window !== 'undefined') {
        const targetPath = VIEW_TO_PATH[view];
        const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
        if (currentPath !== targetPath) {
          try {
            window.history.pushState({ view }, '', targetPath);
          } catch {
            // Safe fallback inside restricted iframe contexts
          }
        }
        if (!options?.skipScrollTop) {
          const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
          window.scrollTo({ top: 0, behavior: prefersReduced ? 'auto' : 'smooth' });
        }
      }
    },
    [],
  );

  const handleRecordAnalysis = useCallback((result: AnalysisResponse) => {
    const entry: SessionHistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sender: result.sender,
      message: result.message,
      riskLevel: result.riskLevel,
      riskScore: result.riskScore,
      analyzedAt: new Date().toISOString(),
      source: result.source,
      urlCount: result.urlIntelligence.length,
      scamDnaCount: result.scamDna.length,
      analysis: result,
    };

    setSessionHistory((prev) => {
      // Avoid duplicate consecutive entries for the exact same sender + message + source
      const filtered = prev.filter(
        (item) =>
          !(
            item.sender === entry.sender &&
            item.message === entry.message &&
            item.source === entry.source
          ),
      );
      return [entry, ...filtered].slice(0, MAX_SESSION_HISTORY);
    });
  }, []);

  const handleOpenPresetInAnalyzer = (preset: LocalPreset) => {
    setSender(preset.sender);
    setMessage(preset.message);
    setAnalysisResult(preset.analysis);
    handleRecordAnalysis(preset.analysis);
    setScrollToReportNonce((n) => n + 1);
    handleNavigate('analyzer', { skipScrollTop: true });
    pushToast(
      `${preset.label} loaded`,
      'Viewing full five-section pre-cached report in SMS Analyzer.',
      'info',
    );
  };

  const handleLoadMessageIntoAnalyzer = (nextSender: string, nextMessage: string) => {
    setAnalysisResult(null);
    setSender(nextSender);
    setMessage(nextMessage);
    handleNavigate('analyzer');
    pushToast('Message loaded in analyzer', 'Review the text and click Analyze Message.', 'info');
  };

  const handleInspectHistoryEntry = (entry: SessionHistoryEntry) => {
    setSender(entry.sender);
    setMessage(entry.message);
    setAnalysisResult(entry.analysis);
    setScrollToReportNonce((n) => n + 1);
    handleNavigate('analyzer', { skipScrollTop: true });
  };

  const handleClearSessionHistory = () => {
    setSessionHistory([]);
    pushToast('Session history cleared', 'Removed all temporary entries from memory.', 'info');
  };

  return (
    <div className="relative isolate flex min-h-screen flex-col overflow-x-clip bg-[#080B1C] text-[#F8FAFC]">
      {/* Fixed Atmospheric Purple Light Gradient Backdrop Surrounding the Page */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {/* Subtle top-to-bottom architectural grid */}
        <div className="cyber-grid-bg absolute inset-0 opacity-35 [mask-image:radial-gradient(ellipse_78%_55%_at_50%_14%,black_15%,transparent_88%)]" />
        {/* Top-center luminous royal-violet nebula behind navbar & hero eclipse */}
        <div className="animate-eclipse-corona absolute -top-56 left-1/2 h-[660px] w-[1120px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(168,85,247,0.48)_0%,rgba(124,58,237,0.34)_30%,rgba(76,29,149,0.14)_56%,transparent_76%)] blur-3xl" />
        {/* Secondary drifting upper-center magenta-lavender crown */}
        <div className="animate-eclipse-flare absolute -top-36 left-1/2 h-[340px] w-[720px] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(233,213,255,0.28)_0%,rgba(168,85,247,0.26)_38%,transparent_74%)] blur-3xl" />
        {/* Deep subtle ambient side auras */}
        <div className="absolute top-1/3 -left-56 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(109,40,217,0.14)_0%,transparent_70%)] blur-3xl" />
        <div className="absolute top-1/2 -right-56 h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(147,51,234,0.14)_0%,transparent_70%)] blur-3xl" />
      </div>

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-xl focus:bg-[#8B5CF6] focus:px-4 focus:py-2 text-sm font-semibold text-white"
      >
        Skip to main content
      </a>

      <Header
        activeView={activeView}
        onNavigate={handleNavigate}
        onAnalyzeCta={() => handleNavigate('analyzer')}
      />

      <main
        id="main-content"
        className="relative z-10 mx-auto w-full min-w-0 max-w-6xl flex-1 scroll-mt-24 px-3 py-6 sm:scroll-mt-28 sm:px-6 sm:py-10"
      >
        <motion.div
          key={activeView}
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeView === 'home' && (
            <HomeView
              onNavigate={handleNavigate}
              onOpenPresetInAnalyzer={handleOpenPresetInAnalyzer}
              onOpenQrModal={() => setQrModalOpen(true)}
            />
          )}

          {activeView === 'analyzer' && (
            <SmsAnalyzerView
              sender={sender}
              message={message}
              onSenderChange={setSender}
              onMessageChange={setMessage}
              analysisResult={analysisResult}
              onAnalysisResultChange={setAnalysisResult}
              onAnalysisRecorded={handleRecordAnalysis}
              onNavigate={handleNavigate}
              onOpenQrModal={() => setQrModalOpen(true)}
              onNotify={pushToast}
              scrollToReportNonce={scrollToReportNonce}
            />
          )}

          {activeView === 'messages' && (
            <MyMessagesView
              sessionHistory={sessionHistory}
              onLoadMessageIntoAnalyzer={handleLoadMessageIntoAnalyzer}
              onInspectHistoryEntry={handleInspectHistoryEntry}
              onClearSessionHistory={handleClearSessionHistory}
              onGoToAnalyzer={() => handleNavigate('analyzer')}
              onNotify={pushToast}
            />
          )}

          {activeView === 'mobile-web' && <MobileWebView onNotify={pushToast} />}

          {activeView === 'safety-guide' && <SafetyGuideView />}
        </motion.div>
      </main>

      <footer className="relative z-10 mt-14 border-t border-violet-200/12 bg-[#0A081E]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <CampusShieldMark className="h-8 w-8 shrink-0" />
            <div>
              <p className="font-display text-sm font-bold text-white">
                Campus Shield
                <sup className="ml-0.5 align-super text-[0.65em] font-semibold text-violet-300/90">
                  &copy;
                </sup>{' '}
                <span className="font-normal text-[#A5A3C7]">· Campus Suspicious SMS Analyzer</span>
              </p>
              <p className="text-xs text-[#A5A3C7]">
                &copy; {new Date().getFullYear()} Campus Shield. All rights reserved. · Educational digital-safety tool
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 text-xs text-[#A5A3C7] md:items-end">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-300/20 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:border-violet-300/40 hover:bg-white/[0.09]"
              >
                <QrCode className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                <span>Scan on Phone</span>
              </button>
              <span>
                Report Indian cyber fraud:{' '}
                <strong className="font-mono text-white">1930</strong> ·{' '}
                <a
                  href="https://cybercrime.gov.in"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-violet-300 underline underline-offset-2 hover:text-[#D946EF]"
                >
                  cybercrime.gov.in
                </a>
              </span>
            </div>
          </div>
        </div>
      </footer>

      <ScanOnPhoneModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        onNotify={(title, desc) => pushToast(title, desc, 'success')}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
