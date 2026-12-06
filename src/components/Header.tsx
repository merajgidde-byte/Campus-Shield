import { useId, useState } from 'react';
import { ArrowRight, Menu, X } from 'lucide-react';
import type { AppView } from '../../shared/types.ts';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onAnalyzeCta: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'home', label: 'Home' },
  { id: 'analyzer', label: 'SMS Analyzer' },
  { id: 'messages', label: 'My Messages' },
  { id: 'safety-guide', label: 'Safety Guide' },
  { id: 'mobile-web', label: 'Mobile Web' },
];

export function CampusShieldMark({ className = 'h-8 w-8' }: { className?: string }) {
  const uid = useId();
  const bgId = `${uid}-bg`;
  const glowId = `${uid}-glow`;
  const borderId = `${uid}-border`;
  const shieldId = `${uid}-shield`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#141136" />
          <stop offset="55%" stopColor="#1B1344" />
          <stop offset="100%" stopColor="#28144D" />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="46%" r="52%">
          <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#141136" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={borderId} x1="4" y1="4" x2="60" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B258F" />
          <stop offset="48%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#E879F9" />
        </linearGradient>
        <linearGradient id={shieldId} x1="32" y1="13" x2="32" y2="51" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#4C1D95" stopOpacity="0.22" />
        </linearGradient>
      </defs>
      <rect x="2.5" y="2.5" width="59" height="59" rx="16.5" fill={`url(#${bgId})`} />
      <rect x="2.5" y="2.5" width="59" height="59" rx="16.5" fill={`url(#${glowId})`} />
      <rect
        x="2.5"
        y="2.5"
        width="59"
        height="59"
        rx="16.5"
        stroke={`url(#${borderId})`}
        strokeWidth="3.25"
      />
      <path
        d="M32 13.5L46.5 19.7V30.9C46.5 40.1 40.3 47.9 32 50.8C23.7 47.9 17.5 40.1 17.5 30.9V19.7L32 13.5Z"
        fill={`url(#${shieldId})`}
        stroke="#F3E8FF"
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
      <path
        d="M25.6 32.3L30.1 36.8L38.9 27.6"
        stroke="#F0ABFC"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Header({ activeView, onNavigate, onAnalyzeCta }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelect = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 pb-2 sm:px-6 sm:pt-4">
      <div className="mx-auto max-w-6xl">
        <div className="flex max-w-full items-center justify-between gap-2 overflow-hidden rounded-2xl border border-violet-200/14 bg-[#100D2A]/82 px-3 py-2 shadow-[0_12px_36px_-14px_rgba(4,4,20,0.85),inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-xl sm:gap-4 sm:px-5 sm:py-2.5">
          {/* Zone 1: Brand mark & wordmark */}
          <button
            type="button"
            onClick={() => handleSelect('home')}
            className="inline-flex min-w-0 items-center gap-2 text-left font-display text-sm font-bold tracking-tight text-[#F8FAFC] transition-colors hover:text-violet-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] sm:gap-2.5 sm:text-lg"
          >
            <CampusShieldMark className="h-7 w-7 shrink-0 sm:h-8 sm:w-8" />
            <span className="truncate">
              Campus Shield
              <sup className="ml-0.5 align-super text-[0.58em] font-semibold text-violet-300/90">
                &copy;
              </sup>
            </span>
          </button>

          {/* Zone 2: Centered single-line navigation links */}
          <nav aria-label="Primary Navigation" className="hidden items-center gap-6 lg:flex">
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleSelect(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#A855F7] whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'font-semibold text-white after:absolute after:inset-x-0 after:-bottom-0.5 after:h-[2px] after:rounded-full after:bg-gradient-to-r after:from-[#8B5CF6] after:to-[#D946EF]'
                      : 'text-[#A5A3C7] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Glowing primary CTA + mobile drawer toggle */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onAnalyzeCta();
              }}
              className="btn-cyber-primary inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D946EF] whitespace-nowrap sm:min-h-[40px] sm:px-5 sm:py-2 sm:text-sm"
            >
              <span className="sm:hidden">Analyze</span>
              <span className="hidden sm:inline">Analyze Message</span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet-200/15 bg-white/5 text-slate-200 transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A855F7] sm:h-10 sm:w-10 lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Glass Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Mobile Navigation"
            className="mt-2 rounded-2xl border border-violet-200/14 bg-[#100D2A]/95 px-4 py-3 shadow-2xl backdrop-blur-xl lg:hidden"
          >
            <div className="flex flex-col divide-y divide-white/8">
              {NAV_ITEMS.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleSelect(item.id)}
                    className={`flex min-h-[44px] w-full items-center justify-between py-2.5 text-left text-sm transition-colors ${
                      isActive
                        ? 'font-semibold text-white'
                        : 'font-medium text-[#A5A3C7] hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="text-xs font-medium text-[#C084FC]">Active</span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onAnalyzeCta();
                }}
                className="btn-cyber-primary flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
              >
                <span>Analyze a Message</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
