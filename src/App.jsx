import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { extractSyncState, validateSyncState } from './logic/sharing.js';
import { Header } from './components/Header.jsx';
import { MembersStep } from './components/MembersStep.jsx';
import { GamesStep } from './components/GamesStep.jsx';
import { GroupsStep } from './components/GroupsStep.jsx';
import { TournamentStep } from './components/TournamentStep.jsx';
import { ResultsStep } from './components/ResultsStep.jsx';
import { SettingsDialog } from './components/SettingsDialog.jsx';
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

export function App() {
  const [hostState, setHostState] = useState(loadHostState);
  const [activeStep, setActiveStep] = useState('members');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [animationsEnabled, setAnimationsEnabled] = useState(loadAnimPreference);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist host state to localStorage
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

  const activeState = hostState;
  const readOnly = false;

  const summary = useMemo(() => computeTournamentSummary(activeState), [activeState]);

  const canAccessGroups = activeState.members.length >= 2;
  const canAccessTournament = activeState.locked && activeState.games.length >= 1;
  const canAccessResults = activeState.locked && activeState.groups.length >= 2;

  function isStepDisabled(step) {
    if (step === 'groups') return !canAccessGroups;
    if (step === 'tournament') return !canAccessTournament;
    if (step === 'results') return !canAccessResults;
    return false;
  }

  // Members handlers
  function handleAddMember(name) {
    setHostState((prev) => ({
      ...prev,
      members: [...prev.members, { id: createId('m'), name }],
    }));
  }

  function handleEditMember(memberId, name) {
    setHostState((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === memberId ? { ...m, name } : m)),
    }));
  }

  function handleRemoveMember(memberId) {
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
    setHostState((prev) => ({
      ...prev,
      members: sortByNameSl(prev.members),
    }));
  }

  // Games handlers
  function handleAddGame(name) {
    setHostState((prev) => ({
      ...prev,
      games: [...prev.games, { id: createId('g'), name }],
    }));
  }

  function handleRemoveGame(gameId) {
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

  // Groups handlers
  function handleGenerateGroups() {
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
    setHostState((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => (g.id === groupId ? { ...g, name } : g)),
    }));
  }

  function handleMoveMember(memberId, targetGroupId) {
    setHostState((prev) => ({
      ...prev,
      groups: moveMemberToGroup(prev.groups, memberId, targetGroupId),
    }));
  }

  function handleLockGroups() {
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
    setHostState((prev) => ({
      ...prev,
      locked: false,
    }));
  }

  // Tournament & tie-breaker handlers
  function handleSetMatchResult(gameId, key, val) {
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
        // Changing regular results invalidates existing tie-breakers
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

  // Backup & reset handlers
  function handleExportJson() {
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
    setHostState(createInitialState());
    setActiveStep('members');
  }

  return (
    <div className="app-shell" data-reduced-motion={!animationsEnabled ? 'true' : 'false'}>
      <Header
        mode="host"
        onOpenShareDialog={() => {}}
        onOpenJoinDialog={() => {}}
        onOpenSettings={() => setSettingsOpen(true)}
        hostSharingActive={false}
        hostSpectatorCount={0}
        reducedMotion={!animationsEnabled}
      />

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

      <main className="main-content">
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
              onChangeLeftoverMode={(mode) => setHostState((p) => ({ ...p, leftoverMode: mode }))}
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
      </main>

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

      <Toast message={toast?.message} tone={toast?.tone} />
    </div>
  );
}
