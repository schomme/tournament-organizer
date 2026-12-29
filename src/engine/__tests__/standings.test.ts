import { describe, expect, it } from 'vitest';
import { computeCrossGroupBestNext, computeGroupStandings } from '../standings';
import { createEmptyMatch } from '../generators/poolGenerator';
import { SPORT_PRESETS } from '../presets';
import type { Group, Match, Phase } from '../types';

function makePoolPhase(): Phase {
  return {
    id: 'p1',
    name: 'Pool',
    type: 'pool',
    order: 0,
    sourcePhaseId: null,
    sourceRole: 'all',
    seedingMode: 'seeded',
    rules: SPORT_PRESETS.soccer.poolRules,
    poolConfig: {
      groupCount: 2,
      maxTeamsPerGroup: null,
      doubleRoundRobin: false,
      advancePerGroup: 1,
      advanceBestNextCount: 1,
    },
    groups: [
      {
        id: 'g1',
        name: 'Group A',
        slots: [
          { kind: 'team', teamId: 'A' },
          { kind: 'team', teamId: 'B' },
          { kind: 'team', teamId: 'C' },
        ],
      },
      {
        id: 'g2',
        name: 'Group B',
        slots: [
          { kind: 'team', teamId: 'D' },
          { kind: 'team', teamId: 'E' },
        ],
      },
    ],
    bracketSlots: [],
    manualTieBreakOrder: {},
  };
}

describe('standings and tie-breakers', () => {
  it('respects custom reordered tie-breakers (head-to-head vs score-diff)', () => {
    const phase = makePoolPhase();
    const g4: Group = {
      id: 'g1',
      name: 'Group A',
      slots: ['A', 'B', 'C', 'D'].map((id) => ({ kind: 'team', teamId: id })),
    };
    const mk = (id: string, h: string, a: string, hs: number, as: number): Match =>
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
        status: 'finished',
        sets: [{ home: hs, away: as }],
      });

    // A beats B (1-0) & loses to D (0-2) & beats C (1-0) -> 6 pts, GD 0
    // B loses to A (0-1) & beats D (3-0) & beats C (3-0) -> 6 pts, GD +5
    const matches = [
      mk('m1', 'A', 'B', 1, 0),
      mk('m2', 'A', 'C', 1, 0),
      mk('m3', 'A', 'D', 0, 2),
      mk('m4', 'B', 'C', 3, 0),
      mk('m5', 'B', 'D', 3, 0),
      mk('m6', 'C', 'D', 1, 0),
    ];

    const byScoreDiff = computeGroupStandings(phase, g4, matches, [
      'tournament-points',
      'score-diff',
      'head-to-head',
    ]);
    expect(byScoreDiff[0].teamId).toBe('B'); // B has +5 GD > A's 0 GD
    expect(byScoreDiff[1].teamId).toBe('A');

    const byH2H = computeGroupStandings(phase, g4, matches, [
      'tournament-points',
      'head-to-head',
      'score-diff',
    ]);
    expect(byH2H[0].teamId).toBe('A'); // A beat B head-to-head!
    expect(byH2H[1].teamId).toBe('B');
  });

  it('flags completely tied teams for manual tie-break and respects manual override', () => {
    const phase = makePoolPhase();
    const g = phase.groups[1]; // D & E
    const m = createEmptyMatch({
      id: 'm1',
      phaseId: 'p1',
      groupId: 'g2',
      roundIndex: 0,
      matchIndex: 0,
      label: 'M1',
      homeSource: { kind: 'team', teamId: 'D' },
      awaySource: { kind: 'team', teamId: 'E' },
      homeTeamId: 'D',
      awayTeamId: 'E',
      status: 'finished',
      sets: [{ home: 1, away: 1 }],
    });

    const tied = computeGroupStandings(phase, g, [m], [
      'tournament-points',
      'score-diff',
      'score-for',
      'head-to-head',
    ]);
    expect(tied[0].needsManualTieBreak).toBe(true);
    expect(tied[1].needsManualTieBreak).toBe(true);

    const resolvedPhase: Phase = {
      ...phase,
      manualTieBreakOrder: { g2: ['E', 'D'] },
    };
    const resolved = computeGroupStandings(resolvedPhase, g, [m], [
      'tournament-points',
      'score-diff',
      'score-for',
      'head-to-head',
    ]);
    expect(resolved[0].teamId).toBe('E');
    expect(resolved[0].needsManualTieBreak).toBe(false);
  });

  it('normalizes cross-group best-next ranking when group sizes differ', () => {
    const phase = makePoolPhase();
    // Group A (3 teams -> 2 games each): 2nd place B has 3 pts in 2 games (1.5 pts/game)
    // Group B (2 teams -> 1 game each): 2nd place E has 1 pt in 1 game (1.0 pts/game)
    const standings = {
      g1: [
        { teamId: 'A', groupId: 'g1', rank: 1, played: 2, wins: 2, ties: 0, losses: 0, tournamentPoints: 6, setsFor: 2, setsAgainst: 0, setDiff: 2, pointsFor: 4, pointsAgainst: 0, pointDiff: 4, tieClusterId: null, needsManualTieBreak: false },
        { teamId: 'B', groupId: 'g1', rank: 2, played: 2, wins: 1, ties: 0, losses: 1, tournamentPoints: 3, setsFor: 1, setsAgainst: 1, setDiff: 0, pointsFor: 2, pointsAgainst: 2, pointDiff: 0, tieClusterId: null, needsManualTieBreak: false },
        { teamId: 'C', groupId: 'g1', rank: 3, played: 2, wins: 0, ties: 0, losses: 2, tournamentPoints: 0, setsFor: 0, setsAgainst: 2, setDiff: -2, pointsFor: 0, pointsAgainst: 4, pointDiff: -4, tieClusterId: null, needsManualTieBreak: false },
      ],
      g2: [
        { teamId: 'D', groupId: 'g2', rank: 1, played: 1, wins: 0, ties: 1, losses: 0, tournamentPoints: 1, setsFor: 0, setsAgainst: 0, setDiff: 0, pointsFor: 1, pointsAgainst: 1, pointDiff: 0, tieClusterId: null, needsManualTieBreak: false },
        { teamId: 'E', groupId: 'g2', rank: 2, played: 1, wins: 0, ties: 1, losses: 0, tournamentPoints: 1, setsFor: 0, setsAgainst: 0, setDiff: 0, pointsFor: 1, pointsAgainst: 1, pointDiff: 0, tieClusterId: null, needsManualTieBreak: false },
      ],
    };

    const cross = computeCrossGroupBestNext(phase, standings, ['tournament-points']);
    expect(cross[0].teamId).toBe('B');
    expect(cross[1].teamId).toBe('E');
  });
});
