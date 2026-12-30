export type PhaseType = 'pool' | 'single-out' | 'double-out';
export type MatchStatus = 'upcoming' | 'running' | 'finished' | 'bye' | 'forfeit' | 'skipped';
export type WinConditionMode = 'points' | 'time';
export type PlacementMode = 'none' | 'third-place' | 'full';
export type DoubleOutFinalMode = 'bracket-reset' | 'single-match';
export type SeedingMode = 'cross-seed' | 'seeded' | 'random' | 'manual';
export type PhaseSourceRole = 'advancing' | 'eliminated' | 'all';
export type BracketSection = 'winners' | 'losers' | 'grand-final' | 'placement';

export type TieBreakerCriterion =
  | 'tournament-points'
  | 'set-diff'
  | 'score-diff'
  | 'score-for'
  | 'head-to-head';

export type SlotSource =
  | { kind: 'team'; teamId: string }
  | { kind: 'bye' }
  | { kind: 'pool-rank'; phaseId: string; groupId: string; rank: number; groupName?: string }
  | { kind: 'pool-best-ranked'; phaseId: string; rank: number; order: number }
  | { kind: 'match-winner'; matchId: string; matchLabel?: string }
  | { kind: 'match-loser'; matchId: string; matchLabel?: string }
  | { kind: 'tbd'; label: string };

export interface Team {
  id: string;
  name: string;
  shortTag?: string;
  color: string;
  players: string[];
}

export interface Field {
  id: string;
  name: string;
}

export interface SetScore {
  home: number;
  away: number;
}

export interface TiebreakScore {
  home: number;
  away: number;
  label?: string;
}

export interface MatchTimerState {
  elapsedSeconds: number;
  startedAt: number | null;
}

export interface MatchRules {
  bestOfSets: number; // odd integer >= 1
  mode: WinConditionMode;
  targetPoints: number;
  decidingSetTargetPoints?: number | null; // e.g., 15 for Volleyball 3rd/5th deciding set
  winByTwo: boolean;
  pointCap: number | null;
  durationMinutes: number;
  allowTie: boolean; // valid only for pool + bestOfSets === 1 + mode === 'time'
  winPoints: number;
  tiePoints: number;
  lossPoints: number;
  forfeitScore: {
    winner: number;
    loser: number;
  };
}

export interface PoolConfig {
  groupCount: number;
  maxTeamsPerGroup: number | null;
  doubleRoundRobin: boolean;
  advancePerGroup: number;
  advanceBestNextCount: number;
}

export interface KnockoutConfig {
  placementMode: PlacementMode;
  doubleOutFinalMode: DoubleOutFinalMode;
}

export interface Group {
  id: string;
  name: string;
  slots: SlotSource[];
}

export interface Phase {
  id: string;
  name: string;
  type: PhaseType;
  order: number;
  sourcePhaseId: string | null;
  sourceRole: PhaseSourceRole;
  seedingMode: SeedingMode;
  rules: MatchRules;
  poolConfig?: PoolConfig;
  knockoutConfig?: KnockoutConfig;
  groups: Group[];
  bracketSlots: SlotSource[];
  manualTieBreakOrder: Record<string, string[]>;
}

export interface Match {
  id: string;
  phaseId: string;
  groupId?: string;
  bracketSection?: BracketSection;
  roundIndex: number;
  matchIndex: number;
  label: string;
  placementRank?: number;
  isBracketReset?: boolean;
  homeSource: SlotSource;
  awaySource: SlotSource;
  homeManualOverride?: string | null;
  awayManualOverride?: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  status: MatchStatus;
  sets: SetScore[];
  tiebreak?: TiebreakScore | null;
  forfeitWinner?: 'home' | 'away' | null;
  winnerSide: 'home' | 'away' | 'tie' | null;
  winnerTeamId: string | null;
  loserTeamId: string | null;
  fieldId: string | null;
  scheduledTimeOverride: string | null;
  computedScheduledTime: string | null;
  timer: MatchTimerState;
}

export interface ScheduleConfig {
  useTimeSlots: boolean;
  matchDurationMinutes: number;
  breakDurationMinutes: number;
}

export interface TournamentTimespan {
  start: string;
  end: string;
}

export interface StandingRow {
  teamId: string;
  groupId: string;
  rank: number;
  played: number;
  wins: number;
  ties: number;
  losses: number;
  tournamentPoints: number;
  setsFor: number;
  setsAgainst: number;
  setDiff: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  tieClusterId: string | null;
  needsManualTieBreak: boolean;
}

export interface OverallRankingRow {
  rank: number;
  teamId: string;
  played: number;
  wins: number;
  ties: number;
  losses: number;
  setsFor: number;
  setsAgainst: number;
  pointsFor: number;
  pointsAgainst: number;
  sourceLabel: string;
}

export interface TeamStatHighlight {
  label: string;
  teamId: string;
  value: string;
  detail: string;
}

export interface TournamentAnalysis {
  poolStandings: Record<string, Record<string, StandingRow[]>>; // phaseId -> groupId -> rows
  crossGroupBestNext: Record<string, StandingRow[]>; // phaseId -> ranked best next-placed rows
  overallRanking: OverallRankingRow[];
  progress: {
    totalPlayable: number;
    finished: number;
    running: number;
    upcoming: number;
    percentComplete: number;
  };
  stats: TeamStatHighlight[];
}

export interface Tournament {
  schemaVersion: 1;
  id: string;
  name: string;
  sportPresetId: SportPresetId;
  createdAt: string;
  updatedAt: string;
  timespan: TournamentTimespan;
  scheduleConfig: ScheduleConfig;
  teams: Team[];
  fields: Field[];
  maxParallelMatches: number;
  tieBreakers: TieBreakerCriterion[];
  phases: Phase[];
  matches: Match[];
  matchQueueOrder: string[];
}

export type SportPresetId = 'soccer' | 'volleyball' | 'basketball' | 'table-tennis' | 'custom';

export interface SportPreset {
  id: SportPresetId;
  name: string;
  description: string;
  poolRules: MatchRules;
  knockoutRules: MatchRules;
  tieBreakers: TieBreakerCriterion[];
  scheduleConfig: ScheduleConfig;
}
