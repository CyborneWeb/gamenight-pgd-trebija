import React, { useEffect, useMemo, useState } from 'react';
import { FUNNY_TEAM_NAMES, STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import {
  getPriorityGroupsForLateMember,
  nameKey,
  nextAvailableGroupName,
  normalizeName,
  pickFunnyTeamName,
} from '../logic/tournament.js';

export function LateArrivalDialog({
  open,
  onClose,
  members,
  groups,
  groupSize,
  onAddLateMember,
  onAddLateGroup = null,
}) {
  const [tab, setTab] = useState('existing'); // 'existing' | 'new-group'
  const [name, setName] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState('auto');
  const [error, setError] = useState('');

  // State for creating a brand-new group of latecomers
  const [newGroupName, setNewGroupName] = useState('');
  const [newMemberInput, setNewMemberInput] = useState('');
  const [queuedMembers, setQueuedMembers] = useState([]);
  const [newGroupError, setNewGroupError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    setTab('existing');
    setName('');
    setSelectedGroupId('auto');
    setError('');
    setNewGroupName(nextAvailableGroupName(groups, STRINGS.groups.defaultGroupName));
    setNewMemberInput('');
    setQueuedMembers([]);
    setNewGroupError('');

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, groups, onClose]);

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

  const existingMemberKeys = useMemo(
    () => new Set(members.map((m) => nameKey(m.name))),
    [members]
  );

  if (!open) return null;

  function handleSubmitExisting(e) {
    e.preventDefault();
    const clean = normalizeName(name);
    if (!clean) {
      setError(STRINGS.members.errorEmpty);
      return;
    }
    const key = nameKey(clean);
    if (existingMemberKeys.has(key)) {
      setError(STRINGS.members.errorDuplicate);
      return;
    }

    const ok = onAddLateMember(clean, selectedGroupId === 'auto' ? null : selectedGroupId);
    if (ok) {
      onClose();
    }
  }

  function handleQueueMember() {
    const clean = normalizeName(newMemberInput);
    if (!clean) {
      setNewGroupError(STRINGS.members.errorEmpty);
      return;
    }
    const key = nameKey(clean);
    if (
      existingMemberKeys.has(key) ||
      queuedMembers.some((item) => nameKey(item) === key)
    ) {
      setNewGroupError(STRINGS.groups.lateNewGroupDuplicateMember(clean));
      return;
    }
    setQueuedMembers((prev) => [...prev, clean]);
    setNewMemberInput('');
    setNewGroupError('');
  }

  function handleRemoveQueuedMember(idx) {
    setQueuedMembers((prev) => prev.filter((_, i) => i !== idx));
    if (newGroupError) setNewGroupError('');
  }

  function handleSubmitNewGroup(e) {
    e.preventDefault();
    if (!onAddLateGroup) return;

    // Also include whatever valid name is still typed in the input field
    const allNames = [...queuedMembers];
    const pendingClean = normalizeName(newMemberInput);
    if (pendingClean) {
      const pendingKey = nameKey(pendingClean);
      if (
        existingMemberKeys.has(pendingKey) ||
        allNames.some((item) => nameKey(item) === pendingKey)
      ) {
        setNewGroupError(STRINGS.groups.lateNewGroupDuplicateMember(pendingClean));
        return;
      }
      allNames.push(pendingClean);
    }

    if (allNames.length === 0) {
      setNewGroupError(STRINGS.groups.lateNewGroupEmptyMembers);
      return;
    }

    const ok = onAddLateGroup(newGroupName, allNames);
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

        {onAddLateGroup && (
          <div className="segmented-control late-mode-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'existing'}
              className={`segment-btn ${tab === 'existing' ? 'active' : ''}`}
              onClick={() => {
                setTab('existing');
                setError('');
              }}
            >
              {STRINGS.groups.lateArrivalTabExisting}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'new-group'}
              className={`segment-btn ${tab === 'new-group' ? 'active' : ''}`}
              onClick={() => {
                setTab('new-group');
                setNewGroupError('');
              }}
            >
              + {STRINGS.groups.lateArrivalTabNewGroup}
            </button>
          </div>
        )}

        {tab === 'existing' ? (
          <form onSubmit={handleSubmitExisting} noValidate>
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
        ) : (
          <form onSubmit={handleSubmitNewGroup} noValidate>
            <div className="late-field">
              <label htmlFor="late-new-group-name" className="field-label">
                {STRINGS.groups.lateNewGroupNameLabel}
              </label>
              <div className="rename-input-row">
                <input
                  id="late-new-group-name"
                  type="text"
                  className="text-input"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm rename-dice-btn"
                  title={STRINGS.groups.randomNameTitle}
                  aria-label={STRINGS.groups.randomNameButton}
                  onClick={() => {
                    const rolled = pickFunnyTeamName(groups, FUNNY_TEAM_NAMES, newGroupName);
                    if (rolled) setNewGroupName(rolled);
                  }}
                >
                  🎲
                </button>
              </div>
            </div>

            <div className="late-field">
              <div className="late-members-label-row">
                <label htmlFor="late-new-group-member" className="field-label">
                  {STRINGS.groups.lateNewGroupMembersLabel}
                </label>
                <span className="count-pill count-pill-sm">
                  {formatCount(queuedMembers.length, PLURALS.member)}
                </span>
              </div>
              <div className="inline-form late-member-add-row">
                <input
                  id="late-new-group-member"
                  type="text"
                  className="text-input"
                  placeholder={STRINGS.members.inputPlaceholder}
                  value={newMemberInput}
                  onChange={(e) => {
                    setNewMemberInput(e.target.value);
                    if (newGroupError) setNewGroupError('');
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleQueueMember();
                    }
                  }}
                  autoComplete="off"
                  autoFocus
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleQueueMember}
                >
                  + {STRINGS.groups.lateNewGroupAddMemberBtn}
                </button>
              </div>
              {newGroupError && <p className="field-error">{newGroupError}</p>}

              {queuedMembers.length > 0 && (
                <ul className="late-new-members-list">
                  {queuedMembers.map((memberName, idx) => (
                    <li key={`${memberName}-${idx}`} className="late-new-member-chip">
                      <span>{memberName}</span>
                      <button
                        type="button"
                        className="late-new-member-remove"
                        onClick={() => handleRemoveQueuedMember(idx)}
                        aria-label={`${STRINGS.members.removeButton}: ${memberName}`}
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="notice notice-info late-preserve-notice">
              {STRINGS.groups.lateNewGroupPreserveHint}
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                {STRINGS.common.cancel}
              </button>
              <button type="submit" className="btn btn-accent">
                {STRINGS.groups.lateNewGroupSubmit}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
