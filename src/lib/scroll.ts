const MIN_STICKY_HEADER_HEIGHT_PX = 76;
const DEFAULT_STICKY_HEADER_OFFSET_PX = 96;

/**
 * Measures the persistent top sticky header bar height so scroll targets always
 * land cleanly below the sticky navbar across mobile (360px, 390px, 430px) and
 * desktop viewports—even if a mobile menu drawer was momentarily open.
 */
export function getStickyHeaderOffset(extraGapPx = 16): number {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return DEFAULT_STICKY_HEADER_OFFSET_PX;
  }

  const header = document.querySelector('header');
  if (!header) {
    return DEFAULT_STICKY_HEADER_OFFSET_PX;
  }

  const headerStyle = window.getComputedStyle(header);
  const paddingTop = Number.parseFloat(headerStyle.paddingTop) || 0;
  const paddingBottom = Number.parseFloat(headerStyle.paddingBottom) || 0;

  const primaryBar = header.firstElementChild?.firstElementChild as HTMLElement | null;
  const primaryBarHeight = primaryBar ? primaryBar.getBoundingClientRect().height : 0;
  const measuredHeight =
    primaryBarHeight > 0
      ? primaryBarHeight + paddingTop + paddingBottom
      : header.getBoundingClientRect().height;

  return Math.max(Math.ceil(measuredHeight), MIN_STICKY_HEADER_HEIGHT_PX) + extraGapPx;
}

/**
 * Computes the clamped document Y scroll position that places `elementTopInViewport`
 * cleanly below the sticky navbar with `extraGapPx` breathing room.
 */
export function computeScrollTargetTop(params: {
  elementTopInViewport: number;
  currentScrollY: number;
  stickyHeaderHeight: number;
  extraGapPx?: number;
}): number {
  const gap = params.extraGapPx ?? 16;
  const effectiveHeader = Math.max(Math.ceil(params.stickyHeaderHeight), MIN_STICKY_HEADER_HEIGHT_PX);
  return Math.max(0, Math.round(params.elementTopInViewport + params.currentScrollY - effectiveHeader - gap));
}

/**
 * Scrolls an element into view cleanly below the sticky navbar without relying
 * solely on browser scrollIntoView quirks around overflow-x: clip or transforms.
 */
export function scrollElementBelowStickyHeader(
  el: HTMLElement | null,
  options: { extraGapPx?: number; behavior?: ScrollBehavior } = {},
): void {
  if (!el || typeof window === 'undefined') return;

  const prefersReduced =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  const behavior: ScrollBehavior = options.behavior ?? (prefersReduced ? 'auto' : 'smooth');
  const offset = getStickyHeaderOffset(options.extraGapPx ?? 16);
  const rect = el.getBoundingClientRect();
  const targetTop = Math.max(0, Math.round(rect.top + window.scrollY - offset));

  window.scrollTo({ top: targetTop, behavior });
}
