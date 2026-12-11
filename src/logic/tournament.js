/**
 * Pure tournament, group splitting, round-robin, leaderboard, and tie-breaker logic.
 * Kept strictly independent from React and animation code.
 */

export const DEFAULT_SCORING = {
  win: 1,
  draw: 0.5,
  loss: 0,
};

export const DEFAULT_OFFICIAL_GAMES = [
  { id: 'cornhole', name: 'Cornhole' },
  { id: 'beer-pong', name: 'Beer Pong' },
  { id: 'kegljanje-s-cevjo', name: 'Kegljanje' },
  { id: 'metanje-vrvi', name: 'Metanje reševalne vrvi' },
];

export const DEFAULT_GAME_ROUNDS = {
  cornhole: 6,
  'beer-pong': 6,
  'kegljanje-s-cevjo': 3,
  'metanje-vrvi': 3,
};

export const MIN_GAME_ROUNDS = 1;
export const MAX_GAME_ROUNDS = 50;

// High-saturation, vibrant team colors (no muted/washed-out tones)
export const VIBRANT_TEAM_COLORS = [
  '#EF4444', // vivid red
  '#F97316', // bright orange
  '#EAB308', // electric gold
  '#22C55E', // vibrant emerald
  '#06B6D4', // electric cyan
  '#3B82F6', // royal blue
  '#8B5CF6', // vivid violet
  '#EC4899', // hot pink
  '#10B981', // bright mint
  '#F43F5E', // punchy rose
  '#6366F1', // electric indigo
  '#14B8A6', // bright turquoise
  '#D946EF', // neon fuchsia
  '#84CC16', // electric lime
  '#0EA5E9', // vivid sky blue
  '#FF5722', // fiery vermilion
];

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function hslToHex(h, s, l) {
  const hue = ((h % 360) + 360) % 360;
  const sat = s / 100;
  const light = l / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (v) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/**
 * Validate a 6-digit hex color string.
 */
export function isValidHexColor(value) {
  return typeof value === 'string' && HEX_COLOR_RE.test(value);
}

/**
 * Return true if a hex color is perceptually bright (so dark text reads better on top of it).
 */
export function isLightHexColor(hex) {
  if (!isValidHexColor(hex)) return false;
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  // WCAG perceived luminance approximation
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.68;
}

/**
 * Pick `count` distinct vibrant colors in random order.
 * Beyond the curated palette size, generates high-saturation golden-angle HSL colors.
 */
export function pickRandomTeamColors(count, rng = Math.random) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n === 0) return [];
  const shuffled = shuffleArray(VIBRANT_TEAM_COLORS, rng);
  if (n <= shuffled.length) return shuffled.slice(0, n);
  const out = [...shuffled];
  const baseHue = Math.floor(rng() * 360);
  for (let i = out.length; i < n; i += 1) {
    out.push(hslToHex(baseHue + i * 137.508, 90, 50));
  }
  return out;
}

/**
 * Pick a random vibrant color not yet used by `existingGroups` (when possible).
 */
export function pickNextTeamColor(existingGroups = [], rng = Math.random) {
  const used = new Set(
    (existingGroups || [])
      .map((g) => (isValidHexColor(g?.color) ? g.color.toUpperCase() : null))
      .filter(Boolean)
  );
  const available = VIBRANT_TEAM_COLORS.filter((c) => !used.has(c.toUpperCase()));
  if (available.length > 0) {
    const idx = Math.floor(rng() * available.length);
    return available[Math.min(idx, available.length - 1)];
  }
  return hslToHex(Math.floor(rng() * 360), 90, 50);
}

/**
 * Resolve a group's vibrant color (falling back deterministically if missing).
 */
export function getGroupColor(group, fallbackIndex = 0) {
  if (isValidHexColor(group?.color)) return group.color;
  const idx = Math.abs(Math.floor(Number(fallbackIndex) || 0)) % VIBRANT_TEAM_COLORS.length;
  return VIBRANT_TEAM_COLORS[idx];
}

/**
 * Backfill vibrant colors for any legacy groups missing a valid `color` property.
 */
export function ensureGroupColors(groups, rng = Math.random) {
  if (!Array.isArray(groups) || groups.length === 0) return groups || [];
  let changed = false;
  const result = [];
  for (const grp of groups) {
    if (isValidHexColor(grp?.color)) {
      result.push(grp);
    } else {
      changed = true;
      result.push({ ...grp, color: pickNextTeamColor(result, rng) });
    }
  }
  return changed ? result : groups;
}

const EPS = 1e-9;

/**
 * Resolve a game object to one of the hardcoded official rule keys, or null for custom games.
 */
export function getOfficialGameRuleKey(game) {
  if (!game) return null;
  if (
    game.id === 'cornhole' ||
    game.id === 'beer-pong' ||
    game.id === 'kegljanje-s-cevjo' ||
    game.id === 'metanje-vrvi'
  ) {
    return game.id;
  }
  const key = nameKey(game.name);
  if (key.includes('cornhole') || key.includes('štrbunk')) return 'cornhole';
  if (key.includes('beer pong') || key.includes('beerpong')) return 'beer-pong';
  if (key.includes('kegljanje')) return 'kegljanje-s-cevjo';
  if (key.includes('reševaln') || key.includes('vrv')) return 'metanje-vrvi';
  return null;
}

/**
 * Normalize a raw per-game round count map into valid clamped integers (1..50),
 * always ensuring defaults exist for the 4 official games.
 */
export function sanitizeGameRounds(raw) {
  const clean = { ...DEFAULT_GAME_ROUNDS };
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [key, val] of Object.entries(raw)) {
      const n = Math.round(Number(val));
      if (typeof key === 'string' && key && Number.isFinite(n) && n >= MIN_GAME_ROUNDS) {
        clean[key] = Math.min(MAX_GAME_ROUNDS, n);
      }
    }
  }
  return clean;
}

/**
 * Resolve the configured number of regular rounds for a given game.
 */
export function getGameRounds(game, gameRoundsMap = null) {
  if (!game) return 1;
  const ruleKey = getOfficialGameRuleKey(game);
  const candidates = [
    gameRoundsMap && game.id ? gameRoundsMap[game.id] : undefined,
    gameRoundsMap && ruleKey ? gameRoundsMap[ruleKey] : undefined,
    ruleKey ? DEFAULT_GAME_ROUNDS[ruleKey] : undefined,
  ];
  for (const val of candidates) {
    const n = Math.round(Number(val));
    if (Number.isFinite(n) && n >= MIN_GAME_ROUNDS) {
      return Math.min(MAX_GAME_ROUNDS, n);
    }
  }
  return 1;
}

/**
 * Create a clean initial tournament state preloaded with the official games.
 */
export function createInitialState() {
  return {
    members: [],
    games: DEFAULT_OFFICIAL_GAMES.map((g) => ({ ...g })),
    groupSize: 4,
    leftoverMode: 'extra', // 'extra' | 'distribute'
    groups: [],
    locked: false,
    scoring: { ...DEFAULT_SCORING },
    gameRounds: { ...DEFAULT_GAME_ROUNDS },
    results: {},
    matchHistory: [],
    activeMatches: [],
    bonusPoints: [],
    tieBreakers: [],
    tieBreakerEvent: null,
    winnerEvent: null,
    winnerRevealed: false,
    shuffleId: 0,
  };
}

/**
 * Generate a simple unique ID with a readable prefix.
 */
export function createId(prefix = 'id') {
  const rand = Math.random().toString(36).slice(2, 8);
  const time = Date.now().toString(36).slice(-4);
  return `${prefix}_${time}${rand}`;
}

/**
 * Trim and collapse internal whitespace for names.
 */
export function normalizeName(name) {
  return String(name ?? '').trim().replace(/\s+/g, ' ');
}

/**
 * Case-insensitive comparison key for Slovenian names.
 */
export function nameKey(name) {
  return normalizeName(name).toLocaleLowerCase('sl');
}

/**
 * Sort objects with a `name` property (or strings) alphabetically in Slovenian.
 */
export function sortByNameSl(items) {
  return [...items].sort((a, b) => {
    const nameA = typeof a === 'string' ? a : a.name;
    const nameB = typeof b === 'string' ? b : b.name;
    return nameA.localeCompare(nameB, 'sl', { sensitivity: 'base' });
  });
}

/**
 * Fisher-Yates shuffle returning a new array.
 * @template T
 * @param {T[]} list
 * @param {() => number} [rng]
 * @returns {T[]}
 */
export function shuffleArray(list, rng = Math.random) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Split members randomly into groups.
 *
 * @param {Array<{id: string, name: string}>} members
 * @param {number} groupSize - Target number of members per group (>= 1)
 * @param {'extra' | 'distribute'} leftoverMode
 * @param {() => number} [rng]
 * @param {(index: number) => string} [nameForGroup] - 1-based group namer
 * @returns {Array<{id: string, name: string, memberIds: string[]}>}
 */
export function splitIntoGroups(
  members,
  groupSize,
  leftoverMode = 'extra',
  rng = Math.random,
  nameForGroup = (n) => `Skupina ${n}`
) {
  if (!Array.isArray(members) || members.length === 0) {
    return [];
  }

  const size = Math.max(1, Math.floor(Number(groupSize) || 1));
  const shuffled = shuffleArray(members, rng);
  const total = shuffled.length;

  if (total <= size) {
    const [color] = pickRandomTeamColors(1, rng);
    return [
      {
        id: createId('grp'),
        name: nameForGroup(1),
        color,
        memberIds: shuffled.map((m) => m.id),
      },
    ];
  }

  const buckets = [];

  if (leftoverMode === 'distribute') {
    const numGroups = Math.max(1, Math.floor(total / size));
    for (let i = 0; i < numGroups; i += 1) {
      buckets.push([]);
    }
    // First assign `size` members to each base group
    let cursor = 0;
    for (let g = 0; g < numGroups; g += 1) {
      for (let k = 0; k < size; k += 1) {
        buckets[g].push(shuffled[cursor].id);
        cursor += 1;
      }
    }
    // Distribute remaining members round-robin across existing groups
    let targetGroup = 0;
    while (cursor < total) {
      buckets[targetGroup].push(shuffled[cursor].id);
      cursor += 1;
      targetGroup = (targetGroup + 1) % numGroups;
    }
  } else {
    // 'extra': full groups of `size`, plus one smaller leftover group if needed
    for (let i = 0; i < total; i += size) {
      buckets.push(shuffled.slice(i, i + size).map((m) => m.id));
    }
  }

  const colors = pickRandomTeamColors(buckets.length, rng);
  return buckets.map((memberIds, idx) => ({
    id: createId('grp'),
    name: nameForGroup(idx + 1),
    color: colors[idx],
    memberIds,
  }));
}

/**
 * Canonical match key for a pair of group IDs (order-independent).
 */
export function matchKey(groupAId, groupBId) {
  return groupAId < groupBId ? `${groupAId}::${groupBId}` : `${groupBId}::${groupAId}`;
}

/**
 * Generate all unique round-robin match pairs for a list of groups (upper triangle).
 * Total pairs = n * (n - 1) / 2.
 *
 * @param {Array<{id: string}> | string[]} groups
 * @returns {Array<{a: string, b: string, key: string}>}
 */
export function generateRoundRobinPairs(groups) {
  const ids = groups.map((g) => (typeof g === 'string' ? g : g.id));
  const pairs = [];
  for (let i = 0; i < ids.length; i += 1) {
    for (let j = i + 1; j < ids.length; j += 1) {
      pairs.push({
        a: ids[i],
        b: ids[j],
        key: matchKey(ids[i], ids[j]),
      });
    }
  }
  return pairs;
}

/**
 * Expected number of matches for n groups in one round-robin game.
 */
export function expectedMatchCount(groupCount) {
  const n = Math.max(0, Math.floor(Number(groupCount) || 0));
  return (n * (n - 1)) / 2;
}

/**
 * Round floating point score values neatly to avoid 0.30000000000000004 artifacts.
 */
function cleanPoints(n) {
  return Math.round((Number(n) || 0) * 1000) / 1000;
}

/**
 * Compute standings for a single tie-breaker round (only among its participating groupIds).
 */
export function computeTieBreakerStandings(round, groupsById, scoring = DEFAULT_SCORING) {
  const groupIds = round.groupIds || [];
  const pairs = generateRoundRobinPairs(groupIds);
  const results = round.results || {};
  const stats = new Map();

  for (const gid of groupIds) {
    stats.set(gid, {
      groupId: gid,
      name: groupsById.get(gid)?.name ?? gid,
      wins: 0,
      draws: 0,
      losses: 0,
      played: 0,
      points: 0,
    });
  }

  let playedMatches = 0;
  for (const pair of pairs) {
    const res = results[pair.key];
    if (!res) continue;
    const rowA = stats.get(pair.a);
    const rowB = stats.get(pair.b);
    if (!rowA || !rowB) continue;

    if (res === 'draw') {
      playedMatches += 1;
      rowA.draws += 1;
      rowB.draws += 1;
      rowA.played += 1;
      rowB.played += 1;
      rowA.points = cleanPoints(rowA.points + scoring.draw);
      rowB.points = cleanPoints(rowB.points + scoring.draw);
    } else if (res === pair.a) {
      playedMatches += 1;
      rowA.wins += 1;
      rowB.losses += 1;
      rowA.played += 1;
      rowB.played += 1;
      rowA.points = cleanPoints(rowA.points + scoring.win);
      rowB.points = cleanPoints(rowB.points + scoring.loss);
    } else if (res === pair.b) {
      playedMatches += 1;
      rowB.wins += 1;
      rowA.losses += 1;
      rowA.played += 1;
      rowB.played += 1;
      rowB.points = cleanPoints(rowB.points + scoring.win);
      rowA.points = cleanPoints(rowA.points + scoring.loss);
    }
  }

  const rows = [...stats.values()].sort((a, b) => {
    if (Math.abs(b.points - a.points) > EPS) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.name.localeCompare(b.name, 'sl', { sensitivity: 'base' });
  });

  const totalMatches = pairs.length;
  const isComplete = totalMatches > 0 && playedMatches === totalMatches;
  let tiedLeaderIds = [];
  let winnerId = null;

  if (isComplete && rows.length > 0) {
    const topPoints = rows[0].points;
    tiedLeaderIds = rows
      .filter((r) => Math.abs(r.points - topPoints) <= EPS)
      .map((r) => r.groupId);
    if (tiedLeaderIds.length === 1) {
      winnerId = tiedLeaderIds[0];
    }
  }

  return {
    rows,
    playedMatches,
    totalMatches,
    isComplete,
    tiedLeaderIds,
    winnerId,
  };
}

/**
 * Compute chronological current & best win streaks for every group across all regular games.
 * Uses `matchHistory` when available and falls back to iterating `results` for legacy states.
 */
export function computeGroupStreaks(groups, games, results = {}, matchHistory = []) {
  const streaks = new Map();
  for (const g of groups || []) {
    streaks.set(g.id, { currentStreak: 0, bestStreak: 0 });
  }

  const validGames = new Set((games || []).map((g) => g.id));
  const pairs = generateRoundRobinPairs(groups || []);
  const pairByKey = new Map(pairs.map((p) => [p.key, p]));

  // Build ordered timeline: matchHistory entries that still match current results,
  // followed by any played matches not present in matchHistory (legacy backups).
  const ordered = [];
  const seen = new Set();

  if (Array.isArray(matchHistory)) {
    for (const entry of matchHistory) {
      if (!entry || !validGames.has(entry.gameId)) continue;
      const pair = pairByKey.get(entry.key);
      if (!pair) continue;
      const currentVal = results?.[entry.gameId]?.[entry.key];
      if (!currentVal) continue;
      const sig = `${entry.gameId}::${entry.key}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      ordered.push({ pair, winner: currentVal });
    }
  }

  for (const game of games || []) {
    const gameResults = results?.[game.id] || {};
    for (const pair of pairs) {
      const sig = `${game.id}::${pair.key}`;
      if (seen.has(sig)) continue;
      const val = gameResults[pair.key];
      if (!val) continue;
      seen.add(sig);
      ordered.push({ pair, winner: val });
    }
  }

  for (const { pair, winner } of ordered) {
    const statA = streaks.get(pair.a);
    const statB = streaks.get(pair.b);
    if (!statA || !statB) continue;

    if (winner === pair.a) {
      statA.currentStreak += 1;
      if (statA.currentStreak > statA.bestStreak) statA.bestStreak = statA.currentStreak;
      statB.currentStreak = 0;
    } else if (winner === pair.b) {
      statB.currentStreak += 1;
      if (statB.currentStreak > statB.bestStreak) statB.bestStreak = statB.currentStreak;
      statA.currentStreak = 0;
    } else if (winner === 'draw') {
      statA.currentStreak = 0;
      statB.currentStreak = 0;
    }
  }

  return streaks;
}

/**
 * Compute full tournament leaderboard, per-game progress, streaks, bonus points,
 * tie detection, and overall winner state.
 */
export function computeTournamentSummary(state) {
  const groups = state.groups || [];
  const games = state.games || [];
  const results = state.results || {};
  const matchHistory = state.matchHistory || [];
  const bonusPointsList = Array.isArray(state.bonusPoints) ? state.bonusPoints : [];
  const scoring = state.scoring || DEFAULT_SCORING;
  const tieBreakers = state.tieBreakers || [];

  const groupsById = new Map(groups.map((g) => [g.id, g]));
  const pairs = generateRoundRobinPairs(groups);
  const matchesPerGame = pairs.length;
  const streaksByGroup = computeGroupStreaks(groups, games, results, matchHistory);

  const stats = new Map();
  groups.forEach((g, idx) => {
    const perGame = {};
    for (const game of games) {
      perGame[game.id] = 0;
    }
    const streakInfo = streaksByGroup.get(g.id) || { currentStreak: 0, bestStreak: 0 };
    stats.set(g.id, {
      groupId: g.id,
      name: g.name,
      color: getGroupColor(g, idx),
      memberIds: g.memberIds,
      wins: 0,
      draws: 0,
      losses: 0,
      played: 0,
      matchPoints: 0,
      bonusPoints: 0,
      bonusEntries: [],
      points: 0,
      perGame,
      currentStreak: streakInfo.currentStreak,
      bestStreak: streakInfo.bestStreak,
      rank: 1,
      isTiedForFirst: false,
      isWinner: false,
    });
  });

  const gameProgress = {};
  let totalPlayedMatches = 0;
  const totalRegularMatches = matchesPerGame * games.length;

  for (const game of games) {
    const gameResults = results[game.id] || {};
    let playedInGame = 0;

    for (const pair of pairs) {
      const res = gameResults[pair.key];
      if (!res) continue;
      const rowA = stats.get(pair.a);
      const rowB = stats.get(pair.b);
      if (!rowA || !rowB) continue;

      if (res === 'draw') {
        playedInGame += 1;
        rowA.draws += 1;
        rowB.draws += 1;
        rowA.played += 1;
        rowB.played += 1;
        rowA.matchPoints = cleanPoints(rowA.matchPoints + scoring.draw);
        rowB.matchPoints = cleanPoints(rowB.matchPoints + scoring.draw);
        rowA.perGame[game.id] = cleanPoints(rowA.perGame[game.id] + scoring.draw);
        rowB.perGame[game.id] = cleanPoints(rowB.perGame[game.id] + scoring.draw);
      } else if (res === pair.a) {
        playedInGame += 1;
        rowA.wins += 1;
        rowB.losses += 1;
        rowA.played += 1;
        rowB.played += 1;
        rowA.matchPoints = cleanPoints(rowA.matchPoints + scoring.win);
        rowB.matchPoints = cleanPoints(rowB.matchPoints + scoring.loss);
        rowA.perGame[game.id] = cleanPoints(rowA.perGame[game.id] + scoring.win);
        rowB.perGame[game.id] = cleanPoints(rowB.perGame[game.id] + scoring.loss);
      } else if (res === pair.b) {
        playedInGame += 1;
        rowB.wins += 1;
        rowA.losses += 1;
        rowA.played += 1;
        rowB.played += 1;
        rowB.matchPoints = cleanPoints(rowB.matchPoints + scoring.win);
        rowA.matchPoints = cleanPoints(rowA.matchPoints + scoring.loss);
        rowB.perGame[game.id] = cleanPoints(rowB.perGame[game.id] + scoring.win);
        rowA.perGame[game.id] = cleanPoints(rowA.perGame[game.id] + scoring.loss);
      }
    }

    totalPlayedMatches += playedInGame;
    gameProgress[game.id] = {
      played: playedInGame,
      total: matchesPerGame,
      isComplete: matchesPerGame > 0 && playedInGame === matchesPerGame,
    };
  }

  // Apply bonus/penalty points (e.g. quiz, mini-challenges)
  let totalBonusEntries = 0;
  for (const entry of bonusPointsList) {
    if (!entry || typeof entry.groupId !== 'string') continue;
    const pts = Number(entry.points);
    if (!Number.isFinite(pts) || Math.abs(pts) <= EPS) continue;
    const row = stats.get(entry.groupId);
    if (!row) continue;
    totalBonusEntries += 1;
    row.bonusPoints = cleanPoints(row.bonusPoints + pts);
    row.bonusEntries.push(entry);
  }

  for (const row of stats.values()) {
    row.points = cleanPoints(row.matchPoints + row.bonusPoints);
  }

  const rows = [...stats.values()].sort((a, b) => {
    if (Math.abs(b.points - a.points) > EPS) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.name.localeCompare(b.name, 'sl', { sensitivity: 'base' });
  });

  // Assign standard competition ranks based on points (1, 1, 3, ...)
  for (let i = 0; i < rows.length; i += 1) {
    if (i === 0) {
      rows[i].rank = 1;
    } else if (Math.abs(rows[i].points - rows[i - 1].points) <= EPS) {
      rows[i].rank = rows[i - 1].rank;
    } else {
      rows[i].rank = i + 1;
    }
  }

  const allRegularMatchesPlayed =
    Boolean(state.locked) &&
    totalRegularMatches > 0 &&
    totalPlayedMatches === totalRegularMatches;

  let regularTiedLeaderIds = [];
  if (rows.length > 0 && (totalPlayedMatches > 0 || totalBonusEntries > 0)) {
    const topPoints = rows[0].points;
    regularTiedLeaderIds = rows
      .filter((r) => Math.abs(r.points - topPoints) <= EPS)
      .map((r) => r.groupId);
  }

  // Evaluate tie-breaker rounds if regular play finished in a tie
  const tieBreakerStandings = tieBreakers.map((round) =>
    computeTieBreakerStandings(round, groupsById, scoring)
  );

  let winnerId = null;
  let wonViaTieBreaker = false;
  let needsTieBreaker = false;
  let nextTieBreakerGroupIds = [];
  let activeTieBreakerIndex = -1;

  if (allRegularMatchesPlayed && rows.length >= 2) {
    if (regularTiedLeaderIds.length === 1) {
      winnerId = regularTiedLeaderIds[0];
    } else if (regularTiedLeaderIds.length > 1) {
      if (tieBreakers.length === 0) {
        needsTieBreaker = true;
        nextTieBreakerGroupIds = regularTiedLeaderIds;
      } else {
        const lastIndex = tieBreakers.length - 1;
        const lastStanding = tieBreakerStandings[lastIndex];
        activeTieBreakerIndex = lastIndex;

        if (!lastStanding.isComplete) {
          // Latest tie-breaker round is still being played
          needsTieBreaker = false;
        } else if (lastStanding.winnerId) {
          winnerId = lastStanding.winnerId;
          wonViaTieBreaker = true;
        } else {
          // Still tied after the latest round -> need another round among the remaining tied leaders
          needsTieBreaker = true;
          nextTieBreakerGroupIds =
            lastStanding.tiedLeaderIds.length > 1
              ? lastStanding.tiedLeaderIds
              : tieBreakers[lastIndex].groupIds;
        }
      }
    }
  }

  // If a tie-breaker winner was decided, promote them to top of display rows and mark winner
  if (winnerId) {
    rows.sort((a, b) => {
      if (a.groupId === winnerId) return -1;
      if (b.groupId === winnerId) return 1;
      if (Math.abs(b.points - a.points) > EPS) return b.points - a.points;
      if (b.wins !== a.wins) return b.wins - a.wins;
      return a.name.localeCompare(b.name, 'sl', { sensitivity: 'base' });
    });
    for (let i = 0; i < rows.length; i += 1) {
      rows[i].isWinner = rows[i].groupId === winnerId;
      rows[i].isTiedForFirst = false;
      if (wonViaTieBreaker) {
        if (i === 0) rows[i].rank = 1;
        else if (i === 1) rows[i].rank = 2;
        else if (Math.abs(rows[i].points - rows[i - 1].points) <= EPS && rows[i - 1].rank !== 1) {
          rows[i].rank = rows[i - 1].rank;
        } else {
          rows[i].rank = i + 1;
        }
      }
    }
  } else if (allRegularMatchesPlayed && regularTiedLeaderIds.length > 1) {
    const activeTiedSet = new Set(
      nextTieBreakerGroupIds.length > 0
        ? nextTieBreakerGroupIds
        : activeTieBreakerIndex >= 0
          ? tieBreakers[activeTieBreakerIndex].groupIds
          : regularTiedLeaderIds
    );
    for (const row of rows) {
      row.isTiedForFirst = activeTiedSet.has(row.groupId);
    }
  }

  return {
    rows,
    gameProgress,
    totalPlayedMatches,
    totalRegularMatches,
    totalBonusEntries,
    hasBonusPoints: totalBonusEntries > 0,
    allRegularMatchesPlayed,
    regularTiedLeaderIds,
    tieBreakerStandings,
    activeTieBreakerIndex,
    needsTieBreaker,
    nextTieBreakerGroupIds,
    winnerId,
    wonViaTieBreaker,
  };
}

/**
 * Compute special end-of-evening fun awards from tournament summary and game standings.
 * Pure & deterministic — returns an ordered list of awards ready for display.
 *
 * @param {object} summary - Output of computeTournamentSummary
 * @param {Array<{id: string, name: string}>} games
 */
export function computeSpecialAwards(summary, games = []) {
  const rows = summary?.rows || [];
  if (rows.length < 2 || !summary?.totalPlayedMatches) {
    return [];
  }

  const awards = [];

  // 1. Hot Streak of the Evening (longest consecutive win streak >= 2)
  const maxBestStreak = Math.max(0, ...rows.map((r) => r.bestStreak || 0));
  if (maxBestStreak >= 2) {
    const winners = rows.filter((r) => r.bestStreak === maxBestStreak).map((r) => r.name);
    awards.push({
      id: 'hot-streak',
      type: 'hot-streak',
      tone: 'fire',
      winners,
      value: maxBestStreak,
    });
  }

  // 2. Masters of Each Individual Game
  for (const game of games || []) {
    const prog = summary.gameProgress?.[game.id];
    if (!prog || prog.played === 0) continue;
    const maxGamePts = Math.max(...rows.map((r) => r.perGame?.[game.id] ?? 0));
    if (maxGamePts <= EPS) continue;
    const topRows = rows.filter((r) => Math.abs((r.perGame?.[game.id] ?? 0) - maxGamePts) <= EPS);
    // Avoid awarding "master of game" if literally every single team tied for the same score
    if (topRows.length >= rows.length) continue;
    awards.push({
      id: `game-king-${game.id}`,
      type: 'game-king',
      tone: 'gold',
      gameName: game.name,
      winners: topRows.map((r) => r.name),
      value: maxGamePts,
    });
  }

  // 3. Quiz / Bonus Challenge Masters (if positive bonus points were awarded)
  const maxBonus = Math.max(0, ...rows.map((r) => r.bonusPoints || 0));
  if (maxBonus > EPS) {
    const bonusWinners = rows
      .filter((r) => Math.abs((r.bonusPoints || 0) - maxBonus) <= EPS)
      .map((r) => r.name);
    if (bonusWinners.length < rows.length) {
      awards.push({
        id: 'bonus-king',
        type: 'bonus-king',
        tone: 'bonus',
        winners: bonusWinners,
        value: maxBonus,
      });
    }
  }

  // 4. Kings of Draws (most draws >= 1, when not everyone is tied)
  const maxDraws = Math.max(0, ...rows.map((r) => r.draws || 0));
  if (maxDraws >= 1) {
    const drawWinners = rows.filter((r) => r.draws === maxDraws).map((r) => r.name);
    if (drawWinners.length < rows.length) {
      awards.push({
        id: 'draw-king',
        type: 'draw-king',
        tone: 'silver',
        winners: drawWinners,
        value: maxDraws,
      });
    }
  }

  return awards;
}

/**
 * Randomly pick a game for a tie-breaker round.
 * Prefers games not already used in previous tie-breaker rounds,
 * falling back to any approved game if all have been used (or only one exists).
 *
 * @param {Array<{id: string, name: string}>} games
 * @param {string[]} [previousGameIds]
 * @param {() => number} [rng]
 * @returns {{id: string, name: string} | null}
 */
export function pickTieBreakerGame(games, previousGameIds = [], rng = Math.random) {
  if (!Array.isArray(games) || games.length === 0) return null;
  const used = new Set(previousGameIds);
  const unused = games.filter((g) => !used.has(g.id));
  const pool = unused.length > 0 ? unused : games;
  const idx = Math.floor(rng() * pool.length);
  return pool[Math.min(idx, pool.length - 1)];
}

/**
 * Tally team votes for a tie-breaker game deterministically.
 *
 * @param {Array<{id: string, name: string}>} games
 * @param {Record<string, string>} votesByGroupId - map of groupId -> gameId
 * @returns {{ totalVotes: number, counts: Record<string, number>, maxVotes: number, topGames: Array<{id: string, name: string}> }}
 */
export function tallyTieBreakerVotes(games, votesByGroupId = {}) {
  const validGames = Array.isArray(games) ? games : [];
  const gamesById = new Map(validGames.map((g) => [g.id, g]));
  const counts = {};
  let totalVotes = 0;

  for (const gameId of Object.values(votesByGroupId || {})) {
    if (!gameId || !gamesById.has(gameId)) continue;
    counts[gameId] = (counts[gameId] || 0) + 1;
    totalVotes += 1;
  }

  let maxVotes = 0;
  for (const c of Object.values(counts)) {
    if (c > maxVotes) maxVotes = c;
  }

  const topGames =
    maxVotes > 0 ? validGames.filter((g) => counts[g.id] === maxVotes) : [];

  return { totalVotes, counts, maxVotes, topGames };
}

/**
 * Resolve team votes for a tie-breaker game:
 * - If a single game strictly leads in votes, returns it directly (`mode: 'majority'`).
 * - If multiple games tie for the most votes, draws randomly among the top-voted games (`mode: 'draw'`).
 *
 * @param {Array<{id: string, name: string}>} games
 * @param {Record<string, string>} votesByGroupId
 * @param {() => number} [rng]
 */
export function resolveTieBreakerVotes(games, votesByGroupId = {}, rng = Math.random) {
  const { totalVotes, counts, maxVotes, topGames } = tallyTieBreakerVotes(
    games,
    votesByGroupId
  );

  if (totalVotes === 0 || topGames.length === 0) {
    return { ok: false, error: 'no_votes' };
  }

  if (topGames.length === 1) {
    return {
      ok: true,
      mode: 'majority',
      chosenGame: topGames[0],
      candidateGameIds: [topGames[0].id],
      counts,
      maxVotes,
    };
  }

  const idx = Math.floor(rng() * topGames.length);
  const chosenGame = topGames[Math.min(idx, topGames.length - 1)];
  return {
    ok: true,
    mode: 'draw',
    chosenGame,
    candidateGameIds: topGames.map((g) => g.id),
    counts,
    maxVotes,
  };
}

/**
 * Move a member from their current group to a target group.
 * Returns a new groups array without mutating inputs.
 */
export function moveMemberToGroup(groups, memberId, targetGroupId) {
  return groups.map((group) => {
    const withoutMember = group.memberIds.filter((id) => id !== memberId);
    if (group.id === targetGroupId) {
      return { ...group, memberIds: [...withoutMember, memberId] };
    }
    return { ...group, memberIds: withoutMember };
  });
}

/**
 * Determine which existing groups should have priority for a late-arriving member.
 * Priority rule:
 *   1. Groups with fewer than `groupSize` members (not yet full) always take priority,
 *      specifically those with the fewest members among them.
 *   2. If all groups already have at least `groupSize` members, groups with the fewest
 *      members overall take priority.
 *
 * @param {Array<{id: string, name: string, memberIds: string[]}>} groups
 * @param {number} groupSize
 * @returns {{ priorityIds: string[], underfullIds: string[] }}
 */
export function getPriorityGroupsForLateMember(groups, groupSize) {
  if (!Array.isArray(groups) || groups.length === 0) {
    return { priorityIds: [], underfullIds: [] };
  }
  const targetSize = Math.max(1, Math.floor(Number(groupSize) || 1));
  const underfull = groups.filter((g) => g.memberIds.length < targetSize);
  const pool = underfull.length > 0 ? underfull : groups;
  const minCount = Math.min(...pool.map((g) => g.memberIds.length));
  const priorityIds = pool
    .filter((g) => g.memberIds.length === minCount)
    .map((g) => g.id);

  return {
    priorityIds,
    underfullIds: underfull.map((g) => g.id),
  };
}

/**
 * Add a late-arriving member to an existing group without resetting tournament scores.
 * If `preferredGroupId` is null/empty, picks automatically from priority (underfull / smallest) groups.
 *
 * @param {object} state
 * @param {string} rawName
 * @param {string | null} [preferredGroupId]
 * @param {() => number} [rng]
 * @returns {{ ok: boolean, error?: 'empty' | 'duplicate' | 'no_groups' | 'invalid_group', member?: object, group?: object, nextState?: object }}
 */
export function addLateMemberToGroup(state, rawName, preferredGroupId = null, rng = Math.random) {
  const cleanName = normalizeName(rawName);
  if (!cleanName) {
    return { ok: false, error: 'empty' };
  }
  const key = nameKey(cleanName);
  if ((state.members || []).some((m) => nameKey(m.name) === key)) {
    return { ok: false, error: 'duplicate' };
  }
  const groups = state.groups || [];
  if (groups.length === 0) {
    return { ok: false, error: 'no_groups' };
  }

  let targetGroup = null;
  if (preferredGroupId) {
    targetGroup = groups.find((g) => g.id === preferredGroupId) || null;
    if (!targetGroup) {
      return { ok: false, error: 'invalid_group' };
    }
  } else {
    const { priorityIds } = getPriorityGroupsForLateMember(groups, state.groupSize);
    const chosenIdx = Math.floor(rng() * priorityIds.length);
    const chosenId = priorityIds[Math.min(chosenIdx, priorityIds.length - 1)];
    targetGroup = groups.find((g) => g.id === chosenId) || groups[0];
  }

  const newMember = { id: createId('m'), name: cleanName };
  const nextGroups = groups.map((g) =>
    g.id === targetGroup.id ? { ...g, memberIds: [...g.memberIds, newMember.id] } : g
  );

  return {
    ok: true,
    member: newMember,
    group: targetGroup,
    nextState: {
      ...state,
      members: [...(state.members || []), newMember],
      groups: nextGroups,
    },
  };
}

/**
 * Remove groups that have zero members (e.g. after moving all members out before locking).
 * Returns a new array without mutating inputs.
 */
export function pruneEmptyGroups(groups) {
  if (!Array.isArray(groups)) return [];
  return groups.filter((g) => Array.isArray(g?.memberIds) && g.memberIds.length > 0);
}

/**
 * Generate the next available default group name (e.g. "Skupina 5") that does not
 * collide with existing group names.
 */
export function nextAvailableGroupName(groups, nameForGroup = (n) => `Skupina ${n}`) {
  const used = new Set((groups || []).map((g) => nameKey(g.name)));
  let index = (groups || []).length + 1;
  while (used.has(nameKey(nameForGroup(index)))) {
    index += 1;
  }
  return nameForGroup(index);
}

/**
 * Add a brand-new group of one or more late-arriving members without deleting
 * any existing regular match results. All games automatically include the new group
 * in their round-robin matrices; obsolete tie-breaker/winner flags are cleared
 * because new unplayed matches now exist.
 *
 * @param {object} state
 * @param {string} rawGroupName
 * @param {string[]} rawMemberNames
 * @param {(n: number) => string} [nameForGroup]
 * @returns {{ ok: boolean, error?: 'empty_members' | 'duplicate_member', duplicateName?: string, group?: object, members?: object[], nextState?: object }}
 */
export function addLateGroup(
  state,
  rawGroupName,
  rawMemberNames,
  nameForGroup = (n) => `Skupina ${n}`
) {
  const cleanedNames = (Array.isArray(rawMemberNames) ? rawMemberNames : [])
    .map((n) => normalizeName(n))
    .filter(Boolean);

  if (cleanedNames.length === 0) {
    return { ok: false, error: 'empty_members' };
  }

  const existingKeys = new Set((state.members || []).map((m) => nameKey(m.name)));
  const seenNewKeys = new Set();

  for (const clean of cleanedNames) {
    const key = nameKey(clean);
    if (existingKeys.has(key) || seenNewKeys.has(key)) {
      return { ok: false, error: 'duplicate_member', duplicateName: clean };
    }
    seenNewKeys.add(key);
  }

  const existingGroups = state.groups || [];
  const cleanGroupName =
    normalizeName(rawGroupName) || nextAvailableGroupName(existingGroups, nameForGroup);

  const newMembers = cleanedNames.map((name) => ({ id: createId('m'), name }));
  const newGroup = {
    id: createId('grp'),
    name: cleanGroupName,
    color: pickNextTeamColor(existingGroups),
    memberIds: newMembers.map((m) => m.id),
  };

  return {
    ok: true,
    group: newGroup,
    members: newMembers,
    nextState: {
      ...state,
      members: [...(state.members || []), ...newMembers],
      groups: [...existingGroups, newGroup],
      // Preserve all existing results untouched; clear completion/tie-breaker state
      // because the new group adds unplayed round-robin matches in every game.
      tieBreakers: [],
      tieBreakerEvent: null,
      winnerEvent: null,
      winnerRevealed: false,
    },
  };
}

/**
 * Rename an existing group by ID without affecting any match results,
 * match history, active matches, bonus points, tie-breakers, or winner state.
 * All tournament data is keyed by stable group IDs, so scores and progress
 * automatically stay attached to the renamed group.
 *
 * @param {object} state
 * @param {string} groupId
 * @param {string} rawName
 * @returns {{ ok: boolean, error?: 'empty' | 'not_found' | 'duplicate', group?: object, previousName?: string, nextState?: object }}
 */
export function renameGroup(state, groupId, rawName) {
  const cleanName = normalizeName(rawName);
  if (!cleanName) {
    return { ok: false, error: 'empty' };
  }

  const groups = Array.isArray(state?.groups) ? state.groups : [];
  const target = groups.find((g) => g.id === groupId);
  if (!target) {
    return { ok: false, error: 'not_found' };
  }

  const key = nameKey(cleanName);
  if (groups.some((g) => g.id !== groupId && nameKey(g.name) === key)) {
    return { ok: false, error: 'duplicate' };
  }

  const updatedGroup = { ...target, name: cleanName };
  return {
    ok: true,
    group: updatedGroup,
    previousName: target.name,
    nextState: {
      ...state,
      groups: groups.map((g) => (g.id === groupId ? updatedGroup : g)),
    },
  };
}

/**
 * Get short initials for a group name (useful in compact matrix cells).
 */
export function groupInitials(name) {
  const clean = normalizeName(name);
  if (!clean) return '?';
  const words = clean.split(' ');
  if (words.length === 1) {
    return words[0].slice(0, 3).toUpperCase();
  }
  // Handle "Skupina 1" -> "S1", "Gasilci A" -> "GA"
  return words
    .slice(0, 3)
    .map((w) => (/^\d+$/.test(w) ? w : w[0]))
    .join('')
    .toUpperCase();
}
