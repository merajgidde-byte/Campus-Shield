import { useState } from 'react';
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
  { id: 'get-app', label: 'Get the App' },
];

export function CampusShieldMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="cs-violet-mark" x1="2" y1="2" x2="34" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1E1B4B" />
          <stop offset="50%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#D946EF" />
        </linearGradient>
      </defs>
      <rect
        x="0.75"
        y="0.75"
        width="34.5"
        height="34.5"
        rx="9.5"
        fill="url(#cs-violet-mark)"
        fillOpacity="0.22"
        stroke="url(#cs-violet-mark)"
        strokeWidth="1.5"
      />
      <path
        d="M18 7.5L26.2 11V17.4C26.2 22.6 22.7 27 18 28.6C13.3 27 9.8 22.6 9.8 17.4V11L18 7.5Z"
        stroke="#E9D5FF"
        strokeWidth="1.75"
        strokeLinejoin="round"
        fill="rgba(139, 92, 246, 0.22)"
      />
      <path
        d="M14.7 18.2L17 20.5L21.7 15.6"
        stroke="#F0ABFC"
        strokeWidth="2"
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
