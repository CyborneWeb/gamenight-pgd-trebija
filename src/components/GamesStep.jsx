import React, { useMemo, useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import {
  DEFAULT_OFFICIAL_GAMES,
  getGameRounds,
  getOfficialGameRuleKey,
  normalizeName,
  nameKey,
} from '../logic/tournament.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';

const PDF_RULES_URL = `${import.meta.env.BASE_URL}pravila-iger-pgd-trebija.pdf`;
const PDF_STATION_POSTERS_URL = `${import.meta.env.BASE_URL}pravila-za-postaje-pgd-trebija.pdf`;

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

function formatGameRuleBadges(game, ruleKey, ruleInfo, gameRounds) {
  if (!ruleInfo) return [];
  const rounds = getGameRounds(game, gameRounds);
  const roundsLabel =
    ruleKey === 'beer-pong'
      ? STRINGS.games.maxRoundsBadge(rounds)
      : STRINGS.games.roundsBadge(rounds);
  return [roundsLabel, ...ruleInfo.badges.slice(1)];
}

export function GamesStep({
  games,
  gameRounds = null,
  locked,
  readOnly,
  onAddGame,
  onRemoveGame,
  onToggleOfficialGame,
  onNext,
}) {
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'remove' | 'uncheck', id, name }
  const [removingIds, setRemovingIds] = useState(() => new Set());
  const [generalRulesOpen, setGeneralRulesOpen] = useState(false);
  const [collapsedRules, setCollapsedRules] = useState(() => new Set());
  const [expandedInactiveRules, setExpandedInactiveRules] = useState(() => new Set());

  // Map active official games by their official rule key
  const activeOfficialByKey = useMemo(() => {
    const map = new Map();
    for (const g of games) {
      const k = getOfficialGameRuleKey(g);
      if (k && !map.has(k)) {
        map.set(k, g);
      }
    }
    return map;
  }, [games]);

  // Additional user-added custom games (non-official)
  const customGames = useMemo(
    () => games.filter((g) => !getOfficialGameRuleKey(g)),
    [games]
  );

  function toggleGameRules(id) {
    setCollapsedRules((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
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
    if (
      games.some((g) => nameKey(g.name) === key) ||
      DEFAULT_OFFICIAL_GAMES.some((og) => nameKey(og.name) === key)
    ) {
      setError(STRINGS.games.errorDuplicate);
      return;
    }
    onAddGame(clean);
    setInput('');
    setError('');
  }

  function performRemoveCustom(gameId) {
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

  function requestRemoveCustom(game) {
    if (locked) {
      setConfirmAction({ type: 'remove', id: game.id, name: game.name });
    } else {
      performRemoveCustom(game.id);
    }
  }

  function handleOfficialCheckbox(officialGame, isCurrentlyActive) {
    if (readOnly || !onToggleOfficialGame) return;
    if (isCurrentlyActive && locked) {
      setConfirmAction({
        type: 'uncheck',
        id: officialGame.id,
        name: officialGame.name,
      });
      return;
    }
    onToggleOfficialGame(officialGame.id);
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
          <a
            href={PDF_STATION_POSTERS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost btn-sm pdf-link-btn"
          >
            {STRINGS.games.downloadStationPostersPdf}
          </a>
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

      {/* Host view: Official games are toggled with checkboxes so they can never be accidentally lost */}
      {!readOnly ? (
        <>
          <div className="games-section-head">
            <h3 className="games-section-title">{STRINGS.games.officialSectionHeading}</h3>
            <p className="subtle-hint">{STRINGS.games.officialSectionHint}</p>
          </div>

          <ul className="item-list">
            {DEFAULT_OFFICIAL_GAMES.map((officialGame) => {
              const activeGame = activeOfficialByKey.get(officialGame.id);
              const isChecked = Boolean(activeGame);
              const ruleInfo = STRINGS.officialGameRules[officialGame.id];
              const rulesVisible = Boolean(
                ruleInfo &&
                  (isChecked
                    ? !collapsedRules.has(officialGame.id)
                    : expandedInactiveRules.has(officialGame.id))
              );

              return (
                <li
                  key={officialGame.id}
                  className={`list-item list-item-game ${
                    !isChecked ? 'list-item-game-inactive' : ''
                  }`}
                >
                  <div className="game-item-top">
                    <label className="official-game-check-label">
                      <input
                        type="checkbox"
                        className="official-game-checkbox"
                        checked={isChecked}
                        aria-label={STRINGS.games.toggleOfficialLabel(
                          officialGame.name,
                          isChecked
                        )}
                        onChange={() => handleOfficialCheckbox(officialGame, isChecked)}
                      />
                      <span className="item-name">{activeGame?.name || officialGame.name}</span>
                      {ruleInfo && (
                        <span className="game-rule-badges">
                          {isChecked ? (
                            <span className="mini-badge badge-gold">
                              {STRINGS.games.officialBadge}
                            </span>
                          ) : (
                            <span className="mini-badge badge-neutral">
                              {STRINGS.games.inactiveBadge}
                            </span>
                          )}
                          {formatGameRuleBadges(
                            activeGame || officialGame,
                            officialGame.id,
                            ruleInfo,
                            gameRounds
                          ).map((b) => (
                            <span key={b} className="mini-badge badge-neutral">
                              {b}
                            </span>
                          ))}
                        </span>
                      )}
                    </label>

                    <div className="item-actions">
                      {ruleInfo && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          aria-expanded={rulesVisible}
                          onClick={() => {
                            if (isChecked) {
                              toggleGameRules(officialGame.id);
                            } else {
                              setExpandedInactiveRules((prev) => {
                                const next = new Set(prev);
                                if (next.has(officialGame.id)) next.delete(officialGame.id);
                                else next.add(officialGame.id);
                                return next;
                              });
                            }
                          }}
                        >
                          {rulesVisible ? STRINGS.games.hideRules : STRINGS.games.showRules}
                        </button>
                      )}
                    </div>
                  </div>
                  {rulesVisible && <GameRulesBlock ruleKey={officialGame.id} />}
                </li>
              );
            })}
          </ul>

          <div className="games-section-head games-section-custom">
            <h3 className="games-section-title">{STRINGS.games.customSectionHeading}</h3>
          </div>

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
          {error && <p className="field-error">{error}</p>}

          {customGames.length > 0 && (
            <ul className="item-list">
              {customGames.map((game, index) => {
                const customRounds = getGameRounds(game, gameRounds);
                return (
                <li
                  key={game.id}
                  className={`list-item item-enter ${removingIds.has(game.id) ? 'item-exit' : ''}`}
                >
                  <div className="item-main">
                    <span className="item-index">{index + 1}.</span>
                    <span className="item-name">{game.name}</span>
                    {customRounds > 1 && (
                      <span className="mini-badge badge-neutral">
                        {STRINGS.games.roundsBadge(customRounds)}
                      </span>
                    )}
                  </div>
                  <div className="item-actions">
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-sm"
                      onClick={() => requestRemoveCustom(game)}
                    >
                      {STRINGS.games.removeButton}
                    </button>
                  </div>
                </li>
                );
              })}
            </ul>
          )}
        </>
      ) : games.length === 0 ? (
        <p className="empty-state">{STRINGS.games.emptyState}</p>
      ) : (
        /* Spectator read-only view: show only active tournament games with expandable rules */
        <ul className="item-list">
          {games.map((game, index) => {
            const ruleKey = getOfficialGameRuleKey(game);
            const ruleInfo = ruleKey ? STRINGS.officialGameRules[ruleKey] : null;
            const rulesVisible = Boolean(ruleInfo && !collapsedRules.has(game.id));

            return (
              <li key={game.id} className="list-item list-item-game">
                <div className="game-item-top">
                  <div className="item-main game-item-main">
                    <span className="item-index">{index + 1}.</span>
                    <span className="item-name">{game.name}</span>
                    {ruleInfo ? (
                      <div className="game-rule-badges">
                        <span className="mini-badge badge-gold">
                          {STRINGS.games.officialBadge}
                        </span>
                        {formatGameRuleBadges(game, ruleKey, ruleInfo, gameRounds).map((b) => (
                          <span key={b} className="mini-badge badge-neutral">
                            {b}
                          </span>
                        ))}
                      </div>
                    ) : (
                      getGameRounds(game, gameRounds) > 1 && (
                        <span className="mini-badge badge-neutral">
                          {STRINGS.games.roundsBadge(getGameRounds(game, gameRounds))}
                        </span>
                      )
                    )}
                  </div>
                  {ruleInfo && (
                    <div className="item-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-expanded={rulesVisible}
                        onClick={() => toggleGameRules(game.id)}
                      >
                        {rulesVisible ? STRINGS.games.hideRules : STRINGS.games.showRules}
                      </button>
                    </div>
                  )}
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
        open={Boolean(confirmAction)}
        title={STRINGS.games.confirmRemoveGameTitle}
        body={confirmAction ? STRINGS.games.confirmRemoveGameBody(confirmAction.name) : ''}
        danger
        confirmLabel={STRINGS.common.confirm}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction?.type === 'remove') {
            performRemoveCustom(confirmAction.id);
          } else if (confirmAction?.type === 'uncheck' && onToggleOfficialGame) {
            onToggleOfficialGame(confirmAction.id);
          }
          setConfirmAction(null);
        }}
      />
    </section>
  );
}
