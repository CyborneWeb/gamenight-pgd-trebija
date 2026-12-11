import { describe, it, expect } from 'vitest';
import {
  addDecidingRound,
  adjustRoundPoints,
  computeCounterSummary,
  createCounterState,
  scoreKegljanjeThrow,
  setBeerPongCupTarget,
  setKegljanjeBottles,
  stepRound,
} from './stationCounter.js';

describe('Station round counter logic', () => {
  it('tracks Cornhole 6 rounds, alternating sides, totals, and 1 deciding round on tie', () => {
    let state = createCounterState('cornhole');
    expect(state.rounds).toHaveLength(6);

    // Round 1 (odd side)
    state = adjustRoundPoints(state, 'a', 3); // hole
    state = adjustRoundPoints(state, 'a', 1); // board
    state = adjustRoundPoints(state, 'b', 3);
    let summary = computeCounterSummary(state);
    expect(summary.totalA).toBe(4);
    expect(summary.totalB).toBe(3);
    expect(summary.cornholeSide).toBe('odd');

    // Round 2 (even side -> swap sides)
    state = stepRound(state, 1);
    state = adjustRoundPoints(state, 'b', 1);
    summary = computeCounterSummary(state);
    expect(summary.cornholeSide).toBe('even');
    expect(summary.totalA).toBe(4);
    expect(summary.totalB).toBe(4);

    // Advance to round 6 while tied -> offers exactly 1 deciding round
    for (let i = 0; i < 4; i += 1) {
      state = stepRound(state, 1);
    }
    summary = computeCounterSummary(state);
    expect(summary.currentRoundNumber).toBe(6);
    expect(summary.canStartDecidingRound).toBe(true);

    state = addDecidingRound(state);
    expect(state.rounds).toHaveLength(7);
    expect(addDecidingRound(state).rounds).toHaveLength(7); // capped at 1 deciding round
    state = adjustRoundPoints(state, 'a', 3);
    summary = computeCounterSummary(state);
    expect(summary.isDecidingRound).toBe(true);
    expect(summary.leader).toBe('a');
    expect(summary.isMatchFinished).toBe(true);
  });

  it('caps Beer Pong hits at 10/15 cups and detects early sweep winner', () => {
    let state = createCounterState('beer-pong', { cupTarget: 10 });
    for (let i = 0; i < 12; i += 1) {
      state = adjustRoundPoints(state, 'a', 1); // should clamp at 10
    }

    const summary = computeCounterSummary(state);
    expect(summary.totalA).toBe(10);
    expect(summary.sweepWinner).toBe('a');
    expect(summary.isMatchFinished).toBe(true);
    expect(summary.canAdvanceRound).toBe(false);

    const expanded = setBeerPongCupTarget(state, 15);
    expect(computeCounterSummary(expanded).sweepWinner).toBeNull();
  });

  it('scores Gasilsko kegljanje s cevjo with Strike (6 bottles = 8 pts) across 3 rounds', () => {
    expect(scoreKegljanjeThrow(0)).toBe(0);
    expect(scoreKegljanjeThrow(5)).toBe(5);
    expect(scoreKegljanjeThrow(6)).toBe(8);

    let state = createCounterState('kegljanje-s-cevjo');
    expect(state.rounds).toHaveLength(3);

    // Round 1: A gets Strike (6 -> 8 pts), B knocks down 4
    state = setKegljanjeBottles(state, 'a', 6);
    state = setKegljanjeBottles(state, 'b', 4);
    let summary = computeCounterSummary(state);
    expect(summary.totalA).toBe(8);
    expect(summary.totalB).toBe(4);
    expect(summary.roundSummaries[0].strikeA).toBe(true);
    expect(summary.roundSummaries[0].strikeB).toBe(false);

    // Round 2 & 3
    state = stepRound(state, 1);
    state = setKegljanjeBottles(state, 'a', 2);
    state = setKegljanjeBottles(state, 'b', 5);
    state = stepRound(state, 1);
    state = setKegljanjeBottles(state, 'a', 3);
    state = setKegljanjeBottles(state, 'b', 4);

    // Tied 13 - 13 -> offers deciding round
    summary = computeCounterSummary(state);
    expect(summary.totalA).toBe(13);
    expect(summary.totalB).toBe(13);
    expect(summary.canStartDecidingRound).toBe(true);
  });

  it('tracks Metanje reševalne vrvi across 3 rounds and deciding round', () => {
    let state = createCounterState('metanje-vrvi');
    expect(state.rounds).toHaveLength(3);

    // Round 1: center (+5) + middle (+3) vs center (+5) + outer (+1)
    state = adjustRoundPoints(state, 'a', 5);
    state = adjustRoundPoints(state, 'a', 3);
    state = adjustRoundPoints(state, 'b', 5);
    state = adjustRoundPoints(state, 'b', 1);

    let summary = computeCounterSummary(state);
    expect(summary.totalA).toBe(8);
    expect(summary.totalB).toBe(6);
    expect(summary.leader).toBe('a');

    // Advance to round 3 and tie it up
    state = stepRound(state, 1);
    state = stepRound(state, 1);
    state = adjustRoundPoints(state, 'b', 1);
    state = adjustRoundPoints(state, 'b', 1);
    summary = computeCounterSummary(state);
    expect(summary.currentRoundNumber).toBe(3);
    expect(summary.canStartDecidingRound).toBe(true);

    state = addDecidingRound(state);
    expect(state.rounds).toHaveLength(4);
    expect(computeCounterSummary(state).isDecidingRound).toBe(true);
  });

  it('supports custom regularRounds overrides for official and generic games', () => {
    const customCornhole = createCounterState('cornhole', { regularRounds: 4 });
    expect(customCornhole.regularRounds).toBe(4);
    expect(customCornhole.rounds).toHaveLength(4);

    let customGeneric = createCounterState(null, { regularRounds: 3 });
    expect(customGeneric.mode).toBe('generic');
    expect(customGeneric.regularRounds).toBe(3);
    expect(customGeneric.rounds).toHaveLength(3);

    customGeneric = adjustRoundPoints(customGeneric, 'a', 2);
    customGeneric = stepRound(customGeneric, 1);
    customGeneric = stepRound(customGeneric, 1);
    customGeneric = adjustRoundPoints(customGeneric, 'b', 2);
    const summary = computeCounterSummary(customGeneric);
    expect(summary.currentRoundNumber).toBe(3);
    expect(summary.canStartDecidingRound).toBe(true);
  });
});
