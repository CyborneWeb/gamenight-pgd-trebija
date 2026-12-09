import React, { useMemo, useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import {
  DEFAULT_OFFICIAL_GAMES,
  getOfficialGameRuleKey,
  normalizeName,
  nameKey,
} from '../logic/tournament.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';

const PDF_RULES_URL = `${import.meta.env.BASE_URL}pravila-iger-pgd-trebija.pdf`;

export function GameRulesBlock({ ruleKey }) {
  const rules = ruleKey ? STRINGS.officialGameRules[ruleKey] : null;
  if (!rules) return null;

  return (
    <div className="game-rules-box">
      <ul className="game-rules-list">
        {rules.points.map((item) => (
          <li key={item.label}>
            <strong>{item.label}:</strong> {item.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GamesStep({
  games,
  locked,
  readOnly,
  onAddGame,
  onRemoveGame,
  onRestoreOfficialGames,
  onNext,
}) {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [confirmGame, setConfirmGame] = useState(null);
  const [removingIds, setRemovingIds] = useState(() => new Set());
  const [generalRulesOpen, setGeneralRulesOpen] = useState(false);
  const [collapsedRules, setCollapsedRules] = useState(() => new Set());

  const missingOfficialCount = useMemo(() => {
    const existingKeys = new Set(games.map((g) => getOfficialGameRuleKey(g)).filter(Boolean));
    return DEFAULT_OFFICIAL_GAMES.filter((og) => !existingKeys.has(og.id)).length;
  }, [games]);

  function toggleGameRules(gameId) {
    setCollapsedRules((prev) => {
      const next = new Set(prev);
      if (next.has(gameId)) next.delete(gameId);
      else next.add(gameId);
      return next;
    });
  }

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
        <div className="panel-header-meta">
          <span className="count-pill">{formatCount(games.length, PLURALS.game)}</span>
          <a
            href={PDF_RULES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm pdf-link-btn"
          >
            {STRINGS.games.downloadPdf}
          </a>
          {!readOnly && missingOfficialCount > 0 && onRestoreOfficialGames && (
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={onRestoreOfficialGames}
            >
              {STRINGS.games.restoreOfficial}
            </button>
          )}
        </div>
      </div>

      <div className="general-rules-card">
        <button
          type="button"
          className="general-rules-toggle"
          aria-expanded={generalRulesOpen}
          onClick={() => setGeneralRulesOpen((v) => !v)}
        >
          <span className="collapse-chevron" aria-hidden="true">
            {generalRulesOpen ? '▾' : '▸'}
          </span>
          <strong>{STRINGS.games.generalRulesTitle}</strong>
        </button>
        {generalRulesOpen && (
          <ul className="game-rules-list general-rules-list">
            {STRINGS.games.generalRulesPoints.map((pt, idx) => (
              <li key={idx}>{pt}</li>
            ))}
          </ul>
        )}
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
          {games.map((game, index) => {
            const ruleKey = getOfficialGameRuleKey(game);
            const ruleInfo = ruleKey ? STRINGS.officialGameRules[ruleKey] : null;
            const rulesVisible = Boolean(ruleInfo && !collapsedRules.has(game.id));

            return (
              <li
                key={game.id}
                className={`list-item list-item-game item-enter ${
                  removingIds.has(game.id) ? 'item-exit' : ''
                }`}
              >
                <div className="game-item-top">
                  <div className="item-main game-item-main">
                    <span className="item-index">{index + 1}.</span>
                    <span className="item-name">{game.name}</span>
                    {ruleInfo && (
                      <div className="game-rule-badges">
                        <span className="mini-badge badge-gold">
                          {STRINGS.games.officialBadge}
                        </span>
                        {ruleInfo.badges.map((b) => (
                          <span key={b} className="mini-badge badge-neutral">
                            {b}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="item-actions">
                    {ruleInfo && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-expanded={rulesVisible}
                        onClick={() => toggleGameRules(game.id)}
                      >
                        {rulesVisible ? STRINGS.games.hideRules : STRINGS.games.showRules}
                      </button>
                    )}
                    {!readOnly && (
                      <button
                        type="button"
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => requestRemove(game)}
                      >
                        {STRINGS.games.removeButton}
                      </button>
                    )}
                  </div>
                </div>
                {rulesVisible && <GameRulesBlock ruleKey={ruleKey} />}
              </li>
            );
          })}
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
