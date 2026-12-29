import { describe, expect, it } from 'vitest';
import { generatePoolPhase } from '../generators/poolGenerator';
import { generateSingleOutPhase } from '../generators/singleOutGenerator';
import { generateDoubleOutPhase } from '../generators/doubleOutGenerator';
import { SPORT_PRESETS } from '../presets';
import type { Phase, SlotSource } from '../types';

function makeSlots(count: number): SlotSource[] {
  return Array.from({ length: count }, (_, i) => ({ kind: 'team', teamId: `t${i + 1}` }));
}

describe('phase generators', () => {
  it('balances uneven team counts across pool groups (10 teams -> 4, 3, 3) and supports double RR', () => {
    const basePhase: Phase = {
      id: 'p_pool',
      name: 'Pools',
      type: 'pool',
      order: 0,
      sourcePhaseId: null,
      sourceRole: 'all',
      seedingMode: 'seeded',
      rules: SPORT_PRESETS.soccer.poolRules,
      poolConfig: {
        groupCount: 3,
        maxTeamsPerGroup: null,
        doubleRoundRobin: false,
        advancePerGroup: 2,
        advanceBestNextCount: 0,
      },
      groups: [],
      bracketSlots: [],
      manualTieBreakOrder: {},
    };

    const single = generatePoolPhase(basePhase, makeSlots(10));
    expect([...single.groups.map((g) => g.slots.length)].sort((a, b) => b - a)).toEqual([4, 3, 3]);
    // Matches: C(4,2)=6 + C(3,2)=3 + C(3,2)=3 = 12
    expect(single.matches.length).toBe(12);

    const dbl = generatePoolPhase(
      { ...basePhase, poolConfig: { ...basePhase.poolConfig!, doubleRoundRobin: true } },
      makeSlots(10)
    );
    expect(dbl.matches.length).toBe(24);
  });

  it('generates Single Out with byes for 6 teams, 3rd-place, and full placement matches', () => {
    const basePhase: Phase = {
      id: 'p_so',
      name: 'Playoffs',
      type: 'single-out',
      order: 1,
      sourcePhaseId: null,
      sourceRole: 'all',
      seedingMode: 'seeded',
      rules: SPORT_PRESETS.soccer.knockoutRules,
      knockoutConfig: { placementMode: 'third-place', doubleOutFinalMode: 'single-match' },
      groups: [],
      bracketSlots: [],
      manualTieBreakOrder: {},
    };

    const thirdPlace = generateSingleOutPhase(basePhase, makeSlots(6));
    // 8-slot bracket: 4 QF + 2 SF + 1 Final + 1 3rd Place = 8 matches
    expect(thirdPlace.matches.length).toBe(8);
    // Top 2 seeds get Round 1 byes
    const byeMatches = thirdPlace.matches.filter(
      (m) => m.roundIndex === 0 && (m.homeSource.kind === 'bye' || m.awaySource.kind === 'bye')
    );
    expect(byeMatches.length).toBe(2);

    const fullPlacement = generateSingleOutPhase(
      { ...basePhase, knockoutConfig: { placementMode: 'full', doubleOutFinalMode: 'single-match' } },
      makeSlots(8)
    );
    // 8-team full placement: 7 main + 1 (3rd) + 4 (5th-8th: 2 SF + 5th + 7th) = 12 matches
    expect(fullPlacement.matches.length).toBe(12);
    expect(fullPlacement.matches.some((m) => m.placementRank === 5)).toBe(true);
    expect(fullPlacement.matches.some((m) => m.placementRank === 7)).toBe(true);
  });

  it('generates Double Out with WB, LB, Grand Final, and optional Bracket Reset', () => {
    const phase: Phase = {
      id: 'p_do',
      name: 'Double Elim',
      type: 'double-out',
      order: 0,
      sourcePhaseId: null,
      sourceRole: 'all',
      seedingMode: 'seeded',
      rules: SPORT_PRESETS.volleyball.knockoutRules,
      knockoutConfig: { placementMode: 'none', doubleOutFinalMode: 'bracket-reset' },
      groups: [],
      bracketSlots: [],
      manualTieBreakOrder: {},
    };

    const res = generateDoubleOutPhase(phase, makeSlots(8));
    const wb = res.matches.filter((m) => m.bracketSection === 'winners');
    const lb = res.matches.filter((m) => m.bracketSection === 'losers');
    const gf = res.matches.filter((m) => m.bracketSection === 'grand-final');

    expect(wb.length).toBe(7); // 4 + 2 + 1
    expect(lb.length).toBe(6); // 2 + 2 + 1 + 1
    expect(gf.length).toBe(2); // GF1 + GF2 Reset
    expect(gf[1].isBracketReset).toBe(true);
  });
});
