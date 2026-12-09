import React, { useEffect, useMemo, useState } from 'react';
import { STRINGS, formatNumberSl } from '../strings.sl.js';
import { normalizeName } from '../logic/tournament.js';
import { NumberInput } from './NumberInput.jsx';

const QUICK_POINTS = [0.5, 1, 2, 3, -1];

export function BonusPointsDialog({
  open,
  onClose,
  groups,
  summary,
  bonusPoints = [],
  onAddBonus,
  onRemoveBonus,
}) {
  const [selectedGroupId, setSelectedGroupId] = useState(() => groups[0]?.id || '');
  const [points, setPoints] = useState(1);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setSelectedGroupId((prev) =>
      groups.some((g) => g.id === prev) ? prev : groups[0]?.id || ''
    );
    setPoints(1);
    setReason('');
    setError('');

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, groups, onClose]);

  const groupsById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const rowsByGroupId = useMemo(
    () => new Map((summary?.rows || []).map((r) => [r.groupId, r])),
    [summary]
  );

  if (!open) return null;

  function handleSubmit(e) {
    e.preventDefault();
    if (!selectedGroupId || !groupsById.has(selectedGroupId)) {
      setError(STRINGS.bonus.errorNoGroup);
      return;
    }
    if (!Number.isFinite(points) || Math.abs(points) < 1e-9) {
      setError(STRINGS.bonus.errorZero);
      return;
    }
    onAddBonus(selectedGroupId, points, normalizeName(reason));
    setReason('');
    setError('');
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bonus-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <h3 id="bonus-dialog-title" className="modal-title">
            {STRINGS.bonus.dialogTitle}
          </h3>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label={STRINGS.common.close}
          >
            ✕
          </button>
        </div>

        <p className="modal-body">{STRINGS.bonus.description}</p>

        <form onSubmit={handleSubmit} noValidate>
          <fieldset className="late-field">
            <legend className="field-label">{STRINGS.bonus.teamLabel}</legend>
            <div className="bonus-team-grid">
              {groups.map((group) => {
                const row = rowsByGroupId.get(group.id);
                const selected = selectedGroupId === group.id;
                const bonusSum = row?.bonusPoints || 0;
                return (
                  <button
                    key={group.id}
                    type="button"
                    className={`tb-game-option ${selected ? 'active' : ''}`}
                    onClick={() => {
                      setSelectedGroupId(group.id);
                      if (error) setError('');
                    }}
                  >
                    <span className="tb-game-option-name">{group.name}</span>
                    <span className="bonus-team-meta">
                      {bonusSum !== 0 && (
                        <span
                          className={`mini-badge ${bonusSum > 0 ? 'badge-done' : 'badge-tie'}`}
                        >
                          {bonusSum > 0 ? '+' : ''}
                          {formatNumberSl(bonusSum)}
                        </span>
                      )}
                      {row && (
                        <span className="count-pill count-pill-sm">
                          {formatNumberSl(row.points)}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="late-field">
            <label htmlFor="bonus-points-input" className="field-label">
              {STRINGS.bonus.pointsLabel}
            </label>
            <div className="bonus-amount-row">
              <NumberInput
                id="bonus-points-input"
                className="bonus-points-stepper"
                value={points}
                step={0.5}
                allowDecimal
                onChange={(val) => {
                  setPoints(val);
                  if (error) setError('');
                }}
              />
              <div className="bonus-quick-chips">
                {QUICK_POINTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`filter-pill ${points === preset ? 'active' : ''}`}
                    onClick={() => {
                      setPoints(preset);
                      if (error) setError('');
                    }}
                  >
                    {preset > 0 ? '+' : ''}
                    {formatNumberSl(preset)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="late-field">
            <label htmlFor="bonus-reason-input" className="field-label">
              {STRINGS.bonus.reasonLabel}
            </label>
            <input
              id="bonus-reason-input"
              type="text"
              className="text-input"
              placeholder={STRINGS.bonus.reasonPlaceholder}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              autoComplete="off"
            />
            <div className="bonus-reason-presets">
              {STRINGS.bonus.presets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`filter-pill ${reason === preset ? 'active' : ''}`}
                  onClick={() => setReason(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>
            {error && <p className="field-error">{error}</p>}
          </div>

          <div className="modal-actions">
            <button type="submit" className="btn btn-accent">
              + {STRINGS.bonus.addButton}
            </button>
          </div>
        </form>

        <div className="settings-section bonus-history-section">
          <h4 className="settings-heading">{STRINGS.bonus.listHeading}</h4>
          {bonusPoints.length === 0 ? (
            <p className="subtle-hint">{STRINGS.bonus.emptyList}</p>
          ) : (
            <ul className="bonus-entry-list">
              {[...bonusPoints].reverse().map((entry) => {
                const groupName =
                  groupsById.get(entry.groupId)?.name || STRINGS.common.unknownGroup;
                const isPositive = entry.points > 0;
                return (
                  <li key={entry.id} className="bonus-entry-item">
                    <div className="bonus-entry-main">
                      <span
                        className={`mini-badge ${isPositive ? 'badge-done' : 'badge-tie'}`}
                      >
                        {isPositive ? '+' : ''}
                        {formatNumberSl(entry.points)}
                      </span>
                      <strong>{groupName}</strong>
                      {entry.reason && (
                        <span className="bonus-entry-reason">— {entry.reason}</span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-xs"
                      onClick={() => onRemoveBonus(entry.id)}
                    >
                      {STRINGS.bonus.removeButton}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            {STRINGS.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}
