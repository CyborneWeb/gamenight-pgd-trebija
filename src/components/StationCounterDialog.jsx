import React, { useEffect, useMemo, useState } from 'react';
import { STRINGS } from '../strings.sl.js';
import { getOfficialGameRuleKey, matchKey } from '../logic/tournament.js';
import {
  addDecidingRound,
  adjustRoundPoints,
  computeCounterSummary,
  createCounterState,
  setBeerPongCupTarget,
  setKegljanjeBottles,
  stepRound,
} from '../logic/stationCounter.js';

/**
 * Local per-device station round counter helper for Cornhole, Beer Pong,
 * Gasilsko kegljanje s cevjo, or any custom game.
 * Available to both spectators and host; only the host can directly save the result into the tournament.
 */
export function StationCounterDialog({
  open,
  game,
  groups = [],
  initialTeamAId = '',
  initialTeamBId = '',
  readOnly = false,
  onSaveResult = null,
  onClose,
}) {
  const ruleKey = useMemo(() => getOfficialGameRuleKey(game), [game]);
  const [teamAId, setTeamAId] = useState(initialTeamAId);
  const [teamBId, setTeamBId] = useState(initialTeamBId);
  const [counter, setCounter] = useState(() => createCounterState(ruleKey));

  useEffect(() => {
    if (!open) return undefined;
    setTeamAId(initialTeamAId || groups[0]?.id || '');
    setTeamBId(initialTeamBId || groups[1]?.id || '');
    setCounter(createCounterState(ruleKey));

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, game?.id, ruleKey, initialTeamAId, initialTeamBId]); // eslint-disable-line react-hooks/exhaustive-deps

  const summary = useMemo(() => computeCounterSummary(counter), [counter]);

  if (!open || !game) return null;

  const teamAName =
    groups.find((g) => g.id === teamAId)?.name || STRINGS.stationCounter.teamALabel;
  const teamBName =
    groups.find((g) => g.id === teamBId)?.name || STRINGS.stationCounter.teamBLabel;

  const canSaveToTournament = Boolean(
    !readOnly && onSaveResult && teamAId && teamBId && teamAId !== teamBId
  );

  const curRound = counter.rounds[counter.currentRoundIndex];
  const curSummary = summary.roundSummaries[counter.currentRoundIndex];

  function handleSaveToTournament() {
    if (!canSaveToTournament) return;
    const key = matchKey(teamAId, teamBId);
    const val =
      summary.leader === 'a' ? teamAId : summary.leader === 'b' ? teamBId : 'draw';
    const label =
      val === 'draw'
        ? STRINGS.tournament.drawShort
        : val === teamAId
          ? `${teamAName} (${summary.totalA}:${summary.totalB})`
          : `${teamBName} (${summary.totalB}:${summary.totalA})`;
    onSaveResult(game.id, key, val, game.name, label);
    onClose();
  }

  function renderTeamControls(side, teamName) {
    const total = side === 'a' ? summary.totalA : summary.totalB;
    const roundVal = curRound ? curRound[side] : 0;
    const isLeading = summary.leader === side;

    if (counter.mode === 'kegljanje-s-cevjo') {
      const isStrike = roundVal === 6;
      return (
        <div className={`counter-team-card ${isLeading ? 'is-leading' : ''}`}>
          <div className="counter-team-head">
            <span className="counter-team-name">{teamName}</span>
            <strong className="counter-team-total">{total}</strong>
          </div>
          <div className="counter-round-sub">
            {roundVal === null ? (
              <span>{STRINGS.stationCounter.kegljanjeNotThrown}</span>
            ) : isStrike ? (
              <span className="counter-strike-tag">
                {STRINGS.stationCounter.kegljanjeStrikeBadge}
              </span>
            ) : (
              <span>
                {STRINGS.stationCounter.cornholeThisRound(
                  STRINGS.stationCounter.kegljanjePointsShort(roundVal)
                )}
              </span>
            )}
          </div>
          <div className="kegljanje-btn-grid">
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={`btn btn-sm kegljanje-pin-btn ${
                  roundVal === n ? 'btn-accent' : 'btn-secondary'
                }`}
                onClick={() => setCounter((prev) => setKegljanjeBottles(prev, side, n))}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              className={`btn btn-sm kegljanje-strike-btn ${
                roundVal === 6 ? 'btn-accent' : 'btn-secondary'
              }`}
              onClick={() => setCounter((prev) => setKegljanjeBottles(prev, side, 6))}
            >
              {STRINGS.stationCounter.kegljanjeStrikeBtn}
            </button>
          </div>
        </div>
      );
    }

    if (counter.mode === 'cornhole') {
      return (
        <div className={`counter-team-card ${isLeading ? 'is-leading' : ''}`}>
          <div className="counter-team-head">
            <span className="counter-team-name">{teamName}</span>
            <strong className="counter-team-total">{total}</strong>
          </div>
          <div className="counter-round-sub">
            {STRINGS.stationCounter.cornholeThisRound(roundVal)}
          </div>
          <div className="counter-btn-stack">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, 3))}
            >
              {STRINGS.stationCounter.cornholeHoleBtn}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, 1))}
            >
              {STRINGS.stationCounter.cornholeBoardBtn}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              disabled={roundVal <= 0}
              onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, -1))}
            >
              {STRINGS.stationCounter.cornholeUndoBtn}
            </button>
          </div>
        </div>
      );
    }

    if (counter.mode === 'beer-pong') {
      const cleared = total >= counter.cupTarget;
      return (
        <div className={`counter-team-card ${isLeading ? 'is-leading' : ''}`}>
          <div className="counter-team-head">
            <span className="counter-team-name">{teamName}</span>
            <strong className="counter-team-total">{total}</strong>
          </div>
          <div className="counter-round-sub">
            {cleared ? (
              <span className="counter-strike-tag">
                {STRINGS.stationCounter.beerPongCleared}
              </span>
            ) : (
              STRINGS.stationCounter.beerPongProgress(total, counter.cupTarget)
            )}
          </div>
          <div className="counter-btn-stack">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={cleared}
              onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, 1))}
            >
              {STRINGS.stationCounter.beerPongHitBtn}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={cleared}
              onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, 2))}
            >
              {STRINGS.stationCounter.beerPongBounceBtn}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              disabled={roundVal <= 0}
              onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, -1))}
            >
              {STRINGS.stationCounter.beerPongUndoBtn}
            </button>
          </div>
        </div>
      );
    }

    if (counter.mode === 'metanje-vrvi') {
      return (
        <div className={`counter-team-card ${isLeading ? 'is-leading' : ''}`}>
          <div className="counter-team-head">
            <span className="counter-team-name">{teamName}</span>
            <strong className="counter-team-total">{total}</strong>
          </div>
          <div className="counter-round-sub">
            {STRINGS.stationCounter.cornholeThisRound(roundVal)}
          </div>
          <div className="counter-btn-stack">
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, 6))}
            >
              {STRINGS.stationCounter.vrvCenterBonusBtn}
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, 5))}
            >
              {STRINGS.stationCounter.vrvCenterBtn}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, 3))}
            >
              {STRINGS.stationCounter.vrvMiddleBtn}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, 1))}
            >
              {STRINGS.stationCounter.vrvOuterBtn}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              disabled={roundVal <= 0}
              onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, -1))}
            >
              {STRINGS.stationCounter.vrvUndoBtn}
            </button>
          </div>
        </div>
      );
    }

    // Generic counter for any custom game
    return (
      <div className={`counter-team-card ${isLeading ? 'is-leading' : ''}`}>
        <div className="counter-team-head">
          <span className="counter-team-name">{teamName}</span>
          <strong className="counter-team-total">{total}</strong>
        </div>
        <div className="counter-btn-stack">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, 1))}
          >
            {STRINGS.stationCounter.genericPlusBtn}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            disabled={roundVal <= 0}
            onClick={() => setCounter((prev) => adjustRoundPoints(prev, side, -1))}
          >
            {STRINGS.stationCounter.genericMinusBtn}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card modal-wide station-counter-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="station-counter-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <div>
            <span className="picker-game-eyebrow">{STRINGS.stationCounter.dialogTitle}</span>
            <h3 id="station-counter-title" className="modal-title">
              {game.name}
            </h3>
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

        <p className="subtle-hint counter-local-note">
          {STRINGS.stationCounter.localOnlyNote}
        </p>

        {groups.length >= 2 && (
          <div className="counter-team-selectors">
            <label className="counter-select-field">
              <span className="field-label">{STRINGS.stationCounter.teamALabel}</span>
              <select
                className="text-input text-input-sm"
                value={teamAId}
                onChange={(e) => setTeamAId(e.target.value)}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="counter-select-field">
              <span className="field-label">{STRINGS.stationCounter.teamBLabel}</span>
              <select
                className="text-input text-input-sm"
                value={teamBId}
                onChange={(e) => setTeamBId(e.target.value)}
              >
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {counter.mode === 'beer-pong' && (
          <div className="counter-cups-toggle">
            <span className="field-label">{STRINGS.stationCounter.beerPongCupsLabel}:</span>
            <div className="counter-cups-btns">
              {[10, 15].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`btn btn-xs ${
                    counter.cupTarget === n ? 'btn-accent' : 'btn-secondary'
                  }`}
                  onClick={() => setCounter((prev) => setBeerPongCupTarget(prev, n))}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        )}

        {counter.mode !== 'generic' && (
          <div className="counter-round-bar">
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              disabled={!summary.canPrevRound}
              onClick={() => setCounter((prev) => stepRound(prev, -1))}
            >
              {STRINGS.stationCounter.prevRound}
            </button>
            <strong className="counter-round-title">
              {summary.isDecidingRound
                ? STRINGS.stationCounter.decidingRoundBadge
                : STRINGS.stationCounter.roundLabel(
                    summary.currentRoundNumber,
                    counter.regularRounds
                  )}
            </strong>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              disabled={!summary.canAdvanceRound}
              onClick={() => setCounter((prev) => stepRound(prev, 1))}
            >
              {STRINGS.stationCounter.nextRound}
            </button>
          </div>
        )}

        {counter.mode === 'cornhole' && (
          <div className="counter-side-hint">
            {summary.cornholeSide === 'odd'
              ? STRINGS.stationCounter.cornholeOddSide
              : STRINGS.stationCounter.cornholeEvenSide}
          </div>
        )}

        {counter.mode === 'kegljanje-s-cevjo' && (
          <p className="subtle-hint counter-kegljanje-prompt">
            {STRINGS.stationCounter.kegljanjePrompt}
          </p>
        )}

        {counter.mode === 'metanje-vrvi' && (
          <div className="counter-side-hint">{STRINGS.stationCounter.vrvHint}</div>
        )}

        <div className="counter-teams-grid">
          {renderTeamControls('a', teamAName)}
          {renderTeamControls('b', teamBName)}
        </div>

        {/* Status / Winner banner */}
        <div
          className={`counter-status-bar ${
            summary.isMatchFinished ? 'counter-status-finished' : ''
          }`}
        >
          {summary.isMatchFinished && summary.leader !== 'draw' ? (
            <strong>
              {STRINGS.stationCounter.finishedWinnerBanner(
                summary.leader === 'a' ? teamAName : teamBName
              )}{' '}
              ({summary.totalA} : {summary.totalB})
            </strong>
          ) : summary.canStartDecidingRound ? (
            <div className="counter-deciding-row">
              <span>{STRINGS.stationCounter.finishedTieBanner}</span>
              <button
                type="button"
                className="btn btn-accent btn-xs"
                onClick={() => setCounter((prev) => addDecidingRound(prev))}
              >
                {STRINGS.stationCounter.startDecidingRound}
              </button>
            </div>
          ) : summary.leader === 'draw' ? (
            <span>
              {STRINGS.stationCounter.tiedBanner} ({summary.totalA} : {summary.totalB})
            </span>
          ) : (
            <span>
              {STRINGS.stationCounter.leadingBanner(
                summary.leader === 'a' ? teamAName : teamBName
              )}{' '}
              ({summary.totalA} : {summary.totalB})
            </span>
          )}
        </div>

        {/* Round-by-round history pills */}
        {counter.mode !== 'generic' && (
          <div className="counter-history">
            <span className="field-label">{STRINGS.stationCounter.roundsHistoryHeading}</span>
            <div className="counter-history-pills">
              {summary.roundSummaries.map((r) => (
                <button
                  key={r.index}
                  type="button"
                  className={`counter-history-pill ${
                    r.index === counter.currentRoundIndex ? 'is-current' : ''
                  }`}
                  onClick={() =>
                    setCounter((prev) => ({ ...prev, currentRoundIndex: r.index }))
                  }
                >
                  <span className="counter-hist-lbl">
                    {r.isDeciding
                      ? STRINGS.stationCounter.decidingShort
                      : STRINGS.stationCounter.roundShort(r.index + 1)}
                  </span>
                  <span>
                    {r.a}:{r.b}
                    {(r.strikeA || r.strikeB) && ' ⚡'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="modal-actions counter-footer-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              setCounter(createCounterState(ruleKey, { cupTarget: counter.cupTarget }))
            }
          >
            {STRINGS.stationCounter.resetCounter}
          </button>
          <div className="counter-footer-right">
            {!readOnly && onSaveResult && (
              <button
                type="button"
                className="btn btn-accent btn-sm"
                disabled={!canSaveToTournament}
                title={
                  !canSaveToTournament
                    ? STRINGS.stationCounter.selectDistinctTeamsHint
                    : undefined
                }
                onClick={handleSaveToTournament}
              >
                {STRINGS.stationCounter.saveToTournament}
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              {STRINGS.common.close}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
