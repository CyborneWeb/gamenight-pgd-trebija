import React, { useMemo, useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import { Leaderboard } from './Leaderboard.jsx';
import { MatchGrid } from './TournamentStep.jsx';
import { StationLogo } from './Header.jsx';

export function ResultsStep({
  groups,
  members,
  games,
  tieBreakers,
  summary,
  readOnly,
  resultsSealed = false,
  onStartTieBreaker,
  onSetTieBreakerResult,
  onOpenCelebration,
  onRevealWinner = null,
  TieBreakerReelComponent = null,
  activeSpinEvent = null,
  onSpinComplete = null,
  registerLeaderboardRowEl = null,
  AnimatedNumber = null,
  reducedMotion = false,
}) {
  const [recentTbCell, setRecentTbCell] = useState(null);

  const groupsById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const gamesById = useMemo(() => new Map(games.map((g) => [g.id, g])), [games]);
  const membersById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const winnerRow = summary.winnerId
    ? summary.rows.find((r) => r.groupId === summary.winnerId)
    : null;
  const winnerMembers = winnerRow
    ? winnerRow.memberIds.map((id) => membersById.get(id)).filter(Boolean)
    : [];

  const tiedNames = summary.nextTieBreakerGroupIds
    .map((id) => groupsById.get(id)?.name || STRINGS.common.unknownGroup)
    .join(', ');

  return (
    <section className="panel results-panel" aria-labelledby="results-heading">
      <div className="panel-header">
        <div>
          <h2 id="results-heading" className="panel-title">
            {STRINGS.results.title}
          </h2>
        </div>
        {!resultsSealed && (
          <div className="panel-header-meta no-print">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => window.print()}
            >
              {STRINGS.results.printLeaderboard}
            </button>
          </div>
        )}
      </div>

      {!summary.allRegularMatchesPlayed && (
        <div className="notice notice-info">
          <strong>{STRINGS.results.inProgressTitle}</strong> —{' '}
          {STRINGS.results.inProgressBody(
            summary.totalPlayedMatches,
            summary.totalRegularMatches
          )}
        </div>
      )}

      {resultsSealed && (
        <div className="sealed-results-card">
          <div className="sealed-results-emblem">
            <StationLogo className="winner-logo" decorative />
          </div>
          <span className="winner-eyebrow">{STRINGS.celebration.readyEyebrow}</span>
          <h3 className="sealed-results-title">
            {readOnly ? STRINGS.celebration.spectatorWaitingTitle : STRINGS.celebration.readyTitle}
          </h3>
          <p className="sealed-results-body">
            {readOnly ? STRINGS.celebration.spectatorWaitingBody : STRINGS.celebration.readyBody}
          </p>
          {!readOnly && onRevealWinner && (
            <button
              type="button"
              className="btn btn-accent btn-lg"
              onClick={onRevealWinner}
            >
              {STRINGS.celebration.revealButton}
            </button>
          )}
        </div>
      )}

      {!resultsSealed && winnerRow && (
        <div className="winner-banner">
          <div className="winner-banner-emblem">
            <StationLogo className="winner-logo" decorative />
          </div>
          <div className="winner-banner-content">
            <span className="winner-eyebrow">{STRINGS.results.winnerBannerTitle}</span>
            <h3 className="winner-group-name">{winnerRow.name}</h3>
            <p className="winner-meta">
              {STRINGS.results.winnerBannerSubtitle(winnerRow.points)}
              {summary.wonViaTieBreaker && (
                <> — {STRINGS.results.winnerViaTieBreaker}</>
              )}
            </p>
            {winnerMembers.length > 0 && (
              <div className="winner-member-pills">
                {winnerMembers.map((m) => (
                  <span key={m.id} className="winner-member-pill">
                    {m.name}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="winner-banner-actions no-print">
            <button
              type="button"
              className="btn btn-accent"
              onClick={onOpenCelebration}
            >
              {STRINGS.results.replayCelebration}
            </button>
          </div>
        </div>
      )}

      {summary.allRegularMatchesPlayed && !summary.winnerId && (
        <div className="tiebreaker-callout">
          <div className="tiebreaker-callout-head">
            <h3>{STRINGS.results.tieDetectedTitle}</h3>
            {summary.needsTieBreaker && (
              <p>
                {tieBreakers.length === 0
                  ? STRINGS.results.tieDetectedBody(tiedNames)
                  : STRINGS.results.tieBreakerStillTied(tiedNames)}
              </p>
            )}
          </div>

          {activeSpinEvent && TieBreakerReelComponent && (
            <TieBreakerReelComponent
              games={games}
              targetGameId={activeSpinEvent.gameId}
              spinKey={activeSpinEvent.roundId}
              reducedMotion={reducedMotion}
              onComplete={onSpinComplete}
            />
          )}

          {summary.needsTieBreaker && !activeSpinEvent && (
            <div className="tiebreaker-cta">
              {readOnly ? (
                <p className="subtle-hint">{STRINGS.results.spectatorTieWaiting}</p>
              ) : (
                <button
                  type="button"
                  className="btn btn-accent btn-lg"
                  onClick={onStartTieBreaker}
                >
                  {tieBreakers.length === 0
                    ? STRINGS.results.startTieBreaker
                    : STRINGS.results.repeatTieBreaker}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {tieBreakers.length > 0 && (
        <div className="tiebreakers-section">
          <h3 className="section-subheading">{STRINGS.results.tieBreakerTitle}</h3>
          {tieBreakers.map((round, idx) => {
            const game = gamesById.get(round.gameId);
            const roundGroups = round.groupIds
              .map((id) => groupsById.get(id))
              .filter(Boolean);
            const standing = summary.tieBreakerStandings[idx];
            const isActiveRound = idx === tieBreakers.length - 1 && !summary.winnerId;

            return (
              <article
                key={round.id}
                className={`tiebreaker-card ${isActiveRound ? 'tiebreaker-card-active' : ''}`}
              >
                <div className="tiebreaker-card-header">
                  <h4>
                    {STRINGS.results.tieBreakerRoundLabel(
                      idx + 1,
                      game?.name || STRINGS.common.unknownGame
                    )}
                  </h4>
                  <span className="count-pill count-pill-sm">
                    {STRINGS.tournament.progressLabel(
                      standing.playedMatches,
                      standing.totalMatches
                    )}
                  </span>
                </div>

                {!standing.isComplete && (
                  <p className="subtle-hint">{STRINGS.results.tieBreakerInProgress}</p>
                )}

                {!resultsSealed && standing.winnerId && (
                  <p className="tiebreaker-decided">
                    {STRINGS.results.tieBreakerDecided(
                      groupsById.get(standing.winnerId)?.name || STRINGS.common.unknownGroup
                    )}
                  </p>
                )}

                <MatchGrid
                  groups={roundGroups}
                  resultsMap={round.results || {}}
                  readOnly={readOnly || idx < tieBreakers.length - 1}
                  recentKey={recentTbCell?.roundId === round.id ? recentTbCell.key : null}
                  onSetResult={(key, val) => {
                    setRecentTbCell({ roundId: round.id, key });
                    onSetTieBreakerResult(round.id, key, val);
                  }}
                />

                {!resultsSealed && (
                  <div className="tiebreaker-mini-standings">
                    {standing.rows.map((r) => (
                      <span
                        key={r.groupId}
                        className={`tb-standing-pill ${
                          standing.winnerId === r.groupId ? 'tb-standing-winner' : ''
                        }`}
                      >
                        {r.name}: {formatCount(r.points, PLURALS.point)}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {!resultsSealed && (
        <Leaderboard
          summary={summary}
          games={games}
          defaultShowPerGame
          registerRowEl={registerLeaderboardRowEl}
          AnimatedNumber={AnimatedNumber}
          reducedMotion={reducedMotion}
        />
      )}
    </section>
  );
}
