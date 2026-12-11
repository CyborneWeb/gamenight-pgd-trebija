import React, { useRef, useState } from 'react';
import { STRINGS } from '../strings.sl.js';
import {
  DEFAULT_GAME_ROUNDS,
  MIN_GAME_ROUNDS,
  MAX_GAME_ROUNDS,
  getGameRounds,
  getOfficialGameRuleKey,
} from '../logic/tournament.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { NumberInput } from './NumberInput.jsx';

export function SettingsDialog({
  open,
  onClose,
  scoring,
  onUpdateScoring,
  games = [],
  gameRounds = DEFAULT_GAME_ROUNDS,
  onUpdateGameRounds = null,
  animationsEnabled,
  osReducedMotion,
  onToggleAnimations,
  keepAwakeEnabled,
  wakeLock,
  onToggleKeepAwake,
  onExportJson,
  onImportJson,
  onResetTournament,
  onResetAll,
}) {
  const fileInputRef = useRef(null);
  const [confirmMode, setConfirmMode] = useState(null); // 'tournament' | 'all' | null

  if (!open) return null;

  function handleScoreChange(field, nextValue) {
    if (!Number.isFinite(nextValue)) return;
    onUpdateScoring({ ...scoring, [field]: nextValue });
  }

  function handleRoundsChange(game, nextValue) {
    if (!onUpdateGameRounds || !Number.isFinite(nextValue)) return;
    const clamped = Math.max(MIN_GAME_ROUNDS, Math.min(MAX_GAME_ROUNDS, Math.round(nextValue)));
    const nextMap = { ...gameRounds, [game.id]: clamped };
    const ruleKey = getOfficialGameRuleKey(game);
    if (ruleKey) nextMap[ruleKey] = clamped;
    onUpdateGameRounds(nextMap);
  }

  const hasCustomRounds = games.some((game) => {
    const ruleKey = getOfficialGameRuleKey(game);
    const defaultVal = ruleKey ? DEFAULT_GAME_ROUNDS[ruleKey] : 1;
    return getGameRounds(game, gameRounds) !== defaultVal;
  });

  function handleFileSelected(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onImportJson(String(reader.result || ''));
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <h3 id="settings-title" className="modal-title">
            {STRINGS.settings.title}
          </h3>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label={STRINGS.settings.close}
          >
            ✕
          </button>
        </div>

        <div className="settings-section">
          <h4 className="settings-heading">{STRINGS.settings.scoringHeading}</h4>
          <div className="scoring-grid">
            <div className="scoring-field">
              <label htmlFor="scoring-win" className="scoring-field-label">
                {STRINGS.settings.pointsWin}
              </label>
              <NumberInput
                id="scoring-win"
                value={scoring.win}
                step={0.5}
                allowDecimal
                onChange={(val) => handleScoreChange('win', val)}
              />
            </div>
            <div className="scoring-field">
              <label htmlFor="scoring-draw" className="scoring-field-label">
                {STRINGS.settings.pointsDraw}
              </label>
              <NumberInput
                id="scoring-draw"
                value={scoring.draw}
                step={0.5}
                allowDecimal
                onChange={(val) => handleScoreChange('draw', val)}
              />
            </div>
            <div className="scoring-field">
              <label htmlFor="scoring-loss" className="scoring-field-label">
                {STRINGS.settings.pointsLoss}
              </label>
              <NumberInput
                id="scoring-loss"
                value={scoring.loss}
                step={0.5}
                allowDecimal
                onChange={(val) => handleScoreChange('loss', val)}
              />
            </div>
          </div>
        </div>

        {onUpdateGameRounds && (
          <div className="settings-section">
            <div className="settings-section-head">
              <h4 className="settings-heading">{STRINGS.settings.roundsHeading}</h4>
              {hasCustomRounds && (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={() => onUpdateGameRounds({ ...DEFAULT_GAME_ROUNDS })}
                >
                  {STRINGS.settings.roundsResetDefault}
                </button>
              )}
            </div>
            <p className="subtle-hint settings-rounds-hint">{STRINGS.settings.roundsHint}</p>
            {games.length === 0 ? (
              <p className="subtle-hint">{STRINGS.settings.roundsEmpty}</p>
            ) : (
              <div className="settings-rounds-list">
                {games.map((game) => {
                  const inputId = `rounds-game-${game.id}`;
                  return (
                    <div key={game.id} className="settings-round-row">
                      <label htmlFor={inputId} className="settings-round-label">
                        {game.name}
                      </label>
                      <NumberInput
                        id={inputId}
                        value={getGameRounds(game, gameRounds)}
                        min={MIN_GAME_ROUNDS}
                        max={MAX_GAME_ROUNDS}
                        step={1}
                        onChange={(val) => handleRoundsChange(game, val)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="settings-section">
          <h4 className="settings-heading">{STRINGS.settings.animationsHeading}</h4>
          <button
            type="button"
            className={`btn ${animationsEnabled ? 'btn-primary' : 'btn-secondary'}`}
            onClick={onToggleAnimations}
          >
            {STRINGS.settings.animationsToggle(animationsEnabled)}
          </button>
          {osReducedMotion && (
            <p className="subtle-hint">{STRINGS.settings.animationsReducedOsNote}</p>
          )}
        </div>

        <div className="settings-section">
          <h4 className="settings-heading">{STRINGS.settings.wakeLockHeading}</h4>
          <div className="settings-btn-row" style={{ alignItems: 'center' }}>
            <button
              type="button"
              className={`btn ${keepAwakeEnabled ? 'btn-primary' : 'btn-secondary'}`}
              disabled={!wakeLock?.supported}
              onClick={onToggleKeepAwake}
            >
              {STRINGS.settings.wakeLockToggle(keepAwakeEnabled)}
            </button>
            {wakeLock?.active && (
              <span className="mini-badge badge-done">
                {STRINGS.settings.wakeLockActiveBadge}
              </span>
            )}
          </div>
          <p className="subtle-hint">
            {wakeLock?.supported
              ? STRINGS.settings.wakeLockHint
              : STRINGS.settings.wakeLockUnsupportedNote}
          </p>
        </div>

        <div className="settings-section">
          <h4 className="settings-heading">{STRINGS.settings.backupHeading}</h4>
          <div className="settings-btn-row">
            <button type="button" className="btn btn-secondary" onClick={onExportJson}>
              {STRINGS.settings.exportJson}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              {STRINGS.settings.importJson}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={handleFileSelected}
            />
          </div>
        </div>

        <div className="settings-section settings-danger">
          <h4 className="settings-heading">{STRINGS.settings.dangerHeading}</h4>
          <div className="danger-row">
            <div>
              <strong>{STRINGS.settings.resetTournament}</strong>
              <p className="subtle-hint">{STRINGS.settings.resetTournamentHint}</p>
            </div>
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={() => setConfirmMode('tournament')}
            >
              {STRINGS.settings.resetTournament}
            </button>
          </div>
          <div className="danger-row">
            <div>
              <strong>{STRINGS.settings.resetAll}</strong>
              <p className="subtle-hint">{STRINGS.settings.resetAllHint}</p>
            </div>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => setConfirmMode('all')}
            >
              {STRINGS.settings.resetAll}
            </button>
          </div>
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            {STRINGS.settings.close}
          </button>
        </div>

        <ConfirmDialog
          open={confirmMode === 'tournament'}
          title={STRINGS.settings.confirmResetTournamentTitle}
          body={STRINGS.settings.confirmResetTournamentBody}
          danger
          confirmLabel={STRINGS.settings.resetTournament}
          onCancel={() => setConfirmMode(null)}
          onConfirm={() => {
            setConfirmMode(null);
            onResetTournament();
            onClose();
          }}
        />

        <ConfirmDialog
          open={confirmMode === 'all'}
          title={STRINGS.settings.confirmResetAllTitle}
          body={STRINGS.settings.confirmResetAllBody}
          danger
          confirmLabel={STRINGS.settings.resetAll}
          onCancel={() => setConfirmMode(null)}
          onConfirm={() => {
            setConfirmMode(null);
            onResetAll();
            onClose();
          }}
        />
      </div>
    </div>
  );
}
