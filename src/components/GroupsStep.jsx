import React, { useEffect, useMemo, useRef, useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { FlameIcon } from './Header.jsx';
import { NumberInput } from './NumberInput.jsx';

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

  // Pointer-based drag & drop (works smoothly on both desktop mouse and mobile touch)
  const [activeDrag, setActiveDrag] = useState(null); // { memberId, memberName, fromGroupId, width, initX, initY }
  const [dropTargetGroupId, setDropTargetGroupId] = useState(null);
  const pendingDragRef = useRef(null);
  const activeDragRef = useRef(null);
  const dropTargetRef = useRef(null);
  const ghostRef = useRef(null);
  const onMoveMemberRef = useRef(onMoveMember);
  onMoveMemberRef.current = onMoveMember;

  const membersById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const canEdit = !readOnly && !locked;
  const hasGroups = groups.length > 0;
  const nonEmptyGroupCount = useMemo(
    () => groups.filter((g) => g.memberIds.length > 0).length,
    [groups]
  );
  const emptyGroupCount = groups.length - nonEmptyGroupCount;
  const canLock = canEdit && nonEmptyGroupCount >= 2 && gamesCount >= 1;
  const isAnimating = shuffleStage !== 'idle';
  const canDragMembers = canEdit && !isAnimating && groups.length > 1;

  function findDropGroupIdAtPoint(clientX, clientY, fromGroupId) {
    if (typeof document.elementsFromPoint !== 'function') return null;
    const els = document.elementsFromPoint(clientX, clientY);
    for (const el of els) {
      const card = el.closest?.('[data-group-drop-id]');
      if (card) {
        const gid = card.getAttribute('data-group-drop-id');
        return gid && gid !== fromGroupId ? gid : null;
      }
    }
    return null;
  }

  function clearDrag() {
    pendingDragRef.current = null;
    activeDragRef.current = null;
    dropTargetRef.current = null;
    setActiveDrag(null);
    setDropTargetGroupId(null);
    document.body.classList.remove('is-dragging-member');
  }

  // Cancel any in-flight drag if editing becomes disabled
  useEffect(() => {
    if (!canDragMembers && (activeDragRef.current || pendingDragRef.current)) {
      clearDrag();
    }
  }, [canDragMembers]);

  // Global pointer listeners during pending or active drag
  useEffect(() => {
    const handlePointerMove = (e) => {
      const pending = pendingDragRef.current;
      let active = activeDragRef.current;

      if (!active && pending && e.pointerId === pending.pointerId) {
        const dist = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
        if (dist < pending.threshold) return;

        window.getSelection?.()?.removeAllRanges();
        document.body.classList.add('is-dragging-member');
        active = {
          pointerId: pending.pointerId,
          memberId: pending.memberId,
          memberName: pending.memberName,
          fromGroupId: pending.fromGroupId,
          offsetX: pending.offsetX,
          offsetY: pending.offsetY,
          width: pending.width,
          initX: e.clientX - pending.offsetX,
          initY: e.clientY - pending.offsetY,
        };
        pendingDragRef.current = null;
        activeDragRef.current = active;
        setActiveDrag(active);
      }

      if (!active || e.pointerId !== active.pointerId) return;

      if (e.cancelable) e.preventDefault();

      // Move floating ghost chip directly on GPU without React re-renders
      if (ghostRef.current) {
        const gx = e.clientX - active.offsetX;
        const gy = e.clientY - active.offsetY;
        ghostRef.current.style.transform = `translate3d(${gx}px, ${gy}px, 0) scale(1.03)`;
      }

      // Gentle viewport edge auto-scroll when dragging near top/bottom
      const edgeZone = 64;
      if (e.clientY < edgeZone) {
        window.scrollBy(0, -10);
      } else if (e.clientY > window.innerHeight - edgeZone) {
        window.scrollBy(0, 10);
      }

      // Hit-test target group card reliably (never flickers over children)
      const targetId = findDropGroupIdAtPoint(e.clientX, e.clientY, active.fromGroupId);
      if (targetId !== dropTargetRef.current) {
        dropTargetRef.current = targetId;
        setDropTargetGroupId(targetId);
      }
    };

    const handlePointerUp = (e) => {
      const active = activeDragRef.current;
      const pending = pendingDragRef.current;

      if (active && e.pointerId === active.pointerId) {
        const finalTarget =
          findDropGroupIdAtPoint(e.clientX, e.clientY, active.fromGroupId) ||
          dropTargetRef.current;
        if (finalTarget && finalTarget !== active.fromGroupId) {
          onMoveMemberRef.current(active.memberId, finalTarget);
        }
        clearDrag();
        return;
      }

      if (pending && e.pointerId === pending.pointerId) {
        pendingDragRef.current = null;
      }
    };

    const handlePointerCancel = (e) => {
      const active = activeDragRef.current;
      const pending = pendingDragRef.current;
      if (
        (active && e.pointerId === active.pointerId) ||
        (pending && e.pointerId === pending.pointerId)
      ) {
        clearDrag();
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && (activeDragRef.current || pendingDragRef.current)) {
        clearDrag();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.classList.remove('is-dragging-member');
    };
  }, []);

  function handleChipPointerDown(e, member, fromGroupId) {
    if (!canDragMembers) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('button')) return;

    const isHandle = Boolean(e.target.closest('.drag-handle'));
    // On touch screens, require dragging from the grip handle so normal page scrolling stays natural
    if (e.pointerType === 'touch' && !isHandle) return;

    const chipEl = e.currentTarget;
    const rect = chipEl.getBoundingClientRect();

    if (isHandle && e.cancelable) {
      e.preventDefault();
    }

    pendingDragRef.current = {
      pointerId: e.pointerId,
      memberId: member.id,
      memberName: member.name,
      fromGroupId,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      threshold: isHandle ? 2 : 5,
    };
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
            <NumberInput
              id="group-size-input"
              className="group-size-stepper"
              value={groupSize}
              min={1}
              max={Math.max(2, members.length)}
              step={1}
              onChange={onChangeGroupSize}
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
          {canDragMembers && (
            <p className="subtle-hint">{STRINGS.groups.dragHint}</p>
          )}

          {nonEmptyGroupCount < 2 && (
            <div className="notice notice-warning">{STRINGS.groups.needAtLeastTwoGroups}</div>
          )}

          {canEdit && emptyGroupCount > 0 && nonEmptyGroupCount >= 2 && (
            <div className="notice notice-info">
              {STRINGS.groups.emptyGroupsPruneNotice(emptyGroupCount)}
            </div>
          )}

          <div className="groups-grid">
            {groups.map((group) => {
              const isDropTarget = dropTargetGroupId === group.id;
              const isSourceGroup = activeDrag?.fromGroupId === group.id;
              const isJustCompleted = completedGroupIds?.has(group.id);
              const isEmptyGroup = !isAnimating && group.memberIds.length === 0;
              const displayedMemberIds =
                isAnimating && visibleMemberSet
                  ? group.memberIds.filter((id) => visibleMemberSet.has(id))
                  : isAnimating && shuffleStage === 'pool'
                    ? []
                    : group.memberIds;

              return (
                <div
                  key={group.id}
                  data-group-drop-id={group.id}
                  className={`group-card ${isDropTarget ? 'group-card-drop' : ''} ${
                    activeDrag && !isSourceGroup && !isDropTarget ? 'group-card-drop-ready' : ''
                  } ${isJustCompleted ? 'group-card-complete' : ''} ${
                    isEmptyGroup ? 'group-card-empty' : ''
                  }`}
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
                        const isBeingDragged = activeDrag?.memberId === member.id;
                        return (
                          <li
                            key={member.id}
                            ref={registerFlipEl ? (el) => registerFlipEl(member.id, el) : undefined}
                            className={`member-chip ${canDragMembers ? 'member-chip-draggable' : ''} ${
                              isBeingDragged ? 'member-chip-dragging' : ''
                            }`}
                            onPointerDown={(e) => handleChipPointerDown(e, member, group.id)}
                          >
                            <div className="member-chip-lead">
                              {canDragMembers && (
                                <span
                                  className="drag-handle"
                                  aria-label={STRINGS.groups.dragHandleLabel(member.name)}
                                  title={STRINGS.groups.dragHandleLabel(member.name)}
                                >
                                  <svg
                                    viewBox="0 0 16 16"
                                    width="16"
                                    height="16"
                                    fill="currentColor"
                                    aria-hidden="true"
                                  >
                                    <circle cx="5.5" cy="3.5" r="1.35" />
                                    <circle cx="10.5" cy="3.5" r="1.35" />
                                    <circle cx="5.5" cy="8" r="1.35" />
                                    <circle cx="10.5" cy="8" r="1.35" />
                                    <circle cx="5.5" cy="12.5" r="1.35" />
                                    <circle cx="10.5" cy="12.5" r="1.35" />
                                  </svg>
                                </span>
                              )}
                              <span className="member-chip-name">{member.name}</span>
                            </div>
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

      {/* Floating GPU-positioned drag preview chip */}
      {activeDrag && (
        <div
          ref={ghostRef}
          className="drag-ghost-chip"
          style={{
            width: `${activeDrag.width}px`,
            transform: `translate3d(${activeDrag.initX}px, ${activeDrag.initY}px, 0) scale(1.03)`,
          }}
          aria-hidden="true"
        >
          <span className="drag-handle drag-handle-ghost">
            <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
              <circle cx="5.5" cy="3.5" r="1.35" />
              <circle cx="10.5" cy="3.5" r="1.35" />
              <circle cx="5.5" cy="8" r="1.35" />
              <circle cx="10.5" cy="8" r="1.35" />
              <circle cx="5.5" cy="12.5" r="1.35" />
              <circle cx="10.5" cy="12.5" r="1.35" />
            </svg>
          </span>
          <span className="member-chip-name">{activeDrag.memberName}</span>
        </div>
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
        body={
          emptyGroupCount > 0
            ? STRINGS.groups.confirmLockBodyWithEmpty(emptyGroupCount)
            : STRINGS.groups.confirmLockBody
        }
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
