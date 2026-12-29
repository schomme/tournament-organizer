import {
  SPORT_PRESETS,
  TEAM_COLOR_PALETTE,
  buildTournamentStructure,
  recomputeTournament,
  type SportPresetId,
  type Tournament,
} from '../engine';

const INDEX_KEY = 'to_v1_index';
const TOURNAMENT_PREFIX = 'to_v1_tournament_';
const THEME_KEY = 'to_v1_theme';

export interface TournamentIndexEntry {
  id: string;
  name: string;
  sportPresetId: SportPresetId;
  timespan: { start: string; end: string };
  teamCount: number;
  updatedAt: string;
}

export function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

export function loadTournamentIndex(): TournamentIndexEntry[] {
  try {
    const raw = localStorage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadTournament(id: string): Tournament | null {
  try {
    const raw = localStorage.getItem(`${TOURNAMENT_PREFIX}${id}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Tournament;
    if (!parsed || parsed.schemaVersion !== 1 || !parsed.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function loadAllTournaments(): Tournament[] {
  const index = loadTournamentIndex();
  const list: Tournament[] = [];
  for (const entry of index) {
    const t = loadTournament(entry.id);
    if (t) list.push(t);
  }
  return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function saveTournament(tournament: Tournament): void {
  try {
    localStorage.setItem(`${TOURNAMENT_PREFIX}${tournament.id}`, JSON.stringify(tournament));
    const index = loadTournamentIndex().filter((e) => e.id !== tournament.id);
    index.unshift({
      id: tournament.id,
      name: tournament.name,
      sportPresetId: tournament.sportPresetId,
      timespan: tournament.timespan,
      teamCount: tournament.teams.length,
      updatedAt: tournament.updatedAt,
    });
    localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  } catch (err) {
    console.error('Failed to save tournament to localStorage:', err);
  }
}

export function deleteTournamentFromStorage(id: string): void {
  try {
    localStorage.removeItem(`${TOURNAMENT_PREFIX}${id}`);
    const index = loadTournamentIndex().filter((e) => e.id !== id);
    localStorage.setItem(INDEX_KEY, JSON.stringify(index));
  } catch {
    // ignore
  }
}

export function exportTournamentJson(tournament: Tournament): string {
  return JSON.stringify(tournament, null, 2);
}

export function downloadTournamentJson(tournament: Tournament): void {
  const json = exportTournamentJson(tournament);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const slug = tournament.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const a = document.createElement('a');
  a.href = url;
  a.download = `tournament-${slug || tournament.id}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedTournamentJson(
  rawJson: string,
  existingIds: Set<string>
): { tournament?: Tournament; error?: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<Tournament>;
    if (!parsed || typeof parsed !== 'object') {
      return { error: 'Invalid JSON file.' };
    }
    if (parsed.schemaVersion !== 1) {
      return { error: `Unsupported tournament schema version: ${String(parsed.schemaVersion)}` };
    }
    if (!parsed.name || !Array.isArray(parsed.teams) || !Array.isArray(parsed.phases)) {
      return { error: 'Missing required tournament fields (name, teams, phases).' };
    }

    const now = new Date().toISOString();
    let id = parsed.id || generateId('tour');
    if (existingIds.has(id)) {
      id = generateId('tour');
    }

    const hydrated: Tournament = {
      schemaVersion: 1,
      id,
      name: parsed.name,
      sportPresetId: parsed.sportPresetId ?? 'custom',
      createdAt: parsed.createdAt ?? now,
      updatedAt: now,
      timespan: parsed.timespan ?? { start: '', end: '' },
      scheduleConfig: parsed.scheduleConfig ?? {
        useTimeSlots: false,
        matchDurationMinutes: 15,
        breakDurationMinutes: 5,
      },
      teams: parsed.teams,
      fields: parsed.fields?.length ? parsed.fields : [{ id: 'f1', name: 'Field 1' }],
      maxParallelMatches: parsed.maxParallelMatches ?? (parsed.fields?.length || 1),
      tieBreakers: parsed.tieBreakers?.length
        ? parsed.tieBreakers
        : ['tournament-points', 'score-diff', 'score-for', 'head-to-head'],
      phases: parsed.phases,
      matches: Array.isArray(parsed.matches) ? parsed.matches : [],
      matchQueueOrder: Array.isArray(parsed.matchQueueOrder) ? parsed.matchQueueOrder : [],
    };

    return { tournament: recomputeTournament(hydrated) };
  } catch (err) {
    return {
      error: err instanceof Error ? `Failed to parse JSON: ${err.message}` : 'Failed to parse JSON.',
    };
  }
}

function defaultTimespan(): { start: string; end: string } {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const datePart = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  return {
    start: `${datePart}T09:00`,
    end: `${datePart}T18:00`,
  };
}

export function createNewTournament(params: {
  name: string;
  sportPresetId: SportPresetId;
  timespan?: { start: string; end: string };
  teamNames?: string[];
  fieldCount?: number;
}): Tournament {
  const preset = SPORT_PRESETS[params.sportPresetId] ?? SPORT_PRESETS.custom;
  const now = new Date().toISOString();
  const fieldCount = Math.max(1, params.fieldCount ?? 2);
  const fields = Array.from({ length: fieldCount }, (_, i) => ({
    id: generateId('fld'),
    name: `Field ${i + 1}`,
  }));

  const names = params.teamNames?.length
    ? params.teamNames
    : ['Team 1', 'Team 2', 'Team 3', 'Team 4', 'Team 5', 'Team 6', 'Team 7', 'Team 8'];

  const teams = names.map((name, i) => ({
    id: generateId('tm'),
    name: name.trim() || `Team ${i + 1}`,
    shortTag: (name.trim() || `T${i + 1}`)
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 3),
    color: TEAM_COLOR_PALETTE[i % TEAM_COLOR_PALETTE.length],
    players: [],
  }));

  const poolPhaseId = generateId('ph');
  const koPhaseId = generateId('ph');

  const raw: Tournament = {
    schemaVersion: 1,
    id: generateId('tour'),
    name: params.name.trim() || 'New Tournament',
    sportPresetId: preset.id,
    createdAt: now,
    updatedAt: now,
    timespan: params.timespan ?? defaultTimespan(),
    scheduleConfig: { ...preset.scheduleConfig },
    teams,
    fields,
    maxParallelMatches: fieldCount,
    tieBreakers: [...preset.tieBreakers],
    phases: [
      {
        id: poolPhaseId,
        name: 'Pool Play',
        type: 'pool',
        order: 0,
        sourcePhaseId: null,
        sourceRole: 'all',
        seedingMode: 'seeded',
        rules: { ...preset.poolRules, forfeitScore: { ...preset.poolRules.forfeitScore } },
        poolConfig: {
          groupCount: teams.length >= 6 ? 2 : 1,
          maxTeamsPerGroup: null,
          doubleRoundRobin: false,
          advancePerGroup: 2,
          advanceBestNextCount: 0,
        },
        groups: [],
        bracketSlots: [],
        manualTieBreakOrder: {},
      },
      {
        id: koPhaseId,
        name: 'Championship Finals',
        type: 'single-out',
        order: 1,
        sourcePhaseId: poolPhaseId,
        sourceRole: 'advancing',
        seedingMode: 'cross-seed',
        rules: { ...preset.knockoutRules, forfeitScore: { ...preset.knockoutRules.forfeitScore } },
        knockoutConfig: {
          placementMode: 'third-place',
          doubleOutFinalMode: 'bracket-reset',
        },
        groups: [],
        bracketSlots: [],
        manualTieBreakOrder: {},
      },
    ],
    matches: [],
    matchQueueOrder: [],
  };

  return recomputeTournament(buildTournamentStructure(raw, { preserveMatchProgress: false }));
}

export function createDemoTournament(): Tournament {
  const base = createNewTournament({
    name: 'Summer Open Cup (Demo)',
    sportPresetId: 'volleyball',
    teamNames: [
      'Sky Hawks',
      'Red Foxes',
      'Emerald Waves',
      'Solar Flares',
      'Cobalt Kings',
      'Crimson Bolts',
      'Mint Comets',
      'Amber Lions',
    ],
    fieldCount: 2,
  });

  // Switch Championship Finals to Double Out with Bracket Reset to showcase full feature set
  base.phases[1] = {
    ...base.phases[1],
    name: 'Double-Out Playoffs',
    type: 'double-out',
    knockoutConfig: {
      placementMode: 'none',
      doubleOutFinalMode: 'bracket-reset',
    },
  };

  let demo = recomputeTournament(buildTournamentStructure(base, { preserveMatchProgress: false }));

  // Pre-play a few pool matches and start 2 live matches on Court 1 & Court 2 for instant visual appeal
  const poolMatches = demo.matches.filter((m) => m.phaseId === demo.phases[0].id);
  const finishedIds = new Set(poolMatches.slice(0, 4).map((m) => m.id));
  const liveIds = [poolMatches[4]?.id, poolMatches[5]?.id].filter(Boolean);

  demo = {
    ...demo,
    matches: demo.matches.map((m) => {
      if (finishedIds.has(m.id)) {
        const idx = poolMatches.findIndex((p) => p.id === m.id);
        return {
          ...m,
          status: 'finished',
          sets:
            idx % 2 === 0
              ? [
                  { home: 25, away: 19 },
                  { home: 25, away: 21 },
                ]
              : [
                  { home: 22, away: 25 },
                  { home: 25, away: 20 },
                  { home: 15, away: 12 },
                ],
        };
      }
      if (m.id === liveIds[0]) {
        return {
          ...m,
          status: 'running',
          fieldId: demo.fields[0].id,
          sets: [
            { home: 25, away: 23 },
            { home: 14, away: 16 },
          ],
          timer: { elapsedSeconds: 420, startedAt: Date.now() },
        };
      }
      if (m.id === liveIds[1]) {
        return {
          ...m,
          status: 'running',
          fieldId: demo.fields[1].id,
          sets: [{ home: 18, away: 15 }],
          timer: { elapsedSeconds: 290, startedAt: Date.now() },
        };
      }
      return m;
    }),
  };

  return recomputeTournament(demo);
}
