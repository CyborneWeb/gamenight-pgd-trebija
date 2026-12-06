import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Keeps the device screen awake using the standard Screen Wake Lock API.
 * Works on HTTPS (such as GitHub Pages) and localhost in modern Chrome, Edge,
 * Safari (iOS 16.4+), and Firefox (126+).
 *
 * Automatically re-acquires the lock when the tab becomes visible again
 * or on the next user interaction if an initial pre-gesture request was rejected.
 */
export function useWakeLock(enabled) {
  const supported =
    typeof navigator !== 'undefined' &&
    'wakeLock' in navigator &&
    typeof navigator.wakeLock?.request === 'function';

  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);

  const sentinelRef = useRef(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const release = useCallback(async () => {
    const current = sentinelRef.current;
    sentinelRef.current = null;
    if (current) {
      try {
        await current.release();
      } catch {
        // ignore release errors on already-released sentinels
      }
    }
    setActive(false);
  }, []);

  const acquire = useCallback(async () => {
    if (!supported || !enabledRef.current) return;
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
    if (sentinelRef.current && !sentinelRef.current.released) return;

    try {
      const sentinel = await navigator.wakeLock.request('screen');
      if (!enabledRef.current) {
        sentinel.release().catch(() => {});
        return;
      }
      sentinelRef.current = sentinel;
      setActive(true);
      setFailed(false);

      sentinel.addEventListener('release', () => {
        if (sentinelRef.current === sentinel) {
          sentinelRef.current = null;
          setActive(false);
        }
      });
    } catch {
      setActive(false);
      setFailed(true);
    }
  }, [supported]);

  useEffect(() => {
    if (!supported) return undefined;

    if (!enabled) {
      release();
      setFailed(false);
      return undefined;
    }

    acquire();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && enabledRef.current) {
        acquire();
      }
    };

    const onUserGesture = () => {
      if (enabledRef.current && (!sentinelRef.current || sentinelRef.current.released)) {
        acquire();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pointerdown', onUserGesture, { passive: true });
    window.addEventListener('keydown', onUserGesture, { passive: true });

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pointerdown', onUserGesture);
      window.removeEventListener('keydown', onUserGesture);
      release();
    };
  }, [enabled, supported, acquire, release]);

  return {
    supported,
    active,
    failed,
  };
}
