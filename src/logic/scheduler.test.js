import { describe, it, expect } from 'vitest';
import { computeMatchupSuggestions, normalizeActiveMatches } from './scheduler.js';
import { createInitialState, matchKey } from './tournament.js';

function makeTournament(groupCount = 6, gameCount = 3) {
  const state = createInitialState();
  state.groups = Array.from({ length: groupCount }, (_, i) => ({
    id: `g${i + 1}`,
    name: `Skupina ${i + 1}`,
    memberIds: [`m${i + 1}`],
  }));
  state.games = Array.from({ length: gameCount }, (_, i) => ({
    id: `game${i + 1}`,
    name: `Igra ${i + 1}`,
  }));
  state.locked = true;
  return state;
}

describe('Matchup suggestion scheduler', () => {
  it('suggests maximum conflict-free simultaneous matchups across free games and teams', () => {
    const state = makeTournament(6, 3);
    const { suggestions, activeMatches } = computeMatchupSuggestions(state);

    expect(activeMatches).toHaveLength(0);
    // 6 teams and 3 games -> 3 simultaneous non-overlapping matchups
    expect(suggestions).toHaveLength(3);

    const usedGames = new Set(suggestions.map((s) => s.gameId));
    const usedTeams = new Set();
    for (const s of suggestions) {
      expect(usedTeams.has(s.a)).toBe(false);
      expect(usedTeams.has(s.b)).toBe(false);
      usedTeams.add(s.a);
      usedTeams.add(s.b);
    }
    expect(usedGames.size).toBe(3);
    expect(usedTeams.size).toBe(6);
  });

  it('respects active matches and immediately frees game & teams once a result is recorded', () => {
    const state = makeTournament(4, 2);
    // Both games are occupied: game1 (g1 vs g2), game2 (g3 vs g4)
    state.activeMatches = [
      { gameId: 'game1', key: matchKey('g1', 'g2'), a: 'g1', b: 'g2', startedAt: 1 },
      { gameId: 'game2', key: matchKey('g3', 'g4'), a: 'g3', b: 'g4', startedAt: 2 },
    ];

    const whileBusy = computeMatchupSuggestions(state);
    expect(whileBusy.activeMatches).toHaveLength(2);
    expect(whileBusy.suggestions).toHaveLength(0);
    expect(whileBusy.freeGroups).toHaveLength(0);

    // Enter result for game1 (g1 vs g2) -> game1, g1, g2 are automatically freed!
    state.results = {
      game1: { [matchKey('g1', 'g2')]: 'g1' },
    };

    const afterGame1 = computeMatchupSuggestions(state);
    expect(afterGame1.activeMatches).toHaveLength(1);
    expect(afterGame1.activeMatches[0].gameId).toBe('game2');
    expect(afterGame1.freeGroups.map((g) => g.id)).toEqual(['g1', 'g2']);
    // Only game1 is free, and g1 vs g2 already played game1 -> no valid pair for game1 yet
    expect(afterGame1.suggestions).toHaveLength(0);

    // Now game2 (g3 vs g4) also finishes -> both games & all 4 teams are free -> 2 new suggestions!
    state.results.game2 = { [matchKey('g3', 'g4')]: 'g4' };
    const afterBoth = computeMatchupSuggestions(state);
    expect(afterBoth.activeMatches).toHaveLength(0);
    expect(afterBoth.suggestions).toHaveLength(2);
    // Neither suggestion repeats an already-played match
    for (const s of afterBoth.suggestions) {
      expect(state.results[s.gameId]?.[s.key]).toBeUndefined();
    }
  });

  it('frees a game and immediately pairs freed teams with another free game if available', () => {
    const state = makeTournament(4, 2);
    // game1 is busy with g1 vs g2; game2 is free and g3 vs g4 are free
    state.activeMatches = [
      { gameId: 'game1', key: matchKey('g1', 'g2'), a: 'g1', b: 'g2', startedAt: 1 },
    ];
    const step1 = computeMatchupSuggestions(state);
    expect(step1.suggestions).toHaveLength(1);
    expect(step1.suggestions[0].gameId).toBe('game2');
    expect([step1.suggestions[0].a, step1.suggestions[0].b].sort()).toEqual(['g3', 'g4']);

    // Now g1 vs g2 finishes game1 (while game2 was still not started) -> suggests both game1 & game2!
    state.results = {
      game1: { [matchKey('g1', 'g2')]: 'g2' },
    };
    const step2 = computeMatchupSuggestions(state);
    expect(step2.activeMatches).toHaveLength(0);
    expect(step2.suggestions).toHaveLength(2);
  });

  it('balances play counts by prioritizing teams with fewer played matches and supports skipping suggestions', () => {
    const state = makeTournament(4, 1);
    // g1 & g2 already played; g3 & g4 have 0 played matches -> should suggest g3 vs g4 first
    state.results = {
      game1: { [matchKey('g1', 'g2')]: 'g1' },
    };

    const first = computeMatchupSuggestions(state);
    expect(first.suggestions).toHaveLength(1);
    expect([first.suggestions[0].a, first.suggestions[0].b].sort()).toEqual(['g3', 'g4']);

    // Skipping that suggestion proposes a different valid unplayed pairing
    const second = computeMatchupSuggestions(state, {
      skipSignatures: new Set([first.suggestions[0].signature]),
    });
    expect(second.suggestions).toHaveLength(1);
    expect(second.suggestions[0].signature).not.toBe(first.suggestions[0].signature);
  });

  it('sanitizes stale or conflicting activeMatches entries cleanly', () => {
    const state = makeTournament(4, 2);
    state.activeMatches = [
      { gameId: 'game1', a: 'g1', b: 'g2', startedAt: 1 },
      // Duplicate team g1 -> dropped
      { gameId: 'game2', a: 'g1', b: 'g3', startedAt: 2 },
      // Unknown game -> dropped
      { gameId: 'missing', a: 'g3', b: 'g4', startedAt: 3 },
    ];
    const clean = normalizeActiveMatches(state);
    expect(clean).toHaveLength(1);
    expect(clean[0].gameId).toBe('game1');
  });
});
