import { describe, it, expect } from 'vitest';
import { buildPodiumEntries, isResultsSealed } from './podium.js';
import { computeTournamentSummary, createInitialState, matchKey } from './tournament.js';
import { extractSyncState } from './sharing.js';

describe('podium and announcement sealing logic', () => {
  function finishedFourGroupState() {
    const state = createInitialState();
    state.members = [
      { id: 'm1', name: 'Ana' },
      { id: 'm2', name: 'Bojan' },
      { id: 'm3', name: 'Cene' },
      { id: 'm4', name: 'Darja' },
    ];
    state.games = [{ id: 'game1', name: 'Pikado' }];
    state.groups = [
      { id: 'g1', name: 'Gasilci A', memberIds: ['m1'] },
      { id: 'g2', name: 'Gasilci B', memberIds: ['m2'] },
      { id: 'g3', name: 'Gasilci C', memberIds: ['m3'] },
      { id: 'g4', name: 'Gasilci D', memberIds: ['m4'] },
    ];
    state.locked = true;
    // g1 beats all (3 pts), g2 beats g3 & g4 (2 pts), g3 beats g4 (1 pt), g4 (0 pts)
    state.results = {
      game1: {
        [matchKey('g1', 'g2')]: 'g1',
        [matchKey('g1', 'g3')]: 'g1',
        [matchKey('g1', 'g4')]: 'g1',
        [matchKey('g2', 'g3')]: 'g2',
        [matchKey('g2', 'g4')]: 'g2',
        [matchKey('g3', 'g4')]: 'g3',
      },
    };
    return state;
  }

  it('seals standings when winner is decided but not yet revealed (except static snapshots)', () => {
    const state = finishedFourGroupState();
    const summary = computeTournamentSummary(state);

    expect(summary.winnerId).toBe('g1');
    expect(isResultsSealed(summary, state, 'host')).toBe(true);
    expect(isResultsSealed(summary, state, 'watch')).toBe(true);
    expect(isResultsSealed(summary, state, 'snapshot')).toBe(false);

    const revealedState = { ...state, winnerRevealed: true };
    expect(isResultsSealed(summary, revealedState, 'host')).toBe(false);
    expect(isResultsSealed(summary, revealedState, 'watch')).toBe(false);
  });

  it('orders Top 3 podium entries from 3rd place up to 1st place with member lists', () => {
    const state = finishedFourGroupState();
    const summary = computeTournamentSummary(state);
    const entries = buildPodiumEntries(summary, state.members);

    expect(entries).toHaveLength(3);
    expect(entries.map((e) => e.slot)).toEqual([3, 2, 1]);
    expect(entries.map((e) => e.rank)).toEqual([3, 2, 1]);
    expect(entries.map((e) => e.name)).toEqual(['Gasilci C', 'Gasilci B', 'Gasilci A']);
    expect(entries[2].isWinner).toBe(true);
    expect(entries[2].members.map((m) => m.name)).toEqual(['Ana']);
  });

  it('handles 2-group tournaments by revealing 2nd place then 1st place', () => {
    const state = createInitialState();
    state.members = [
      { id: 'm1', name: 'Ana' },
      { id: 'm2', name: 'Bojan' },
    ];
    state.games = [{ id: 'game1', name: 'Pikado' }];
    state.groups = [
      { id: 'g1', name: 'Ekipa 1', memberIds: ['m1'] },
      { id: 'g2', name: 'Ekipa 2', memberIds: ['m2'] },
    ];
    state.locked = true;
    state.results = {
      game1: { [matchKey('g1', 'g2')]: 'g2' },
    };

    const summary = computeTournamentSummary(state);
    const entries = buildPodiumEntries(summary, state.members);
    expect(entries).toHaveLength(2);
    expect(entries.map((e) => e.slot)).toEqual([2, 1]);
    expect(entries.map((e) => e.name)).toEqual(['Ekipa 1', 'Ekipa 2']);
    expect(entries[1].isWinner).toBe(true);
  });

  it('preserves winnerRevealed backward compatibility in extractSyncState', () => {
    const legacyRevealed = extractSyncState({
      winnerEvent: { winnerId: 'g1', timestamp: 12345 },
    });
    expect(legacyRevealed.winnerRevealed).toBe(true);

    const freshSealed = extractSyncState({
      winnerEvent: null,
      winnerRevealed: false,
    });
    expect(freshSealed.winnerRevealed).toBe(false);
  });
});
