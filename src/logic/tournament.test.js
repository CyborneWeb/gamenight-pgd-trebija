import { describe, it, expect } from 'vitest';
import {
  DEFAULT_GAME_ROUNDS,
  DEFAULT_OFFICIAL_GAMES,
  DEFAULT_SCORING,
  VIBRANT_TEAM_COLORS,
  createInitialState,
  ensureGroupColors,
  getGameRounds,
  getGroupColor,
  getOfficialGameRuleKey,
  isLightHexColor,
  isValidHexColor,
  pickNextTeamColor,
  pickRandomTeamColors,
  sanitizeGameRounds,
  splitIntoGroups,
  generateRoundRobinPairs,
  expectedMatchCount,
  matchKey,
  computeTournamentSummary,
  computeGroupStreaks,
  computeSpecialAwards,
  pickTieBreakerGame,
  tallyTieBreakerVotes,
  resolveTieBreakerVotes,
  moveMemberToGroup,
  getPriorityGroupsForLateMember,
  addLateMemberToGroup,
  addLateGroup,
  pruneEmptyGroups,
  nextAvailableGroupName,
  renameGroup,
  sortByNameSl,
} from './tournament.js';
import { computeMatchupSuggestions } from './scheduler.js';
import { formatCount, pluralWord, PLURALS } from '../strings.sl.js';

function makeMembers(count) {
  return Array.from({ length: count }, (_, i) => ({
    id: `m_${i + 1}`,
    name: `Član ${i + 1}`,
  }));
}

function deterministicRng(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('Slovenian pluralization helper', () => {
  it('handles singular, dual, few, and other forms accurately', () => {
    expect(formatCount(0, PLURALS.member)).toBe('0 članov');
    expect(formatCount(1, PLURALS.member)).toBe('1 član');
    expect(formatCount(2, PLURALS.member)).toBe('2 člana');
    expect(formatCount(3, PLURALS.member)).toBe('3 člani');
    expect(formatCount(4, PLURALS.member)).toBe('4 člani');
    expect(formatCount(5, PLURALS.member)).toBe('5 članov');
    expect(formatCount(11, PLURALS.member)).toBe('11 članov');
    expect(formatCount(12, PLURALS.member)).toBe('12 članov');
    expect(formatCount(21, PLURALS.member)).toBe('21 članov');
    expect(formatCount(101, PLURALS.member)).toBe('101 član');
    expect(formatCount(102, PLURALS.member)).toBe('102 člana');
    expect(formatCount(103, PLURALS.member)).toBe('103 člani');
    expect(formatCount(105, PLURALS.member)).toBe('105 članov');
  });

  it('handles groups, games, matches, and decimal points', () => {
    expect(formatCount(1, PLURALS.group)).toBe('1 skupina');
    expect(formatCount(2, PLURALS.group)).toBe('2 skupini');
    expect(formatCount(3, PLURALS.group)).toBe('3 skupine');
    expect(formatCount(5, PLURALS.group)).toBe('5 skupin');

    expect(formatCount(1, PLURALS.game)).toBe('1 igra');
    expect(formatCount(2, PLURALS.game)).toBe('2 igri');
    expect(formatCount(4, PLURALS.game)).toBe('4 igre');
    expect(formatCount(6, PLURALS.game)).toBe('6 iger');

    expect(formatCount(1, PLURALS.match)).toBe('1 tekma');
    expect(formatCount(2, PLURALS.match)).toBe('2 tekmi');
    expect(formatCount(3, PLURALS.match)).toBe('3 tekme');
    expect(formatCount(10, PLURALS.match)).toBe('10 tekem');

    expect(formatCount(0.5, PLURALS.point)).toBe('0,5 točke');
    expect(formatCount(1, PLURALS.point)).toBe('1 točka');
    expect(formatCount(2, PLURALS.point)).toBe('2 točki');
    expect(formatCount(5, PLURALS.point)).toBe('5 točk');
    expect(pluralWord(3, PLURALS.spectator)).toBe('gledalci');
  });

  it('sorts Slovenian names with diacritics properly', () => {
    const sorted = sortByNameSl(['Žan', 'Cene', 'Črt', 'Špela', 'Simon', 'Ana']);
    expect(sorted).toEqual(['Ana', 'Cene', 'Črt', 'Simon', 'Špela', 'Žan']);
  });
});

describe('Group splitting', () => {
  it('splits evenly when divisible', () => {
    const members = makeMembers(12);
    const groups = splitIntoGroups(members, 4, 'extra', deterministicRng());
    expect(groups).toHaveLength(3);
    expect(groups.map((g) => g.memberIds.length)).toEqual([4, 4, 4]);
    expect(groups.map((g) => g.name)).toEqual(['Skupina 1', 'Skupina 2', 'Skupina 3']);
    const flat = groups.flatMap((g) => g.memberIds);
    expect(new Set(flat).size).toBe(12);
  });

  it('creates an extra smaller group in "extra" leftover mode', () => {
    const members = makeMembers(10);
    const groups = splitIntoGroups(members, 4, 'extra', deterministicRng());
    expect(groups).toHaveLength(3);
    expect(groups.map((g) => g.memberIds.length)).toEqual([4, 4, 2]);
    expect(new Set(groups.flatMap((g) => g.memberIds)).size).toBe(10);
  });

  it('distributes leftovers into existing groups in "distribute" mode', () => {
    const members = makeMembers(10);
    const groups = splitIntoGroups(members, 4, 'distribute', deterministicRng());
    expect(groups).toHaveLength(2);
    expect(groups.map((g) => g.memberIds.length)).toEqual([5, 5]);
    expect(new Set(groups.flatMap((g) => g.memberIds)).size).toBe(10);
  });

  it('handles uneven distribution across 3 groups in "distribute" mode', () => {
    const members = makeMembers(11);
    const groups = splitIntoGroups(members, 3, 'distribute', deterministicRng());
    expect(groups).toHaveLength(3);
    expect(groups.map((g) => g.memberIds.length)).toEqual([4, 4, 3]);
    expect(new Set(groups.flatMap((g) => g.memberIds)).size).toBe(11);
  });

  it('moves a member between groups cleanly', () => {
    const groups = [
      { id: 'g1', name: 'Skupina 1', memberIds: ['m1', 'm2'] },
      { id: 'g2', name: 'Skupina 2', memberIds: ['m3'] },
    ];
    const updated = moveMemberToGroup(groups, 'm1', 'g2');
    expect(updated[0].memberIds).toEqual(['m2']);
    expect(updated[1].memberIds).toEqual(['m3', 'm1']);
  });
});

describe('Round-robin match generation', () => {
  it('generates n*(n-1)/2 unique pairs per game', () => {
    for (const n of [0, 1, 2, 3, 4, 5, 8]) {
      const groups = Array.from({ length: n }, (_, i) => ({ id: `g_${i}` }));
      const pairs = generateRoundRobinPairs(groups);
      expect(pairs).toHaveLength((n * (n - 1)) / 2);
      expect(expectedMatchCount(n)).toBe((n * (n - 1)) / 2);
      const uniqueKeys = new Set(pairs.map((p) => p.key));
      expect(uniqueKeys.size).toBe(pairs.length);
    }
  });

  it('produces symmetric canonical match keys', () => {
    expect(matchKey('grp_a', 'grp_b')).toBe(matchKey('grp_b', 'grp_a'));
  });
});

describe('Leaderboard ranking and tie detection', () => {
  function baseState() {
    const state = createInitialState();
    state.locked = true;
    state.groups = [
      { id: 'g1', name: 'Skupina 1', memberIds: ['m1'] },
      { id: 'g2', name: 'Skupina 2', memberIds: ['m2'] },
      { id: 'g3', name: 'Skupina 3', memberIds: ['m3'] },
    ];
    state.games = [
      { id: 'game1', name: 'Pikado' },
      { id: 'game2', name: 'Šnops' },
    ];
    state.scoring = { ...DEFAULT_SCORING };
    return state;
  }

  it('ranks groups by points and detects a clear winner', () => {
    const state = baseState();
    state.results = {
      game1: {
        [matchKey('g1', 'g2')]: 'g1',
        [matchKey('g1', 'g3')]: 'g1',
        [matchKey('g2', 'g3')]: 'draw',
      },
      game2: {
        [matchKey('g1', 'g2')]: 'g1',
        [matchKey('g1', 'g3')]: 'draw',
        [matchKey('g2', 'g3')]: 'g2',
      },
    };

    const summary = computeTournamentSummary(state);
    expect(summary.allRegularMatchesPlayed).toBe(true);
    expect(summary.totalPlayedMatches).toBe(6);
    expect(summary.totalRegularMatches).toBe(6);
    expect(summary.winnerId).toBe('g1');
    expect(summary.needsTieBreaker).toBe(false);

    expect(summary.rows.map((r) => [r.groupId, r.points, r.wins, r.draws, r.losses, r.rank])).toEqual([
      ['g1', 3.5, 3, 1, 0, 1],
      ['g2', 1.5, 1, 1, 2, 2],
      ['g3', 1, 0, 2, 2, 3],
    ]);
    expect(summary.rows[0].perGame).toEqual({ game1: 2, game2: 1.5 });
  });

  it('detects a tie for first place and resolves via tie-breaker round', () => {
    const state = baseState();
    // g1 and g2 both finish with 2.5 points, g3 with 1 point
    state.results = {
      game1: {
        [matchKey('g1', 'g2')]: 'g1',
        [matchKey('g1', 'g3')]: 'g1',
        [matchKey('g2', 'g3')]: 'g2',
      },
      game2: {
        [matchKey('g1', 'g2')]: 'g2',
        [matchKey('g1', 'g3')]: 'draw',
        [matchKey('g2', 'g3')]: 'draw',
      },
    };

    const tiedSummary = computeTournamentSummary(state);
    expect(tiedSummary.allRegularMatchesPlayed).toBe(true);
    expect(tiedSummary.winnerId).toBeNull();
    expect(tiedSummary.needsTieBreaker).toBe(true);
    expect(tiedSummary.nextTieBreakerGroupIds.sort()).toEqual(['g1', 'g2']);
    expect(tiedSummary.rows[0].rank).toBe(1);
    expect(tiedSummary.rows[1].rank).toBe(1);
    expect(tiedSummary.rows[2].rank).toBe(3);

    // Round 1 tie-breaker ends in a draw -> still needs another tie-breaker
    state.tieBreakers = [
      {
        id: 'tb1',
        gameId: 'game1',
        groupIds: ['g1', 'g2'],
        results: { [matchKey('g1', 'g2')]: 'draw' },
      },
    ];
    const stillTied = computeTournamentSummary(state);
    expect(stillTied.winnerId).toBeNull();
    expect(stillTied.needsTieBreaker).toBe(true);
    expect(stillTied.nextTieBreakerGroupIds.sort()).toEqual(['g1', 'g2']);

    // Round 2 tie-breaker: g2 wins!
    state.tieBreakers.push({
      id: 'tb2',
      gameId: 'game2',
      groupIds: ['g1', 'g2'],
      results: { [matchKey('g1', 'g2')]: 'g2' },
    });
    const resolved = computeTournamentSummary(state);
    expect(resolved.winnerId).toBe('g2');
    expect(resolved.wonViaTieBreaker).toBe(true);
    expect(resolved.needsTieBreaker).toBe(false);
    expect(resolved.rows[0].groupId).toBe('g2');
    expect(resolved.rows[0].isWinner).toBe(true);
  });

  it('prefers unused games when picking a tie-breaker game and falls back when exhausted', () => {
    const games = [
      { id: 'game1', name: 'Pikado' },
      { id: 'game2', name: 'Šnops' },
    ];
    const picked = pickTieBreakerGame(games, ['game1'], () => 0);
    expect(picked.id).toBe('game2');

    const fallback = pickTieBreakerGame(games, ['game1', 'game2'], () => 0);
    expect(fallback.id).toBe('game1');
  });
});

describe('Late-arriving member assignment', () => {
  function lockedTournamentState() {
    const state = createInitialState();
    state.groupSize = 4;
    state.locked = true;
    state.members = makeMembers(10);
    state.groups = [
      { id: 'g1', name: 'Skupina 1', memberIds: ['m_1', 'm_2', 'm_3', 'm_4'] },
      { id: 'g2', name: 'Skupina 2', memberIds: ['m_5', 'm_6', 'm_7', 'm_8'] },
      { id: 'g3', name: 'Skupina 3', memberIds: ['m_9', 'm_10'] },
    ];
    state.games = [{ id: 'game1', name: 'Pikado' }];
    state.results = { game1: { [matchKey('g1', 'g2')]: 'g1' } };
    return state;
  }

  it('prioritizes under-filled groups over full groups and preserves scores', () => {
    const state = lockedTournamentState();
    const { priorityIds, underfullIds } = getPriorityGroupsForLateMember(state.groups, 4);
    expect(underfullIds).toEqual(['g3']);
    expect(priorityIds).toEqual(['g3']);

    // First latecomer goes to g3 (2 -> 3)
    const r1 = addLateMemberToGroup(state, 'Marko Kovač', null, () => 0);
    expect(r1.ok).toBe(true);
    expect(r1.group.id).toBe('g3');
    expect(r1.nextState.members).toHaveLength(11);
    expect(r1.nextState.groups[2].memberIds).toHaveLength(3);
    // Existing tournament lock and scores stay intact
    expect(r1.nextState.locked).toBe(true);
    expect(r1.nextState.results).toEqual(state.results);

    // Second latecomer also goes to g3 (3 -> 4)
    const r2 = addLateMemberToGroup(r1.nextState, 'Tina Zupan', null, () => 0);
    expect(r2.ok).toBe(true);
    expect(r2.group.id).toBe('g3');
    expect(r2.nextState.groups[2].memberIds).toHaveLength(4);

    // Now all groups are full (4, 4, 4); third latecomer picks from all smallest groups
    const p3 = getPriorityGroupsForLateMember(r2.nextState.groups, 4);
    expect(p3.underfullIds).toEqual([]);
    expect(p3.priorityIds).toEqual(['g1', 'g2', 'g3']);
    const r3 = addLateMemberToGroup(r2.nextState, 'Luka Vidmar', null, () => 0);
    expect(r3.ok).toBe(true);
    expect(r3.group.id).toBe('g1'); // 5, 4, 4

    // Fourth latecomer sees (5, 4, 4) -> only g2 and g3 have priority
    const p4 = getPriorityGroupsForLateMember(r3.nextState.groups, 4);
    expect(p4.priorityIds).toEqual(['g2', 'g3']);
  });

  it('allows manual group selection and rejects empty or duplicate names', () => {
    const state = lockedTournamentState();
    expect(addLateMemberToGroup(state, '   ').error).toBe('empty');
    expect(addLateMemberToGroup(state, 'član 1').error).toBe('duplicate');

    const manual = addLateMemberToGroup(state, 'Petra Horvat', 'g2');
    expect(manual.ok).toBe(true);
    expect(manual.group.id).toBe('g2');
    expect(manual.nextState.groups[1].memberIds).toHaveLength(5);
  });

  it('prunes empty groups cleanly before locking', () => {
    const groups = [
      { id: 'g1', name: 'Skupina 1', memberIds: ['m1', 'm2'] },
      { id: 'g2', name: 'Skupina 2', memberIds: [] },
      { id: 'g3', name: 'Skupina 3', memberIds: ['m3'] },
      { id: 'g4', name: 'Skupina 4', memberIds: [] },
    ];
    const pruned = pruneEmptyGroups(groups);
    expect(pruned.map((g) => g.id)).toEqual(['g1', 'g3']);
    expect(nextAvailableGroupName(pruned)).toBe('Skupina 4');
  });

  it('adds a new latecomer group into all game matrices without deleting existing results', () => {
    const state = lockedTournamentState();
    state.games = [
      { id: 'game1', name: 'Pikado' },
      { id: 'game2', name: 'Kegljanje' },
    ];
    // Complete all 3 matches in game1 and 1 match in game2
    state.results = {
      game1: {
        [matchKey('g1', 'g2')]: 'g1',
        [matchKey('g1', 'g3')]: 'g1',
        [matchKey('g2', 'g3')]: 'draw',
      },
      game2: {
        [matchKey('g1', 'g2')]: 'g2',
      },
    };
    state.winnerRevealed = true;
    state.winnerEvent = { winnerId: 'g1', timestamp: 123 };

    const res = addLateGroup(state, 'Zamudniki', ['Miha Kovač', 'Sara Novak']);
    expect(res.ok).toBe(true);
    expect(res.group.name).toBe('Zamudniki');
    expect(res.members).toHaveLength(2);
    expect(res.nextState.groups).toHaveLength(4);
    expect(res.nextState.members).toHaveLength(12);

    // Existing match results are 100% preserved
    expect(res.nextState.results).toEqual(state.results);
    // Obsolete completion flags are cleared because new unplayed matches exist
    expect(res.nextState.winnerRevealed).toBe(false);
    expect(res.nextState.winnerEvent).toBeNull();

    // Every game's round-robin matrix expands from 3 matches to 6 matches (4 groups -> C(4,2) = 6)
    const summary = computeTournamentSummary(res.nextState);
    expect(summary.rows).toHaveLength(4);
    expect(summary.gameProgress.game1).toEqual({ played: 3, total: 6, isComplete: false });
    expect(summary.gameProgress.game2).toEqual({ played: 1, total: 6, isComplete: false });
    expect(summary.totalPlayedMatches).toBe(4);
    expect(summary.totalRegularMatches).toBe(12);
    expect(summary.rows.find((r) => r.groupId === 'g1').points).toBe(2);
    expect(summary.rows.find((r) => r.groupId === res.group.id).points).toBe(0);
  });

  it('rejects empty or duplicate member lists when creating a new latecomer group', () => {
    const state = lockedTournamentState();
    expect(addLateGroup(state, 'Nova', []).error).toBe('empty_members');
    expect(addLateGroup(state, 'Nova', ['   ']).error).toBe('empty_members');
    expect(addLateGroup(state, 'Nova', ['Član 1', 'Novi']).error).toBe('duplicate_member');
    expect(addLateGroup(state, 'Nova', ['Ana', 'ana']).error).toBe('duplicate_member');
  });
});

describe('Tie-breaker game voting resolution', () => {
  const games = [
    { id: 'game1', name: 'Pikado' },
    { id: 'game2', name: 'Kegljanje' },
    { id: 'game3', name: 'Štrbunk' },
  ];

  it('picks the winning game directly when one game strictly leads in votes', () => {
    const tally = tallyTieBreakerVotes(games, {
      g1: 'game2',
      g2: 'game2',
      g3: 'game1',
    });
    expect(tally.totalVotes).toBe(3);
    expect(tally.maxVotes).toBe(2);
    expect(tally.topGames.map((g) => g.id)).toEqual(['game2']);

    const resolved = resolveTieBreakerVotes(games, {
      g1: 'game2',
      g2: 'game2',
      g3: 'game1',
    });
    expect(resolved.ok).toBe(true);
    expect(resolved.mode).toBe('majority');
    expect(resolved.chosenGame.id).toBe('game2');
    expect(resolved.candidateGameIds).toEqual(['game2']);
  });

  it('draws strictly among the top-voted games when votes are tied', () => {
    const votes = { g1: 'game1', g2: 'game3' };
    const first = resolveTieBreakerVotes(games, votes, () => 0);
    expect(first.ok).toBe(true);
    expect(first.mode).toBe('draw');
    expect(first.candidateGameIds).toEqual(['game1', 'game3']);
    expect(first.chosenGame.id).toBe('game1');

    const second = resolveTieBreakerVotes(games, votes, () => 0.99);
    expect(second.ok).toBe(true);
    expect(second.mode).toBe('draw');
    expect(second.candidateGameIds).toEqual(['game1', 'game3']);
    expect(second.chosenGame.id).toBe('game3');
  });

  it('handles 3-way and partial ties by restricting draw to highest vote getters only', () => {
    // 2 votes for game1, 2 votes for game2, 1 vote for game3 -> draw ONLY between game1 & game2
    const votes = { g1: 'game1', g2: 'game1', g3: 'game2', g4: 'game2', g5: 'game3' };
    const resolved = resolveTieBreakerVotes(games, votes, () => 0.7);
    expect(resolved.ok).toBe(true);
    expect(resolved.mode).toBe('draw');
    expect(resolved.candidateGameIds).toEqual(['game1', 'game2']);
    expect(resolved.chosenGame.id).toBe('game2');

    expect(resolveTieBreakerVotes(games, {}).ok).toBe(false);
  });
});

describe('Win streaks, bonus points, and special awards', () => {
  function sampleTournament() {
    const state = createInitialState();
    state.members = makeMembers(6);
    state.games = [
      { id: 'game1', name: 'Pikado' },
      { id: 'game2', name: 'Kegljanje' },
    ];
    state.groups = [
      { id: 'g1', name: 'Ekipa A', memberIds: ['m_1', 'm_2'] },
      { id: 'g2', name: 'Ekipa B', memberIds: ['m_3', 'm_4'] },
      { id: 'g3', name: 'Ekipa C', memberIds: ['m_5', 'm_6'] },
    ];
    state.locked = true;
    return state;
  }

  it('tracks chronological current and best win streaks across games', () => {
    const state = sampleTournament();
    const k12 = matchKey('g1', 'g2');
    const k13 = matchKey('g1', 'g3');
    const k23 = matchKey('g2', 'g3');

    state.results = {
      game1: { [k12]: 'g1', [k13]: 'g1', [k23]: 'draw' },
      game2: { [k12]: 'g1', [k13]: 'g3', [k23]: 'g2' },
    };
    // Chronological order: g1 wins 3 in a row, then loses to g3 at the end
    state.matchHistory = [
      { gameId: 'game1', key: k12, value: 'g1', at: 1 },
      { gameId: 'game1', key: k13, value: 'g1', at: 2 },
      { gameId: 'game1', key: k23, value: 'draw', at: 3 },
      { gameId: 'game2', key: k12, value: 'g1', at: 4 },
      { gameId: 'game2', key: k23, value: 'g2', at: 5 },
      { gameId: 'game2', key: k13, value: 'g3', at: 6 },
    ];

    const streaks = computeGroupStreaks(state.groups, state.games, state.results, state.matchHistory);
    expect(streaks.get('g1')).toEqual({ currentStreak: 0, bestStreak: 3 });
    expect(streaks.get('g2')).toEqual({ currentStreak: 1, bestStreak: 1 });
    expect(streaks.get('g3')).toEqual({ currentStreak: 1, bestStreak: 1 });

    // If g1 hadn't lost the final match, currentStreak would be 3
    delete state.results.game2[k13];
    const streaksLive = computeGroupStreaks(state.groups, state.games, state.results, state.matchHistory);
    expect(streaksLive.get('g1')).toEqual({ currentStreak: 3, bestStreak: 3 });
  });

  it('includes bonus and penalty points in standings and computes special awards', () => {
    const state = sampleTournament();
    const k12 = matchKey('g1', 'g2');
    const k13 = matchKey('g1', 'g3');
    const k23 = matchKey('g2', 'g3');

    // Match points: g1 = 3 (wins game1 & 1 in game2), g2 = 2.5 (draw + 2 wins?), wait:
    // game1: g1 beats g2, g1 beats g3, g2 draws g3 -> g1: 2, g2: 0.5, g3: 0.5
    // game2: g2 beats g1, g2 beats g3, g1 draws g3 -> g1: 0.5, g2: 2, g3: 0.5
    // Match totals: g1 = 2.5, g2 = 2.5, g3 = 1
    state.results = {
      game1: { [k12]: 'g1', [k13]: 'g1', [k23]: 'draw' },
      game2: { [k12]: 'g2', [k23]: 'g2', [k13]: 'draw' },
    };
    state.matchHistory = [
      { gameId: 'game1', key: k12, value: 'g1', at: 1 },
      { gameId: 'game1', key: k13, value: 'g1', at: 2 },
      { gameId: 'game1', key: k23, value: 'draw', at: 3 },
      { gameId: 'game2', key: k12, value: 'g2', at: 4 },
      { gameId: 'game2', key: k23, value: 'g2', at: 5 },
      { gameId: 'game2', key: k13, value: 'draw', at: 6 },
    ];
    // Quiz bonus breaks the tie in favor of g2 (+2 pts) and gives g3 -0.5 penalty
    state.bonusPoints = [
      { id: 'bp1', groupId: 'g2', points: 2, reason: 'Kviz', createdAt: 10 },
      { id: 'bp2', groupId: 'g3', points: -0.5, reason: 'Kazen', createdAt: 11 },
    ];

    const summary = computeTournamentSummary(state);
    expect(summary.hasBonusPoints).toBe(true);
    expect(summary.winnerId).toBe('g2');
    expect(summary.rows.map((r) => [r.groupId, r.points, r.bonusPoints])).toEqual([
      ['g2', 4.5, 2],
      ['g1', 2.5, 0],
      ['g3', 0.5, -0.5],
    ]);

    const awards = computeSpecialAwards(summary, state.games);
    expect(awards.map((a) => a.type)).toEqual([
      'hot-streak',
      'game-king',
      'game-king',
      'bonus-king',
      'draw-king',
    ]);
    expect(awards.find((a) => a.id === 'hot-streak').winners).toEqual(['Ekipa B', 'Ekipa A']);
    expect(awards.find((a) => a.id === 'game-king-game1').winners).toEqual(['Ekipa A']);
    expect(awards.find((a) => a.id === 'game-king-game2').winners).toEqual(['Ekipa B']);
    expect(awards.find((a) => a.id === 'bonus-king').winners).toEqual(['Ekipa B']);
    expect(awards.find((a) => a.id === 'draw-king').winners).toEqual(['Ekipa C']);
  });
});

describe('Mid-tournament group renaming and funny name picker', () => {
  it('preserves all scores, match progress, streaks, bonus points, active matches, and tie-breakers on rename', () => {
    const state = createInitialState();
    state.members = makeMembers(6);
    state.games = [
      { id: 'game1', name: 'Pikado' },
      { id: 'game2', name: 'Kegljanje' },
    ];
    state.groups = [
      { id: 'g1', name: 'Skupina 1', memberIds: ['m_1', 'm_2'] },
      { id: 'g2', name: 'Skupina 2', memberIds: ['m_3', 'm_4'] },
      { id: 'g3', name: 'Skupina 3', memberIds: ['m_5', 'm_6'] },
    ];
    state.locked = true;

    const k12 = matchKey('g1', 'g2');
    const k13 = matchKey('g1', 'g3');
    const k23 = matchKey('g2', 'g3');

    state.results = {
      game1: { [k12]: 'g1', [k13]: 'g1', [k23]: 'draw' },
      game2: { [k12]: 'g1' },
    };
    state.matchHistory = [
      { gameId: 'game1', key: k12, value: 'g1', at: 1 },
      { gameId: 'game1', key: k13, value: 'g1', at: 2 },
      { gameId: 'game1', key: k23, value: 'draw', at: 3 },
      { gameId: 'game2', key: k12, value: 'g1', at: 4 },
    ];
    state.activeMatches = [
      { gameId: 'game2', key: k13, a: 'g1', b: 'g3', startedAt: 5 },
    ];
    state.bonusPoints = [
      { id: 'bp1', groupId: 'g1', points: 1.5, reason: 'Kviz', createdAt: 6 },
    ];
    state.tieBreakers = [
      { id: 'tb1', gameId: 'game1', groupIds: ['g1', 'g2'], results: { [k12]: 'g1' } },
    ];
    state.winnerEvent = { winnerId: 'g1', timestamp: 99 };
    state.winnerRevealed = true;

    const beforeSummary = computeTournamentSummary(state);
    const outcome = renameGroup(state, 'g1', '  Hidrant na špricer  ');

    expect(outcome.ok).toBe(true);
    expect(outcome.previousName).toBe('Skupina 1');
    expect(outcome.group.name).toBe('Hidrant na špricer');

    const next = outcome.nextState;
    expect(next.locked).toBe(true);
    expect(next.results).toEqual(state.results);
    expect(next.matchHistory).toEqual(state.matchHistory);
    expect(next.activeMatches).toEqual(state.activeMatches);
    expect(next.bonusPoints).toEqual(state.bonusPoints);
    expect(next.tieBreakers).toEqual(state.tieBreakers);
    expect(next.winnerEvent).toEqual(state.winnerEvent);
    expect(next.winnerRevealed).toBe(true);

    const afterSummary = computeTournamentSummary(next);
    expect(afterSummary.totalPlayedMatches).toBe(beforeSummary.totalPlayedMatches);
    expect(afterSummary.totalRegularMatches).toBe(beforeSummary.totalRegularMatches);

    const renamedRow = afterSummary.rows.find((r) => r.groupId === 'g1');
    const oldRow = beforeSummary.rows.find((r) => r.groupId === 'g1');
    expect(renamedRow.name).toBe('Hidrant na špricer');
    expect(renamedRow.points).toBe(oldRow.points);
    expect(renamedRow.wins).toBe(oldRow.wins);
    expect(renamedRow.draws).toBe(oldRow.draws);
    expect(renamedRow.losses).toBe(oldRow.losses);
    expect(renamedRow.bonusPoints).toBe(1.5);
    expect(renamedRow.currentStreak).toBe(3);
    expect(renamedRow.perGame).toEqual(oldRow.perGame);

    // Active matches and matchup suggestions reflect the new name immediately
    const schedule = computeMatchupSuggestions(next);
    expect(schedule.activeMatches[0].aName).toBe('Hidrant na špricer');

    // Special awards also use the renamed group name
    const awards = computeSpecialAwards(afterSummary, next.games);
    expect(awards.find((a) => a.id === 'hot-streak').winners).toEqual(['Hidrant na špricer']);
  });

  it('validates empty, duplicate, and unknown group renames cleanly', () => {
    const state = createInitialState();
    state.groups = [
      { id: 'g1', name: 'Skupina 1', memberIds: [] },
      { id: 'g2', name: 'Gasilci žeje', memberIds: [] },
    ];

    expect(renameGroup(state, 'g1', '   ')).toEqual({ ok: false, error: 'empty' });
    expect(renameGroup(state, 'missing', 'Novo ime')).toEqual({
      ok: false,
      error: 'not_found',
    });
    expect(renameGroup(state, 'g1', 'gasilci ŽEJE')).toEqual({
      ok: false,
      error: 'duplicate',
    });

    // Changing casing of its own name is allowed
    const recase = renameGroup(state, 'g2', 'GASILCI ŽEJE');
    expect(recase.ok).toBe(true);
    expect(recase.group.name).toBe('GASILCI ŽEJE');
  });
});

describe('Hardcoded official games and rules mapping', () => {
  it('preloads all 4 official games in initial state', () => {
    const state = createInitialState();
    expect(state.games).toHaveLength(4);
    expect(state.games.map((g) => g.id)).toEqual([
      'cornhole',
      'beer-pong',
      'kegljanje-s-cevjo',
      'metanje-vrvi',
    ]);
    expect(state.games).toEqual(DEFAULT_OFFICIAL_GAMES);
  });

  it('matches official rule keys by id or Slovenian game name', () => {
    expect(getOfficialGameRuleKey({ id: 'cornhole', name: 'Cornhole' })).toBe('cornhole');
    expect(getOfficialGameRuleKey({ id: 'g_1', name: 'Štrbunk' })).toBe('cornhole');
    expect(getOfficialGameRuleKey({ id: 'g_2', name: 'Beer Pong' })).toBe('beer-pong');
    expect(getOfficialGameRuleKey({ id: 'g_3', name: 'Kegljanje s cevjo' })).toBe(
      'kegljanje-s-cevjo'
    );
    expect(getOfficialGameRuleKey({ id: 'g_5', name: 'Metanje reševalne vrvi' })).toBe(
      'metanje-vrvi'
    );
    expect(getOfficialGameRuleKey({ id: 'g_4', name: 'Pikado' })).toBeNull();
  });

  it('resolves and sanitizes custom per-game round counts', () => {
    expect(getGameRounds({ id: 'cornhole', name: 'Cornhole' })).toBe(6);
    expect(getGameRounds({ id: 'kegljanje-s-cevjo', name: 'Kegljanje' })).toBe(3);
    expect(getGameRounds({ id: 'g_custom', name: 'Pikado' })).toBe(1);

    const custom = sanitizeGameRounds({
      cornhole: 4,
      'beer-pong': 8,
      g_custom: 5,
      invalid: -2,
      huge: 999,
    });
    expect(custom.cornhole).toBe(4);
    expect(custom['beer-pong']).toBe(8);
    expect(custom['kegljanje-s-cevjo']).toBe(DEFAULT_GAME_ROUNDS['kegljanje-s-cevjo']);
    expect(custom.g_custom).toBe(5);
    expect(custom.invalid).toBeUndefined();
    expect(custom.huge).toBe(50);

    expect(getGameRounds({ id: 'cornhole', name: 'Cornhole' }, custom)).toBe(4);
    expect(getGameRounds({ id: 'g_custom', name: 'Pikado' }, custom)).toBe(5);
  });

  it('assigns distinct vibrant random colors to teams on split and late-group creation', () => {
    const members = Array.from({ length: 12 }, (_, i) => ({
      id: `m${i + 1}`,
      name: `Član ${i + 1}`,
    }));
    const groups = splitIntoGroups(members, 3, 'extra');
    expect(groups).toHaveLength(4);

    const colors = groups.map((g) => g.color);
    for (const c of colors) {
      expect(isValidHexColor(c)).toBe(true);
      expect(VIBRANT_TEAM_COLORS).toContain(c);
    }
    // Distinct colors across all 4 teams
    expect(new Set(colors).size).toBe(4);

    // Works even for more teams than curated palette size
    const manyColors = pickRandomTeamColors(20);
    expect(manyColors).toHaveLength(20);
    expect(manyColors.every((c) => isValidHexColor(c))).toBe(true);
    expect(new Set(manyColors).size).toBe(20);

    // Late group picks an unused vibrant color
    const nextColor = pickNextTeamColor(groups);
    expect(isValidHexColor(nextColor)).toBe(true);
    expect(colors).not.toContain(nextColor);

    // Backfills legacy groups without color
    const legacy = [
      { id: 'g1', name: 'Skupina 1', memberIds: ['m1'] },
      { id: 'g2', name: 'Skupina 2', memberIds: ['m2'], color: '#EF4444' },
    ];
    const colored = ensureGroupColors(legacy);
    expect(isValidHexColor(colored[0].color)).toBe(true);
    expect(colored[1].color).toBe('#EF4444');
    expect(getGroupColor(colored[1], 0)).toBe('#EF4444');
    expect(isLightHexColor('#EAB308')).toBe(true);
    expect(isLightHexColor('#1D4ED8')).toBe(false);
  });
});
