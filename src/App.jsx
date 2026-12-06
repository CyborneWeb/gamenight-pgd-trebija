import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { STRINGS } from './strings.sl.js';
import {
  createId,
  createInitialState,
  computeTournamentSummary,
  moveMemberToGroup,
  pickTieBreakerGame,
  sortByNameSl,
  splitIntoGroups,
} from './logic/tournament.js';
import {
  decodeSnapshotFromHashData,
  extractSyncState,
  parseRouteFromHash,
  validateSyncState,
} from './logic/sharing.js';
import { useHost, useSpectator } from './hooks/useSharing.js';
import { Header } from './components/Header.jsx';
import { MembersStep } from './components/MembersStep.jsx';
import { GamesStep } from './components/GamesStep.jsx';
import { GroupsStep } from './components/GroupsStep.jsx';
import { TournamentStep } from './components/TournamentStep.jsx';
import { ResultsStep } from './components/ResultsStep.jsx';
import { SettingsDialog } from './components/SettingsDialog.jsx';
import { ShareDialog, JoinSpectatorDialog } from './components/ShareDialog.jsx';
import { Toast } from './components/ConfirmDialog.jsx';

const STORAGE_KEY = 'pgd_trebija_gamenight_state_v1';
const ANIM_PREF_KEY = 'pgd_trebija_gamenight_anim_v1';

const STEP_ORDER = ['members', 'games', 'groups', 'tournament', 'results'];

function loadHostState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    const validated = validateSyncState(parsed);
    return validated.valid ? validated.state : createInitialState();
  } catch {
    return createInitialState();
  }
}

function loadAnimPreference() {
  try {
    const raw = window.localStorage.getItem(ANIM_PREF_KEY);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
  } catch {
    // ignore storage errors
  }
  return true;
}

function formatTimeSl(timestamp) {
  try {
    return new Date(timestamp).toLocaleTimeString('sl-SI', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function chooseBestSpectatorStep(state) {
  if (!state) return 'members';
  const summary = computeTournamentSummary(state);
  if (summary.winnerId || summary.allRegularMatchesPlayed) return 'results';
  if (state.locked && state.games.length > 0) return 'tournament';
  if (state.groups.length > 0) return 'groups';
  if (state.games.length > 0) return 'games';
  return 'members';
}

export function App() {
  const [route, setRoute] = useState(() => parseRouteFromHash(window.location.hash));
  const [hostState, setHostState] = useState(loadHostState);
  const [activeStep, setActiveStep] = useState('members');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [animationsEnabled, setAnimationsEnabled] = useState(loadAnimPreference);

  // Snapshot view state (in-memory only)
  const [snapshotView, setSnapshotView] = useState({
    loading: false,
    valid: false,
    state: null,
    timestamp: null,
  });

  const spectatorInitializedStepRef = useRef(false);

  // Hash-based routing listener
  useEffect(() => {
    const onHashChange = () => {
      const next = parseRouteFromHash(window.location.hash);
      setRoute(next);
      spectatorInitializedStepRef.current = false;
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Decode URL snapshot whenever entering #/snapshot/<data>
  useEffect(() => {
    if (route.mode !== 'snapshot') return undefined;
    let cancelled = false;
    setSnapshotView({ loading: true, valid: false, state: null, timestamp: null });

    decodeSnapshotFromHashData(route.data).then((decoded) => {
      if (cancelled) return;
      if (decoded.valid) {
        setSnapshotView({
          loading: false,
          valid: true,
          state: decoded.state,
          timestamp: decoded.timestamp,
        });
        setActiveStep(chooseBestSpectatorStep(decoded.state));
      } else {
        setSnapshotView({ loading: false, valid: false, state: null, timestamp: null });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [route]);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist ONLY host state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(extractSyncState(hostState)));
    } catch {
      // ignore quota errors
    }
  }, [hostState]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ANIM_PREF_KEY, String(animationsEnabled));
    } catch {
      // ignore storage errors
    }
  }, [animationsEnabled]);

  // Live sharing hooks (lazy-loads PeerJS only when actively used)
  const hostShare = useHost(hostState);
  const spectator = useSpectator(route.mode === 'watch' ? route.code : null, route.mode === 'watch');

  // Auto-select glanceable tab on first snapshot received as live spectator
  useEffect(() => {
    if (route.mode === 'watch' && spectator.remoteState && !spectatorInitializedStepRef.current) {
      spectatorInitializedStepRef.current = true;
      setActiveStep(chooseBestSpectatorStep(spectator.remoteState));
    }
  }, [route.mode, spectator.remoteState]);

  const readOnly = route.mode !== 'host';
  const activeState =
    route.mode === 'host'
      ? hostState
      : route.mode === 'watch'
        ? spectator.remoteState
        : snapshotView.state;

  const summary = useMemo(
    () => (activeState ? computeTournamentSummary(activeState) : null),
    [activeState]
  );

  const canAccessGroups = Boolean(activeState && activeState.members.length >= 2);
  const canAccessTournament = Boolean(
    activeState && activeState.locked && activeState.games.length >= 1
  );
  const canAccessResults = Boolean(
    activeState && activeState.locked && activeState.groups.length >= 2
  );

  function isStepDisabled(step) {
    if (!activeState) return true;
    if (step === 'groups') return !canAccessGroups;
    if (step === 'tournament') return !canAccessTournament;
    if (step === 'results') return !canAccessResults;
    return false;
  }

  function handleJoinSpectator(code) {
    setJoinOpen(false);
    window.location.hash = `#/watch/${code}`;
  }

  function handleLeaveSpectator() {
    window.location.hash = '#/';
    setActiveStep('members');
  }

  // Members handlers (host only)
  function handleAddMember(name) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      members: [...prev.members, { id: createId('m'), name }],
    }));
  }

  function handleEditMember(memberId, name) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === memberId ? { ...m, name } : m)),
    }));
  }

  function handleRemoveMember(memberId) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== memberId),
      groups: prev.groups.map((g) => ({
        ...g,
        memberIds: g.memberIds.filter((id) => id !== memberId),
      })),
    }));
  }

  function handleSortMembers() {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      members: sortByNameSl(prev.members),
    }));
  }

  // Games handlers (host only)
  function handleAddGame(name) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      games: [...prev.games, { id: createId('g'), name }],
    }));
  }

  function handleRemoveGame(gameId) {
    if (readOnly) return;
    setHostState((prev) => {
      const nextResults = { ...prev.results };
      delete nextResults[gameId];
      return {
        ...prev,
        games: prev.games.filter((g) => g.id !== gameId),
        results: nextResults,
        tieBreakers: prev.tieBreakers.filter((tb) => tb.gameId !== gameId),
      };
    });
  }

  // Groups handlers (host only)
  function handleGenerateGroups() {
    if (readOnly) return;
    setHostState((prev) => {
      const nextGroups = splitIntoGroups(
        prev.members,
        prev.groupSize,
        prev.leftoverMode,
        Math.random,
        STRINGS.groups.defaultGroupName
      );
      return {
        ...prev,
        groups: nextGroups,
        shuffleId: (prev.shuffleId || 0) + 1,
      };
    });
  }

  function handleRenameGroup(groupId, name) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => (g.id === groupId ? { ...g, name } : g)),
    }));
  }

  function handleMoveMember(memberId, targetGroupId) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      groups: moveMemberToGroup(prev.groups, memberId, targetGroupId),
    }));
  }

  function handleLockGroups() {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      locked: true,
      results: {},
      tieBreakers: [],
      tieBreakerEvent: null,
      winnerEvent: null,
    }));
    setActiveStep('tournament');
  }

  function handleUnlockGroups() {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      locked: false,
    }));
  }

  // Tournament & tie-breaker handlers (host only)
  function handleSetMatchResult(gameId, key, val) {
    if (readOnly) return;
    setHostState((prev) => {
      const gameMap = { ...(prev.results[gameId] || {}) };
      if (val === null) {
        delete gameMap[key];
      } else {
        gameMap[key] = val;
      }
      const nextState = {
        ...prev,
        results: { ...prev.results, [gameId]: gameMap },
        tieBreakers: [],
        tieBreakerEvent: null,
      };
      const nextSummary = computeTournamentSummary(nextState);
      if (nextSummary.winnerId && nextSummary.winnerId !== prev.winnerEvent?.winnerId) {
        nextState.winnerEvent = { winnerId: nextSummary.winnerId, timestamp: Date.now() };
      } else if (!nextSummary.winnerId) {
        nextState.winnerEvent = null;
      }
      return nextState;
    });
  }

  function handleStartTieBreaker() {
    if (readOnly) return;
    setHostState((prev) => {
      const curSummary = computeTournamentSummary(prev);
      if (!curSummary.needsTieBreaker || curSummary.nextTieBreakerGroupIds.length < 2) {
        return prev;
      }
      const usedGameIds = prev.tieBreakers.map((tb) => tb.gameId);
      const chosenGame = pickTieBreakerGame(prev.games, usedGameIds);
      if (!chosenGame) return prev;
      const roundId = createId('tb');
      const round = {
        id: roundId,
        gameId: chosenGame.id,
        groupIds: curSummary.nextTieBreakerGroupIds,
        results: {},
        createdAt: Date.now(),
      };
      return {
        ...prev,
        tieBreakers: [...prev.tieBreakers, round],
        tieBreakerEvent: {
          roundId,
          gameId: chosenGame.id,
          timestamp: Date.now(),
        },
      };
    });
  }

  function handleSetTieBreakerResult(roundId, key, val) {
    if (readOnly) return;
    setHostState((prev) => {
      const nextTieBreakers = prev.tieBreakers.map((tb) => {
        if (tb.id !== roundId) return tb;
        const nextResults = { ...(tb.results || {}) };
        if (val === null) delete nextResults[key];
        else nextResults[key] = val;
        return { ...tb, results: nextResults };
      });
      const nextState = { ...prev, tieBreakers: nextTieBreakers };
      const nextSummary = computeTournamentSummary(nextState);
      if (nextSummary.winnerId && nextSummary.winnerId !== prev.winnerEvent?.winnerId) {
        nextState.winnerEvent = { winnerId: nextSummary.winnerId, timestamp: Date.now() };
      } else if (!nextSummary.winnerId) {
        nextState.winnerEvent = null;
      }
      return nextState;
    });
  }

  // Backup & reset handlers (host only)
  function handleExportJson() {
    if (readOnly) return;
    const data = JSON.stringify(extractSyncState(hostState), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gasilski-vecer-iger-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(STRINGS.settings.exportSuccess, 'success');
  }

  function handleImportJson(text) {
    if (readOnly) return;
    try {
      const parsed = JSON.parse(text);
      const validated = validateSyncState(parsed);
      if (!validated.valid) {
        showToast(STRINGS.settings.importError, 'error');
        return;
      }
      setHostState(validated.state);
      showToast(STRINGS.settings.importSuccess, 'success');
    } catch {
      showToast(STRINGS.settings.importError, 'error');
    }
  }

  function handleResetTournament() {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      groups: [],
      locked: false,
      results: {},
      tieBreakers: [],
      tieBreakerEvent: null,
      winnerEvent: null,
    }));
    setActiveStep('groups');
  }

  function handleResetAll() {
    if (readOnly) return;
    setHostState(createInitialState());
    setActiveStep('members');
  }

  return (
    <div
      className={`app-shell ${readOnly ? 'spectator-mode' : ''}`}
      data-reduced-motion={!animationsEnabled ? 'true' : 'false'}
    >
      <Header
        mode={route.mode}
        snapshotTimeLabel={
          route.mode === 'snapshot' && snapshotView.timestamp
            ? formatTimeSl(snapshotView.timestamp)
            : null
        }
        spectatorStatus={spectator.status}
        onRetrySpectator={spectator.retry}
        onLeaveSpectator={handleLeaveSpectator}
        onOpenJoinDialog={() => setJoinOpen(true)}
        onOpenShareDialog={() => setShareOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        hostSharingActive={hostShare.isActive}
        hostSpectatorCount={hostShare.spectatorCount}
        resumeCode={hostShare.resumeCode}
        onResumeSharing={() => hostShare.startSharing(hostShare.resumeCode)}
        onDismissResume={hostShare.dismissResume}
        reducedMotion={!animationsEnabled}
      />

      {activeState && (
        <nav className="stepper-nav no-print" aria-label="Koraki">
          <div className="stepper-inner" role="tablist">
            {STEP_ORDER.map((step, idx) => {
              const disabled = isStepDisabled(step);
              const active = activeStep === step;
              return (
                <button
                  key={step}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  disabled={disabled}
                  className={`step-tab ${active ? 'step-tab-active' : ''}`}
                  onClick={() => setActiveStep(step)}
                >
                  <span className="step-num">{idx + 1}</span>
                  <span className="step-label">{STRINGS.steps[step]}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <main className="main-content">
        {/* Live spectator waiting / error / full fallback states before first snapshot */}
        {route.mode === 'watch' && !activeState && (
          <section className="panel spectator-status-panel">
            <h2>
              {spectator.status === 'full'
                ? STRINGS.sharing.statusFull
                : spectator.status === 'error' || spectator.status === 'disconnected'
                  ? STRINGS.sharing.statusError
                  : STRINGS.sharing.statusConnecting}
            </h2>
            <p>
              {spectator.status === 'full'
                ? STRINGS.sharing.roomFullMessage
                : spectator.status === 'error' || spectator.status === 'disconnected'
                  ? STRINGS.sharing.connectionFailedHint
                  : STRINGS.sharing.waitingForSnapshot}
            </p>
            <div className="banner-actions">
              {spectator.status !== 'full' && (
                <button type="button" className="btn btn-accent" onClick={spectator.retry}>
                  {STRINGS.sharing.retryButton}
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleLeaveSpectator}
              >
                {STRINGS.header.leaveSpectator}
              </button>
            </div>
          </section>
        )}

        {/* Live spectator disconnection hint when already showing last known state */}
        {route.mode === 'watch' &&
          activeState &&
          (spectator.status === 'error' || spectator.status === 'disconnected') && (
            <div className="notice notice-warning notice-flex">
              <span>{STRINGS.sharing.connectionFailedHint}</span>
              <button type="button" className="btn btn-accent btn-sm" onClick={spectator.retry}>
                {STRINGS.sharing.retryButton}
              </button>
            </div>
          )}

        {/* Invalid URL snapshot state */}
        {route.mode === 'snapshot' && !snapshotView.loading && !snapshotView.valid && (
          <section className="panel spectator-status-panel">
            <h2>{STRINGS.sharing.snapshotInvalidTitle}</h2>
            <p>{STRINGS.sharing.snapshotInvalidBody}</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleLeaveSpectator}
            >
              {STRINGS.header.leaveSpectator}
            </button>
          </section>
        )}

        {/* Main step views */}
        {activeState && summary && (
          <div key={activeStep} className="step-transition">
            {activeStep === 'members' && (
              <MembersStep
                members={activeState.members}
                locked={activeState.locked}
                readOnly={readOnly}
                onAddMember={handleAddMember}
                onEditMember={handleEditMember}
                onRemoveMember={handleRemoveMember}
                onSortMembers={handleSortMembers}
                onNext={() => setActiveStep('games')}
              />
            )}

            {activeStep === 'games' && (
              <GamesStep
                games={activeState.games}
                locked={activeState.locked}
                readOnly={readOnly}
                onAddGame={handleAddGame}
                onRemoveGame={handleRemoveGame}
                onNext={() => setActiveStep('groups')}
              />
            )}

            {activeStep === 'groups' && (
              <GroupsStep
                members={activeState.members}
                groups={activeState.groups}
                groupSize={activeState.groupSize}
                leftoverMode={activeState.leftoverMode}
                locked={activeState.locked}
                gamesCount={activeState.games.length}
                readOnly={readOnly}
                onChangeGroupSize={(val) => setHostState((p) => ({ ...p, groupSize: val }))}
                onChangeLeftoverMode={(mode) =>
                  setHostState((p) => ({ ...p, leftoverMode: mode }))
                }
                onGenerateGroups={handleGenerateGroups}
                onRenameGroup={handleRenameGroup}
                onMoveMember={handleMoveMember}
                onLockGroups={handleLockGroups}
                onUnlockGroups={handleUnlockGroups}
                onGoToTournament={() => setActiveStep('tournament')}
              />
            )}

            {activeStep === 'tournament' && (
              <TournamentStep
                groups={activeState.groups}
                games={activeState.games}
                results={activeState.results}
                locked={activeState.locked}
                readOnly={readOnly}
                summary={summary}
                onSetMatchResult={handleSetMatchResult}
                onGoToResults={() => setActiveStep('results')}
                reducedMotion={!animationsEnabled}
              />
            )}

            {activeStep === 'results' && (
              <ResultsStep
                groups={activeState.groups}
                members={activeState.members}
                games={activeState.games}
                tieBreakers={activeState.tieBreakers}
                summary={summary}
                readOnly={readOnly}
                onStartTieBreaker={handleStartTieBreaker}
                onSetTieBreakerResult={handleSetTieBreakerResult}
                onOpenCelebration={() => {}}
                reducedMotion={!animationsEnabled}
              />
            )}
          </div>
        )}
      </main>

      {!readOnly && (
        <>
          <ShareDialog
            open={shareOpen}
            onClose={() => setShareOpen(false)}
            hostState={hostState}
            hostShare={hostShare}
            onToast={showToast}
          />
          <JoinSpectatorDialog
            open={joinOpen}
            onClose={() => setJoinOpen(false)}
            onJoin={handleJoinSpectator}
          />
          <SettingsDialog
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            scoring={hostState.scoring}
            onUpdateScoring={(scoring) => setHostState((p) => ({ ...p, scoring }))}
            animationsEnabled={animationsEnabled}
            osReducedMotion={false}
            onToggleAnimations={() => setAnimationsEnabled((v) => !v)}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onResetTournament={handleResetTournament}
            onResetAll={handleResetAll}
          />
        </>
      )}

      <Toast message={toast?.message} tone={toast?.tone} />
    </div>
  );
}
