import React, { useEffect, useMemo, useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import { computeSpecialAwards, tallyTieBreakerVotes } from '../logic/tournament.js';
import { Leaderboard } from './Leaderboard.jsx';
import { MatchGrid } from './TournamentStep.jsx';
import { StationLogo } from './Header.jsx';

function selectionModeLabel(mode) {
  if (mode === 'manual') return STRINGS.results.tieBreakerMethodManual;
  if (mode === 'vote-majority') return STRINGS.results.tieBreakerMethodVoteMajority;
  if (mode === 'vote-draw') return STRINGS.results.tieBreakerMethodVoteDraw;
  if (mode === 'random') return STRINGS.results.tieBreakerMethodRandom;
  return null;
}

function formatAwardMeta(award) {
  switch (award.type) {
    case 'hot-streak':
      return {
        icon: '🔥',
        title: STRINGS.awards.hotStreakTitle,
        stat: STRINGS.awards.hotStreakStat(award.value),
      };
    case 'game-king':
      return {
        icon: '🏆',
        title: STRINGS.awards.gameKingTitle(award.gameName),
        stat: STRINGS.awards.gameKingStat(award.value),
      };
    case 'bonus-king':
      return {
        icon: '⭐',
        title: STRINGS.awards.bonusKingTitle,
        stat: STRINGS.awards.bonusKingStat(award.value),
      };
    case 'draw-king':
      return {
        icon: '🤝',
        title: STRINGS.awards.drawKingTitle,
        stat: STRINGS.awards.drawKingStat(award.value),
      };
    case 'wooden-spoon':
      return {
        icon: '🚒',
        title: STRINGS.awards.woodenSpoonTitle,
        stat: STRINGS.awards.woodenSpoonStat(award.value),
      };
    default:
      return { icon: '🏅', title: '', stat: '' };
  }
}

export function ResultsStep({
  groups,
  members,
  games,
  tieBreakers,
  summary,
  readOnly,
  resultsSealed = false,
  showFunLastPlaceAward = true,
  onStartTieBreaker,
  onSetTieBreakerResult,
  onOpenBonusPoints = null,
  onRequestRenameGroup = null,
  onInspectTeam = null,
  myTeamId = null,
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
  const [tbMode, setTbMode] = useState('random'); // 'random' | 'manual' | 'vote'
  const [manualGameId, setManualGameId] = useState(() => games[0]?.id || '');
  const [teamVotes, setTeamVotes] = useState({});

  const groupsById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const gamesById = useMemo(() => new Map(games.map((g) => [g.id, g])), [games]);
  const membersById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const usedTieBreakerGameIds = useMemo(
    () => new Set(tieBreakers.map((tb) => tb.gameId)),
    [tieBreakers]
  );

  const tiedGroupKey = summary.nextTieBreakerGroupIds.join('|');

  // Reset per-round manual/vote selections whenever a new tie-breaker round is needed
  useEffect(() => {
    const firstUnused = games.find((g) => !usedTieBreakerGameIds.has(g.id)) || games[0];
    setManualGameId(firstUnused?.id || '');
    setTeamVotes({});
  }, [tieBreakers.length, tiedGroupKey, games, usedTieBreakerGameIds]);

  const tiedGroups = useMemo(
    () =>
      summary.nextTieBreakerGroupIds
        .map((id) => groupsById.get(id))
        .filter(Boolean),
    [summary.nextTieBreakerGroupIds, groupsById]
  );

  const voteTally = useMemo(
    () => tallyTieBreakerVotes(games, teamVotes),
    [games, teamVotes]
  );

  const allTiedTeamsVoted =
    tiedGroups.length > 0 && tiedGroups.every((g) => Boolean(teamVotes[g.id]));

  const specialAwards = useMemo(
    () =>
      !resultsSealed && summary.allRegularMatchesPlayed
        ? computeSpecialAwards(summary, games, {
            includeFunLastPlace: showFunLastPlaceAward,
          })
        : [],
    [resultsSealed, summary, games, showFunLastPlaceAward]
  );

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
            {!readOnly && onOpenBonusPoints && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onOpenBonusPoints}
              >
                + {STRINGS.bonus.buttonLabel}
              </button>
            )}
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
              candidateGameIds={activeSpinEvent.candidateGameIds || null}
              targetGameId={activeSpinEvent.gameId}
              spinKey={activeSpinEvent.roundId}
              reducedMotion={reducedMotion}
              onComplete={onSpinComplete}
            />
          )}

          {summary.needsTieBreaker && !activeSpinEvent && (
            <div className="tiebreaker-selector">
              {readOnly ? (
                <p className="subtle-hint">{STRINGS.results.spectatorTieWaiting}</p>
              ) : (
                <>
                  <div
                    className="segmented-control tiebreaker-mode-tabs"
                    role="tablist"
                    aria-label={STRINGS.results.tieBreakerModeLabel}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={tbMode === 'random'}
                      className={`segment-btn ${tbMode === 'random' ? 'active' : ''}`}
                      onClick={() => setTbMode('random')}
                    >
                      {STRINGS.results.tieBreakerModeRandom}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={tbMode === 'manual'}
                      className={`segment-btn ${tbMode === 'manual' ? 'active' : ''}`}
                      onClick={() => setTbMode('manual')}
                    >
                      {STRINGS.results.tieBreakerModeManual}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={tbMode === 'vote'}
                      className={`segment-btn ${tbMode === 'vote' ? 'active' : ''}`}
                      onClick={() => setTbMode('vote')}
                    >
                      {STRINGS.results.tieBreakerModeVote}
                    </button>
                  </div>

                  {tbMode === 'random' && (
                    <div className="tiebreaker-cta">
                      <button
                        type="button"
                        className="btn btn-accent btn-lg"
                        onClick={() => onStartTieBreaker({ mode: 'random' })}
                      >
                        {tieBreakers.length === 0
                          ? STRINGS.results.startTieBreaker
                          : STRINGS.results.repeatTieBreaker}
                      </button>
                    </div>
                  )}

                  {tbMode === 'manual' && (
                    <div className="tiebreaker-manual-panel">
                      <span className="field-label">{STRINGS.results.tieBreakerManualLabel}</span>
                      <div className="tiebreaker-game-grid">
                        {games.map((game) => {
                          const selected = manualGameId === game.id;
                          const wasUsed = usedTieBreakerGameIds.has(game.id);
                          return (
                            <button
                              key={game.id}
                              type="button"
                              className={`tb-game-option ${selected ? 'active' : ''}`}
                              onClick={() => setManualGameId(game.id)}
                            >
                              <span className="tb-game-option-name">{game.name}</span>
                              {wasUsed && (
                                <span className="mini-badge badge-tie">
                                  {STRINGS.results.tieBreakerUsedBadge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                      <div className="tiebreaker-cta">
                        <button
                          type="button"
                          className="btn btn-accent btn-lg"
                          disabled={!manualGameId}
                          onClick={() =>
                            onStartTieBreaker({ mode: 'manual', gameId: manualGameId })
                          }
                        >
                          {STRINGS.results.tieBreakerManualSubmit}
                        </button>
                      </div>
                    </div>
                  )}

                  {tbMode === 'vote' && (
                    <div className="tiebreaker-vote-panel">
                      <p className="subtle-hint">{STRINGS.results.tieBreakerVoteHint}</p>

                      <div className="tb-vote-rows">
                        {tiedGroups.map((group) => {
                          const chosenId = teamVotes[group.id] || '';
                          return (
                            <div key={group.id} className="tb-vote-row">
                              <div className="tb-vote-team-name">{group.name}</div>
                              <div className="tb-vote-choices">
                                {games.map((game) => {
                                  const selected = chosenId === game.id;
                                  const count = voteTally.counts[game.id] || 0;
                                  return (
                                    <button
                                      key={game.id}
                                      type="button"
                                      className={`tb-vote-pill ${selected ? 'active' : ''}`}
                                      onClick={() =>
                                        setTeamVotes((prev) => ({
                                          ...prev,
                                          [group.id]: game.id,
                                        }))
                                      }
                                    >
                                      <span>{game.name}</span>
                                      {count > 0 && (
                                        <span className="tb-vote-count">{count}</span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <div className="tb-vote-summary">
                        <span className="count-pill count-pill-sm">
                          {STRINGS.results.tieBreakerVoteProgress(
                            voteTally.totalVotes,
                            tiedGroups.length
                          )}
                        </span>
                        {allTiedTeamsVoted && voteTally.topGames.length === 1 && (
                          <span className="tb-vote-outcome">
                            {STRINGS.results.tieBreakerVoteMajority(
                              voteTally.topGames[0].name,
                              voteTally.maxVotes
                            )}
                          </span>
                        )}
                        {allTiedTeamsVoted && voteTally.topGames.length > 1 && (
                          <span className="tb-vote-outcome">
                            {STRINGS.results.tieBreakerVoteTied(
                              voteTally.topGames.map((g) => g.name).join(', ')
                            )}
                          </span>
                        )}
                      </div>

                      <div className="tiebreaker-cta">
                        <button
                          type="button"
                          className="btn btn-accent btn-lg"
                          disabled={!allTiedTeamsVoted}
                          onClick={() =>
                            onStartTieBreaker({ mode: 'vote', votes: teamVotes })
                          }
                        >
                          {allTiedTeamsVoted && voteTally.topGames.length === 1
                            ? STRINGS.results.tieBreakerVoteConfirmSubmit(
                                voteTally.topGames[0].name
                              )
                            : STRINGS.results.tieBreakerVoteDrawSubmit}
                        </button>
                      </div>
                    </div>
                  )}
                </>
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
                  <div className="tiebreaker-card-meta">
                    {selectionModeLabel(round.selectionMode) && (
                      <span className="mini-badge badge-tie">
                        {selectionModeLabel(round.selectionMode)}
                      </span>
                    )}
                    <span className="count-pill count-pill-sm">
                      {STRINGS.tournament.progressLabel(
                        standing.playedMatches,
                        standing.totalMatches
                      )}
                    </span>
                  </div>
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

      {!resultsSealed && specialAwards.length > 0 && (
        <div className="awards-section">
          <h3 className="section-subheading">{STRINGS.awards.sectionTitle}</h3>
          <div className="awards-grid">
            {specialAwards.map((award) => {
              const meta = formatAwardMeta(award);
              return (
                <article
                  key={award.id}
                  className={`award-card award-tone-${award.tone}`}
                >
                  <div className="award-card-top">
                    <span className="award-icon" aria-hidden="true">
                      {meta.icon}
                    </span>
                    <span className="award-stat-pill">{meta.stat}</span>
                  </div>
                  <div className="award-title">{meta.title}</div>
                  <div className="award-winners">{award.winners.join(', ')}</div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {!resultsSealed && (
        <Leaderboard
          summary={summary}
          games={games}
          defaultShowPerGame
          myTeamId={myTeamId}
          onInspectTeam={onInspectTeam}
          onRequestRenameGroup={!readOnly ? onRequestRenameGroup : null}
          registerRowEl={registerLeaderboardRowEl}
          AnimatedNumber={AnimatedNumber}
          reducedMotion={reducedMotion}
        />
      )}
    </section>
  );
}
