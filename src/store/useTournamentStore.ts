import { create } from 'zustand';
import {
  SPORT_PRESETS,
  TEAM_COLOR_PALETTE,
  buildTournamentStructure,
  evaluateMatch,
  evaluateSet,
  normalizeMatchRules,
  recomputeTournament,
  resetStaleDownstreamMatches,
  selectNextStartableBatch,
  type Field,
  type Match,
  type MatchStatus,
  type Phase,
  type PhaseType,
  type SetScore,
  type SportPresetId,
  type Team,
  type TieBreakerCriterion,
  type TiebreakScore,
  type Tournament,
} from '../engine';
import {
  createDemoTournament,
  createFinishedVolleyball16Example,
  createNewTournament,
  deleteTournamentFromStorage,
  generateId,
  loadAllTournaments,
  loadLanguage,
  loadLastExports,
  loadTheme,
  parseImportedTournamentJson,
  saveLanguage,
  saveLastExport,
  saveTheme,
  saveTournament,
} from './storage';
import { tabSync } from './tabSync';

export interface UndoSnapshot {
  tournamentId: string;
  kind: 'finish' | 'forfeit' | 'batch-finish';
  label: string;
  count: number;
  previousMatches: Match[];
  createdAt: number;
}

interface TournamentStoreState {
  tournaments: Record<string, Tournament>;
  theme: 'light' | 'dark';
  language: 'en' | 'de';
  lastExportedById: Record<string, string>;
  undoSnapshot: UndoSnapshot | null;
  storageError: string | null;

  // Theme, Language, Backup & Undo
  setTheme: (theme: 'light' | 'dark') => void;
  toggleTheme: () => void;
  setLanguage: (language: 'en' | 'de') => void;
  toggleLanguage: () => void;
  recordExportBackup: (tournamentId: string, isoTimestamp?: string) => void;
  undoLastAction: () => void;
  dismissUndo: () => void;
  clearStorageError: () => void;

  // Tournament CRUD
  createTournament: (params: {
    name: string;
    sportPresetId: SportPresetId;
    timespan?: { start: string; end: string };
    teamNames?: string[];
    fieldCount?: number;
  }) => Tournament;
  loadDemoTournament: () => Tournament;
  loadFinishedVolleyball16Example: () => Tournament;
  duplicateTournament: (id: string) => Tournament | null;
  deleteTournament: (id: string) => void;
  importTournamentJson: (rawJson: string) => { tournament?: Tournament; error?: string };

  // General & Scheduling Config
  updateTournamentMeta: (
    id: string,
    patch: Partial<
      Pick<
        Tournament,
        'name' | 'timespan' | 'scheduleConfig' | 'maxParallelMatches' | 'tieBreakers' | 'sportPresetId'
      >
    >
  ) => void;
  applySportPreset: (id: string, presetId: SportPresetId) => void;

  // Teams
  addTeam: (id: string, team: Omit<Team, 'id' | 'color'> & { color?: string }) => void;
  addTeamsBulk: (id: string, names: string[]) => void;
  updateTeam: (id: string, teamId: string, patch: Partial<Omit<Team, 'id'>>) => void;
  removeTeam: (id: string, teamId: string) => void;

  // Fields
  addField: (id: string, name?: string) => void;
  updateField: (id: string, fieldId: string, name: string) => void;
  removeField: (id: string, fieldId: string) => void;

  // Phases & Seeding
  addPhase: (
    id: string,
    params: {
      name: string;
      type: PhaseType;
      sourcePhaseId: string | null;
      sourceRole?: 'advancing' | 'eliminated' | 'all';
    }
  ) => void;
  updatePhase: (id: string, phaseId: string, patch: Partial<Phase>, rebuild?: boolean) => void;
  removePhase: (id: string, phaseId: string) => void;
  reorderPhases: (id: string, fromIndex: number, toIndex: number) => void;
  randomizePhaseDraw: (id: string, phaseId: string) => void;
  swapPoolGroupSlots: (
    id: string,
    phaseId: string,
    fromGroupId: string,
    fromSlotIdx: number,
    toGroupId: string,
    toSlotIdx: number
  ) => void;
  swapBracketSlots: (id: string, phaseId: string, fromIdx: number, toIdx: number) => void;
  setManualTieBreakOrder: (
    id: string,
    phaseId: string,
    key: string,
    orderedTeamIds: string[]
  ) => void;
  setTieBreakers: (id: string, tieBreakers: TieBreakerCriterion[]) => void;

  // Live Match Operations
  startMatch: (id: string, matchId: string, fieldId: string | null) => void;
  startNextBatch: (id: string, options?: { timedPoolOnly?: boolean }) => number;
  stopMatchToUpcoming: (id: string, matchId: string) => void;
  updateMatchSets: (id: string, matchId: string, sets: SetScore[]) => void;
  incrementSetScore: (
    id: string,
    matchId: string,
    setIndex: number,
    side: 'home' | 'away',
    delta: number
  ) => void;
  setMatchTiebreak: (id: string, matchId: string, tiebreak: TiebreakScore | null) => void;
  finishMatch: (id: string, matchId: string) => { ok: boolean; error?: string };
  finishReadyMatches: (id: string) => number;
  markMatchForfeit: (id: string, matchId: string, winner: 'home' | 'away') => void;
  saveEditedMatch: (
    id: string,
    matchId: string,
    patch: {
      sets: SetScore[];
      tiebreak?: TiebreakScore | null;
      status: MatchStatus;
      forfeitWinner?: 'home' | 'away' | null;
      resetStaleDownstream?: boolean;
    }
  ) => { ok: boolean; error?: string };

  // Timer Controls
  toggleMatchTimer: (id: string, matchId: string) => void;
  toggleAllRunningTimers: (id: string, action: 'pause' | 'resume') => void;
  resetMatchTimer: (id: string, matchId: string) => void;

  // Queue & Slot Overrides
  moveMatchInQueue: (id: string, matchId: string, direction: 'up' | 'down') => void;
  setMatchField: (id: string, matchId: string, fieldId: string | null) => void;
  setMatchScheduledTime: (id: string, matchId: string, isoTime: string | null) => void;
  setMatchManualOverride: (
    id: string,
    matchId: string,
    side: 'home' | 'away',
    teamId: string | null
  ) => void;

  // Sync receiver
  applySyncedTournament: (tournament: Tournament) => void;
  applySyncedDeletion: (tournamentId: string) => void;
}

function hydrateInitialTournaments(): Record<string, Tournament> {
  const list = loadAllTournaments();
  const map: Record<string, Tournament> = {};
  for (const t of list) {
    map[t.id] = recomputeTournament(t);
  }
  return map;
}

function commitTournament(
  set: (fn: (state: TournamentStoreState) => Partial<TournamentStoreState>) => void,
  updated: Tournament
): Tournament {
  const recomputed: Tournament = {
    ...recomputeTournament(updated),
    updatedAt: new Date().toISOString(),
  };
  const saveRes = saveTournament(recomputed);
  tabSync.publish({ type: 'tournament-updated', tournament: recomputed });
  set((state) => ({
    tournaments: {
      ...state.tournaments,
      [recomputed.id]: recomputed,
    },
    storageError: saveRes.ok ? null : (saveRes.error ?? 'Storage quota exceeded'),
  }));
  return recomputed;
}

export const useTournamentStore = create<TournamentStoreState>((set, get) => ({
  tournaments: hydrateInitialTournaments(),
  theme: loadTheme(),
  language: loadLanguage(),
  lastExportedById: loadLastExports(),
  undoSnapshot: null,
  storageError: null,

  setTheme: (theme) => {
    saveTheme(theme);
    tabSync.publish({ type: 'theme-updated', theme });
    set({ theme });
  },

  toggleTheme: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark';
    get().setTheme(next);
  },

  setLanguage: (language) => {
    saveLanguage(language);
    tabSync.publish({ type: 'language-updated', language });
    set({ language });
  },

  toggleLanguage: () => {
    const next = get().language === 'de' ? 'en' : 'de';
    get().setLanguage(next);
  },

  recordExportBackup: (tournamentId, isoTimestamp) => {
    const ts = isoTimestamp ?? new Date().toISOString();
    const updatedMap = saveLastExport(tournamentId, ts);
    set({ lastExportedById: updatedMap });
  },

  undoLastAction: () => {
    const snap = get().undoSnapshot;
    if (!snap) return;
    const t = get().tournaments[snap.tournamentId];
    if (!t) {
      set({ undoSnapshot: null });
      return;
    }
    const prevById = new Map(snap.previousMatches.map((m) => [m.id, m]));
    const matches = t.matches.map((m) => prevById.get(m.id) ?? m);
    set({ undoSnapshot: null });
    commitTournament(set, { ...t, matches });
  },

  dismissUndo: () => set({ undoSnapshot: null }),
  clearStorageError: () => set({ storageError: null }),

  createTournament: (params) => {
    const t = createNewTournament(params);
    return commitTournament(set, t);
  },

  loadDemoTournament: () => {
    const t = createDemoTournament();
    return commitTournament(set, t);
  },

  loadFinishedVolleyball16Example: () => {
    const t = createFinishedVolleyball16Example();
    // Ensure a unique ID if loaded multiple times
    const existing = get().tournaments[t.id];
    const finalTour = existing ? { ...t, id: generateId('tour') } : t;
    return commitTournament(set, finalTour);
  },

  duplicateTournament: (id) => {
    const src = get().tournaments[id];
    if (!src) return null;
    const now = new Date().toISOString();
    const copy: Tournament = {
      ...JSON.parse(JSON.stringify(src)),
      id: generateId('tour'),
      name: `${src.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    return commitTournament(set, copy);
  },

  deleteTournament: (id) => {
    deleteTournamentFromStorage(id);
    tabSync.publish({ type: 'tournament-deleted', tournamentId: id });
    set((state) => {
      const next = { ...state.tournaments };
      delete next[id];
      return { tournaments: next };
    });
  },

  importTournamentJson: (rawJson) => {
    const existingIds = new Set(Object.keys(get().tournaments));
    const parsed = parseImportedTournamentJson(rawJson, existingIds);
    if (parsed.error || !parsed.tournament) {
      return { error: parsed.error ?? 'Import failed.' };
    }
    const saved = commitTournament(set, parsed.tournament);
    return { tournament: saved };
  },

  updateTournamentMeta: (id, patch) => {
    const t = get().tournaments[id];
    if (!t) return;
    commitTournament(set, { ...t, ...patch });
  },

  applySportPreset: (id, presetId) => {
    const t = get().tournaments[id];
    if (!t) return;
    const preset = SPORT_PRESETS[presetId];
    if (!preset) return;
    const updatedPhases = t.phases.map((p) => {
      const baseRules = p.type === 'pool' ? preset.poolRules : preset.knockoutRules;
      return {
        ...p,
        rules: normalizeMatchRules(p.type, {
          ...baseRules,
          forfeitScore: { ...baseRules.forfeitScore },
        }),
      };
    });
    commitTournament(set, {
      ...t,
      sportPresetId: presetId,
      tieBreakers: [...preset.tieBreakers],
      scheduleConfig: { ...preset.scheduleConfig },
      phases: updatedPhases,
    });
  },

  addTeam: (id, team) => {
    const t = get().tournaments[id];
    if (!t) return;
    const newTeam: Team = {
      id: generateId('tm'),
      name: team.name.trim() || `Team ${t.teams.length + 1}`,
      shortTag: team.shortTag?.trim() || undefined,
      color: team.color || TEAM_COLOR_PALETTE[t.teams.length % TEAM_COLOR_PALETTE.length],
      players: team.players ?? [],
    };
    const rebuilt = buildTournamentStructure({ ...t, teams: [...t.teams, newTeam] });
    commitTournament(set, rebuilt);
  },

  addTeamsBulk: (id, names) => {
    const t = get().tournaments[id];
    if (!t) return;
    const clean = names.map((n) => n.trim()).filter(Boolean);
    if (clean.length === 0) return;
    const added: Team[] = clean.map((name, i) => ({
      id: generateId('tm'),
      name,
      shortTag: name
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 3),
      color: TEAM_COLOR_PALETTE[(t.teams.length + i) % TEAM_COLOR_PALETTE.length],
      players: [],
    }));
    const rebuilt = buildTournamentStructure({ ...t, teams: [...t.teams, ...added] });
    commitTournament(set, rebuilt);
  },

  updateTeam: (id, teamId, patch) => {
    const t = get().tournaments[id];
    if (!t) return;
    const teams = t.teams.map((tm) => (tm.id === teamId ? { ...tm, ...patch } : tm));
    commitTournament(set, { ...t, teams });
  },

  removeTeam: (id, teamId) => {
    const t = get().tournaments[id];
    if (!t) return;
    const teams = t.teams.filter((tm) => tm.id !== teamId);
    const rebuilt = buildTournamentStructure({ ...t, teams });
    commitTournament(set, rebuilt);
  },

  addField: (id, name) => {
    const t = get().tournaments[id];
    if (!t) return;
    const newField: Field = {
      id: generateId('fld'),
      name: name?.trim() || `Field ${t.fields.length + 1}`,
    };
    const fields = [...t.fields, newField];
    const maxParallelMatches =
      t.maxParallelMatches === t.fields.length ? fields.length : t.maxParallelMatches;
    commitTournament(set, { ...t, fields, maxParallelMatches });
  },

  updateField: (id, fieldId, name) => {
    const t = get().tournaments[id];
    if (!t) return;
    const fields = t.fields.map((f) => (f.id === fieldId ? { ...f, name } : f));
    commitTournament(set, { ...t, fields });
  },

  removeField: (id, fieldId) => {
    const t = get().tournaments[id];
    if (!t || t.fields.length <= 1) return;
    const fields = t.fields.filter((f) => f.id !== fieldId);
    const matches = t.matches.map((m) => (m.fieldId === fieldId ? { ...m, fieldId: null } : m));
    commitTournament(set, {
      ...t,
      fields,
      matches,
      maxParallelMatches: Math.min(t.maxParallelMatches, fields.length),
    });
  },

  addPhase: (id, params) => {
    const t = get().tournaments[id];
    if (!t) return;
    const preset = SPORT_PRESETS[t.sportPresetId] ?? SPORT_PRESETS.custom;
    const baseRules = params.type === 'pool' ? preset.poolRules : preset.knockoutRules;
    const newPhase: Phase = {
      id: generateId('ph'),
      name: params.name.trim() || `Phase ${t.phases.length + 1}`,
      type: params.type,
      order: t.phases.length,
      sourcePhaseId: params.sourcePhaseId,
      sourceRole: params.sourceRole ?? (params.sourcePhaseId ? 'advancing' : 'all'),
      seedingMode: params.sourcePhaseId ? 'cross-seed' : 'seeded',
      rules: normalizeMatchRules(params.type, {
        ...baseRules,
        forfeitScore: { ...baseRules.forfeitScore },
      }),
      poolConfig:
        params.type === 'pool'
          ? {
              groupCount: 2,
              maxTeamsPerGroup: null,
              doubleRoundRobin: false,
              advancePerGroup: 2,
              advanceBestNextCount: 0,
            }
          : undefined,
      knockoutConfig:
        params.type !== 'pool'
          ? {
              placementMode: params.type === 'single-out' ? 'third-place' : 'none',
              doubleOutFinalMode: 'bracket-reset',
            }
          : undefined,
      groups: [],
      bracketSlots: [],
      manualTieBreakOrder: {},
    };
    const rebuilt = buildTournamentStructure({ ...t, phases: [...t.phases, newPhase] });
    commitTournament(set, rebuilt);
  },

  updatePhase: (id, phaseId, patch, rebuild = true) => {
    const t = get().tournaments[id];
    if (!t) return;
    const phases = t.phases.map((p) => {
      if (p.id !== phaseId) return p;
      const mergedType = patch.type ?? p.type;
      const mergedRules = normalizeMatchRules(mergedType, patch.rules ?? p.rules);
      return {
        ...p,
        ...patch,
        type: mergedType,
        rules: mergedRules,
        poolConfig:
          mergedType === 'pool'
            ? (patch.poolConfig ??
              p.poolConfig ?? {
                groupCount: 2,
                maxTeamsPerGroup: null,
                doubleRoundRobin: false,
                advancePerGroup: 2,
                advanceBestNextCount: 0,
              })
            : undefined,
        knockoutConfig:
          mergedType !== 'pool'
            ? (patch.knockoutConfig ??
              p.knockoutConfig ?? {
                placementMode: 'none',
                doubleOutFinalMode: 'bracket-reset',
              })
            : undefined,
      };
    });

    const next = rebuild ? buildTournamentStructure({ ...t, phases }) : { ...t, phases };
    commitTournament(set, next);
  },

  removePhase: (id, phaseId) => {
    const t = get().tournaments[id];
    if (!t || t.phases.length <= 1) return;
    const remaining = t.phases
      .filter((p) => p.id !== phaseId)
      .map((p, idx) => ({
        ...p,
        order: idx,
        sourcePhaseId: p.sourcePhaseId === phaseId ? null : p.sourcePhaseId,
      }));
    const rebuilt = buildTournamentStructure({ ...t, phases: remaining });
    commitTournament(set, rebuilt);
  },

  reorderPhases: (id, fromIndex, toIndex) => {
    const t = get().tournaments[id];
    if (!t) return;
    const ordered = [...t.phases].sort((a, b) => a.order - b.order);
    if (toIndex < 0 || toIndex >= ordered.length) return;
    const [moved] = ordered.splice(fromIndex, 1);
    ordered.splice(toIndex, 0, moved);
    const reindexed = ordered.map((p, idx) => ({ ...p, order: idx }));
    const rebuilt = buildTournamentStructure({ ...t, phases: reindexed });
    commitTournament(set, rebuilt);
  },

  randomizePhaseDraw: (id, phaseId) => {
    const t = get().tournaments[id];
    if (!t) return;
    // Temporarily force random seeding mode for this phase, rebuild, then keep 'manual' so it won't re-shuffle on every edit!
    const phases = t.phases.map((p) =>
      p.id === phaseId ? { ...p, seedingMode: 'random' as const } : p
    );
    const shuffled = buildTournamentStructure({ ...t, phases });
    const lockedPhases = shuffled.phases.map((p) =>
      p.id === phaseId ? { ...p, seedingMode: 'manual' as const } : p
    );
    commitTournament(set, { ...shuffled, phases: lockedPhases });
  },

  swapPoolGroupSlots: (id, phaseId, fromGroupId, fromSlotIdx, toGroupId, toSlotIdx) => {
    const t = get().tournaments[id];
    if (!t) return;
    const phases = t.phases.map((p) => {
      if (p.id !== phaseId || p.type !== 'pool') return p;
      const groups = p.groups.map((g) => ({ ...g, slots: [...g.slots] }));
      const gFrom = groups.find((g) => g.id === fromGroupId);
      const gTo = groups.find((g) => g.id === toGroupId);
      if (!gFrom || !gTo) return p;
      const slotA = gFrom.slots[fromSlotIdx];
      const slotB = gTo.slots[toSlotIdx];
      if (!slotA || !slotB) return p;
      gFrom.slots[fromSlotIdx] = slotB;
      gTo.slots[toSlotIdx] = slotA;
      return { ...p, seedingMode: 'manual' as const, groups };
    });
    const rebuilt = buildTournamentStructure(
      { ...t, phases },
      { preserveManualPhaseIds: new Set([phaseId]) }
    );
    commitTournament(set, rebuilt);
  },

  swapBracketSlots: (id, phaseId, fromIdx, toIdx) => {
    const t = get().tournaments[id];
    if (!t) return;
    const phases = t.phases.map((p) => {
      if (p.id !== phaseId || p.type === 'pool') return p;
      const slots = [...p.bracketSlots];
      if (!slots[fromIdx] || !slots[toIdx]) return p;
      [slots[fromIdx], slots[toIdx]] = [slots[toIdx], slots[fromIdx]];
      return { ...p, seedingMode: 'manual' as const, bracketSlots: slots };
    });
    const rebuilt = buildTournamentStructure(
      { ...t, phases },
      { preserveManualPhaseIds: new Set([phaseId]) }
    );
    commitTournament(set, rebuilt);
  },

  setManualTieBreakOrder: (id, phaseId, key, orderedTeamIds) => {
    const t = get().tournaments[id];
    if (!t) return;
    const phases = t.phases.map((p) =>
      p.id === phaseId
        ? {
            ...p,
            manualTieBreakOrder: {
              ...p.manualTieBreakOrder,
              [key]: orderedTeamIds,
            },
          }
        : p
    );
    commitTournament(set, { ...t, phases });
  },

  setTieBreakers: (id, tieBreakers) => {
    const t = get().tournaments[id];
    if (!t) return;
    commitTournament(set, { ...t, tieBreakers });
  },

  startMatch: (id, matchId, fieldId) => {
    const t = get().tournaments[id];
    if (!t) return;
    const matches = t.matches.map((m) => {
      if (m.id !== matchId) return m;
      const sets = m.sets.length > 0 ? m.sets : [{ home: 0, away: 0 }];
      return {
        ...m,
        status: 'running' as const,
        fieldId: fieldId ?? m.fieldId ?? t.fields[0]?.id ?? null,
        sets,
        timer: {
          elapsedSeconds: m.timer.elapsedSeconds,
          startedAt: m.timer.startedAt ?? Date.now(),
        },
      };
    });
    commitTournament(set, { ...t, matches });
  },

  startNextBatch: (id, options) => {
    const t = get().tournaments[id];
    if (!t) return 0;
    const batch = selectNextStartableBatch(t, options);
    if (batch.length === 0) return 0;

    const assignmentMap = new Map(batch.map((b) => [b.matchId, b.fieldId]));
    const sharedNow = Date.now();

    const matches = t.matches.map((m) => {
      if (!assignmentMap.has(m.id)) return m;
      const sets = m.sets.length > 0 ? m.sets : [{ home: 0, away: 0 }];
      return {
        ...m,
        status: 'running' as const,
        fieldId: assignmentMap.get(m.id) ?? m.fieldId ?? t.fields[0]?.id ?? null,
        sets,
        timer: {
          elapsedSeconds: m.timer.elapsedSeconds,
          startedAt: sharedNow,
        },
      };
    });

    commitTournament(set, { ...t, matches });
    return batch.length;
  },

  stopMatchToUpcoming: (id, matchId) => {
    const t = get().tournaments[id];
    if (!t) return;
    const matches = t.matches.map((m) => {
      if (m.id !== matchId) return m;
      const extra = m.timer.startedAt ? Math.floor((Date.now() - m.timer.startedAt) / 1000) : 0;
      return {
        ...m,
        status: 'upcoming' as const,
        timer: { elapsedSeconds: m.timer.elapsedSeconds + extra, startedAt: null },
      };
    });
    commitTournament(set, { ...t, matches });
  },

  updateMatchSets: (id, matchId, sets) => {
    const t = get().tournaments[id];
    if (!t) return;
    const phaseMap = new Map(t.phases.map((p) => [p.id, p]));
    const sanitized = sets.map((s) => ({
      home: Math.max(0, Math.floor(Number(s.home) || 0)),
      away: Math.max(0, Math.floor(Number(s.away) || 0)),
    }));
    const matches = t.matches.map((m) => {
      if (m.id !== matchId) return m;
      const nextSets = [...sanitized];
      const phase = phaseMap.get(m.phaseId);
      // Auto-add next set on direct numeric input too (skip if user intentionally removed a set)
      if (
        nextSets.length >= m.sets.length &&
        phase &&
        phase.rules.bestOfSets > 1 &&
        nextSets.length > 0 &&
        nextSets.length < phase.rules.bestOfSets
      ) {
        const rules = normalizeMatchRules(phase.type, phase.rules);
        const lastIdx = nextSets.length - 1;
        const setRes = evaluateSet(nextSets[lastIdx], rules, rules.mode === 'time');
        if (setRes.complete && setRes.winner && setRes.winner !== 'tie') {
          const evalMatch = evaluateMatch({ ...m, sets: nextSets }, phase.type, rules);
          if (!evalMatch.isComplete) {
            nextSets.push({ home: 0, away: 0 });
          }
        }
      }
      return { ...m, sets: nextSets };
    });
    commitTournament(set, { ...t, matches });
  },

  incrementSetScore: (id, matchId, setIndex, side, delta) => {
    const t = get().tournaments[id];
    if (!t) return;
    const phaseMap = new Map(t.phases.map((p) => [p.id, p]));
    const matches = t.matches.map((m) => {
      if (m.id !== matchId) return m;
      const sets = [...m.sets];
      while (sets.length <= setIndex) {
        sets.push({ home: 0, away: 0 });
      }
      const cur = sets[setIndex];
      sets[setIndex] = {
        ...cur,
        [side]: Math.max(0, cur[side] + delta),
      };

      // Auto-add the next set when incrementing completes the current set in a multi-set match
      const phase = phaseMap.get(m.phaseId);
      if (
        delta > 0 &&
        phase &&
        phase.rules.bestOfSets > 1 &&
        setIndex === sets.length - 1 &&
        sets.length < phase.rules.bestOfSets
      ) {
        const rules = normalizeMatchRules(phase.type, phase.rules);
        const setRes = evaluateSet(sets[setIndex], rules, rules.mode === 'time');
        if (setRes.complete && setRes.winner && setRes.winner !== 'tie') {
          const evalMatch = evaluateMatch({ ...m, sets }, phase.type, rules);
          if (!evalMatch.isComplete) {
            sets.push({ home: 0, away: 0 });
          }
        }
      }

      return { ...m, sets };
    });
    commitTournament(set, { ...t, matches });
  },

  setMatchTiebreak: (id, matchId, tiebreak) => {
    const t = get().tournaments[id];
    if (!t) return;
    const matches = t.matches.map((m) => (m.id === matchId ? { ...m, tiebreak } : m));
    commitTournament(set, { ...t, matches });
  },

  finishMatch: (id, matchId) => {
    const t = get().tournaments[id];
    if (!t) return { ok: false, error: 'Tournament not found.' };
    const match = t.matches.find((m) => m.id === matchId);
    if (!match) return { ok: false, error: 'Match not found.' };
    const phase = t.phases.find((p) => p.id === match.phaseId);
    if (!phase) return { ok: false, error: 'Phase not found.' };

    const evalRes = evaluateMatch(match, phase.type, phase.rules);
    if (!evalRes.isComplete) {
      return { ok: false, error: evalRes.validationError ?? 'Match score is not complete yet.' };
    }

    const extra = match.timer.startedAt
      ? Math.floor((Date.now() - match.timer.startedAt) / 1000)
      : 0;
    const previousSnapshot: Match = JSON.parse(JSON.stringify(match));
    const matches = t.matches.map((m) =>
      m.id === matchId
        ? {
            ...m,
            status: 'finished' as const,
            timer: { elapsedSeconds: m.timer.elapsedSeconds + extra, startedAt: null },
          }
        : m
    );
    commitTournament(set, { ...t, matches });
    set({
      undoSnapshot: {
        tournamentId: id,
        kind: 'finish',
        label: match.label,
        count: 1,
        previousMatches: [previousSnapshot],
        createdAt: Date.now(),
      },
    });
    return { ok: true };
  },

  finishReadyMatches: (id) => {
    const t = get().tournaments[id];
    if (!t) return 0;
    const phaseMap = new Map(t.phases.map((p) => [p.id, p]));
    const sharedNow = Date.now();
    const previousMatches: Match[] = [];

    const matches = t.matches.map((m) => {
      if (m.status !== 'running') return m;
      const phase = phaseMap.get(m.phaseId);
      if (!phase) return m;
      const evalRes = evaluateMatch(m, phase.type, phase.rules);
      if (!evalRes.isComplete) return m;
      previousMatches.push(JSON.parse(JSON.stringify(m)));
      const extra = m.timer.startedAt
        ? Math.floor((sharedNow - m.timer.startedAt) / 1000)
        : 0;
      return {
        ...m,
        status: 'finished' as const,
        timer: { elapsedSeconds: m.timer.elapsedSeconds + extra, startedAt: null },
      };
    });

    if (previousMatches.length > 0) {
      commitTournament(set, { ...t, matches });
      set({
        undoSnapshot: {
          tournamentId: id,
          kind: 'batch-finish',
          label: previousMatches.map((m) => m.label).join(', '),
          count: previousMatches.length,
          previousMatches,
          createdAt: Date.now(),
        },
      });
    }
    return previousMatches.length;
  },

  markMatchForfeit: (id, matchId, winner) => {
    const t = get().tournaments[id];
    if (!t) return;
    const target = t.matches.find((m) => m.id === matchId);
    const previousSnapshot: Match | null = target ? JSON.parse(JSON.stringify(target)) : null;
    const matches = t.matches.map((m) =>
      m.id === matchId
        ? {
            ...m,
            status: 'forfeit' as const,
            forfeitWinner: winner,
            timer: { elapsedSeconds: m.timer.elapsedSeconds, startedAt: null },
          }
        : m
    );
    commitTournament(set, { ...t, matches });
    if (previousSnapshot) {
      set({
        undoSnapshot: {
          tournamentId: id,
          kind: 'forfeit',
          label: previousSnapshot.label,
          count: 1,
          previousMatches: [previousSnapshot],
          createdAt: Date.now(),
        },
      });
    }
  },

  saveEditedMatch: (id, matchId, patch) => {
    const t = get().tournaments[id];
    if (!t) return { ok: false, error: 'Tournament not found.' };
    const match = t.matches.find((m) => m.id === matchId);
    const phase = match ? t.phases.find((p) => p.id === match.phaseId) : undefined;
    if (!match || !phase) return { ok: false, error: 'Match or phase not found.' };

    const candidate: Match = {
      ...match,
      sets: patch.sets,
      tiebreak: patch.tiebreak ?? null,
      status: patch.status,
      forfeitWinner: patch.forfeitWinner ?? null,
    };

    if (patch.status === 'finished') {
      const evalRes = evaluateMatch(candidate, phase.type, phase.rules);
      if (!evalRes.isComplete) {
        return { ok: false, error: evalRes.validationError ?? 'Invalid match score.' };
      }
    }

    const matches = t.matches.map((m) => (m.id === matchId ? candidate : m));
    const recomputed = recomputeTournament({ ...t, matches });
    const finalTour =
      patch.resetStaleDownstream !== false
        ? resetStaleDownstreamMatches(t, recomputed, matchId)
        : recomputed;
    commitTournament(set, finalTour);
    return { ok: true };
  },

  toggleMatchTimer: (id, matchId) => {
    const t = get().tournaments[id];
    if (!t) return;
    const matches = t.matches.map((m) => {
      if (m.id !== matchId) return m;
      if (m.timer.startedAt !== null) {
        const extra = Math.floor((Date.now() - m.timer.startedAt) / 1000);
        return {
          ...m,
          timer: { elapsedSeconds: m.timer.elapsedSeconds + extra, startedAt: null },
        };
      }
      return {
        ...m,
        timer: { elapsedSeconds: m.timer.elapsedSeconds, startedAt: Date.now() },
      };
    });
    commitTournament(set, { ...t, matches });
  },

  toggleAllRunningTimers: (id, action) => {
    const t = get().tournaments[id];
    if (!t) return;
    const sharedNow = Date.now();
    const matches = t.matches.map((m) => {
      if (m.status !== 'running') return m;
      if (action === 'pause' && m.timer.startedAt !== null) {
        const extra = Math.floor((sharedNow - m.timer.startedAt) / 1000);
        return {
          ...m,
          timer: { elapsedSeconds: m.timer.elapsedSeconds + extra, startedAt: null },
        };
      }
      if (action === 'resume' && m.timer.startedAt === null) {
        return {
          ...m,
          timer: { elapsedSeconds: m.timer.elapsedSeconds, startedAt: sharedNow },
        };
      }
      return m;
    });
    commitTournament(set, { ...t, matches });
  },

  resetMatchTimer: (id, matchId) => {
    const t = get().tournaments[id];
    if (!t) return;
    const matches = t.matches.map((m) =>
      m.id === matchId ? { ...m, timer: { elapsedSeconds: 0, startedAt: null } } : m
    );
    commitTournament(set, { ...t, matches });
  },

  moveMatchInQueue: (id, matchId, direction) => {
    const t = get().tournaments[id];
    if (!t) return;
    const order = [...t.matchQueueOrder];
    const idx = order.indexOf(matchId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= order.length) return;
    [order[idx], order[targetIdx]] = [order[targetIdx], order[idx]];
    commitTournament(set, { ...t, matchQueueOrder: order });
  },

  setMatchField: (id, matchId, fieldId) => {
    const t = get().tournaments[id];
    if (!t) return;
    const matches = t.matches.map((m) => (m.id === matchId ? { ...m, fieldId } : m));
    commitTournament(set, { ...t, matches });
  },

  setMatchScheduledTime: (id, matchId, isoTime) => {
    const t = get().tournaments[id];
    if (!t) return;
    const matches = t.matches.map((m) =>
      m.id === matchId ? { ...m, scheduledTimeOverride: isoTime } : m
    );
    commitTournament(set, { ...t, matches });
  },

  setMatchManualOverride: (id, matchId, side, teamId) => {
    const t = get().tournaments[id];
    if (!t) return;
    const matches = t.matches.map((m) => {
      if (m.id !== matchId) return m;
      return side === 'home'
        ? { ...m, homeManualOverride: teamId }
        : { ...m, awayManualOverride: teamId };
    });
    commitTournament(set, { ...t, matches });
  },

  applySyncedTournament: (tournament) => {
    set((state) => ({
      tournaments: {
        ...state.tournaments,
        [tournament.id]: recomputeTournament(tournament),
      },
    }));
  },

  applySyncedDeletion: (tournamentId) => {
    set((state) => {
      const next = { ...state.tournaments };
      delete next[tournamentId];
      return { tournaments: next };
    });
  },
}));

// Initialize cross-tab listener once in browser environments
if (typeof window !== 'undefined') {
  tabSync.subscribe((msg) => {
    const store = useTournamentStore.getState();
    if (msg.type === 'tournament-updated') {
      store.applySyncedTournament(msg.tournament);
    } else if (msg.type === 'tournament-deleted') {
      store.applySyncedDeletion(msg.tournamentId);
    } else if (msg.type === 'theme-updated') {
      // Keep Projector tab's theme independent of the Organizer tab's Light/Dark toggle
      if (!window.location.hash.startsWith('#/projector/')) {
        saveTheme(msg.theme);
        useTournamentStore.setState({ theme: msg.theme });
      }
    } else if (msg.type === 'language-updated') {
      saveLanguage(msg.language);
      useTournamentStore.setState({ language: msg.language });
    }
  });
}
