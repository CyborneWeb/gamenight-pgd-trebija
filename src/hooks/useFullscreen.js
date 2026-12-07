import { useCallback, useEffect, useState } from 'react';

function getFullscreenElement() {
  if (typeof document === 'undefined') return null;
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null
  );
}

function isNativeFullscreenSupported() {
  if (typeof document === 'undefined') return false;
  const el = document.documentElement;
  if (!el) return false;
  const enabled =
    document.fullscreenEnabled ??
    document.webkitFullscreenEnabled ??
    document.mozFullScreenEnabled ??
    document.msFullscreenEnabled;
  if (enabled === false) return false;
  return Boolean(
    typeof el.requestFullscreen === 'function' ||
      typeof el.webkitRequestFullscreen === 'function' ||
      typeof el.mozRequestFullScreen === 'function' ||
      typeof el.msRequestFullscreen === 'function'
  );
}

function isStandaloneDisplayMode() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.navigator?.standalone === true ||
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.matchMedia?.('(display-mode: fullscreen)')?.matches
  );
}

/**
 * Manages full-screen display across desktop, Android mobile/tablet, and iPadOS
 * via the Fullscreen API (hiding browser & navigation UI), with an edge-to-edge
 * fallback for browsers that restrict Fullscreen API (e.g. iPhone Safari tabs).
 */
export function useFullscreen() {
  const nativeSupported = isNativeFullscreenSupported();
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(() => Boolean(getFullscreenElement()));
  const [isFallbackFullscreen, setIsFallbackFullscreen] = useState(false);

  const isFullscreen = isNativeFullscreen || isFallbackFullscreen;

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;

    const handleChange = () => {
      const active = Boolean(getFullscreenElement());
      setIsNativeFullscreen(active);
      if (active) {
        setIsFallbackFullscreen(false);
      }
    };

    document.addEventListener('fullscreenchange', handleChange);
    document.addEventListener('webkitfullscreenchange', handleChange);
    document.addEventListener('mozfullscreenchange', handleChange);
    document.addEventListener('MSFullscreenChange', handleChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleChange);
      document.removeEventListener('webkitfullscreenchange', handleChange);
      document.removeEventListener('mozfullscreenchange', handleChange);
      document.removeEventListener('MSFullscreenChange', handleChange);
    };
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    if (isFullscreen) {
      document.documentElement.dataset.fullscreen = 'true';
    } else {
      delete document.documentElement.dataset.fullscreen;
    }
    return () => {
      delete document.documentElement.dataset.fullscreen;
    };
  }, [isFullscreen]);

  // Allow Escape to exit fallback fullscreen consistently with native fullscreen
  useEffect(() => {
    if (!isFallbackFullscreen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsFallbackFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFallbackFullscreen]);

  const enterFullscreen = useCallback(async () => {
    if (typeof document === 'undefined') return 'fallback';
    const el = document.documentElement;

    if (nativeSupported && el) {
      try {
        if (typeof el.requestFullscreen === 'function') {
          try {
            await el.requestFullscreen({ navigationUI: 'hide' });
          } catch (err) {
            if (err && err.name === 'TypeError') {
              await el.requestFullscreen();
            } else {
              throw err;
            }
          }
          return 'native';
        }
        if (typeof el.webkitRequestFullscreen === 'function') {
          const maybePromise = el.webkitRequestFullscreen();
          if (maybePromise && typeof maybePromise.then === 'function') {
            await maybePromise;
          }
          return 'native';
        }
        if (typeof el.mozRequestFullScreen === 'function') {
          await el.mozRequestFullScreen();
          return 'native';
        }
        if (typeof el.msRequestFullscreen === 'function') {
          await el.msRequestFullscreen();
          return 'native';
        }
      } catch {
        // Fall through to expanded fallback if browser blocks native fullscreen
      }
    }

    setIsFallbackFullscreen(true);
    try {
      window.scrollTo(0, 1);
    } catch {
      // ignore scroll errors
    }
    return 'fallback';
  }, [nativeSupported]);

  const exitFullscreen = useCallback(async () => {
    setIsFallbackFullscreen(false);
    if (typeof document === 'undefined' || !getFullscreenElement()) return;
    try {
      if (typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen();
      } else if (typeof document.webkitExitFullscreen === 'function') {
        const maybePromise = document.webkitExitFullscreen();
        if (maybePromise && typeof maybePromise.then === 'function') {
          await maybePromise;
        }
      } else if (typeof document.mozCancelFullScreen === 'function') {
        await document.mozCancelFullScreen();
      } else if (typeof document.msExitFullscreen === 'function') {
        await document.msExitFullscreen();
      }
    } catch {
      // ignore exit errors if already exited
    }
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (isFullscreen) {
      await exitFullscreen();
      return 'exited';
    }
    return enterFullscreen();
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  return {
    isFullscreen,
    isNativeFullscreen,
    isFallbackFullscreen,
    nativeSupported,
    isStandalone: isStandaloneDisplayMode(),
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  };
}
