import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  EyeOff,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { QrCodeGraphic } from './QrCodeGraphic.tsx';
import { isNativeAndroidMode } from '../lib/apiClient.ts';
import type { ToastTone } from './ToastContainer.tsx';

interface GetTheAppViewProps {
  onNotify?: (title: string, description?: string, tone?: ToastTone) => void;
}

function getConfiguredApkUrl(): string | null {
  const raw = (import.meta.env.VITE_APK_DOWNLOAD_URL as string | undefined)?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function GetTheAppView({ onNotify }: GetTheAppViewProps) {
  const [copiedOrigin, setCopiedOrigin] = useState(false);
  const nativeMode = isNativeAndroidMode();
  const apkUrl = getConfiguredApkUrl();

  const mobileWebUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://localhost:3000';

  const handleCopyOrigin = async () => {
    try {
      await navigator.clipboard.writeText(mobileWebUrl);
      setCopiedOrigin(true);
      onNotify?.('Mobile web link copied', 'Open the URL on your smartphone browser.', 'success');
      setTimeout(() => setCopiedOrigin(false), 1800);
    } catch {
      setCopiedOrigin(false);
    }
  };

  return (
    <div className="min-w-0 space-y-6 sm:space-y-8">
      {/* Midnight-Violet Mobile Companion Spotlight Banner */}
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
              Mobile Access · Instant Mobile Web &amp; Phase 2 Android Companion
            </p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Carry Campus Shield on Your Phone
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#A5A3C7] sm:text-base">
              Open the responsive web analyzer immediately from any Android or iOS browser via QR
              code, or review privacy and release details for the separate Phase 2 Android companion
              application.
            </p>

            <div className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-violet-200/14 bg-[#0B0920]/75 p-4">
                <EyeOff className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold text-white">On-Device Masking</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#A5A3C7]">
                  OTPs, cards, and mobile numbers redacted locally before preview.
                </p>
              </div>
              <div className="rounded-2xl border border-violet-200/14 bg-[#0B0920]/75 p-4">
                <Lock className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold text-white">Zero Inbox Upload</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#A5A3C7]">
                  Only one message you explicitly confirm is sent for analysis.
                </p>
              </div>
              <div className="rounded-2xl border border-violet-200/14 bg-[#0B0920]/75 p-4">
                <ShieldCheck className="h-4 w-4 text-violet-300" aria-hidden="true" />
                <p className="mt-2 text-xs font-semibold text-white">Shared Backend API</p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#A5A3C7]">
                  Reuses the same server-side Gemini and Safe Browsing protections.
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

      {nativeMode ? (
        <section
          aria-label="Android Native Mode Status"
          className="rounded-3xl border border-emerald-400/30 bg-emerald-500/12 p-6 text-emerald-200 backdrop-blur-xl"
        >
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-emerald-300" aria-hidden="true" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Android Native Mode Active — On-Device SMS Masking Enabled
              </h2>
              <p className="mt-1.5 text-sm text-emerald-100/90">
                You are already running inside the Campus Suspicious SMS Analyzer Android native
                container. APK download links and QR codes are hidden in native mode.
              </p>
            </div>
          </div>
        </section>
      ) : (
        <div className="grid min-w-0 gap-6 lg:grid-cols-2">
          {/* Mobile Web QR Card */}
          <section
            aria-labelledby="mobile-web-qr-heading"
            className="glass-panel flex min-w-0 flex-col justify-between rounded-3xl p-4 sm:p-8"
          >
            <div className="min-w-0">
              <p className="text-xs font-semibold text-violet-300">Available Now · Any Smartphone</p>
              <h2
                id="mobile-web-qr-heading"
                className="mt-1 font-display text-xl font-bold text-white"
              >
                Open Mobile Web Version
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#A5A3C7]">
                Scan this dynamically generated QR code with your phone camera over Wi-Fi or
                cellular data to launch Campus Shield directly—no installation required.
              </p>

              <div className="mt-6 flex min-w-0 flex-col items-center">
                {/* Crisp white frame ensures reliable dark-module scanning on smartphone cameras */}
                <div className="rounded-2xl bg-white p-2.5 shadow-[0_0_32px_-8px_rgba(168,85,247,0.45)]">
                  <QrCodeGraphic
                    value={mobileWebUrl}
                    size={196}
                    label={`Mobile web QR code for ${mobileWebUrl}`}
                  />
                </div>
                <p className="mt-4 w-full truncate rounded-xl border border-violet-300/18 bg-[#080B1C]/85 px-3.5 py-2.5 text-center font-mono text-xs text-violet-200">
                  {mobileWebUrl}
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => void handleCopyOrigin()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-violet-200/20 bg-white/[0.05] px-4 py-2 text-sm font-semibold text-white transition-colors hover:border-violet-300/40 hover:bg-white/[0.1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0"
              >
                {copiedOrigin ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                    <span>URL Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-violet-300" aria-hidden="true" />
                    <span>Copy Mobile Web Link</span>
                  </>
                )}
              </button>
            </div>
          </section>

          {/* Android APK Release Card */}
          <section
            aria-labelledby="android-apk-heading"
            className="glass-panel flex min-w-0 flex-col justify-between rounded-3xl p-4 sm:p-8"
          >
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#A5A3C7]">
                Phase 2 Companion · Separate React Native Android Project
              </p>
              <h2
                id="android-apk-heading"
                className="mt-1 font-display text-xl font-bold text-white"
              >
                Android APK Release
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#A5A3C7]">
                The separate Android companion app wraps this verified web application and adds
                optional, permission-gated local SMS masking in Phase 2.
              </p>

              {apkUrl ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-2xl border border-violet-300/18 bg-[#080B1C]/80 p-4">
                    <p className="text-xs font-semibold text-violet-300">
                      Configured Release Download URL
                    </p>
                    <p className="mt-1 break-all font-mono text-xs text-white">{apkUrl}</p>
                  </div>
                  <a
                    href={apkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-cyber-primary inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>Download Signed Android APK</span>
                  </a>
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-violet-200/16 bg-[#080B1C]/75 p-4">
                  <div className="flex items-start gap-3">
                    <Smartphone
                      className="mt-0.5 h-4 w-4 shrink-0 text-violet-300"
                      aria-hidden="true"
                    />
                    <div className="text-sm text-slate-200">
                      <p className="font-semibold text-white">
                        Android APK Release Not Yet Published
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#A5A3C7]">
                        No public APK URL is configured in{' '}
                        <code className="font-mono text-violet-200">VITE_APK_DOWNLOAD_URL</code>{' '}
                        yet. Once the Phase 2 signed APK is published to GitHub Releases,
                        configuring that public variable activates the verified download button
                        here.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-6 border-t border-violet-200/12 pt-5">
                <h3 className="font-display text-sm font-bold text-white">
                  Installation, Permissions &amp; Privacy Guidance
                </h3>
                <ol className="mt-3 space-y-2.5 text-sm text-[#A5A3C7]">
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-bold text-violet-300 tabular-nums">
                      01.
                    </span>
                    <span>
                      Download the signed APK only from the official verified GitHub Release link
                      configured here—never from forwarded SMS or chat links.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-bold text-violet-300 tabular-nums">
                      02.
                    </span>
                    <span>
                      On Android, review requested permissions carefully; SMS read access is
                      strictly optional and requested only if you open My Messages.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="font-mono text-xs font-bold text-violet-300 tabular-nums">
                      03.
                    </span>
                    <span>
                      Sensitive OTPs, account identifiers, and phone numbers are masked on-device
                      before any inbox preview is shown, and raw inboxes are never uploaded.
                    </span>
                  </li>
                </ol>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
