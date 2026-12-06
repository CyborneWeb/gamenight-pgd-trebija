import React, { useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import { normalizeName, nameKey } from '../logic/tournament.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';

export function GamesStep({
  games,
  locked,
  readOnly,
  onAddGame,
  onRemoveGame,
  onNext,
}) {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [confirmGame, setConfirmGame] = useState(null);
  const [removingIds, setRemovingIds] = useState(() => new Set());

  function handleSubmit(e) {
    e.preventDefault();
    if (readOnly) return;
    const clean = normalizeName(input);
    if (!clean) {
      setError(STRINGS.games.errorEmpty);
      return;
    }
    const key = nameKey(clean);
    if (games.some((g) => nameKey(g.name) === key)) {
      setError(STRINGS.games.errorDuplicate);
      return;
    }
    onAddGame(clean);
    setInput('');
    setError('');
  }

  function performRemove(gameId) {
    setRemovingIds((prev) => new Set(prev).add(gameId));
    window.setTimeout(() => {
      onRemoveGame(gameId);
      setRemovingIds((prev) => {
        const next = new Set(prev);
        next.delete(gameId);
        return next;
      });
    }, 180);
  }

  function requestRemove(game) {
    if (locked) {
      setConfirmGame(game);
    } else {
      performRemove(game.id);
    }
  }

  return (
    <section className="panel" aria-labelledby="games-heading">
      <div className="panel-header">
        <div>
          <h2 id="games-heading" className="panel-title">
            {STRINGS.games.title}
          </h2>
          <p className="panel-desc">{STRINGS.games.description}</p>
        </div>
        <span className="count-pill">{formatCount(games.length, PLURALS.game)}</span>
      </div>

      {!readOnly && locked && (
        <div className="notice notice-info">{STRINGS.games.lockedNotice}</div>
      )}

      {!readOnly && (
        <form className="inline-form" onSubmit={handleSubmit} noValidate>
          <label className="sr-only" htmlFor="game-name-input">
            {STRINGS.games.inputLabel}
          </label>
          <input
            id="game-name-input"
            type="text"
            className="text-input"
            placeholder={STRINGS.games.inputPlaceholder}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (error) setError('');
            }}
            autoComplete="off"
          />
          <button type="submit" className="btn btn-primary">
            {STRINGS.games.addButton}
          </button>
        </form>
      )}
      {error && <p className="field-error">{error}</p>}

      {games.length === 0 ? (
        <p className="empty-state">{STRINGS.games.emptyState}</p>
      ) : (
        <ul className="item-list">
          {games.map((game, index) => (
            <li
              key={game.id}
              className={`list-item item-enter ${removingIds.has(game.id) ? 'item-exit' : ''}`}
            >
              <div className="item-main">
                <span className="item-index">{index + 1}.</span>
                <span className="item-name">{game.name}</span>
              </div>
              {!readOnly && (
                <div className="item-actions">
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-sm"
                    onClick={() => requestRemove(game)}
                  >
                    {STRINGS.games.removeButton}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {!readOnly && games.length > 0 && (
        <div className="panel-footer">
          <button type="button" className="btn btn-primary" onClick={onNext}>
            {STRINGS.games.nextStep} →
          </button>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmGame)}
        title={STRINGS.games.confirmRemoveGameTitle}
        body={confirmGame ? STRINGS.games.confirmRemoveGameBody(confirmGame.name) : ''}
        danger
        confirmLabel={STRINGS.games.removeButton}
        onCancel={() => setConfirmGame(null)}
        onConfirm={() => {
          if (confirmGame) performRemove(confirmGame.id);
          setConfirmGame(null);
        }}
      />
    </section>
  );
}
