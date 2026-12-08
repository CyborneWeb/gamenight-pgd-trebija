import React, { useState } from 'react';
import { m } from 'motion/react';
import { STRINGS } from '../strings.sl.js';
import { matchKey } from '../logic/tournament.js';
import { Leaderboard } from './Leaderboard.jsx';

/**
 * Reusable upper-triangle round-robin score matrix for both regular games and tie-breakers.
 */
export function MatchGrid({
  groups,
  resultsMap,
  readOnly,
  onSetResult,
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
              {groups.map((colGroup) => (
                <th key={colGroup.id} className="matrix-col-head" title={colGroup.name}>
                  <span className="matrix-head-name">{colGroup.name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((rowGroup, rIdx) => (
              <tr key={rowGroup.id}>
                <th className="matrix-row-head" title={rowGroup.name}>
                  {rowGroup.name}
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
                  const isJustUpdated = recentKey === key;

                  let stateClass = 'matrix-cell-empty';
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
                  }

                  return (
                    <td key={colGroup.id} className="matrix-cell-wrap">
                      <button
                        type="button"
                        className={`matrix-cell-btn ${stateClass} ${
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

      {pickerMatch && !readOnly && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setPickerMatch(null)}
        >
          <div
            className="modal-card picker-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="match-picker-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="match-picker-title" className="modal-title">
              {STRINGS.tournament.pickResultTitle(
                pickerMatch.aGroup.name,
                pickerMatch.bGroup.name
              )}
            </h3>
            <div className="picker-options">
              <button
                type="button"
                className={`btn picker-btn picker-win ${
                  pickerMatch.current === pickerMatch.aGroup.id ? 'picker-selected' : ''
                }`}
                onClick={() => choose(pickerMatch.aGroup.id)}
              >
                {STRINGS.tournament.winnerOption(pickerMatch.aGroup.name)}
              </button>
              <button
                type="button"
                className={`btn picker-btn picker-draw ${
                  pickerMatch.current === 'draw' ? 'picker-selected' : ''
                }`}
                onClick={() => choose('draw')}
              >
                {STRINGS.tournament.drawOption}
              </button>
              <button
                type="button"
                className={`btn picker-btn picker-win ${
                  pickerMatch.current === pickerMatch.bGroup.id ? 'picker-selected' : ''
                }`}
                onClick={() => choose(pickerMatch.bGroup.id)}
              >
                {STRINGS.tournament.winnerOption(pickerMatch.bGroup.name)}
              </button>
              {pickerMatch.current && (
                <button
                  type="button"
                  className="btn btn-danger-ghost picker-clear"
                  onClick={() => choose(null)}
                >
                  {STRINGS.tournament.clearOption}
                </button>
              )}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setPickerMatch(null)}
              >
                {STRINGS.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function TournamentStep({
  groups,
  games,
  results,
  locked,
  readOnly,
  summary,
  resultsSealed = false,
  onSetMatchResult,
  onOpenLateArrival = null,
  onGoToResults,
  onRevealWinner = null,
  registerLeaderboardRowEl = null,
  AnimatedNumber = null,
  reducedMotion = false,
}) {
  const [collapsedGames, setCollapsedGames] = useState(() => new Set());
  const [selectedGameFilter, setSelectedGameFilter] = useState('all');
  const [lastUpdatedCell, setLastUpdatedCell] = useState(null); // { gameId, key, seq }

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
                  return (
                    <button
                      key={g.id}
                      type="button"
                      role="tab"
                      aria-selected={selectedGameFilter === g.id}
                      className={`filter-pill ${selectedGameFilter === g.id ? 'active' : ''} ${
                        prog.isComplete ? 'filter-pill-done' : ''
                      }`}
                      onClick={() => setSelectedGameFilter(g.id)}
                    >
                      <span>{g.name}</span>
                      <span className="filter-pill-count">
                        {prog.played}/{prog.total}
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

              return (
                <article
                  key={game.id}
                  className={`game-card ${prog.isComplete ? 'game-card-complete' : ''}`}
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
            registerRowEl={registerLeaderboardRowEl}
            AnimatedNumber={AnimatedNumber}
            reducedMotion={reducedMotion}
          />
        )}
      </aside>
    </div>
  );
}
