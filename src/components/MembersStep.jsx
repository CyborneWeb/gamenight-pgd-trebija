import React, { useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import { normalizeName, nameKey } from '../logic/tournament.js';

export function MembersStep({
  members,
  groupsCount = 0,
  locked,
  readOnly,
  onAddMember,
  onEditMember,
  onRemoveMember,
  onSortMembers,
  onOpenLateArrival = null,
  onNext,
}) {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [editError, setEditError] = useState('');
  const [removingIds, setRemovingIds] = useState(() => new Set());

  const canEdit = !readOnly && !locked;

  function handleSubmit(e) {
    e.preventDefault();
    if (!canEdit) return;
    const clean = normalizeName(input);
    if (!clean) {
      setError(STRINGS.members.errorEmpty);
      return;
    }
    const key = nameKey(clean);
    if (members.some((m) => nameKey(m.name) === key)) {
      setError(STRINGS.members.errorDuplicate);
      return;
    }
    onAddMember(clean);
    setInput('');
    setError('');
  }

  function startEdit(member) {
    setEditingId(member.id);
    setEditValue(member.name);
    setEditError('');
  }

  function saveEdit(memberId) {
    const clean = normalizeName(editValue);
    if (!clean) {
      setEditError(STRINGS.members.errorEmpty);
      return;
    }
    const key = nameKey(clean);
    if (members.some((m) => m.id !== memberId && nameKey(m.name) === key)) {
      setEditError(STRINGS.members.errorDuplicate);
      return;
    }
    onEditMember(memberId, clean);
    setEditingId(null);
    setEditError('');
  }

  function handleRemove(memberId) {
    setRemovingIds((prev) => new Set(prev).add(memberId));
    window.setTimeout(() => {
      onRemoveMember(memberId);
      setRemovingIds((prev) => {
        const next = new Set(prev);
        next.delete(memberId);
        return next;
      });
    }, 180);
  }

  return (
    <section className="panel" aria-labelledby="members-heading">
      <div className="panel-header">
        <div>
          <h2 id="members-heading" className="panel-title">
            {STRINGS.members.title}
          </h2>
          <p className="panel-desc">{STRINGS.members.description}</p>
        </div>
        <div className="panel-header-meta">
          <span className="count-pill">{formatCount(members.length, PLURALS.member)}</span>
          {canEdit && members.length > 1 && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={onSortMembers}>
              {STRINGS.members.sortAlpha}
            </button>
          )}
        </div>
      </div>

      {!readOnly && locked && (
        <div className="notice notice-warning notice-flex">
          <span>{STRINGS.members.lockedNotice}</span>
          {groupsCount > 0 && onOpenLateArrival && (
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={onOpenLateArrival}
            >
              + {STRINGS.groups.lateArrivalButton}
            </button>
          )}
        </div>
      )}

      {canEdit && (
        <form className="inline-form" onSubmit={handleSubmit} noValidate>
          <label className="sr-only" htmlFor="member-name-input">
            {STRINGS.members.inputLabel}
          </label>
          <input
            id="member-name-input"
            type="text"
            className="text-input"
            placeholder={STRINGS.members.inputPlaceholder}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (error) setError('');
            }}
            autoComplete="off"
          />
          <button type="submit" className="btn btn-primary">
            {STRINGS.members.addButton}
          </button>
        </form>
      )}
      {error && <p className="field-error">{error}</p>}

      {members.length === 0 ? (
        <p className="empty-state">{STRINGS.members.emptyState}</p>
      ) : (
        <ul className="item-list">
          {members.map((member, index) => {
            const isEditing = editingId === member.id;
            const isRemoving = removingIds.has(member.id);
            return (
              <li
                key={member.id}
                className={`list-item item-enter ${isRemoving ? 'item-exit' : ''}`}
              >
                {isEditing ? (
                  <div className="edit-row">
                    <input
                      type="text"
                      className="text-input text-input-sm"
                      value={editValue}
                      onChange={(e) => {
                        setEditValue(e.target.value);
                        if (editError) setEditError('');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveEdit(member.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                    />
                    <div className="edit-row-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => saveEdit(member.id)}
                      >
                        {STRINGS.members.saveButton}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setEditingId(null)}
                      >
                        {STRINGS.members.cancelButton}
                      </button>
                    </div>
                    {editError && <p className="field-error">{editError}</p>}
                  </div>
                ) : (
                  <>
                    <div className="item-main">
                      <span className="item-index">{index + 1}.</span>
                      <span className="item-name">{member.name}</span>
                    </div>
                    {canEdit && (
                      <div className="item-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => startEdit(member)}
                        >
                          {STRINGS.members.editButton}
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-ghost btn-sm"
                          onClick={() => handleRemove(member.id)}
                        >
                          {STRINGS.members.removeButton}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!readOnly && members.length >= 2 && (
        <div className="panel-footer">
          <button type="button" className="btn btn-primary" onClick={onNext}>
            {STRINGS.members.nextStep} →
          </button>
        </div>
      )}
    </section>
  );
}
