import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  EyeOff,
  Globe,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { QrCodeGraphic } from './QrCodeGraphic.tsx';
import { getWebsiteUrl } from '../lib/siteUrl.ts';
import type { ToastTone } from './ToastContainer.tsx';

interface MobileWebViewProps {
  onNotify?: (title: string, description?: string, tone?: ToastTone) => void;
}

export function MobileWebView({ onNotify }: MobileWebViewProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const websiteUrl = getWebsiteUrl();

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(websiteUrl);
      setCopiedUrl(true);
      onNotify?.('Website URL copied', 'Open the link in any mobile or desktop browser.', 'success');
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setCopiedUrl(false);
    }
  };

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      {/* Midnight-Violet Mobile Web Spotlight Banner */}
      <section className="glass-panel relative overflow-hidden rounded-3xl px-4 py-6 sm:px-10 sm:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-[#A855F7]/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/4 h-56 w-56 rounded-full bg-[#D946EF]/15 blur-3xl"
        />

        <div className="relative grid min-w-0 items-center gap-8 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-7">
            <p className="text-xs font-semibold text-violet-300">
              Web-Only Access · Instant Mobile &amp; Desktop Browser
            </p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Use Campus Shield Right in Your Browser
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#A5A3C7] sm:text-base">
              Campus Shield runs completely on the web—no app download or installation required.
              Scan the QR code with any Android or iOS phone camera to open the live website
              instantly.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-violet-200/14 bg-[#0B0920]/75 p-4">
                <Globe className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold text-white">No App Install Needed</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#A5A3C7]">
                  Always up to date in Chrome, Safari, or any modern smartphone browser.
                </p>
              </div>
              <div className="rounded-2xl border border-violet-200/14 bg-[#0B0920]/75 p-4">
                <Lock className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold text-white">Zero Inbox Access</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#A5A3C7]">
                  Only one suspicious message you choose to paste is ever analyzed.
                </p>
              </div>
              <div className="rounded-2xl border border-violet-200/14 bg-[#0B0920]/75 p-4">
                <ShieldCheck className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold text-white">Live Threat Checks</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#A5A3C7]">
                  Full Gemini Scam DNA analysis and Google Safe Browsing URL verification.
                </p>
              </div>
            </div>
          </div>

          {/* Dark-Mode Architectural Phone Interface Preview */}
          <div className="flex min-w-0 justify-center lg:col-span-5 lg:justify-end">
            <div
              aria-hidden="true"
              className="w-full max-w-[270px] rounded-[30px] border-[4px] border-violet-300/25 bg-[#070918] p-3.5 shadow-[0_24px_60px_-18px_rgba(139,92,246,0.45)]"
            >
              <div className="mx-auto mb-3 h-1.5 w-14 rounded-full bg-violet-300/25" />
              <div className="space-y-2.5 rounded-2xl border border-violet-200/12 bg-[#100D2A] p-3.5 text-white">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-display font-bold text-white">
                    Campus Shield
                    <sup className="ml-0.5 align-super text-[0.65em] font-semibold text-violet-300/90">
                      &copy;
                    </sup>
                  </span>
                  <span className="font-mono text-[10px] text-violet-300">Mobile Web</span>
                </div>
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/15 p-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-300">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    <span>High Risk · 94 / 100</span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] leading-snug text-rose-100/90">
                    +91 9820••••20 · PAN KYC suspension link flagged
                  </p>
                </div>
                <div className="rounded-xl border border-violet-200/14 bg-[#080B1C]/85 p-2.5 text-[10px] text-[#A5A3C7]">
                  <p className="font-semibold text-white">Scam DNA Detected</p>
                  <p className="mt-0.5">Brand Impersonation · False Urgency · Shortened URL</p>
                </div>
                <div className="btn-cyber-primary rounded-lg py-1.5 text-center text-[11px] font-semibold text-white">
                  Inspect Full 5-Section Report
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="grid min-w-0 gap-6 lg:grid-cols-2">
        {/* Website QR Code Card */}
        <section
          aria-labelledby="mobile-web-qr-heading"
          className="glass-panel flex min-w-0 flex-col justify-between rounded-3xl p-4 sm:p-8"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-violet-300">Official Website QR Code</p>
            <h2
              id="mobile-web-qr-heading"
              className="mt-1 font-display text-xl font-bold text-white"
            >
              Scan to Open Website
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#A5A3C7]">
              Point your phone camera at this QR code to open the Campus Shield website directly in
              your mobile browser—no downloads or app store required.
            </p>

            <div className="mt-6 flex min-w-0 flex-col items-center">
              {/* Crisp white frame ensures reliable dark-module scanning on smartphone cameras */}
              <div className="rounded-2xl bg-white p-2.5 shadow-[0_0_32px_-8px_rgba(168,85,247,0.45)]">
                <QrCodeGraphic
                  value={websiteUrl}
                  size={196}
                  label={`QR code pointing to Campus Shield website ${websiteUrl}`}
                />
              </div>
              <div className="mt-4 w-full rounded-xl border border-violet-300/18 bg-[#080B1C]/85 px-3.5 py-2.5 text-center">
                <p className="text-[11px] font-medium text-[#A5A3C7]">Website URL</p>
                <p className="mt-0.5 truncate font-mono text-xs text-violet-200">{websiteUrl}</p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => void handleCopyUrl()}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-violet-200/20 bg-white/[0.05] px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-violet-300/40 hover:bg-white/[0.1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0"
            >
              {copiedUrl ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>URL Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 text-violet-300" aria-hidden="true" />
                  <span>Copy Website URL</span>
                </>
              )}
            </button>
            <a
              href={websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-cyber-primary inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0"
            >
              <span>Open Website</span>
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </section>

        {/* Web-First Quick Access & Privacy Guidance Card */}
        <section
          aria-labelledby="web-access-guidance-heading"
          className="glass-panel flex min-w-0 flex-col justify-between rounded-3xl p-4 sm:p-8"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#A5A3C7]">
              Mobile Browser Tips · Android &amp; iOS
            </p>
            <h2
              id="web-access-guidance-heading"
              className="mt-1 font-display text-xl font-bold text-white"
            >
              Fast, Safe Web Access on Your Phone
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#A5A3C7]">
              Campus Shield is maintained exclusively as a web application so every security update,
              scam heuristic, and URL check stays current automatically without installing APK
              files.
            </p>

            <div className="mt-5 rounded-2xl border border-violet-200/16 bg-[#080B1C]/75 p-4">
              <div className="flex items-start gap-3">
                <Smartphone
                  className="mt-0.5 h-4 w-4 shrink-0 text-violet-300"
                  aria-hidden="true"
                />
                <div className="text-sm text-slate-200">
                  <p className="font-semibold text-white">Pin to Your Home Screen</p>
                  <p className="mt-1 text-xs leading-relaxed text-[#A5A3C7]">
                    Open{' '}
                    <span className="font-mono text-violet-200">{websiteUrl}</span> in Chrome
                    (Android) or Safari (iOS), tap the browser menu or Share icon, and choose{' '}
                    <strong className="text-white">Add to Home Screen</strong> for one-tap access.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-violet-200/12 pt-5">
              <h3 className="font-display text-sm font-bold text-white">
                How Mobile Web Protects Your Privacy
              </h3>
              <ol className="mt-3 space-y-2.5 text-sm text-[#A5A3C7]">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-bold text-violet-300 tabular-nums">
                    01.
                  </span>
                  <span>
                    No SMS inbox permissions are ever requested—your browser sandbox keeps your
                    messages completely private.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-bold text-violet-300 tabular-nums">
                    02.
                  </span>
                  <span>
                    Copy only the single suspicious SMS you want to inspect and paste it directly
                    into the SMS Analyzer.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-xs font-bold text-violet-300 tabular-nums">
                    03.
                  </span>
                  <span className="inline-flex items-start gap-1.5">
                    <EyeOff
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-300"
                      aria-hidden="true"
                    />
                    <span>
                      Sensitive identifiers like PAN, email addresses, cards, and 12-digit IDs are
                      redacted before AI analysis, and messages are never stored in a database.
                    </span>
                  </span>
                </li>
              </ol>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
