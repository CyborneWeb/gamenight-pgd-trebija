import React, { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { STRINGS } from '../strings.sl.js';
import {
  MAX_SPECTATORS,
  buildAppHashUrl,
  encodeSnapshotToHashData,
  isValidRoomCode,
  normalizeRoomCode,
} from '../logic/sharing.js';

function QrSvg({ value }) {
  const svgMarkup = useMemo(() => {
    if (!value) return '';
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    return qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
  }, [value]);

  return (
    <div
      className="qr-wrap"
      role="img"
      aria-label={STRINGS.sharing.qrAlt}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);
  return ok;
}

export function ShareDialog({
  open,
  onClose,
  hostState,
  hostShare,
  wakeLock,
  onToast,
}) {
  const [copyingSnapshot, setCopyingSnapshot] = useState(false);

  if (!open) return null;

  const watchUrl = hostShare.roomCode
    ? buildAppHashUrl(`#/watch/${hostShare.roomCode}`)
    : '';

  async function handleCopyWatchLink() {
    if (!watchUrl) return;
    try {
      const ok = await copyTextToClipboard(watchUrl);
      onToast(ok ? STRINGS.sharing.linkCopied : STRINGS.common.copiedFallback, ok ? 'success' : 'error');
    } catch {
      onToast(STRINGS.common.copiedFallback, 'error');
    }
  }

  async function handleCopySnapshotLink() {
    setCopyingSnapshot(true);
    try {
      const encoded = await encodeSnapshotToHashData(hostState, Date.now());
      const url = buildAppHashUrl(`#/snapshot/${encoded}`);
      const ok = await copyTextToClipboard(url);
      onToast(
        ok ? STRINGS.sharing.snapshotCopied : STRINGS.common.copiedFallback,
        ok ? 'success' : 'error'
      );
    } catch {
      onToast(STRINGS.sharing.snapshotError, 'error');
    } finally {
      setCopyingSnapshot(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <h3 id="share-dialog-title" className="modal-title">
            {STRINGS.sharing.dialogTitle}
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

        {hostShare.status === 'idle' && (
          <div className="share-actions-stack">
            <button
              type="button"
              className="btn btn-accent btn-lg"
              onClick={() => hostShare.startSharing()}
            >
              {STRINGS.sharing.startSharing}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={copyingSnapshot}
              onClick={handleCopySnapshotLink}
            >
              {STRINGS.sharing.copySnapshotLink}
            </button>
          </div>
        )}

        {hostShare.status === 'starting' && (
          <p className="subtle-hint">{STRINGS.sharing.hostStatusStarting}</p>
        )}

        {hostShare.status === 'error' && (
          <div className="notice notice-warning notice-flex">
            <span>{STRINGS.sharing.hostStatusError}</span>
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={() => hostShare.startSharing(hostShare.roomCode)}
            >
              {STRINGS.sharing.hostRetry}
            </button>
          </div>
        )}

        {(hostShare.status === 'active' || hostShare.status === 'starting') &&
          hostShare.roomCode && (
            <>
              <div className="room-code-box">
                <span className="field-label">{STRINGS.sharing.roomCodeLabel}</span>
                <span className="room-code-value">{hostShare.roomCode}</span>
                <span className="subtle-hint">
                  {STRINGS.sharing.connectedCount(hostShare.spectatorCount)} ·{' '}
                  {STRINGS.sharing.maxSpectatorsNote(MAX_SPECTATORS)}
                </span>
              </div>

              <QrSvg value={watchUrl} />

              <div className="share-actions-stack">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCopyWatchLink}
                >
                  {STRINGS.sharing.copyLink}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={copyingSnapshot}
                  onClick={handleCopySnapshotLink}
                >
                  {STRINGS.sharing.copySnapshotLink}
                </button>
                <button
                  type="button"
                  className="btn btn-danger-ghost"
                  onClick={hostShare.stopSharing}
                >
                  {STRINGS.sharing.stopSharing}
                </button>
              </div>
            </>
          )}

        {hostShare.status === 'error' && (
          <div className="share-actions-stack">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={copyingSnapshot}
              onClick={handleCopySnapshotLink}
            >
              {STRINGS.sharing.copySnapshotLink}
            </button>
          </div>
        )}

        <div className="share-note">
          <strong>{STRINGS.sharing.hostNoteTitle}</strong>
          <span>{STRINGS.sharing.hostNoteBody}</span>
          {wakeLock && (
            <p className="wake-lock-status">
              {!wakeLock.supported
                ? STRINGS.sharing.wakeLockUnsupported
                : wakeLock.active
                  ? STRINGS.sharing.wakeLockActive
                  : STRINGS.sharing.wakeLockPending}
            </p>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {STRINGS.common.close}
          </button>
        </div>
      </div>
    </div>
  );
}

export function JoinSpectatorDialog({ open, onClose, onJoin }) {
  const [codeInput, setCodeInput] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  function handleSubmit(e) {
    e.preventDefault();
    const normalized = normalizeRoomCode(codeInput);
    if (!isValidRoomCode(normalized)) {
      setError(STRINGS.sharing.joinInvalidCode);
      return;
    }
    setError('');
    setCodeInput('');
    onJoin(normalized);
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-spectator-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="join-spectator-title" className="modal-title">
          {STRINGS.sharing.joinDialogTitle}
        </h3>
        <p className="modal-body">{STRINGS.sharing.joinDescription}</p>
        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="room-code-input" className="field-label">
            {STRINGS.sharing.joinInputLabel}
          </label>
          <input
            id="room-code-input"
            type="text"
            maxLength={8}
            className="text-input code-input"
            placeholder={STRINGS.sharing.joinInputPlaceholder}
            value={codeInput}
            onChange={(e) => {
              setCodeInput(e.target.value.toUpperCase());
              if (error) setError('');
            }}
            autoComplete="off"
            autoFocus
          />
          {error && <p className="field-error">{error}</p>}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              {STRINGS.common.cancel}
            </button>
            <button type="submit" className="btn btn-accent">
              {STRINGS.sharing.joinSubmit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
