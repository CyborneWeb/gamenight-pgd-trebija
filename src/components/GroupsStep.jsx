import React, { useMemo, useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { FlameIcon } from './Header.jsx';

export function GroupsStep({
  members,
  groups,
  groupSize,
  leftoverMode,
  locked,
  gamesCount,
  readOnly,
  onChangeGroupSize,
  onChangeLeftoverMode,
  onGenerateGroups,
  onRenameGroup,
  onMoveMember,
  onLockGroups,
  onUnlockGroups,
  onOpenLateArrival = null,
  onGoToTournament,
  // Optional animation props populated in animation layer
  shuffleStage = 'idle', // 'idle' | 'pool' | 'dealing'
  dealtCount = 0,
  totalToDeal = 0,
  visibleMemberSet = null,
  completedGroupIds = null,
  onSkipShuffle = null,
  registerFlipEl = null,
}) {
  const [confirmLockOpen, setConfirmLockOpen] = useState(false);
  const [confirmUnlockOpen, setConfirmUnlockOpen] = useState(false);
  const [moveModalMember, setMoveModalMember] = useState(null); // { memberId, memberName, fromGroupId }
  const [dragMemberId, setDragMemberId] = useState(null);
  const [dragOverGroupId, setDragOverGroupId] = useState(null);

  const membersById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const canEdit = !readOnly && !locked;
  const hasGroups = groups.length > 0;
  const canLock = canEdit && groups.length >= 2 && gamesCount >= 1;
  const isAnimating = shuffleStage !== 'idle';

  function handleDragStart(e, memberId) {
    if (!canEdit) return;
    setDragMemberId(memberId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', memberId);
  }

  function handleDragOver(e, groupId) {
    if (!canEdit || !dragMemberId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverGroupId !== groupId) {
      setDragOverGroupId(groupId);
    }
  }

  function handleDrop(e, targetGroupId) {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || dragMemberId;
    if (canEdit && droppedId) {
      onMoveMember(droppedId, targetGroupId);
    }
    setDragMemberId(null);
    setDragOverGroupId(null);
  }

  function handleDragEnd() {
    setDragMemberId(null);
    setDragOverGroupId(null);
  }

  // Members currently still sitting in the dealing pool during multi-stage shuffle
  const poolMembers = useMemo(() => {
    if (!isAnimating) return [];
    if (shuffleStage === 'pool') return members;
    if (!visibleMemberSet) return [];
    return members.filter((m) => !visibleMemberSet.has(m.id));
  }, [isAnimating, shuffleStage, members, visibleMemberSet]);

  return (
    <section className="panel" aria-labelledby="groups-heading">
      <div className="panel-header">
        <div>
          <h2 id="groups-heading" className="panel-title">
            {STRINGS.groups.title}
          </h2>
          <p className="panel-desc">{STRINGS.groups.description}</p>
        </div>
        <div className="panel-header-meta">
          <span className="count-pill">{formatCount(groups.length, PLURALS.group)}</span>
          {locked && <span className="status-pill status-locked">{STRINGS.groups.lockedBadge}</span>}
          {!readOnly && hasGroups && onOpenLateArrival && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onOpenLateArrival}
            >
              + {STRINGS.groups.lateArrivalButton}
            </button>
          )}
        </div>
      </div>

      {members.length < 2 && (
        <div className="notice notice-warning">{STRINGS.groups.needMoreMembers}</div>
      )}

      {canEdit && members.length >= 2 && (
        <div className="group-controls">
          <div className="control-field">
            <label htmlFor="group-size-input" className="field-label">
              {STRINGS.groups.groupSizeLabel}
            </label>
            <input
              id="group-size-input"
              type="number"
              min={1}
              max={Math.max(2, members.length)}
              className="text-input number-input"
              value={groupSize}
              onChange={(e) => {
                const val = Math.max(1, Math.min(members.length, Number(e.target.value) || 1));
                onChangeGroupSize(val);
              }}
            />
          </div>

          <fieldset className="control-field leftover-fieldset">
            <legend className="field-label">{STRINGS.groups.leftoverLabel}</legend>
            <div className="segmented-control">
              <button
                type="button"
                className={`segment-btn ${leftoverMode === 'extra' ? 'active' : ''}`}
                onClick={() => onChangeLeftoverMode('extra')}
              >
                {STRINGS.groups.leftoverExtra}
              </button>
              <button
                type="button"
                className={`segment-btn ${leftoverMode === 'distribute' ? 'active' : ''}`}
                onClick={() => onChangeLeftoverMode('distribute')}
              >
                {STRINGS.groups.leftoverDistribute}
              </button>
            </div>
          </fieldset>

          <div className="control-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={onGenerateGroups}
            >
              {hasGroups ? STRINGS.groups.reshuffleButton : STRINGS.groups.generateButton}
            </button>
            {isAnimating && onSkipShuffle && (
              <button type="button" className="btn btn-secondary" onClick={onSkipShuffle}>
                {STRINGS.groups.skipAnimation}
              </button>
            )}
          </div>
        </div>
      )}

      {isAnimating && (
        <div className="shuffle-pool" aria-live="polite">
          <div className="shuffle-pool-header">
            <FlameIcon animated />
            <strong>
              {shuffleStage === 'pool'
                ? STRINGS.groups.shufflingPoolTitle
                : STRINGS.groups.dealingStatus(dealtCount, totalToDeal)}
            </strong>
          </div>
          <div className="shuffle-pool-chips">
            {poolMembers.map((member, idx) => (
              <span
                key={member.id}
                ref={registerFlipEl ? (el) => registerFlipEl(member.id, el) : undefined}
                className={`pool-chip ${shuffleStage === 'pool' ? 'pool-swirl' : ''}`}
                style={{ '--chip-i': idx }}
              >
                {member.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {!hasGroups ? (
        <p className="empty-state">{STRINGS.groups.emptyState}</p>
      ) : (
        <>
          {canEdit && !isAnimating && (
            <p className="subtle-hint">{STRINGS.groups.dragHint}</p>
          )}

          {groups.length < 2 && (
            <div className="notice notice-warning">{STRINGS.groups.needAtLeastTwoGroups}</div>
          )}

          <div className="groups-grid">
            {groups.map((group) => {
              const isDropTarget = dragOverGroupId === group.id;
              const isJustCompleted = completedGroupIds?.has(group.id);
              const displayedMemberIds =
                isAnimating && visibleMemberSet
                  ? group.memberIds.filter((id) => visibleMemberSet.has(id))
                  : isAnimating && shuffleStage === 'pool'
                    ? []
                    : group.memberIds;

              return (
                <div
                  key={group.id}
                  className={`group-card ${isDropTarget ? 'group-card-drop' : ''} ${
                    isJustCompleted ? 'group-card-complete' : ''
                  }`}
                  onDragOver={(e) => handleDragOver(e, group.id)}
                  onDragLeave={() => {
                    if (dragOverGroupId === group.id) setDragOverGroupId(null);
                  }}
                  onDrop={(e) => handleDrop(e, group.id)}
                >
                  <div className="group-card-header">
                    {canEdit ? (
                      <input
                        type="text"
                        className={`group-name-input ${isJustCompleted ? 'name-pop' : ''}`}
                        aria-label={STRINGS.groups.editGroupNameLabel}
                        value={group.name}
                        onChange={(e) => onRenameGroup(group.id, e.target.value)}
                      />
                    ) : (
                      <h3 className={`group-name-static ${isJustCompleted ? 'name-pop' : ''}`}>
                        {group.name}
                      </h3>
                    )}
                    <div className="group-card-meta">
                      {isJustCompleted && <FlameIcon className="group-complete-flame" animated />}
                      <span className="count-pill count-pill-sm">
                        {formatCount(group.memberIds.length, PLURALS.member)}
                      </span>
                    </div>
                  </div>

                  {displayedMemberIds.length === 0 ? (
                    <p className="group-empty">
                      {isAnimating ? '…' : STRINGS.groups.groupEmpty}
                    </p>
                  ) : (
                    <ul className="group-member-list">
                      {displayedMemberIds.map((memberId) => {
                        const member = membersById.get(memberId);
                        if (!member) return null;
                        return (
                          <li
                            key={member.id}
                            ref={registerFlipEl ? (el) => registerFlipEl(member.id, el) : undefined}
                            className={`member-chip ${canEdit ? 'member-chip-draggable' : ''} ${
                              dragMemberId === member.id ? 'member-chip-dragging' : ''
                            }`}
                            draggable={canEdit}
                            onDragStart={(e) => handleDragStart(e, member.id)}
                            onDragEnd={handleDragEnd}
                          >
                            <span className="member-chip-name">{member.name}</span>
                            {canEdit && groups.length > 1 && (
                              <button
                                type="button"
                                className="btn-chip-move"
                                onClick={() =>
                                  setMoveModalMember({
                                    memberId: member.id,
                                    memberName: member.name,
                                    fromGroupId: group.id,
                                  })
                                }
                              >
                                {STRINGS.groups.moveMemberButton}
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {!readOnly && hasGroups && (
        <div className="panel-footer panel-footer-spread">
          {!locked ? (
            <>
              {gamesCount < 1 && (
                <span className="subtle-hint">{STRINGS.stepHints.needGamesForTournament}</span>
              )}
              <button
                type="button"
                className="btn btn-accent"
                disabled={!canLock}
                onClick={() => setConfirmLockOpen(true)}
              >
                {STRINGS.groups.lockButton}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmUnlockOpen(true)}
              >
                {STRINGS.groups.unlockButton}
              </button>
              <button type="button" className="btn btn-primary" onClick={onGoToTournament}>
                {STRINGS.groups.goToTournament} →
              </button>
            </>
          )}
        </div>
      )}

      {/* Mobile-friendly tap-to-move menu */}
      {moveModalMember && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setMoveModalMember(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="move-member-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="move-member-title" className="modal-title">
              {STRINGS.groups.moveMemberTitle(moveModalMember.memberName)}
            </h3>
            <div className="move-target-list">
              {groups
                .filter((g) => g.id !== moveModalMember.fromGroupId)
                .map((target) => (
                  <button
                    key={target.id}
                    type="button"
                    className="btn btn-secondary move-target-btn"
                    onClick={() => {
                      onMoveMember(moveModalMember.memberId, target.id);
                      setMoveModalMember(null);
                    }}
                  >
                    <span>{STRINGS.groups.moveMemberTo(target.name)}</span>
                    <span className="count-pill count-pill-sm">
                      {formatCount(target.memberIds.length, PLURALS.member)}
                    </span>
                  </button>
                ))}
            </div>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setMoveModalMember(null)}
              >
                {STRINGS.common.cancel}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmLockOpen}
        title={STRINGS.groups.confirmLockTitle}
        body={STRINGS.groups.confirmLockBody}
        onCancel={() => setConfirmLockOpen(false)}
        onConfirm={() => {
          setConfirmLockOpen(false);
          onLockGroups();
        }}
      />

      <ConfirmDialog
        open={confirmUnlockOpen}
        title={STRINGS.groups.confirmUnlockTitle}
        body={STRINGS.groups.confirmUnlockBody}
        danger
        onCancel={() => setConfirmUnlockOpen(false)}
        onConfirm={() => {
          setConfirmUnlockOpen(false);
          onUnlockGroups();
        }}
      />
    </section>
  );
}
