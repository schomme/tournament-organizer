import type { SportPreset, SportPresetId } from './types';

export const TEAM_COLOR_PALETTE = [
  '#0284c7', // sky
  '#dc2626', // red
  '#16a34a', // green
  '#d97706', // amber
  '#7c3aed', // violet
  '#db2777', // pink
  '#0d9488', // teal
  '#ea580c', // orange
  '#2563eb', // blue
  '#65a30d', // lime
  '#9333ea', // purple
  '#0891b2', // cyan
];

export const SPORT_PRESETS: Record<SportPresetId, SportPreset> = {
  soccer: {
    id: 'soccer',
    name: 'Soccer',
    description: 'Timed 1-set matches with 3/1/0 pool points and goal difference tie-breakers.',
    poolRules: {
      bestOfSets: 1,
      mode: 'time',
      targetPoints: 5,
      winByTwo: false,
      pointCap: null,
      durationMinutes: 15,
      allowTie: true,
      winPoints: 3,
      tiePoints: 1,
      lossPoints: 0,
      forfeitScore: { winner: 3, loser: 0 },
    },
    knockoutRules: {
      bestOfSets: 1,
      mode: 'time',
      targetPoints: 5,
      winByTwo: false,
      pointCap: null,
      durationMinutes: 20,
      allowTie: false,
      winPoints: 3,
      tiePoints: 1,
      lossPoints: 0,
      forfeitScore: { winner: 3, loser: 0 },
    },
    tieBreakers: ['tournament-points', 'score-diff', 'score-for', 'head-to-head'],
    scheduleConfig: {
      useTimeSlots: true,
      matchDurationMinutes: 15,
      breakDurationMinutes: 5,
    },
  },
  volleyball: {
    id: 'volleyball',
    name: 'Volleyball',
    description: 'Best-of-3 sets to 25 points (deciding set to 15, win by 2) with set-difference tie-breakers.',
    poolRules: {
      bestOfSets: 3,
      mode: 'points',
      targetPoints: 25,
      decidingSetTargetPoints: 15,
      winByTwo: true,
      pointCap: 30,
      durationMinutes: 25,
      allowTie: false,
      winPoints: 2,
      tiePoints: 1,
      lossPoints: 0,
      forfeitScore: { winner: 25, loser: 0 },
    },
    knockoutRules: {
      bestOfSets: 3,
      mode: 'points',
      targetPoints: 25,
      decidingSetTargetPoints: 15,
      winByTwo: true,
      pointCap: 30,
      durationMinutes: 30,
      allowTie: false,
      winPoints: 2,
      tiePoints: 1,
      lossPoints: 0,
      forfeitScore: { winner: 25, loser: 0 },
    },
    tieBreakers: ['tournament-points', 'set-diff', 'score-diff', 'head-to-head', 'score-for'],
    scheduleConfig: {
      useTimeSlots: true,
      matchDurationMinutes: 25,
      breakDurationMinutes: 5,
    },
  },
  basketball: {
    id: 'basketball',
    name: 'Basketball',
    description: 'Timed 1-set games (2/0 points) with point-differential tie-breakers.',
    poolRules: {
      bestOfSets: 1,
      mode: 'time',
      targetPoints: 21,
      winByTwo: false,
      pointCap: null,
      durationMinutes: 12,
      allowTie: false,
      winPoints: 2,
      tiePoints: 1,
      lossPoints: 0,
      forfeitScore: { winner: 20, loser: 0 },
    },
    knockoutRules: {
      bestOfSets: 1,
      mode: 'time',
      targetPoints: 21,
      winByTwo: false,
      pointCap: null,
      durationMinutes: 15,
      allowTie: false,
      winPoints: 2,
      tiePoints: 1,
      lossPoints: 0,
      forfeitScore: { winner: 20, loser: 0 },
    },
    tieBreakers: ['tournament-points', 'head-to-head', 'score-diff', 'score-for'],
    scheduleConfig: {
      useTimeSlots: true,
      matchDurationMinutes: 15,
      breakDurationMinutes: 5,
    },
  },
  'table-tennis': {
    id: 'table-tennis',
    name: 'Table Tennis',
    description: 'Best-of-5 sets to 11 points (win by 2) with set and point difference.',
    poolRules: {
      bestOfSets: 5,
      mode: 'points',
      targetPoints: 11,
      winByTwo: true,
      pointCap: null,
      durationMinutes: 15,
      allowTie: false,
      winPoints: 2,
      tiePoints: 1,
      lossPoints: 0,
      forfeitScore: { winner: 11, loser: 0 },
    },
    knockoutRules: {
      bestOfSets: 5,
      mode: 'points',
      targetPoints: 11,
      winByTwo: true,
      pointCap: null,
      durationMinutes: 20,
      allowTie: false,
      winPoints: 2,
      tiePoints: 1,
      lossPoints: 0,
      forfeitScore: { winner: 11, loser: 0 },
    },
    tieBreakers: ['tournament-points', 'set-diff', 'score-diff', 'head-to-head'],
    scheduleConfig: {
      useTimeSlots: true,
      matchDurationMinutes: 15,
      breakDurationMinutes: 5,
    },
  },
  custom: {
    id: 'custom',
    name: 'Custom',
    description: 'Start with a clean, flexible configuration you can customize freely.',
    poolRules: {
      bestOfSets: 1,
      mode: 'points',
      targetPoints: 15,
      winByTwo: false,
      pointCap: null,
      durationMinutes: 15,
      allowTie: false,
      winPoints: 3,
      tiePoints: 1,
      lossPoints: 0,
      forfeitScore: { winner: 15, loser: 0 },
    },
    knockoutRules: {
      bestOfSets: 1,
      mode: 'points',
      targetPoints: 15,
      winByTwo: false,
      pointCap: null,
      durationMinutes: 15,
      allowTie: false,
      winPoints: 3,
      tiePoints: 1,
      lossPoints: 0,
      forfeitScore: { winner: 15, loser: 0 },
    },
    tieBreakers: ['tournament-points', 'score-diff', 'score-for', 'head-to-head'],
    scheduleConfig: {
      useTimeSlots: false,
      matchDurationMinutes: 15,
      breakDurationMinutes: 5,
    },
  },
};

export const TIE_BREAKER_LABELS: Record<string, string> = {
  'tournament-points': 'Tournament Points',
  'set-diff': 'Set Difference',
  'score-diff': 'Score Difference (+/-)',
  'score-for': 'Points / Goals Scored',
  'head-to-head': 'Head-to-Head',
};
