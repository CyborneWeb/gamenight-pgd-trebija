import React, { useRef, useState } from 'react';
import { STRINGS } from '../strings.sl.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';

export function SettingsDialog({
  open,
  onClose,
  scoring,
  onUpdateScoring,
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

  function handleScoreChange(field, rawValue) {
    const parsed = parseFloat(rawValue);
    if (Number.isNaN(parsed)) return;
    onUpdateScoring({ ...scoring, [field]: parsed });
  }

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
            <label className="scoring-field">
              <span>{STRINGS.settings.pointsWin}</span>
              <input
                type="number"
                step="0.5"
                className="text-input text-input-sm"
                value={scoring.win}
                onChange={(e) => handleScoreChange('win', e.target.value)}
              />
            </label>
            <label className="scoring-field">
              <span>{STRINGS.settings.pointsDraw}</span>
              <input
                type="number"
                step="0.5"
                className="text-input text-input-sm"
                value={scoring.draw}
                onChange={(e) => handleScoreChange('draw', e.target.value)}
              />
            </label>
            <label className="scoring-field">
              <span>{STRINGS.settings.pointsLoss}</span>
              <input
                type="number"
                step="0.5"
                className="text-input text-input-sm"
                value={scoring.loss}
                onChange={(e) => handleScoreChange('loss', e.target.value)}
              />
            </label>
          </div>
        </div>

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
