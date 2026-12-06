import React, { useEffect, useMemo, useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import {
  getPriorityGroupsForLateMember,
  nameKey,
  normalizeName,
} from '../logic/tournament.js';

export function LateArrivalDialog({
  open,
  onClose,
  members,
  groups,
  groupSize,
  onAddLateMember,
}) {
  const [name, setName] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState('auto');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setName('');
    setSelectedGroupId('auto');
    setError('');
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const { priorityIds, underfullIds } = useMemo(
    () => getPriorityGroupsForLateMember(groups, groupSize),
    [groups, groupSize]
  );

  const prioritySet = useMemo(() => new Set(priorityIds), [priorityIds]);
  const underfullSet = useMemo(() => new Set(underfullIds), [underfullIds]);

  const sortedGroups = useMemo(() => {
    return [...groups].sort((a, b) => {
      const aPri = prioritySet.has(a.id) ? 0 : underfullSet.has(a.id) ? 1 : 2;
      const bPri = prioritySet.has(b.id) ? 0 : underfullSet.has(b.id) ? 1 : 2;
      if (aPri !== bPri) return aPri - bPri;
      return a.memberIds.length - b.memberIds.length;
    });
  }, [groups, prioritySet, underfullSet]);

  const priorityNames = useMemo(
    () =>
      groups
        .filter((g) => prioritySet.has(g.id))
        .map((g) => g.name)
        .join(', '),
    [groups, prioritySet]
  );

  if (!open) return null;

  function handleSubmit(e) {
    e.preventDefault();
    const clean = normalizeName(name);
    if (!clean) {
      setError(STRINGS.members.errorEmpty);
      return;
    }
    const key = nameKey(clean);
    if (members.some((m) => nameKey(m.name) === key)) {
      setError(STRINGS.members.errorDuplicate);
      return;
    }

    const ok = onAddLateMember(clean, selectedGroupId === 'auto' ? null : selectedGroupId);
    if (ok) {
      onClose();
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="late-arrival-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <h3 id="late-arrival-title" className="modal-title">
            {STRINGS.groups.lateArrivalTitle}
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

        <p className="modal-body">{STRINGS.groups.lateArrivalDescription}</p>

        <form onSubmit={handleSubmit} noValidate>
          <div className="late-field">
            <label htmlFor="late-member-name" className="field-label">
              {STRINGS.members.inputLabel}
            </label>
            <input
              id="late-member-name"
              type="text"
              className="text-input"
              placeholder={STRINGS.members.inputPlaceholder}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              autoComplete="off"
              autoFocus
            />
            {error && <p className="field-error">{error}</p>}
          </div>

          <fieldset className="late-field late-group-fieldset">
            <legend className="field-label">{STRINGS.groups.lateArrivalGroupLabel}</legend>
            <div className="late-group-list">
              <button
                type="button"
                className={`late-group-option ${selectedGroupId === 'auto' ? 'active' : ''}`}
                onClick={() => setSelectedGroupId('auto')}
              >
                <span className="late-group-option-name">
                  {STRINGS.groups.lateArrivalAutoOption(priorityNames)}
                </span>
                <span className="mini-badge badge-gold">
                  {STRINGS.groups.lateArrivalPriorityBadge}
                </span>
              </button>

              {sortedGroups.map((group) => {
                const isUnderfull = underfullSet.has(group.id);
                const isPriority = prioritySet.has(group.id);
                const selected = selectedGroupId === group.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    className={`late-group-option ${selected ? 'active' : ''}`}
                    onClick={() => setSelectedGroupId(group.id)}
                  >
                    <span className="late-group-option-name">{group.name}</span>
                    <span className="late-group-option-meta">
                      {isUnderfull && (
                        <span className="mini-badge badge-done">
                          {STRINGS.groups.lateArrivalUnderfullBadge}
                        </span>
                      )}
                      {!isUnderfull && isPriority && (
                        <span className="mini-badge badge-gold">
                          {STRINGS.groups.lateArrivalPriorityBadge}
                        </span>
                      )}
                      <span className="count-pill count-pill-sm">
                        {formatCount(group.memberIds.length, PLURALS.member)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              {STRINGS.common.cancel}
            </button>
            <button type="submit" className="btn btn-accent">
              {STRINGS.groups.lateArrivalSubmit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
