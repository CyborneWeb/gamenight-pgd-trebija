/**
 * Pure helpers for the staged Kahoot-style firefighter podium reveal
 * and pre-announcement scoreboard sealing.
 */

/**
 * Whether final standings and points should stay hidden until the host
 * triggers the winner announcement ceremony.
 * Static URL snapshots always display standings directly.
 */
export function isResultsSealed(summary, state, routeMode = 'host') {
  if (routeMode === 'snapshot') return false;
  return Boolean(summary?.winnerId && !state?.winnerRevealed);
}

/**
 * Build the podium entries (up to Top 3) in reveal order:
 *   - 3+ groups -> [3rd, 2nd, 1st]
 *   - 2 groups  -> [2nd, 1st]
 *   - 1 group   -> [1st]
 *
 * Each entry preserves the true tie-aware `rank` from `summary.rows`
 * while assigning a visual podium `slot` (3 = bronze, 2 = silver, 1 = gold).
 */
export function buildPodiumEntries(summary, members = []) {
  const rows = summary?.rows;
  if (!Array.isArray(rows) || rows.length === 0 || !summary?.winnerId) {
    return [];
  }

  const membersById = new Map((members || []).map((m) => [m.id, m]));
  const topCount = Math.min(3, rows.length);
  const topRows = rows.slice(0, topCount);

  // Reverse so reveal order goes 3rd -> 2nd -> 1st (or 2nd -> 1st for 2 groups)
  const entries = [];
  for (let i = topCount - 1; i >= 0; i -= 1) {
    const row = topRows[i];
    entries.push({
      slot: i + 1, // 3, 2, 1
      rank: row.rank,
      groupId: row.groupId,
      name: row.name,
      points: row.points,
      wins: row.wins,
      draws: row.draws,
      losses: row.losses,
      isWinner: Boolean(row.isWinner || row.groupId === summary.winnerId),
      members: (row.memberIds || []).map((id) => membersById.get(id)).filter(Boolean),
    });
  }

  return entries;
}
