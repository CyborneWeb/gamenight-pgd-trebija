import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Centralized animation timings so all motion durations and staggers are easy to tune.
 */
export const MOTION_TIMINGS = {
  flipDurationMs: 360,
  flipEasing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  countUpDurationMs: 380,

  // Multi-stage group shuffle showpiece
  shufflePoolDurationMs: 650,
  shuffleMinStaggerMs: 45,
  shuffleMaxStaggerMs: 130,
  shuffleMaxDealTotalMs: 2900, // Pool (650ms) + Deal (<=2900ms) stays well under 4 seconds
  groupCompleteHighlightMs: 900,

  // Tie-breaker slot-machine reel
  reelInitialTickMs: 55,
  reelTotalTicks: 24,
  reelHoldAfterLandMs: 1500,

  // TV / projector rotating display mode
  tvSlideIntervalMs: 12000,
  tvSlideSpeedOptionsMs: [8000, 12000, 18000],
};

/**
 * Compute per-member dealing stagger so even 40+ members finish well under 4 seconds.
 */
export function computeDealStagger(memberCount) {
  if (memberCount <= 1) return MOTION_TIMINGS.shuffleMaxStaggerMs;
  const ideal = Math.floor(MOTION_TIMINGS.shuffleMaxDealTotalMs / memberCount);
  return Math.max(
    MOTION_TIMINGS.shuffleMinStaggerMs,
    Math.min(MOTION_TIMINGS.shuffleMaxStaggerMs, ideal)
  );
}

/**
 * Reactive hook tracking OS prefers-reduced-motion media query.
 */
export function usePrefersReducedMotion() {
  const [prefersReduced, setPrefersReduced] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e) => setPrefersReduced(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return prefersReduced;
}

/**
 * FLIP (First, Last, Invert, Play) animation hook using the Web Animations API.
 * Smoothly translates elements from their previous bounding box to their new position
 * using transform-only 60fps animations.
 *
 * @param {string} layoutKey - Serialized key that changes whenever element order/containers change
 * @param {boolean} enabled - Set false when reduced motion is active
 */
export function useFlip(layoutKey, enabled = true) {
  const elementsRef = useRef(new Map());
  const prevRectsRef = useRef(new Map());

  const registerEl = useCallback((id, el) => {
    if (el) {
      elementsRef.current.set(id, el);
    } else {
      elementsRef.current.delete(id);
    }
  }, []);

  useLayoutEffect(() => {
    const nextRects = new Map();
    for (const [id, el] of elementsRef.current.entries()) {
      if (el && el.isConnected) {
        nextRects.set(id, el.getBoundingClientRect());
      }
    }

    if (enabled && prevRectsRef.current.size > 0) {
      for (const [id, nextRect] of nextRects.entries()) {
        const prevRect = prevRectsRef.current.get(id);
        const el = elementsRef.current.get(id);
        if (!prevRect || !el || typeof el.animate !== 'function') continue;

        const dx = prevRect.left - nextRect.left;
        const dy = prevRect.top - nextRect.top;

        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          el.animate(
            [
              { transform: `translate3d(${dx}px, ${dy}px, 0)` },
              { transform: 'translate3d(0, 0, 0)' },
            ],
            {
              duration: MOTION_TIMINGS.flipDurationMs,
              easing: MOTION_TIMINGS.flipEasing,
            }
          );
        }
      }
    }

    prevRectsRef.current = nextRects;
  }, [layoutKey, enabled]);

  return registerEl;
}

/**
 * Smoothly animate numeric values up/down via requestAnimationFrame.
 */
export function useCountUp(targetValue, enabled = true) {
  const [displayValue, setDisplayValue] = useState(targetValue);
  const currentRef = useRef(targetValue);

  useEffect(() => {
    const from = currentRef.current;
    const to = Number(targetValue) || 0;

    if (!enabled || Math.abs(to - from) < 1e-6) {
      currentRef.current = to;
      setDisplayValue(to);
      return undefined;
    }

    let rafId = 0;
    const startTime = performance.now();
    const duration = MOTION_TIMINGS.countUpDurationMs;

    const tick = (now) => {
      const t = Math.min(1, (now - startTime) / duration);
      // Cubic ease-out
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (to - from) * eased;
      currentRef.current = next;
      setDisplayValue(t < 1 ? Math.round(next * 10) / 10 : to);
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentRef.current = to;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [targetValue, enabled]);

  return displayValue;
}

/**
 * Helper component rendering an animated count-up number.
 */
export function AnimatedNumber({ value, reducedMotion = false, format = String }) {
  const animated = useCountUp(value, !reducedMotion);
  return format(animated);
}
