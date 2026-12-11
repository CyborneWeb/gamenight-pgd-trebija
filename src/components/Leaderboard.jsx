import React, { useState } from 'react';
import { STRINGS, formatNumberSl } from '../strings.sl.js';
import { FlameIcon } from './Header.jsx';

export function Leaderboard({
  summary,
  games,
  compact = false,
  defaultShowPerGame = false,
  selectedGroupId = null,
  myTeamId = null,
  onSelectGroup = null,
  onInspectTeam = null,
  onRequestRenameGroup = null,
  registerRowEl = null,
  AnimatedNumber = null,
  reducedMotion = false,
}) {
  const [showPerGame, setShowPerGame] = useState(defaultShowPerGame);
  const { rows } = summary;

  if (!rows || rows.length === 0) {
    return (
      <div className="leaderboard-card">
        <h3 className="leaderboard-title">{STRINGS.leaderboard.title}</h3>
        <p className="empty-state">{STRINGS.leaderboard.empty}</p>
      </div>
    );
  }

  const hasAnyPlayed = summary.totalPlayedMatches > 0 || summary.hasBonusPoints;
  const renderPoints = (val) =>
    AnimatedNumber ? (
      <AnimatedNumber value={val} reducedMotion={reducedMotion} format={formatNumberSl} />
    ) : (
      formatNumberSl(val)
    );

  return (
    <div className={`leaderboard-card ${compact ? 'leaderboard-compact' : ''}`}>
      <div className="leaderboard-header">
        <h3 className="leaderboard-title">{STRINGS.leaderboard.title}</h3>
        <div className="leaderboard-header-actions no-print">
          {selectedGroupId && onSelectGroup && (
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => onSelectGroup(null)}
            >
              {STRINGS.leaderboard.clearSelection} ✕
            </button>
          )}
          {games.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => setShowPerGame((v) => !v)}
            >
              {showPerGame ? STRINGS.leaderboard.hidePerGame : STRINGS.leaderboard.showPerGame}
            </button>
          )}
        </div>
      </div>

      {onSelectGroup && (
        <p className="subtle-hint lb-select-hint no-print">
          {STRINGS.leaderboard.selectGroupHint}
        </p>
      )}

      <div className="table-scroll">
        <table className="lb-table">
          <thead>
            <tr>
              <th className="col-rank">{STRINGS.leaderboard.rank}</th>
              <th className="col-group">{STRINGS.leaderboard.group}</th>
              <th className="col-num" title={STRINGS.leaderboard.winsFull}>
                {STRINGS.leaderboard.wins}
              </th>
              <th className="col-num" title={STRINGS.leaderboard.drawsFull}>
                {STRINGS.leaderboard.draws}
              </th>
              <th className="col-num" title={STRINGS.leaderboard.lossesFull}>
                {STRINGS.leaderboard.losses}
              </th>
              <th className="col-pts">{STRINGS.leaderboard.points}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isLeader = hasAnyPlayed && row.rank === 1;
              const isSelected = Boolean(selectedGroupId && row.groupId === selectedGroupId);
              const isMyTeam = Boolean(myTeamId && row.groupId === myTeamId);
              const isInteractive = Boolean(onSelectGroup);
              return (
                <tr
                  key={row.groupId}
                  ref={registerRowEl ? (el) => registerRowEl(row.groupId, el) : undefined}
                  className={`lb-row ${isLeader ? 'lb-row-leader' : ''} ${
                    row.isWinner ? 'lb-row-winner' : ''
                  } ${isInteractive ? 'lb-row-selectable' : ''} ${
                    isSelected ? 'lb-row-selected' : ''
                  } ${isMyTeam ? 'lb-row-my-team' : ''}`}
                  tabIndex={isInteractive ? 0 : undefined}
                  aria-selected={isInteractive ? isSelected : undefined}
                  onClick={
                    isInteractive
                      ? () => onSelectGroup(isSelected ? null : row.groupId)
                      : undefined
                  }
                  onKeyDown={
                    isInteractive
                      ? (e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectGroup(isSelected ? null : row.groupId);
                          }
                        }
                      : undefined
                  }
                >
                  <td className="col-rank">
                    <span className={`rank-badge ${isLeader ? 'rank-first' : ''}`}>
                      {row.rank}
                    </span>
                  </td>
                  <td className="col-group">
                    <div className="lb-group-cell">
                      {isLeader && (
                        <FlameIcon
                          className={`leader-flame ${!reducedMotion ? 'leader-pulse' : ''}`}
                        />
                      )}
                      {row.color && (
                        <span
                          className="team-color-dot"
                          style={{ backgroundColor: row.color }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="lb-group-name">{row.name}</span>
                      {onInspectTeam && (
                        <button
                          type="button"
                          className="btn-inspect-inline no-print"
                          title={STRINGS.leaderboard.inspectTeamButton(row.name)}
                          aria-label={STRINGS.leaderboard.inspectTeamButton(row.name)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectTeam(row.groupId);
                          }}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            width="13"
                            height="13"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                          </svg>
                        </button>
                      )}
                      {onRequestRenameGroup && (
                        <button
                          type="button"
                          className="btn-rename-inline no-print"
                          title={STRINGS.groups.renameGroupButton}
                          aria-label={`${STRINGS.groups.renameGroupButton}: ${row.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onRequestRenameGroup(row.groupId);
                          }}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            width="13"
                            height="13"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                          </svg>
                        </button>
                      )}
                      {isMyTeam && (
                        <span className="mini-badge badge-my-team">
                          {STRINGS.leaderboard.myTeamBadge}
                        </span>
                      )}
                      {row.currentStreak >= 2 && (
                        <span
                          className="mini-badge badge-streak"
                          title={STRINGS.leaderboard.streakTitle(row.currentStreak)}
                        >
                          {row.currentStreak}× 🔥
                        </span>
                      )}
                      {row.bonusPoints !== 0 && (
                        <span
                          className={`mini-badge ${
                            row.bonusPoints > 0 ? 'badge-bonus' : 'badge-tie'
                          }`}
                          title={STRINGS.leaderboard.bonusTooltip(row.bonusPoints)}
                        >
                          {row.bonusPoints > 0 ? '+' : ''}
                          {formatNumberSl(row.bonusPoints)}
                        </span>
                      )}
                      {row.isWinner && (
                        <span className="mini-badge badge-gold">
                          {STRINGS.leaderboard.winnerBadge}
                        </span>
                      )}
                      {!row.isWinner && row.isTiedForFirst && (
                        <span className="mini-badge badge-tie">
                          {STRINGS.leaderboard.tieBadge}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="col-num">{row.wins}</td>
                  <td className="col-num">{row.draws}</td>
                  <td className="col-num">{row.losses}</td>
                  <td className="col-pts">
                    <strong>{renderPoints(row.points)}</strong>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {showPerGame && games.length > 0 && (
        <div className="per-game-section">
          <h4 className="per-game-title">{STRINGS.leaderboard.perGameTitle}</h4>
          <div className="table-scroll">
            <table className="lb-table lb-per-game-table">
              <thead>
                <tr>
                  <th className="col-group">{STRINGS.leaderboard.group}</th>
                  {games.map((g) => (
                    <th key={g.id} className="col-num">
                      {g.name}
                    </th>
                  ))}
                  {summary.hasBonusPoints && (
                    <th className="col-num">{STRINGS.leaderboard.bonusColumn}</th>
                  )}
                  <th className="col-pts">{STRINGS.leaderboard.totalColumn}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.groupId}>
                    <td className="col-group">
                      <span className="lb-pergame-team">
                        {row.color && (
                          <span
                            className="team-color-dot"
                            style={{ backgroundColor: row.color }}
                            aria-hidden="true"
                          />
                        )}
                        <span>{row.name}</span>
                      </span>
                    </td>
                    {games.map((g) => (
                      <td key={g.id} className="col-num">
                        {formatNumberSl(row.perGame[g.id] ?? 0)}
                      </td>
                    ))}
                    {summary.hasBonusPoints && (
                      <td className="col-num col-bonus">
                        {row.bonusPoints > 0 ? '+' : ''}
                        {formatNumberSl(row.bonusPoints || 0)}
                      </td>
                    )}
                    <td className="col-pts">
                      <strong>{formatNumberSl(row.points)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
