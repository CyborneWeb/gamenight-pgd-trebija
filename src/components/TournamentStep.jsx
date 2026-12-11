import React, { useEffect, useMemo, useState } from 'react';
import { m } from 'motion/react';
import { STRINGS, formatCount, formatNumberSl, PLURALS } from '../strings.sl.js';
import { getGroupColor, getOfficialGameRuleKey, matchKey } from '../logic/tournament.js';
import { computeMatchupSuggestions } from '../logic/scheduler.js';
import { Leaderboard } from './Leaderboard.jsx';
import { GameRulesBlock } from './GamesStep.jsx';

const PDF_RULES_URL = `${import.meta.env.BASE_URL}pravila-iger-pgd-trebija.pdf`;
const PDF_STATION_POSTERS_URL = `${import.meta.env.BASE_URL}pravila-za-postaje-pgd-trebija.pdf`;

/**
 * Reusable match result picker modal used by both MatchGrid cells and active/suggested match cards.
 */
function MatchResultPickerModal({ match, onChoose, onClose }) {
  if (!match) return null;
  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card picker-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-picker-title"
        onClick={(e) => e.stopPropagation()}
      >
        {match.gameName && <div className="picker-game-eyebrow">{match.gameName}</div>}
        <h3 id="match-picker-title" className="modal-title">
          {STRINGS.tournament.pickResultTitle(match.aGroup.name, match.bGroup.name)}
        </h3>
        <div className="picker-options">
          <button
            type="button"
            className={`btn picker-btn picker-win ${
              match.current === match.aGroup.id ? 'picker-selected' : ''
            }`}
            onClick={() => onChoose(match.aGroup.id)}
          >
            {STRINGS.tournament.winnerOption(match.aGroup.name)}
          </button>
          <button
            type="button"
            className={`btn picker-btn picker-draw ${
              match.current === 'draw' ? 'picker-selected' : ''
            }`}
            onClick={() => onChoose('draw')}
          >
            {STRINGS.tournament.drawOption}
          </button>
          <button
            type="button"
            className={`btn picker-btn picker-win ${
              match.current === match.bGroup.id ? 'picker-selected' : ''
            }`}
            onClick={() => onChoose(match.bGroup.id)}
          >
            {STRINGS.tournament.winnerOption(match.bGroup.name)}
          </button>
          {match.current && (
            <button
              type="button"
              className="btn btn-danger-ghost picker-clear"
              onClick={() => onChoose(null)}
            >
              {STRINGS.tournament.clearOption}
            </button>
          )}
        </div>
        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {STRINGS.common.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Reusable upper-triangle round-robin score matrix for both regular games and tie-breakers.
 */
export function MatchGrid({
  groups,
  resultsMap,
  readOnly,
  onSetResult,
  activeKeys = null,
  highlightedGroupId = null,
  onInspectTeam = null,
  recentKey = null,
  recentAction = null, // 'set' | 'clear' | null
}) {
  const [pickerMatch, setPickerMatch] = useState(null); // { aGroup, bGroup, key, current }

  function openPicker(aGroup, bGroup) {
    if (readOnly) return;
    const key = matchKey(aGroup.id, bGroup.id);
    setPickerMatch({
      aGroup,
      bGroup,
      key,
      current: resultsMap[key] ?? null,
    });
  }

  function choose(value) {
    if (!pickerMatch) return;
    onSetResult(pickerMatch.key, value);
    setPickerMatch(null);
  }

  const longestNameLen = groups.reduce(
    (max, g) => Math.max(max, (g.name || '').trim().length),
    0
  );
  const colWidth = Math.max(116, Math.min(180, Math.round(longestNameLen * 8.6 + 38)));
  const rowHeadWidth = Math.max(124, Math.min(188, Math.round(longestNameLen * 8.6 + 32)));
  const tableMinWidth = rowHeadWidth + groups.length * (colWidth + 6);

  return (
    <>
      <div className="matrix-scroll">
        <table
          className="score-matrix"
          style={{
            minWidth: `${tableMinWidth}px`,
            '--matrix-row-width': `${rowHeadWidth}px`,
            '--matrix-col-width': `${colWidth}px`,
          }}
        >
          <thead>
            <tr>
              <th className="matrix-corner">{STRINGS.tournament.matrixCorner}</th>
              {groups.map((colGroup, colIdx) => {
                const colColor = getGroupColor(colGroup, colIdx);
                return (
                <th
                  key={colGroup.id}
                  className={`matrix-col-head ${
                    highlightedGroupId === colGroup.id ? 'matrix-head-highlighted' : ''
                  }`}
                  title={colGroup.name}
                >
                  {onInspectTeam ? (
                    <button
                      type="button"
                      className="matrix-head-btn"
                      onClick={() => onInspectTeam(colGroup.id)}
                      title={STRINGS.leaderboard.inspectTeamButton(colGroup.name)}
                    >
                      <span
                        className="team-color-dot team-color-dot-sm"
                        style={{ backgroundColor: colColor }}
                        aria-hidden="true"
                      />
                      <span className="matrix-head-name">{colGroup.name}</span>
                    </button>
                  ) : (
                    <span className="matrix-head-inline">
                      <span
                        className="team-color-dot team-color-dot-sm"
                        style={{ backgroundColor: colColor }}
                        aria-hidden="true"
                      />
                      <span className="matrix-head-name">{colGroup.name}</span>
                    </span>
                  )}
                </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {groups.map((rowGroup, rIdx) => (
              <tr key={rowGroup.id}>
                <th
                  className={`matrix-row-head ${
                    highlightedGroupId === rowGroup.id ? 'matrix-head-highlighted' : ''
                  }`}
                  title={rowGroup.name}
                >
                  {onInspectTeam ? (
                    <button
                      type="button"
                      className="matrix-head-btn matrix-head-btn-row"
                      onClick={() => onInspectTeam(rowGroup.id)}
                      title={STRINGS.leaderboard.inspectTeamButton(rowGroup.name)}
                    >
                      <span
                        className="team-color-dot team-color-dot-sm"
                        style={{ backgroundColor: getGroupColor(rowGroup, rIdx) }}
                        aria-hidden="true"
                      />
                      <span className="matrix-head-name">{rowGroup.name}</span>
                    </button>
                  ) : (
                    <span className="matrix-head-inline matrix-head-inline-row">
                      <span
                        className="team-color-dot team-color-dot-sm"
                        style={{ backgroundColor: getGroupColor(rowGroup, rIdx) }}
                        aria-hidden="true"
                      />
                      <span className="matrix-head-name">{rowGroup.name}</span>
                    </span>
                  )}
                </th>
                {groups.map((colGroup, cIdx) => {
                  if (cIdx <= rIdx) {
                    return (
                      <td
                        key={colGroup.id}
                        className={`matrix-cell matrix-cell-disabled ${
                          cIdx === rIdx ? 'matrix-cell-diag' : ''
                        }`}
                        aria-hidden="true"
                      />
                    );
                  }

                  const key = matchKey(rowGroup.id, colGroup.id);
                  const val = resultsMap[key];
                  const isWinA = val === rowGroup.id;
                  const isWinB = val === colGroup.id;
                  const isDraw = val === 'draw';
                  const isPlayed = isWinA || isWinB || isDraw;
                  const isActiveMatch = !isPlayed && Boolean(activeKeys?.has(key));
                  const involvesHighlighted = Boolean(
                    highlightedGroupId &&
                      (rowGroup.id === highlightedGroupId || colGroup.id === highlightedGroupId)
                  );
                  const isHighlightedRemaining = involvesHighlighted && !isPlayed;
                  const isDimmed = Boolean(highlightedGroupId && !isHighlightedRemaining);
                  const isJustUpdated = recentKey === key;

                  let stateClass = isActiveMatch ? 'matrix-cell-active' : 'matrix-cell-empty';
                  let cellLabel = '—';
                  let cellDir = '';
                  let tooltip = `${rowGroup.name} ${STRINGS.tournament.vs} ${colGroup.name}`;

                  if (isWinA) {
                    stateClass = 'matrix-cell-win matrix-cell-win-row';
                    cellLabel = rowGroup.name;
                    cellDir = '←';
                    tooltip = STRINGS.tournament.winnerOption(rowGroup.name);
                  } else if (isWinB) {
                    stateClass = 'matrix-cell-win matrix-cell-win-col';
                    cellLabel = colGroup.name;
                    cellDir = '↑';
                    tooltip = STRINGS.tournament.winnerOption(colGroup.name);
                  } else if (isDraw) {
                    stateClass = 'matrix-cell-draw';
                    cellLabel = STRINGS.tournament.drawShort;
                    tooltip = STRINGS.tournament.drawOption;
                  } else if (isActiveMatch) {
                    tooltip = `${tooltip} (${STRINGS.tournament.schedulerActiveCellBadge})`;
                  }

                  return (
                    <td key={colGroup.id} className="matrix-cell-wrap">
                      <button
                        type="button"
                        className={`matrix-cell-btn ${stateClass} ${
                          isHighlightedRemaining ? 'matrix-cell-remaining' : ''
                        } ${isDimmed ? 'matrix-cell-dimmed' : ''} ${
                          isJustUpdated
                            ? recentAction === 'clear'
                              ? 'cell-clear'
                              : 'cell-pop'
                            : ''
                        }`}
                        disabled={readOnly}
                        title={tooltip}
                        aria-label={`${rowGroup.name} ${STRINGS.tournament.vs} ${colGroup.name}: ${
                          isPlayed
                            ? tooltip
                            : isActiveMatch
                              ? STRINGS.tournament.schedulerActiveCellBadge
                              : readOnly
                                ? STRINGS.tournament.readOnlyUnplayed
                                : STRINGS.tournament.unplayedCell
                        }`}
                        onClick={() => openPicker(rowGroup, colGroup)}
                      >
                        {isPlayed ? (
                          <span className="cell-result">
                            {cellDir && <span className="cell-dir">{cellDir}</span>}
                            <span className="cell-winner-text">{cellLabel}</span>
                          </span>
                        ) : isActiveMatch ? (
                          <span className="cell-active-label">
                            <span className="cell-active-dot" aria-hidden="true" />
                            <span>{STRINGS.tournament.schedulerActiveCellBadge}</span>
                          </span>
                        ) : isHighlightedRemaining ? (
                          <span className="cell-remaining-label">
                            {STRINGS.tournament.highlightCellLabel}
                          </span>
                        ) : (
                          <span className="cell-placeholder">—</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!readOnly && (
        <MatchResultPickerModal
          match={pickerMatch}
          onChoose={choose}
          onClose={() => setPickerMatch(null)}
        />
      )}
    </>
  );
}

export function TournamentStep({
  groups,
  members = [],
  games,
  results,
  matchHistory = [],
  activeMatches = [],
  locked,
  readOnly,
  summary,
  resultsSealed = false,
  myTeamId = null,
  onSelectMyTeam = null,
  onOpenCounter = null,
  onSetMatchResult,
  onStartActiveMatches = null,
  onReleaseActiveMatch = null,
  onOpenLateArrival = null,
  onOpenBonusPoints = null,
  onRequestRenameGroup = null,
  onInspectTeam = null,
  onGoToResults,
  onRevealWinner = null,
  registerLeaderboardRowEl = null,
  AnimatedNumber = null,
  reducedMotion = false,
}) {
  const [collapsedGames, setCollapsedGames] = useState(() => new Set());
  const [openRulesGames, setOpenRulesGames] = useState(() => new Set());
  const [selectedGameFilter, setSelectedGameFilter] = useState('all');
  const [lastUpdatedCell, setLastUpdatedCell] = useState(null); // { gameId, key, seq }
  const [schedulerOpen, setSchedulerOpen] = useState(true);
  const [skippedSignatures, setSkippedSignatures] = useState(() => new Set());
  const [quickPicker, setQuickPicker] = useState(null); // { gameId, gameName, key, aGroup, bGroup, current }
  const [highlightedGroupId, setHighlightedGroupId] = useState(null);
  const [myTeamRemainingOpen, setMyTeamRemainingOpen] = useState(false);

  // Clear highlight if the selected group was removed
  useEffect(() => {
    if (highlightedGroupId && !groups.some((g) => g.id === highlightedGroupId)) {
      setHighlightedGroupId(null);
    }
  }, [highlightedGroupId, groups]);

  // Reset skipped suggestions whenever match state changes so newly freed teams/games get fresh picks
  useEffect(() => {
    setSkippedSignatures(new Set());
  }, [results, activeMatches]);

  const schedule = useMemo(
    () =>
      computeMatchupSuggestions(
        { groups, games, results, matchHistory, activeMatches },
        { skipSignatures: skippedSignatures }
      ),
    [groups, games, results, matchHistory, activeMatches, skippedSignatures]
  );

  // Compute remaining unplayed matches per game for the clicked leaderboard team
  const highlightedGroup = useMemo(
    () => (highlightedGroupId ? groups.find((g) => g.id === highlightedGroupId) || null : null),
    [highlightedGroupId, groups]
  );

  const highlightStats = useMemo(() => {
    if (!highlightedGroupId) return { totalRemaining: 0, byGame: {} };
    const byGame = {};
    let totalRemaining = 0;
    for (const game of games) {
      const gameResults = results[game.id] || {};
      let rem = 0;
      for (const other of groups) {
        if (other.id === highlightedGroupId) continue;
        const key = matchKey(highlightedGroupId, other.id);
        if (!gameResults[key]) rem += 1;
      }
      byGame[game.id] = rem;
      totalRemaining += rem;
    }
    return { totalRemaining, byGame };
  }, [highlightedGroupId, games, groups, results]);

  // "My Team" player focus data
  const myTeamInfo = useMemo(() => {
    if (!myTeamId) return null;
    const group = groups.find((g) => g.id === myTeamId);
    if (!group) return null;
    const membersById = new Map((members || []).map((m) => [m.id, m.name]));
    const memberNames = (group.memberIds || []).map((id) => membersById.get(id)).filter(Boolean);
    const row = summary?.rows?.find((r) => r.groupId === myTeamId) || null;
    const activeMatch =
      schedule.activeMatches.find((m) => m.a === myTeamId || m.b === myTeamId) || null;

    const remaining = [];
    for (const game of games) {
      const gameResults = results[game.id] || {};
      for (const other of groups) {
        if (other.id === myTeamId) continue;
        const key = matchKey(myTeamId, other.id);
        if (!gameResults[key]) {
          remaining.push({
            gameId: game.id,
            gameName: game.name,
            opponentId: other.id,
            opponentName: other.name,
            isActive: Boolean(
              activeMatch && activeMatch.gameId === game.id && activeMatch.key === key
            ),
          });
        }
      }
    }

    return {
      group,
      memberNames,
      row,
      activeMatch,
      remaining,
    };
  }, [myTeamId, groups, members, summary, schedule.activeMatches, games, results]);

  if (!locked) {
    return (
      <section className="panel">
        <div className="notice notice-warning">{STRINGS.tournament.lockedRequiredNotice}</div>
      </section>
    );
  }

  if (games.length === 0) {
    return (
      <section className="panel">
        <div className="notice notice-warning">{STRINGS.tournament.noGamesNotice}</div>
      </section>
    );
  }

  function toggleCollapse(gameId) {
    setCollapsedGames((prev) => {
      const next = new Set(prev);
      if (next.has(gameId)) next.delete(gameId);
      else next.add(gameId);
      return next;
    });
  }

  function toggleGameRules(gameId) {
    setOpenRulesGames((prev) => {
      const next = new Set(prev);
      if (next.has(gameId)) next.delete(gameId);
      else next.add(gameId);
      return next;
    });
  }

  function expandAll() {
    setCollapsedGames(new Set());
  }

  function collapseAll() {
    setCollapsedGames(new Set(games.map((g) => g.id)));
  }

  const visibleGames =
    selectedGameFilter === 'all'
      ? games
      : games.filter((g) => g.id === selectedGameFilter);

  return (
    <div className="tournament-layout">
      <div className="tournament-main">
        <section className="panel" aria-labelledby="tournament-heading">
          <div className="panel-header">
            <div>
              <h2 id="tournament-heading" className="panel-title">
                {STRINGS.tournament.title}
              </h2>
              <p className="panel-desc">{STRINGS.tournament.description}</p>
            </div>
            <div className="panel-header-meta">
              <span className="count-pill">
                {STRINGS.tournament.progressLabel(
                  summary.totalPlayedMatches,
                  summary.totalRegularMatches
                )}
              </span>
              <a
                href={PDF_RULES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm pdf-link-btn"
              >
                {STRINGS.games.downloadPdf}
              </a>
              <a
                href={PDF_STATION_POSTERS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost btn-sm pdf-link-btn"
              >
                {STRINGS.games.downloadStationPostersPdf}
              </a>
              {!readOnly && onOpenBonusPoints && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onOpenBonusPoints}
                >
                  + {STRINGS.bonus.buttonLabel}
                </button>
              )}
              {!readOnly && onOpenLateArrival && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onOpenLateArrival}
                >
                  + {STRINGS.groups.lateArrivalButton}
                </button>
              )}
            </div>
          </div>

          {onSelectMyTeam && groups.length > 0 && (
            <div className={`my-team-card ${myTeamInfo?.activeMatch ? 'my-team-card-live' : ''}`}>
              {!myTeamInfo ? (
                <div className="my-team-picker-row">
                  <label htmlFor="my-team-select" className="my-team-picker-label">
                    <span className="my-team-star" aria-hidden="true">★</span>
                    <span>{STRINGS.myTeam.pickPrompt}</span>
                  </label>
                  <select
                    id="my-team-select"
                    className="text-input text-input-sm my-team-select"
                    value=""
                    onChange={(e) => {
                      if (e.target.value) onSelectMyTeam(e.target.value);
                    }}
                  >
                    <option value="">{STRINGS.myTeam.pickPlaceholder}</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div className="my-team-head">
                    <div className="my-team-title-group">
                      <span className="my-team-eyebrow">★ {STRINGS.myTeam.cardEyebrow}</span>
                      <div className="my-team-name-row">
                        <strong className="my-team-name">{myTeamInfo.group.name}</strong>
                        {!resultsSealed && myTeamInfo.row && (
                          <span className="count-pill count-pill-sm">
                            {myTeamInfo.row.rank}. · {formatNumberSl(myTeamInfo.row.points)}{' '}
                            {STRINGS.leaderboard.points.toLowerCase()}
                          </span>
                        )}
                      </div>
                      {myTeamInfo.memberNames.length > 0 && (
                        <p className="my-team-members">
                          <span>{STRINGS.myTeam.membersLabel}: </span>
                          {myTeamInfo.memberNames.join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="my-team-actions">
                      <button
                        type="button"
                        className={`btn btn-xs ${
                          highlightedGroupId === myTeamId ? 'btn-accent' : 'btn-secondary'
                        }`}
                        onClick={() =>
                          setHighlightedGroupId(highlightedGroupId === myTeamId ? null : myTeamId)
                        }
                      >
                        {highlightedGroupId === myTeamId
                          ? STRINGS.myTeam.unhighlightButton
                          : STRINGS.myTeam.highlightButton}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        onClick={() => {
                          if (highlightedGroupId === myTeamId) setHighlightedGroupId(null);
                          onSelectMyTeam(null);
                        }}
                        title={STRINGS.myTeam.clearButton}
                        aria-label={STRINGS.myTeam.clearButton}
                      >
                        ✕
                      </button>
                    </div>
                  </div>

                  {myTeamInfo.activeMatch && (
                    <div className="my-team-live-banner">
                      <div className="my-team-live-text">
                        <span className="live-dot" aria-hidden="true" />
                        <strong>{STRINGS.myTeam.playingNowBadge}</strong>
                        <span>
                          {myTeamInfo.activeMatch.gameName} {STRINGS.tournament.vs}{' '}
                          <button
                            type="button"
                            className="team-name-link"
                            onClick={() =>
                              onInspectTeam?.(
                                myTeamInfo.activeMatch.a === myTeamId
                                  ? myTeamInfo.activeMatch.b
                                  : myTeamInfo.activeMatch.a
                              )
                            }
                          >
                            {myTeamInfo.activeMatch.a === myTeamId
                              ? myTeamInfo.activeMatch.bName
                              : myTeamInfo.activeMatch.aName}
                          </button>
                        </span>
                      </div>
                      {onOpenCounter && (
                        <button
                          type="button"
                          className="btn btn-accent btn-xs"
                          onClick={() =>
                            onOpenCounter({
                              gameId: myTeamInfo.activeMatch.gameId,
                              teamAId: myTeamInfo.activeMatch.a,
                              teamBId: myTeamInfo.activeMatch.b,
                            })
                          }
                        >
                          {STRINGS.myTeam.openCounterButton}
                        </button>
                      )}
                    </div>
                  )}

                  <div className="my-team-remaining">
                    {myTeamInfo.remaining.length === 0 ? (
                      <span className="my-team-all-done">{STRINGS.myTeam.allDoneLabel}</span>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="my-team-remaining-toggle"
                          aria-expanded={myTeamRemainingOpen}
                          onClick={() => setMyTeamRemainingOpen((v) => !v)}
                        >
                          <span className="collapse-chevron" aria-hidden="true">
                            {myTeamRemainingOpen ? '▾' : '▸'}
                          </span>
                          <span className="my-team-remaining-label">
                            {STRINGS.myTeam.remainingLabel(myTeamInfo.remaining.length)}
                          </span>
                          <span className="my-team-remaining-action">
                            {myTeamRemainingOpen
                              ? STRINGS.myTeam.hideRemaining
                              : STRINGS.myTeam.showRemaining}
                          </span>
                        </button>
                        {myTeamRemainingOpen && (
                          <div className="my-team-remaining-chips">
                            {myTeamInfo.remaining.map((m) => (
                              <button
                                key={`${m.gameId}-${m.opponentId}`}
                                type="button"
                                className={`my-team-rem-chip ${m.isActive ? 'is-active' : ''}`}
                                onClick={() => onInspectTeam?.(m.opponentId)}
                              >
                                <span className="my-team-rem-game">{m.gameName}</span>
                                <span>· {m.opponentName}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {summary.allRegularMatchesPlayed && (
            <div className="notice notice-success notice-flex">
              <span>
                {resultsSealed
                  ? STRINGS.celebration.readyBody
                  : STRINGS.tournament.allCompleteBanner}
              </span>
              {resultsSealed ? (
                !readOnly && onRevealWinner && (
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    onClick={onRevealWinner}
                  >
                    {STRINGS.celebration.revealButton}
                  </button>
                )
              ) : (
                <button type="button" className="btn btn-accent btn-sm" onClick={onGoToResults}>
                  {STRINGS.tournament.goToResults} →
                </button>
              )}
            </div>
          )}

          {!summary.allRegularMatchesPlayed && (
            <div className="scheduler-card">
              <div className="scheduler-head">
                <div className="scheduler-head-title">
                  <h3>{STRINGS.tournament.schedulerTitle}</h3>
                  <span className="count-pill count-pill-sm">
                    {schedule.activeMatches.length} / {games.length}
                  </span>
                </div>
                <div className="scheduler-head-actions">
                  {!readOnly &&
                    schedulerOpen &&
                    schedule.suggestions.length >= 2 &&
                    onStartActiveMatches && (
                      <button
                        type="button"
                        className="btn btn-accent btn-xs"
                        onClick={() => onStartActiveMatches(schedule.suggestions)}
                      >
                        {STRINGS.tournament.schedulerStartAll}
                      </button>
                    )}
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    aria-expanded={schedulerOpen}
                    onClick={() => setSchedulerOpen((v) => !v)}
                  >
                    {schedulerOpen
                      ? STRINGS.tournament.schedulerCollapse
                      : STRINGS.tournament.schedulerExpand}
                  </button>
                </div>
              </div>

              {schedulerOpen && (
                <div className="scheduler-body">
                  <p className="subtle-hint scheduler-hint">
                    {STRINGS.tournament.schedulerHint}
                  </p>

                  <div className="scheduler-columns">
                    {/* Currently playing stations */}
                    <div className="scheduler-col">
                      <h4 className="scheduler-col-heading">
                        <span className="live-dot" aria-hidden="true" />
                        {STRINGS.tournament.schedulerActiveHeading}
                      </h4>
                      {schedule.activeMatches.length === 0 ? (
                        <p className="scheduler-empty">
                          {STRINGS.tournament.schedulerEmptyActive}
                        </p>
                      ) : (
                        <ul className="scheduler-list">
                          {schedule.activeMatches.map((item) => (
                            <li
                              key={`${item.gameId}::${item.key}`}
                              className="scheduler-item scheduler-item-active"
                            >
                              <div className="scheduler-item-info">
                                <span className="scheduler-game-tag">{item.gameName}</span>
                                <span className="scheduler-match-teams">
                                  {onInspectTeam ? (
                                    <button
                                      type="button"
                                      className="team-name-link"
                                      onClick={() => onInspectTeam(item.a)}
                                    >
                                      {item.aName}
                                    </button>
                                  ) : (
                                    <strong>{item.aName}</strong>
                                  )}
                                  <span className="scheduler-vs"> {STRINGS.tournament.vs} </span>
                                  {onInspectTeam ? (
                                    <button
                                      type="button"
                                      className="team-name-link"
                                      onClick={() => onInspectTeam(item.b)}
                                    >
                                      {item.bName}
                                    </button>
                                  ) : (
                                    <strong>{item.bName}</strong>
                                  )}
                                </span>
                              </div>
                              <div className="scheduler-item-actions">
                                {onOpenCounter && (
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-xs"
                                    title={STRINGS.stationCounter.dialogTitle}
                                    onClick={() =>
                                      onOpenCounter({
                                        gameId: item.gameId,
                                        teamAId: item.a,
                                        teamBId: item.b,
                                      })
                                    }
                                  >
                                    {STRINGS.stationCounter.buttonLabel}
                                  </button>
                                )}
                                {!readOnly && (
                                  <>
                                    <button
                                      type="button"
                                      className="btn btn-primary btn-xs"
                                      onClick={() =>
                                        setQuickPicker({
                                          gameId: item.gameId,
                                          gameName: item.gameName,
                                          key: item.key,
                                          aGroup: { id: item.a, name: item.aName },
                                          bGroup: { id: item.b, name: item.bName },
                                          current: results?.[item.gameId]?.[item.key] ?? null,
                                        })
                                      }
                                    >
                                      {STRINGS.tournament.schedulerEnterResult}
                                    </button>
                                    {onReleaseActiveMatch && (
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-xs"
                                        title={STRINGS.tournament.schedulerReleaseMatch}
                                        aria-label={STRINGS.tournament.schedulerReleaseMatch}
                                        onClick={() => onReleaseActiveMatch(item.gameId, item.key)}
                                      >
                                        ✕
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Suggested next matchups for free games & free teams */}
                    <div className="scheduler-col">
                      <h4 className="scheduler-col-heading">
                        {STRINGS.tournament.schedulerSuggestedHeading}
                      </h4>
                      {schedule.suggestions.length === 0 ? (
                        <p className="scheduler-empty">
                          {STRINGS.tournament.schedulerEmptySuggested}
                        </p>
                      ) : (
                        <ul className="scheduler-list">
                          {schedule.suggestions.map((item) => (
                            <li
                              key={item.signature}
                              className="scheduler-item scheduler-item-suggested"
                            >
                              <div className="scheduler-item-info">
                                <span className="scheduler-game-tag">{item.gameName}</span>
                                <span className="scheduler-match-teams">
                                  {onInspectTeam ? (
                                    <button
                                      type="button"
                                      className="team-name-link"
                                      onClick={() => onInspectTeam(item.a)}
                                    >
                                      {item.aName}
                                    </button>
                                  ) : (
                                    <strong>{item.aName}</strong>
                                  )}
                                  <span className="scheduler-vs"> {STRINGS.tournament.vs} </span>
                                  {onInspectTeam ? (
                                    <button
                                      type="button"
                                      className="team-name-link"
                                      onClick={() => onInspectTeam(item.b)}
                                    >
                                      {item.bName}
                                    </button>
                                  ) : (
                                    <strong>{item.bName}</strong>
                                  )}
                                </span>
                              </div>
                              {!readOnly && (
                                <div className="scheduler-item-actions">
                                  {onStartActiveMatches && (
                                    <button
                                      type="button"
                                      className="btn btn-secondary btn-xs"
                                      onClick={() => onStartActiveMatches([item])}
                                    >
                                      {STRINGS.tournament.schedulerStartMatch}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-xs"
                                    title={STRINGS.tournament.schedulerEnterResult}
                                    onClick={() =>
                                      setQuickPicker({
                                        gameId: item.gameId,
                                        gameName: item.gameName,
                                        key: item.key,
                                        aGroup: { id: item.a, name: item.aName },
                                        bGroup: { id: item.b, name: item.bName },
                                        current: results?.[item.gameId]?.[item.key] ?? null,
                                      })
                                    }
                                  >
                                    ✓
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-xs"
                                    title={STRINGS.tournament.schedulerShuffleSuggestion}
                                    aria-label={STRINGS.tournament.schedulerShuffleSuggestion}
                                    onClick={() =>
                                      setSkippedSignatures((prev) => {
                                        const next = new Set(prev);
                                        next.add(item.signature);
                                        return next;
                                      })
                                    }
                                  >
                                    ↻
                                  </button>
                                </div>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {schedule.freeGroups.length > 0 && schedule.activeMatches.length > 0 && (
                    <p className="scheduler-free-teams">
                      {STRINGS.tournament.schedulerFreeTeams(
                        schedule.freeGroups.map((g) => g.name).join(', ')
                      )}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {highlightedGroup && (
            <div className="notice notice-info notice-flex highlight-team-banner">
              <span>
                <strong>
                  {highlightStats.totalRemaining > 0
                    ? STRINGS.tournament.highlightBannerRemaining(
                        highlightedGroup.name,
                        highlightStats.totalRemaining
                      )
                    : STRINGS.tournament.highlightBannerAllDone(highlightedGroup.name)}
                </strong>
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => setHighlightedGroupId(null)}
              >
                {STRINGS.tournament.highlightClear} ✕
              </button>
            </div>
          )}

          {games.length > 1 && (
            <div className="game-toolbar">
              <div className="game-filter-pills" role="tablist" aria-label={STRINGS.games.title}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedGameFilter === 'all'}
                  className={`filter-pill ${selectedGameFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setSelectedGameFilter('all')}
                >
                  {STRINGS.tournament.filterAllGames}
                </button>
                {games.map((g) => {
                  const prog = summary.gameProgress[g.id] || { played: 0, total: 0 };
                  const teamRem = highlightedGroup ? highlightStats.byGame[g.id] || 0 : 0;
                  return (
                    <button
                      key={g.id}
                      type="button"
                      role="tab"
                      aria-selected={selectedGameFilter === g.id}
                      className={`filter-pill ${selectedGameFilter === g.id ? 'active' : ''} ${
                        prog.isComplete ? 'filter-pill-done' : ''
                      } ${teamRem > 0 ? 'filter-pill-highlight' : ''}`}
                      onClick={() => setSelectedGameFilter(g.id)}
                    >
                      <span>{g.name}</span>
                      <span className="filter-pill-count">
                        {teamRem > 0 ? `+${teamRem}` : `${prog.played}/${prog.total}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedGameFilter === 'all' && (
                <div className="collapse-controls">
                  <button type="button" className="btn btn-ghost btn-xs" onClick={expandAll}>
                    {STRINGS.tournament.expandAll}
                  </button>
                  <button type="button" className="btn btn-ghost btn-xs" onClick={collapseAll}>
                    {STRINGS.tournament.collapseAll}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="game-cards-stack">
            {visibleGames.map((game) => {
              const prog = summary.gameProgress[game.id] || {
                played: 0,
                total: 0,
                isComplete: false,
              };
              const pct = prog.total > 0 ? Math.round((prog.played / prog.total) * 100) : 0;
              const isCollapsed =
                selectedGameFilter === 'all' && collapsedGames.has(game.id);
              const gameResults = results[game.id] || {};
              const teamRemainingInGame = highlightedGroup
                ? highlightStats.byGame[game.id] || 0
                : 0;
              const ruleKey = getOfficialGameRuleKey(game);
              const rulesExpanded = Boolean(ruleKey && openRulesGames.has(game.id));

              return (
                <article
                  key={game.id}
                  className={`game-card ${prog.isComplete ? 'game-card-complete' : ''} ${
                    teamRemainingInGame > 0 ? 'game-card-has-remaining' : ''
                  }`}
                >
                  <div className="game-card-head">
                    <button
                      type="button"
                      className="game-card-toggle"
                      aria-expanded={!isCollapsed}
                      onClick={() => toggleCollapse(game.id)}
                    >
                      <span className="collapse-chevron" aria-hidden="true">
                        {isCollapsed ? '▸' : '▾'}
                      </span>
                      <h3 className="game-card-title">{game.name}</h3>
                    </button>
                    <div className="game-card-progress-meta">
                      {teamRemainingInGame > 0 && (
                        <span className="mini-badge badge-bonus">
                          {STRINGS.tournament.highlightGameRemaining(teamRemainingInGame)}
                        </span>
                      )}
                      {onOpenCounter && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-xs"
                          onClick={() =>
                            onOpenCounter({
                              gameId: game.id,
                              teamAId: myTeamId || groups[0]?.id || '',
                              teamBId:
                                groups.find((g) => g.id !== (myTeamId || groups[0]?.id))?.id || '',
                            })
                          }
                        >
                          {STRINGS.stationCounter.buttonLabel}
                        </button>
                      )}
                      {ruleKey && (
                        <button
                          type="button"
                          className={`btn btn-ghost btn-xs ${rulesExpanded ? 'rules-btn-active' : ''}`}
                          aria-expanded={rulesExpanded}
                          onClick={() => toggleGameRules(game.id)}
                        >
                          {rulesExpanded ? STRINGS.games.hideRules : STRINGS.games.showRules}
                        </button>
                      )}
                      <span className="progress-text">
                        {STRINGS.tournament.progressLabel(prog.played, prog.total)}
                      </span>
                      {prog.isComplete && (
                        <span className="mini-badge badge-done">
                          {STRINGS.tournament.allPlayedBadge}
                        </span>
                      )}
                    </div>
                  </div>

                  {rulesExpanded && (
                    <div className="game-card-rules-wrap">
                      <GameRulesBlock ruleKey={ruleKey} />
                    </div>
                  )}

                  <div
                    className={`progress-track ${prog.isComplete ? 'progress-burst' : ''}`}
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <m.div
                      className="progress-fill"
                      initial={false}
                      animate={{ scaleX: pct / 100 }}
                      transition={{ type: 'spring', stiffness: 240, damping: 26 }}
                    />
                  </div>

                  {!isCollapsed && (
                    <div className="game-card-body">
                      <MatchGrid
                        groups={groups}
                        resultsMap={gameResults}
                        readOnly={readOnly}
                        activeKeys={schedule.activeKeysByGame[game.id] || null}
                        highlightedGroupId={highlightedGroupId}
                        onInspectTeam={onInspectTeam}
                        recentKey={
                          lastUpdatedCell?.gameId === game.id ? lastUpdatedCell.key : null
                        }
                        recentAction={
                          lastUpdatedCell?.gameId === game.id ? lastUpdatedCell.action : null
                        }
                        onSetResult={(key, val) => {
                          setLastUpdatedCell({
                            gameId: game.id,
                            key,
                            action: val === null ? 'clear' : 'set',
                            seq: Date.now(),
                          });
                          onSetMatchResult(game.id, key, val);
                        }}
                      />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      </div>

      <aside className="tournament-sidebar" aria-label={STRINGS.leaderboard.title}>
        {resultsSealed ? (
          <div className="leaderboard-card sealed-leaderboard-card">
            <div className="sealed-badge-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
            </div>
            <h3 className="leaderboard-title">{STRINGS.celebration.sealedLeaderboardTitle}</h3>
            <p className="subtle-hint">{STRINGS.celebration.sealedLeaderboardHint}</p>
            {!readOnly && onRevealWinner && (
              <button
                type="button"
                className="btn btn-accent"
                onClick={onRevealWinner}
              >
                {STRINGS.celebration.revealButton}
              </button>
            )}
          </div>
        ) : (
          <Leaderboard
            summary={summary}
            games={games}
            compact
            selectedGroupId={highlightedGroupId}
            myTeamId={myTeamId}
            onSelectGroup={setHighlightedGroupId}
            onInspectTeam={onInspectTeam}
            onRequestRenameGroup={!readOnly ? onRequestRenameGroup : null}
            registerRowEl={registerLeaderboardRowEl}
            AnimatedNumber={AnimatedNumber}
            reducedMotion={reducedMotion}
          />
        )}
      </aside>
      {!readOnly && (
        <MatchResultPickerModal
          match={quickPicker}
          onChoose={(val) => {
            if (!quickPicker) return;
            setLastUpdatedCell({
              gameId: quickPicker.gameId,
              key: quickPicker.key,
              action: val === null ? 'clear' : 'set',
              seq: Date.now(),
            });
            onSetMatchResult(quickPicker.gameId, quickPicker.key, val);
            setQuickPicker(null);
          }}
          onClose={() => setQuickPicker(null)}
        />
      )}
    </div>
  );
}
