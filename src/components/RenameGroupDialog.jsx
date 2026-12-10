import React, { useEffect, useMemo, useRef, useState } from 'react';
import { STRINGS } from '../strings.sl.js';
import { normalizeName } from '../logic/tournament.js';

export function RenameGroupDialog({
  open,
  group,
  members = [],
  onClose,
  onConfirmRename,
}) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const memberNames = useMemo(() => {
    if (!group) return [];
    const byId = new Map((members || []).map((m) => [m.id, m.name]));
    return (group.memberIds || []).map((id) => byId.get(id)).filter(Boolean);
  }, [group, members]);

  useEffect(() => {
    if (!open || !group) return undefined;
    setValue(group.name || '');
    setError('');

    const focusTimer = window.requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.select();
      }
    });

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, group?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !group) return null;

  function handleSubmit(e) {
    e.preventDefault();
    const clean = normalizeName(value);
    if (!clean) {
      setError(STRINGS.groups.renameGroupErrorEmpty);
      inputRef.current?.focus();
      return;
    }

    const result = onConfirmRename(group.id, clean);
    if (result?.ok) {
      onClose();
      return;
    }

    if (result?.error === 'duplicate') {
      setError(STRINGS.groups.renameGroupErrorDuplicate);
    } else if (result?.error === 'empty') {
      setError(STRINGS.groups.renameGroupErrorEmpty);
    }
    inputRef.current?.focus();
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card rename-group-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rename-group-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3 id="rename-group-title" className="modal-title">
            {STRINGS.groups.renameGroupTitle}
          </h3>
          <button
            type="button"
            className="btn btn-ghost btn-xs"
            onClick={onClose}
            aria-label={STRINGS.common.close}
          >
            ✕
          </button>
        </div>

        <form className="rename-group-form" onSubmit={handleSubmit}>
          <div className="control-field">
            <label htmlFor="rename-group-input" className="field-label">
              {STRINGS.groups.renameGroupLabel}
            </label>
            <input
              ref={inputRef}
              id="rename-group-input"
              type="text"
              className="text-input"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                if (error) setError('');
              }}
              maxLength={48}
              autoComplete="off"
            />
            {error && <p className="field-error">{error}</p>}
          </div>

          {memberNames.length > 0 && (
            <div className="rename-group-members">
              <span className="field-label">{STRINGS.groups.renameGroupMembersLabel}</span>
              <p className="rename-members-list">{memberNames.join(', ')}</p>
            </div>
          )}

          <p className="subtle-hint rename-preserve-hint">
            {STRINGS.groups.renameGroupPreserveHint}
          </p>

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              {STRINGS.common.cancel}
            </button>
            <button type="submit" className="btn btn-primary">
              {STRINGS.groups.renameGroupSave}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
