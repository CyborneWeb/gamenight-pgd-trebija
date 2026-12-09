/**
 * Pure conflict-free matchup suggestion scheduler for simultaneous multi-game tournaments.
 * Strictly advisory: hosts and players can always play and enter matches in any order.
 */

import { generateRoundRobinPairs, matchKey } from './tournament.js';

/**
 * Clean & enrich activeMatches against current groups, games, and results.
 * Drops any match that already has a recorded result or references removed games/groups.
 */
export function normalizeActiveMatches(state) {
  const groups = state?.groups || [];
  const games = state?.games || [];
  const results = state?.results || {};
  const rawActive = Array.isArray(state?.activeMatches) ? state.activeMatches : [];

  const groupsById = new Map(groups.map((g) => [g.id, g]));
  const gamesById = new Map(games.map((g) => [g.id, g]));

  const valid = [];
  const seenGameIds = new Set();
  const seenGroupIds = new Set();

  for (const item of rawActive) {
    if (!item || typeof item !== 'object') continue;
    const game = gamesById.get(item.gameId);
    const groupA = groupsById.get(item.a);
    const groupB = groupsById.get(item.b);
    if (!game || !groupA || !groupB || item.a === item.b) continue;

    const key = matchKey(item.a, item.b);
    // Already finished -> automatically freed!
    if (results?.[game.id]?.[key]) continue;
    // Prevent duplicate occupation of the same game or team
    if (seenGameIds.has(game.id) || seenGroupIds.has(groupA.id) || seenGroupIds.has(groupB.id)) {
      continue;
    }

    seenGameIds.add(game.id);
    seenGroupIds.add(groupA.id);
    seenGroupIds.add(groupB.id);

    valid.push({
      gameId: game.id,
      gameName: game.name,
      key,
      a: groupA.id,
      b: groupB.id,
      aName: groupA.name,
      bName: groupB.name,
      startedAt: Number.isFinite(Number(item.startedAt)) ? Number(item.startedAt) : 0,
    });
  }

  return valid;
}

/**
 * Compute optimal conflict-free next matchup suggestions for all currently free games
 * and free teams, maximizing simultaneous games in flight while balancing team & game play counts.
 *
 * @param {object} state - Full tournament state
 * @param {{ skipSignatures?: Set<string> | string[] }} [options]
 */
export function computeMatchupSuggestions(state, options = {}) {
  const groups = state?.groups || [];
  const games = state?.games || [];
  const results = state?.results || {};
  const matchHistory = Array.isArray(state?.matchHistory) ? state.matchHistory : [];

  const activeMatches = normalizeActiveMatches(state);
  const busyGameIds = new Set(activeMatches.map((m) => m.gameId));
  const busyGroupIds = new Set();
  for (const m of activeMatches) {
    busyGroupIds.add(m.a);
    busyGroupIds.add(m.b);
  }

  const freeGroups = groups.filter((g) => !busyGroupIds.has(g.id));
  const freeGames = games.filter((g) => !busyGameIds.has(g.id));

  if (groups.length < 2 || games.length === 0 || freeGames.length === 0 || freeGroups.length < 2) {
    return {
      activeMatches,
      suggestions: [],
      freeGroups,
      busyGameIds,
      busyGroupIds,
      activeKeysByGame: buildActiveKeysByGame(activeMatches),
    };
  }

  const groupsById = new Map(groups.map((g) => [g.id, g]));
  const allPairs = generateRoundRobinPairs(groups);

  // Track played counts per group & per game for fairness balancing
  const groupPlayedCount = new Map(groups.map((g) => [g.id, 0]));
  const gamePlayedCount = new Map(games.map((g) => [g.id, 0]));

  for (const game of games) {
    const gameResults = results[game.id] || {};
    for (const pair of allPairs) {
      if (!gameResults[pair.key]) continue;
      gamePlayedCount.set(game.id, (gamePlayedCount.get(game.id) || 0) + 1);
      groupPlayedCount.set(pair.a, (groupPlayedCount.get(pair.a) || 0) + 1);
      groupPlayedCount.set(pair.b, (groupPlayedCount.get(pair.b) || 0) + 1);
    }
  }

  // Track recency (higher = played more recently) so teams that waited longer get a slight boost
  const lastPlayedIndex = new Map(groups.map((g) => [g.id, -1]));
  const pairByKey = new Map(allPairs.map((p) => [p.key, p]));
  matchHistory.forEach((entry, idx) => {
    const pair = pairByKey.get(entry?.key);
    if (!pair) return;
    lastPlayedIndex.set(pair.a, idx);
    lastPlayedIndex.set(pair.b, idx);
  });

  const skipSet =
    options.skipSignatures instanceof Set
      ? options.skipSignatures
      : new Set(Array.isArray(options.skipSignatures) ? options.skipSignatures : []);

  const maxPlayedGroup = Math.max(0, ...groupPlayedCount.values());
  const maxPlayedGame = Math.max(0, ...gamePlayedCount.values());
  const historyLen = Math.max(1, matchHistory.length);

  // Build scored candidate matchups per free game using only free teams
  const candidatesByGame = [];
  for (const game of freeGames) {
    const gameResults = results[game.id] || {};
    const gameDeficit = maxPlayedGame - (gamePlayedCount.get(game.id) || 0);
    const list = [];

    for (const pair of allPairs) {
      if (gameResults[pair.key]) continue;
      if (busyGroupIds.has(pair.a) || busyGroupIds.has(pair.b)) continue;

      const sig = `${game.id}::${pair.key}`;
      const playedA = groupPlayedCount.get(pair.a) || 0;
      const playedB = groupPlayedCount.get(pair.b) || 0;
      const teamDeficit = (maxPlayedGroup - playedA) + (maxPlayedGroup - playedB);
      const waitBonusA = 1 - (lastPlayedIndex.get(pair.a) + 1) / (historyLen + 1);
      const waitBonusB = 1 - (lastPlayedIndex.get(pair.b) + 1) / (historyLen + 1);

      // Soft penalty for skipped suggestions (still usable if it's the only match left)
      const skipPenalty = skipSet.has(sig) ? -25 : 0;
      const score = teamDeficit * 10 + gameDeficit * 6 + (waitBonusA + waitBonusB) * 2 + skipPenalty;

      list.push({
        gameId: game.id,
        gameName: game.name,
        key: pair.key,
        a: pair.a,
        b: pair.b,
        aName: groupsById.get(pair.a)?.name || pair.a,
        bName: groupsById.get(pair.b)?.name || pair.b,
        signature: sig,
        score,
      });
    }

    if (list.length > 0) {
      list.sort((x, y) => y.score - x.score);
      candidatesByGame.push({
        game,
        gamePlayed: gamePlayedCount.get(game.id) || 0,
        candidates: list,
      });
    }
  }

  // Order games with fewest options first (MRV heuristic) then least-played games first
  candidatesByGame.sort((x, y) => {
    if (x.candidates.length !== y.candidates.length) {
      return x.candidates.length - y.candidates.length;
    }
    return x.gamePlayed - y.gamePlayed;
  });

  const maxPossibleMatches = Math.min(
    candidatesByGame.length,
    Math.floor(freeGroups.length / 2)
  );

  let bestAssignment = [];
  let bestScore = -Infinity;
  let nodesVisited = 0;
  const MAX_SEARCH_NODES = 2000;

  const usedTeams = new Set();
  const current = [];

  function search(gameIdx, currentScore) {
    nodesVisited += 1;
    if (nodesVisited > MAX_SEARCH_NODES) return;

    const remainingGames = candidatesByGame.length - gameIdx;
    const remainingPairs = Math.floor((freeGroups.length - usedTeams.size) / 2);
    const optimisticTotal = current.length + Math.min(remainingGames, remainingPairs);

    if (optimisticTotal < bestAssignment.length) {
      return;
    }

    if (
      current.length > bestAssignment.length ||
      (current.length === bestAssignment.length && currentScore > bestScore)
    ) {
      bestAssignment = [...current];
      bestScore = currentScore;
    }

    if (gameIdx >= candidatesByGame.length || current.length >= maxPossibleMatches) {
      return;
    }

    const { candidates } = candidatesByGame[gameIdx];
    // Try up to 8 top available (non-conflicting) candidates for this game
    let tried = 0;
    for (let i = 0; i < candidates.length && tried < 8; i += 1) {
      const cand = candidates[i];
      if (usedTeams.has(cand.a) || usedTeams.has(cand.b)) continue;
      tried += 1;
      usedTeams.add(cand.a);
      usedTeams.add(cand.b);
      current.push(cand);
      search(gameIdx + 1, currentScore + cand.score);
      current.pop();
      usedTeams.delete(cand.a);
      usedTeams.delete(cand.b);
      if (nodesVisited > MAX_SEARCH_NODES) return;
    }

    // Also try skipping this game in case freeing its teams unlocks a better combination
    search(gameIdx + 1, currentScore);
  }

  search(0, 0);

  // Restore original tournament game order for predictable UI presentation
  const gameOrder = new Map(games.map((g, i) => [g.id, i]));
  bestAssignment.sort((x, y) => (gameOrder.get(x.gameId) ?? 0) - (gameOrder.get(y.gameId) ?? 0));

  return {
    activeMatches,
    suggestions: bestAssignment,
    freeGroups,
    busyGameIds,
    busyGroupIds,
    activeKeysByGame: buildActiveKeysByGame(activeMatches),
  };
}

function buildActiveKeysByGame(activeMatches) {
  const map = {};
  for (const m of activeMatches) {
    if (!map[m.gameId]) map[m.gameId] = new Set();
    map[m.gameId].add(m.key);
  }
  return map;
}
