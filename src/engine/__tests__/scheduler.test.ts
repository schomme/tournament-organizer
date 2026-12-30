import { describe, expect, it } from 'vitest';
import {
  computeSchedule,
  getEffectiveParallelLimit,
  selectNextStartableBatch,
} from '../scheduler';
import { createEmptyMatch } from '../generators/poolGenerator';
import { SPORT_PRESETS } from '../presets';
import type { Tournament } from '../types';

function makeScheduleTournament(maxParallel: number): Tournament {
  const mk = (id: string, mIdx: number) =>
    createEmptyMatch({
      id,
      phaseId: 'p1',
      groupId: 'g1',
      roundIndex: 0,
      matchIndex: mIdx,
      label: id,
      homeSource: { kind: 'team', teamId: 't1' },
      awaySource: { kind: 'team', teamId: 't2' },
    });

  return {
    schemaVersion: 1,
    id: 't1',
    name: 'Sched',
    sportPresetId: 'soccer',
    createdAt: '',
    updatedAt: '',
    timespan: { start: '2026-06-15T09:00', end: '2026-06-15T12:00' },
    scheduleConfig: { useTimeSlots: true, matchDurationMinutes: 15, breakDurationMinutes: 5 },
    teams: [],
    fields: [
      { id: 'f1', name: 'Field 1' },
      { id: 'f2', name: 'Field 2' },
      { id: 'f3', name: 'Field 3' },
    ],
    maxParallelMatches: maxParallel,
    tieBreakers: ['tournament-points'],
    phases: [
      {
        id: 'p1',
        name: 'Pool',
        type: 'pool',
        order: 0,
        sourcePhaseId: null,
        sourceRole: 'all',
        seedingMode: 'seeded',
        rules: SPORT_PRESETS.soccer.poolRules,
        groups: [{ id: 'g1', name: 'Group A', slots: [] }],
        bracketSlots: [],
        manualTieBreakOrder: {},
      },
    ],
    matches: [mk('m1', 0), mk('m2', 1), mk('m3', 2), mk('m4', 3)],
    matchQueueOrder: ['m3', 'm1', 'm2', 'm4'], // custom manual queue order
  };
}

describe('scheduler', () => {
  it('respects lower concurrency cap than field count and preserves manual queue order', () => {
    const t = makeScheduleTournament(2); // 3 fields available, capped at 2 parallel
    expect(getEffectiveParallelLimit(t)).toBe(2);

    const scheduled = computeSchedule(t);
    expect(scheduled.matchQueueOrder).toEqual(['m3', 'm1', 'm2', 'm4']);

    const byId = new Map(scheduled.matches.map((m) => [m.id, m]));
    // Wave 0 (09:00): m3, m1
    expect(byId.get('m3')?.computedScheduledTime).toBe('2026-06-15T09:00');
    expect(byId.get('m1')?.computedScheduledTime).toBe('2026-06-15T09:00');
    // Wave 1 (09:20 = +15m match + 5m break): m2, m4
    expect(byId.get('m2')?.computedScheduledTime).toBe('2026-06-15T09:20');
    expect(byId.get('m4')?.computedScheduledTime).toBe('2026-06-15T09:20');
  });

  it('preserves manual scheduledTimeOverride', () => {
    const t = makeScheduleTournament(2);
    t.matches[1].scheduledTimeOverride = '2026-06-15T10:30';
    const scheduled = computeSchedule(t);
    const m2 = scheduled.matches.find((m) => m.id === 'm2')!;
    expect(m2.computedScheduledTime).toBe('2026-06-15T10:30');
  });

  it('selects up to 3 non-conflicting timed pool matches across 3 fields without double-booking teams', () => {
    const t = makeScheduleTournament(3);
    const mkTeamMatch = (id: string, h: string, a: string, fieldId: string | null = null) =>
      createEmptyMatch({
        id,
        phaseId: 'p1',
        groupId: 'g1',
        roundIndex: 0,
        matchIndex: 0,
        label: id,
        homeSource: { kind: 'team', teamId: h },
        awaySource: { kind: 'team', teamId: a },
        homeTeamId: h,
        awayTeamId: a,
        fieldId,
      });

    // m2 shares team t1 with m1, so batch should skip m2 and pick m1, m3, m4 across f1, f2, f3
    t.matches = [
      mkTeamMatch('m1', 't1', 't2'),
      mkTeamMatch('m2', 't1', 't3'),
      mkTeamMatch('m3', 't3', 't4', 'f3'), // pre-assigned to Field 3
      mkTeamMatch('m4', 't5', 't6'),
    ];
    t.matchQueueOrder = ['m1', 'm2', 'm3', 'm4'];

    const batch = selectNextStartableBatch(t, { timedPoolOnly: true });
    expect(batch).toEqual([
      { matchId: 'm1', fieldId: 'f1' },
      { matchId: 'm3', fieldId: 'f3' },
      { matchId: 'm4', fieldId: 'f2' },
    ]);
  });
});
