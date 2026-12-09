import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FUNNY_TEAM_NAMES, STRINGS } from '../strings.sl.js';
import { nameKey, normalizeName, pickFunnyTeamName, shuffleArray } from '../logic/tournament.js';

const VISIBLE_SUGGESTIONS = 6;

function pickSuggestionBatch(groups, currentName) {
  const usedKeys = new Set((groups || []).map((g) => nameKey(g.name)));
  const currentKey = nameKey(currentName);
  if (currentKey) usedKeys.add(currentKey);
  const unused = FUNNY_TEAM_NAMES.filter((name) => !usedKeys.has(nameKey(name)));
  const pool = unused.length >= VISIBLE_SUGGESTIONS ? unused : FUNNY_TEAM_NAMES;
  return shuffleArray(pool).slice(0, VISIBLE_SUGGESTIONS);
}

export function RenameGroupDialog({
  open,
  group,
  groups = [],
  members = [],
  onClose,
  onConfirmRename,
}) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState([]);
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
    setSuggestions(pickSuggestionBatch(groups, group.name));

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

  function handleRollRandom() {
    const rolled = pickFunnyTeamName(groups, FUNNY_TEAM_NAMES, value);
    if (rolled) {
      setValue(rolled);
      setError('');
      inputRef.current?.focus();
    }
  }

  function handleRefreshSuggestions() {
    setSuggestions(pickSuggestionBatch(groups, value));
  }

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
            <div className="rename-input-row">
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
              <button
                type="button"
                className="btn btn-secondary btn-sm rename-dice-btn"
                onClick={handleRollRandom}
                title={STRINGS.groups.randomNameTitle}
              >
                <span aria-hidden="true">🎲</span>
                <span>{STRINGS.groups.randomNameButton}</span>
              </button>
            </div>
            {error && <p className="field-error">{error}</p>}
          </div>

          {memberNames.length > 0 && (
            <div className="rename-group-members">
              <span className="field-label">{STRINGS.groups.renameGroupMembersLabel}</span>
              <p className="rename-members-list">{memberNames.join(', ')}</p>
            </div>
          )}

          <div className="rename-suggestions">
            <div className="rename-suggestions-head">
              <span className="field-label">{STRINGS.groups.nameSuggestionsHeading}</span>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={handleRefreshSuggestions}
              >
                ↻ {STRINGS.groups.nameSuggestionsRefresh}
              </button>
            </div>
            <div className="rename-suggestion-chips">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  className={`rename-suggestion-chip ${
                    nameKey(value) === nameKey(suggestion) ? 'is-active' : ''
                  }`}
                  onClick={() => {
                    setValue(suggestion);
                    setError('');
                  }}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>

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
