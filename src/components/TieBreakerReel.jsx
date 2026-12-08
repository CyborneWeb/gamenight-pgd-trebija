import React, { useEffect, useState } from 'react';
import { m } from 'motion/react';
import { STRINGS } from '../strings.sl.js';
import { MOTION_TIMINGS } from '../motion.js';

/**
 * Slot-machine / roulette style game selection reel.
 * Purely cosmetic: `targetGameId` is already randomly chosen by pure logic before mount.
 */
export function TieBreakerReel({
  games,
  targetGameId,
  spinKey,
  reducedMotion = false,
  onComplete,
}) {
  const targetGame = games.find((g) => g.id === targetGameId) || games[0];
  const [displayGame, setDisplayGame] = useState(() => targetGame);
  const [landed, setLanded] = useState(() => Boolean(reducedMotion || games.length <= 1));

  useEffect(() => {
    if (!targetGame) return undefined;

    if (reducedMotion || games.length <= 1) {
      setDisplayGame(targetGame);
      setLanded(true);
      const doneTimer = window.setTimeout(() => {
        onComplete?.();
      }, 600);
      return () => window.clearTimeout(doneTimer);
    }

    let cancelled = false;
    let step = 0;
    const totalTicks = MOTION_TIMINGS.reelTotalTicks;
    let timerId = null;

    setLanded(false);

    function scheduleNext() {
      if (cancelled) return;
      if (step >= totalTicks) {
        setDisplayGame(targetGame);
        setLanded(true);
        timerId = window.setTimeout(() => {
          if (!cancelled) onComplete?.();
        }, MOTION_TIMINGS.reelHoldAfterLandMs);
        return;
      }

      // Cycle through games while avoiding landing prematurely on the same consecutive name
      const gameIdx = step % games.length;
      setDisplayGame(games[gameIdx]);
      step += 1;

      // Quadratic slowdown toward the end for authentic roulette feel
      const progress = step / totalTicks;
      const delay = Math.round(
        MOTION_TIMINGS.reelInitialTickMs + progress * progress * 240
      );
      timerId = window.setTimeout(scheduleNext, delay);
    }

    scheduleNext();

    return () => {
      cancelled = true;
      if (timerId) window.clearTimeout(timerId);
    };
  }, [spinKey, targetGameId, reducedMotion, games, targetGame, onComplete]);

  if (!targetGame) return null;

  return (
    <div className="reel-card" aria-live="polite">
      <div className="reel-label">
        {landed
          ? STRINGS.results.tieBreakerChosen(targetGame.name)
          : STRINGS.results.tieBreakerSpinning}
      </div>
      <m.div
        className={`reel-window ${landed ? 'reel-window-landed' : ''}`}
        animate={landed ? { scale: [0.95, 1.04, 1] } : { scale: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 20 }}
      >
        <div className="reel-item">{displayGame?.name || targetGame.name}</div>
      </m.div>
    </div>
  );
}
