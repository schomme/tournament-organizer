import { describe, expect, it } from 'vitest';
import { buildTournamentStructure } from '../generators/tournamentBuilder';
import {
  getDownstreamImpact,
  recomputeTournament,
  resetStaleDownstreamMatches,
} from '../propagation';
import { computeTournamentAnalysis } from '../analysis';
import { SPORT_PRESETS, TEAM_COLOR_PALETTE } from '../presets';
import type { Tournament } from '../types';

function createPoolToDoubleOutTournament(): Tournament {
  const teams = Array.from({ length: 8 }, (_, i) => ({
    id: `t${i + 1}`,
    name: `Team ${i + 1}`,
    shortTag: `T${i + 1}`,
    color: TEAM_COLOR_PALETTE[i],
    players: [],
  }));

  const raw: Tournament = {
    schemaVersion: 1,
    id: 'tour_1',
    name: 'Test Cup',
    sportPresetId: 'soccer',
    createdAt: '2026-06-01T08:00:00Z',
    updatedAt: '2026-06-01T08:00:00Z',
    timespan: { start: '2026-06-15T09:00', end: '2026-06-15T18:00' },
    scheduleConfig: { useTimeSlots: true, matchDurationMinutes: 15, breakDurationMinutes: 5 },
    teams,
    fields: [
      { id: 'f1', name: 'Field 1' },
      { id: 'f2', name: 'Field 2' },
    ],
    maxParallelMatches: 2,
    tieBreakers: ['tournament-points', 'score-diff', 'score-for', 'head-to-head'],
    phases: [
      {
        id: 'p_pool',
        name: 'Pool Play',
        type: 'pool',
        order: 0,
        sourcePhaseId: null,
        sourceRole: 'all',
        seedingMode: 'seeded',
        rules: SPORT_PRESETS.soccer.poolRules,
        poolConfig: {
          groupCount: 2,
          maxTeamsPerGroup: 4,
          doubleRoundRobin: false,
          advancePerGroup: 2,
          advanceBestNextCount: 0,
        },
        groups: [],
        bracketSlots: [],
        manualTieBreakOrder: {},
      },
      {
        id: 'p_do',
        name: 'Championship Double Out',
        type: 'double-out',
        order: 1,
        sourcePhaseId: 'p_pool',
        sourceRole: 'advancing',
        seedingMode: 'cross-seed',
        rules: SPORT_PRESETS.soccer.knockoutRules,
        knockoutConfig: { placementMode: 'none', doubleOutFinalMode: 'bracket-reset' },
        groups: [],
        bracketSlots: [],
        manualTieBreakOrder: {},
      },
      {
        id: 'p_cons',
        name: 'Consolation Single Out',
        type: 'single-out',
        order: 2,
        sourcePhaseId: 'p_pool',
        sourceRole: 'eliminated',
        seedingMode: 'cross-seed',
        rules: SPORT_PRESETS.soccer.knockoutRules,
        knockoutConfig: { placementMode: 'none', doubleOutFinalMode: 'single-match' },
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

describe('propagation and downstream impact', () => {
  it('propagates pool results into both Double Out and Consolation phases and handles GF2 bracket reset', () => {
    let t = createPoolToDoubleOutTournament();

    // Before pool completes, knockout matches hold symbolic placeholders (null resolved team IDs)
    const doR1 = t.matches.filter((m) => m.phaseId === 'p_do' && m.bracketSection === 'winners' && m.roundIndex === 0);
    expect(doR1.length).toBe(2);
    expect(doR1[0].homeTeamId).toBeNull();
    expect(doR1[0].homeSource.kind).toBe('pool-rank');

    // Finish all pool matches deterministically (higher team index loses -> lower ID wins)
    t = {
      ...t,
      matches: t.matches.map((m) => {
        if (m.phaseId !== 'p_pool') return m;
        const hNum = Number(m.homeTeamId!.slice(1));
        const aNum = Number(m.awayTeamId!.slice(1));
        return {
          ...m,
          status: 'finished',
          sets: hNum < aNum ? [{ home: 2, away: 0 }] : [{ home: 0, away: 2 }],
        };
      }),
    };
    t = recomputeTournament(t);

    // Now both Championship Double Out and Consolation Single Out should be populated!
    const populatedDo = t.matches.filter(
      (m) => m.phaseId === 'p_do' && m.bracketSection === 'winners' && m.roundIndex === 0
    );
    expect(populatedDo[0].homeTeamId).not.toBeNull();
    expect(populatedDo[0].awayTeamId).not.toBeNull();

    const populatedCons = t.matches.filter(
      (m) => m.phaseId === 'p_cons' && m.roundIndex === 0
    );
    expect(populatedCons[0].homeTeamId).not.toBeNull();

    // Play through Double Out up to GF1
    const finishMatch = (id: string, homeScore: number, awayScore: number) => {
      t = {
        ...t,
        matches: t.matches.map((m) =>
          m.id === id ? { ...m, status: 'finished', sets: [{ home: homeScore, away: awayScore }] } : m
        ),
      };
      t = recomputeTournament(t);
    };

    // WB R1
    finishMatch('p_do_do_wb_r1_m1', 2, 1);
    finishMatch('p_do_do_wb_r1_m2', 2, 1);
    // WB Final + LB R1
    finishMatch('p_do_do_wb_r2_m1', 2, 0);
    finishMatch('p_do_do_lb_r1_m1', 2, 0);
    // LB Final
    finishMatch('p_do_do_lb_r2_m1', 2, 1);

    // Verify GF1 has WB winner vs LB winner, while GF2 stays LOCKED (unpopulated) until GF1 finishes!
    const gf1 = t.matches.find((m) => m.id === 'p_do_do_gf1')!;
    const gf2BeforeGf1 = t.matches.find((m) => m.id === 'p_do_do_gf2')!;
    expect(gf1.homeTeamId).not.toBeNull();
    expect(gf1.awayTeamId).not.toBeNull();
    expect(gf2BeforeGf1.homeTeamId).toBeNull();
    expect(gf2BeforeGf1.awayTeamId).toBeNull();

    // Case 1: WB winner (home) wins GF1 -> GF2 is skipped and champion is crowned
    finishMatch('p_do_do_gf1', 3, 1);
    expect(t.matches.find((m) => m.id === 'p_do_do_gf2')?.status).toBe('skipped');
    expect(computeTournamentAnalysis(t).overallRanking[0].sourceLabel.endsWith('Champion')).toBe(
      true
    );

    // Case 2: Edit GF1 so LB winner (away) wins -> GF2 unlocks with both finalists, and NO champion crowned yet!
    finishMatch('p_do_do_gf1', 1, 3);
    const gf2Unlocked = t.matches.find((m) => m.id === 'p_do_do_gf2')!;
    expect(gf2Unlocked.status).toBe('upcoming');
    expect(gf2Unlocked.homeTeamId).toBe(gf1.homeTeamId);
    expect(gf2Unlocked.awayTeamId).toBe(gf1.awayTeamId);
    expect(computeTournamentAnalysis(t).overallRanking[0].sourceLabel.endsWith('Champion')).toBe(
      false
    );

    // Downstream impact check + resetting stale downstream matches when a past result changes teams
    const beforeEdit = t;
    const wbR1m1 = t.matches.find((m) => m.id === 'p_do_do_wb_r1_m1')!;
    const impacted = getDownstreamImpact(t, wbR1m1.id);
    expect(impacted.length).toBeGreaterThan(0);

    const flipped = recomputeTournament({
      ...t,
      matches: t.matches.map((m) =>
        m.id === wbR1m1.id ? { ...m, sets: [{ home: 0, away: 2 }] } : m
      ),
    });
    const cleaned = resetStaleDownstreamMatches(beforeEdit, flipped, wbR1m1.id);
    const wbFinalAfterReset = cleaned.matches.find((m) => m.id === 'p_do_do_wb_r2_m1')!;
    expect(wbFinalAfterReset.status).toBe('upcoming');
    expect(wbFinalAfterReset.sets).toEqual([]);
  });
});
