import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Smartphone, X } from 'lucide-react';
import { QrCodeGraphic } from './QrCodeGraphic.tsx';

interface ScanOnPhoneModalProps {
  open: boolean;
  onClose: () => void;
  onNotify?: (title: string, description?: string) => void;
}

export function ScanOnPhoneModal({ open, onClose, onNotify }: ScanOnPhoneModalProps) {
  const [copied, setCopied] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const originUrl =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://localhost:3000';

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(originUrl);
      setCopied(true);
      onNotify?.('Mobile link copied', 'Paste the link on your phone to open Campus Shield.');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040614]/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scan-on-phone-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-panel max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-violet-200/12 bg-white/[0.03] px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/25 bg-violet-500/15 text-violet-200">
              <Smartphone className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="scan-on-phone-title"
                className="font-display text-lg font-bold text-[#F8FAFC]"
              >
                Open Campus Shield on Mobile
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-[#A5A3C7]">
                Scan this QR code with your phone camera to launch the mobile web analyzer directly.
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close Scan on Phone modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-6 py-6">
          <div className="flex flex-col items-center">
            <div className="rounded-2xl bg-white p-2.5 shadow-[0_0_40px_-10px_rgba(139,92,246,0.45)]">
              <QrCodeGraphic
                value={originUrl}
                size={200}
                label={`QR code pointing to ${originUrl}`}
              />
            </div>
            <p className="mt-4 w-full truncate rounded-xl border border-violet-200/12 bg-[#080B1C]/80 px-3.5 py-2.5 text-center font-mono text-xs text-violet-100">
              {originUrl}
            </p>
          </div>

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-violet-200/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy Link</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="btn-cyber-primary inline-flex min-h-[40px] items-center rounded-xl px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D946EF] whitespace-nowrap shrink-0"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
