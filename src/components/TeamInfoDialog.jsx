import React, { useEffect, useMemo } from 'react';
import { STRINGS, formatCount, formatNumberSl, PLURALS } from '../strings.sl.js';
import { getGroupColor, matchKey } from '../logic/tournament.js';

/**
 * Quick roster & match overview modal ("Kdo je v kateri ekipi?").
 * Respects `resultsSealed` so standings/points are never leaked before winner reveal.
 */
export function TeamInfoDialog({
  open,
  group,
  groups = [],
  members = [],
  games = [],
  results = {},
  activeMatches = [],
  summary = null,
  resultsSealed = false,
  myTeamId = null,
  onToggleMyTeam = null,
  onHighlightTeam = null,
  onInspectTeam = null,
  onClose,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const membersById = useMemo(
    () => new Map((members || []).map((m) => [m.id, m])),
    [members]
  );
  const groupsById = useMemo(
    () => new Map((groups || []).map((g) => [g.id, g])),
    [groups]
  );
  const gamesById = useMemo(
    () => new Map((games || []).map((g) => [g.id, g])),
    [games]
  );

  const teamMembers = useMemo(() => {
    if (!group) return [];
    return (group.memberIds || []).map((id) => membersById.get(id)).filter(Boolean);
  }, [group, membersById]);

  const row = useMemo(() => {
    if (!group || !summary?.rows) return null;
    return summary.rows.find((r) => r.groupId === group.id) || null;
  }, [group, summary]);

  const activeForTeam = useMemo(() => {
    if (!group) return [];
    return (activeMatches || [])
      .filter((m) => m.a === group.id || m.b === group.id)
      .map((m) => {
        const oppId = m.a === group.id ? m.b : m.a;
        const game = gamesById.get(m.gameId);
        const opp = groupsById.get(oppId);
        return {
          gameId: m.gameId,
          gameName: game?.name || STRINGS.common.unknownGame,
          opponentId: oppId,
          opponentName: opp?.name || STRINGS.common.unknownGroup,
        };
      });
  }, [group, activeMatches, gamesById, groupsById]);

  const remainingByGame = useMemo(() => {
    if (!group) return [];
    const list = [];
    for (const game of games || []) {
      const gRes = results?.[game.id] || {};
      const opponents = [];
      for (const other of groups || []) {
        if (other.id === group.id) continue;
        const key = matchKey(group.id, other.id);
        if (!gRes[key]) {
          opponents.push(other);
        }
      }
      if (opponents.length > 0) {
        list.push({ game, opponents });
      }
    }
    return list;
  }, [group, games, groups, results]);

  if (!open || !group) return null;

  const isMyTeam = myTeamId === group.id;
  const teamColor = row?.color || getGroupColor(group, 0);

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card team-info-modal team-info-colored"
        style={{ '--team-color': teamColor }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="team-info-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <div className="team-info-title-wrap">
            <span
              className="team-color-dot team-color-dot-lg"
              style={{ backgroundColor: teamColor }}
              aria-hidden="true"
            />
            <h3 id="team-info-title" className="modal-title">
              {group.name}
            </h3>
            {isMyTeam && (
              <span className="mini-badge badge-my-team">
                {STRINGS.teamInfo.myTeamActiveBadge}
              </span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label={STRINGS.common.close}
          >
            ✕
          </button>
        </div>

        <div className="team-info-section">
          <div className="team-info-section-head">
            <span className="field-label">{STRINGS.teamInfo.membersHeading}</span>
            <span className="count-pill count-pill-sm">
              {formatCount(teamMembers.length, PLURALS.member)}
            </span>
          </div>
          {teamMembers.length === 0 ? (
            <p className="subtle-hint">{STRINGS.teamInfo.noMembers}</p>
          ) : (
            <ul className="team-info-members">
              {teamMembers.map((m) => (
                <li key={m.id} className="team-info-member-pill">
                  {m.name}
                </li>
              ))}
            </ul>
          )}
        </div>

        {row && (
          <div className="team-info-section">
            <span className="field-label">{STRINGS.teamInfo.statsHeading}</span>
            {resultsSealed ? (
              <p className="subtle-hint">{STRINGS.teamInfo.sealedStatsNote}</p>
            ) : (
              <div className="team-info-stats">
                <div className="team-stat-box">
                  <span className="team-stat-label">{STRINGS.leaderboard.rank}</span>
                  <strong className="team-stat-val">{row.rank}.</strong>
                </div>
                <div className="team-stat-box">
                  <span className="team-stat-label">{STRINGS.leaderboard.points}</span>
                  <strong className="team-stat-val team-stat-pts">
                    {formatNumberSl(row.points)}
                  </strong>
                </div>
                <div className="team-stat-box">
                  <span className="team-stat-label">
                    {STRINGS.leaderboard.wins}/{STRINGS.leaderboard.draws}/
                    {STRINGS.leaderboard.losses}
                  </span>
                  <strong className="team-stat-val">
                    {row.wins}/{row.draws}/{row.losses}
                  </strong>
                </div>
              </div>
            )}
          </div>
        )}

        {activeForTeam.length > 0 && (
          <div className="team-info-section">
            <span className="field-label">{STRINGS.teamInfo.activeMatchHeading}</span>
            <ul className="team-info-match-list">
              {activeForTeam.map((m) => (
                <li key={`${m.gameId}-${m.opponentId}`} className="team-info-match-active">
                  <span className="live-dot" aria-hidden="true" />
                  <span>
                    <strong>{m.gameName}</strong> {STRINGS.tournament.vs}{' '}
                    <button
                      type="button"
                      className="team-name-link"
                      onClick={() => onInspectTeam?.(m.opponentId)}
                    >
                      {m.opponentName}
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {games.length > 0 && (
          <div className="team-info-section">
            <span className="field-label">{STRINGS.teamInfo.remainingHeading}</span>
            {remainingByGame.length === 0 ? (
              <p className="subtle-hint">{STRINGS.teamInfo.allMatchesDone}</p>
            ) : (
              <ul className="team-info-remaining-list">
                {remainingByGame.map(({ game, opponents }) => (
                  <li key={game.id} className="team-info-remaining-row">
                    <span className="team-info-game-name">{game.name}:</span>
                    <span className="team-info-opp-chips">
                      {opponents.map((opp) => (
                        <button
                          key={opp.id}
                          type="button"
                          className="team-info-opp-chip"
                          onClick={() => onInspectTeam?.(opp.id)}
                        >
                          {opp.name}
                        </button>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="team-info-actions">
          {onToggleMyTeam && (
            <button
              type="button"
              className={`btn btn-sm ${isMyTeam ? 'btn-secondary' : 'btn-accent'}`}
              onClick={() => onToggleMyTeam(isMyTeam ? null : group.id)}
            >
              {isMyTeam ? STRINGS.teamInfo.unsetMyTeam : STRINGS.teamInfo.setMyTeam}
            </button>
          )}
          {onHighlightTeam && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                onHighlightTeam(group.id);
                onClose();
              }}
            >
              {STRINGS.teamInfo.highlightMatches}
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            {STRINGS.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}
