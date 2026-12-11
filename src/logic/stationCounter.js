/**
 * Pure local match score & round counter logic for tournament stations:
 * - Cornhole: 6 rounds (+ optional 1 deciding round), +3 hole / +1 board, alternating sides per round
 * - Beer Pong: max 6 rounds (+ optional 1 deciding round), 10 or 15 cups, +1 hit / +2 bounce, early sweep win
 * - Gasilsko kegljanje s cevjo: 3 rounds (+ optional 1 deciding round), 0..6 bottles where 6 = Strike (8 pts)
 * - Generic: simple +/- score counter for custom games
 */

export const COUNTER_MODES = {
  cornhole: {
    regularRounds: 6,
    maxDecidingRounds: 1,
  },
  'beer-pong': {
    regularRounds: 6,
    maxDecidingRounds: 1,
    defaultCups: 10,
  },
  'kegljanje-s-cevjo': {
    regularRounds: 3,
    maxDecidingRounds: 1,
    bottlesCount: 6,
    strikeBonus: 2,
  },
  'metanje-vrvi': {
    regularRounds: 3,
    maxDecidingRounds: 1,
  },
  generic: {
    regularRounds: 1,
    maxDecidingRounds: 0,
  },
};

function makeEmptyRound(mode) {
  if (mode === 'kegljanje-s-cevjo') {
    return { a: null, b: null }; // null = not thrown yet, 0..6 = bottles knocked down
  }
  return { a: 0, b: 0 };
}

/**
 * Create a fresh local station counter state.
 * @param {'cornhole' | 'beer-pong' | 'kegljanje-s-cevjo' | 'metanje-vrvi' | 'generic' | null} ruleKey
 * @param {{ cupTarget?: 10 | 15, regularRounds?: number }} [options]
 */
export function createCounterState(ruleKey, options = {}) {
  const mode =
    ruleKey && Object.prototype.hasOwnProperty.call(COUNTER_MODES, ruleKey)
      ? ruleKey
      : 'generic';
  const cfg = COUNTER_MODES[mode];
  const cupTarget = options.cupTarget === 15 ? 15 : 10;
  const customRounds = Math.round(Number(options.regularRounds));
  const regularRounds =
    Number.isFinite(customRounds) && customRounds >= 1
      ? Math.min(50, customRounds)
      : cfg.regularRounds;

  return {
    mode,
    regularRounds,
    cupTarget,
    currentRoundIndex: 0, // 0-based
    rounds: Array.from({ length: regularRounds }, () => makeEmptyRound(mode)),
  };
}

/**
 * Score a single Kegljanje throw (0..6 bottles). 6 bottles = Strike (6 + 2 bonus = 8 pts).
 */
export function scoreKegljanjeThrow(bottles) {
  if (bottles === null || bottles === undefined) return 0;
  const clamped = Math.max(0, Math.min(6, Math.floor(Number(bottles) || 0)));
  return clamped === 6 ? 8 : clamped;
}

/**
 * Compute totals, leader, completion status, and Cornhole side-swap info.
 */
export function computeCounterSummary(state) {
  const { mode, regularRounds, cupTarget, currentRoundIndex, rounds } = state;
  let totalA = 0;
  let totalB = 0;

  const roundSummaries = rounds.map((r, idx) => {
    const isDeciding = idx >= regularRounds;
    if (mode === 'kegljanje-s-cevjo') {
      const ptsA = scoreKegljanjeThrow(r.a);
      const ptsB = scoreKegljanjeThrow(r.b);
      totalA += ptsA;
      totalB += ptsB;
      return {
        index: idx,
        isDeciding,
        a: ptsA,
        b: ptsB,
        rawA: r.a,
        rawB: r.b,
        strikeA: r.a === 6,
        strikeB: r.b === 6,
        played: r.a !== null || r.b !== null,
      };
    }

    const ptsA = Number(r.a) || 0;
    const ptsB = Number(r.b) || 0;
    totalA += ptsA;
    totalB += ptsB;
    return {
      index: idx,
      isDeciding,
      a: ptsA,
      b: ptsB,
      played: idx <= currentRoundIndex || ptsA > 0 || ptsB > 0,
    };
  });

  const isDecidingRound = currentRoundIndex >= regularRounds;
  const hasDecidingRound = rounds.length > regularRounds;
  const isLastRegularRound = currentRoundIndex === regularRounds - 1;

  // Beer Pong early sweep detection
  const sweepWinner =
    mode === 'beer-pong'
      ? totalA >= cupTarget && totalA > totalB
        ? 'a'
        : totalB >= cupTarget && totalB > totalA
          ? 'b'
          : null
      : null;

  let leader = 'draw';
  if (totalA > totalB) leader = 'a';
  else if (totalB > totalA) leader = 'b';

  // For Kegljanje, regular play is complete once both teams threw in the final round
  const lastRound = rounds[rounds.length - 1];
  const currentRoundComplete =
    mode === 'kegljanje-s-cevjo' ? lastRound.a !== null && lastRound.b !== null : true;

  const hasRoundLimit = mode !== 'generic' || regularRounds > 1;
  const atFinalScheduledRound = currentRoundIndex === rounds.length - 1;
  const canStartDecidingRound =
    hasRoundLimit &&
    !hasDecidingRound &&
    !sweepWinner &&
    isLastRegularRound &&
    currentRoundComplete &&
    totalA === totalB;

  const isMatchFinished =
    Boolean(sweepWinner) ||
    (hasRoundLimit &&
      atFinalScheduledRound &&
      currentRoundComplete &&
      (totalA !== totalB || hasDecidingRound));

  return {
    totalA,
    totalB,
    leader,
    sweepWinner,
    roundSummaries,
    currentRoundNumber: currentRoundIndex + 1,
    isDecidingRound,
    hasDecidingRound,
    canAdvanceRound: currentRoundIndex < rounds.length - 1 && !sweepWinner,
    canPrevRound: currentRoundIndex > 0,
    canStartDecidingRound,
    isMatchFinished,
    // Cornhole alternating sides: odd rounds (1, 3, 5) throw from original side; even rounds (2, 4, 6) swap sides
    cornholeSide: (currentRoundIndex + 1) % 2 === 1 ? 'odd' : 'even',
  };
}

/**
 * Add or subtract points in the current round (Cornhole, Beer Pong, Generic).
 */
export function adjustRoundPoints(state, side, delta) {
  if (side !== 'a' && side !== 'b') return state;
  if (state.mode === 'kegljanje-s-cevjo') return state;

  const idx = state.currentRoundIndex;
  const current = state.rounds[idx];
  if (!current) return state;

  let nextVal = Math.max(0, (Number(current[side]) || 0) + delta);

  // In Beer Pong, cap cumulative hits at `cupTarget`
  if (state.mode === 'beer-pong' && delta > 0) {
    const otherRoundsTotal = state.rounds.reduce(
      (sum, r, rIdx) => (rIdx === idx ? sum : sum + (Number(r[side]) || 0)),
      0
    );
    const maxForThisRound = Math.max(0, state.cupTarget - otherRoundsTotal);
    nextVal = Math.min(nextVal, maxForThisRound);
  }

  const nextRounds = state.rounds.map((r, rIdx) =>
    rIdx === idx ? { ...r, [side]: nextVal } : r
  );
  return { ...state, rounds: nextRounds };
}

/**
 * Record bottles knocked down (0..6, or null to clear) in the current round of Gasilsko kegljanje.
 */
export function setKegljanjeBottles(state, side, bottles) {
  if (state.mode !== 'kegljanje-s-cevjo' || (side !== 'a' && side !== 'b')) {
    return state;
  }
  const idx = state.currentRoundIndex;
  const val =
    bottles === null ? null : Math.max(0, Math.min(6, Math.floor(Number(bottles) || 0)));
  const nextRounds = state.rounds.map((r, rIdx) =>
    rIdx === idx ? { ...r, [side]: val } : r
  );
  return { ...state, rounds: nextRounds };
}

/**
 * Move to next or previous round cleanly.
 */
export function stepRound(state, direction) {
  const nextIdx = state.currentRoundIndex + (direction >= 0 ? 1 : -1);
  if (nextIdx < 0 || nextIdx >= state.rounds.length) return state;
  return { ...state, currentRoundIndex: nextIdx };
}

/**
 * Append a single deciding overtime round (at most 1) when tied after regular rounds.
 */
export function addDecidingRound(state) {
  const cfg = COUNTER_MODES[state.mode];
  if (!cfg || cfg.maxDecidingRounds === 0) return state;
  if (state.rounds.length >= state.regularRounds + cfg.maxDecidingRounds) return state;

  const nextRounds = [...state.rounds, makeEmptyRound(state.mode)];
  return {
    ...state,
    rounds: nextRounds,
    currentRoundIndex: nextRounds.length - 1,
  };
}

/**
 * Change Beer Pong cup target (10 or 15) and clamp totals if needed.
 */
export function setBeerPongCupTarget(state, target) {
  if (state.mode !== 'beer-pong') return state;
  const cupTarget = target === 15 ? 15 : 10;
  return { ...state, cupTarget };
}
