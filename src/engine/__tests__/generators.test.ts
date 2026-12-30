import { describe, expect, it } from 'vitest';
import { generatePoolPhase } from '../generators/poolGenerator';
import { generateSingleOutPhase } from '../generators/singleOutGenerator';
import { generateDoubleOutPhase } from '../generators/doubleOutGenerator';
import { crossSeedPoolSlotsForBracket } from '../generators/tournamentBuilder';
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

  it('cross-seeds pool winners against 2nd-place teams of OTHER groups and splits halves (2, 3, and 4 groups)', () => {
    const mkPoolRank = (g: string, rank: number): SlotSource => ({
      kind: 'pool-rank',
      phaseId: 'p_pool',
      groupId: g,
      rank,
      groupName: `Group ${g}`,
    });

    const koPhase: Phase = {
      id: 'p_ko',
      name: 'Knockout',
      type: 'single-out',
      order: 1,
      sourcePhaseId: 'p_pool',
      sourceRole: 'advancing',
      seedingMode: 'cross-seed',
      rules: SPORT_PRESETS.soccer.knockoutRules,
      knockoutConfig: { placementMode: 'none', doubleOutFinalMode: 'single-match' },
      groups: [],
      bracketSlots: [],
      manualTieBreakOrder: {},
    };

    for (const groupNames of [
      ['A', 'B'],
      ['A', 'B', 'C'],
      ['A', 'B', 'C', 'D'],
    ]) {
      const tiers = [
        groupNames.map((g) => mkPoolRank(g, 1)),
        groupNames.map((g) => mkPoolRank(g, 2)),
      ];
      const seeded = crossSeedPoolSlotsForBracket(tiers);
      const { matches } = generateSingleOutPhase(koPhase, seeded);
      const r0 = matches.filter((m) => m.bracketSection === 'winners' && m.roundIndex === 0);

      // 1. No Round 1 match may pair two teams from the same group
      for (const m of r0) {
        if (m.homeSource.kind === 'pool-rank' && m.awaySource.kind === 'pool-rank') {
          expect(m.homeSource.groupId).not.toBe(m.awaySource.groupId);
        }
      }

      // 2. Each group's 1st and 2nd must be on opposite halves of the bracket
      const halfCount = r0.length / 2;
      const topHalfGroups = new Map<string, number>();
      const botHalfGroups = new Map<string, number>();
      r0.forEach((m, idx) => {
        const target = idx < halfCount ? topHalfGroups : botHalfGroups;
        for (const s of [m.homeSource, m.awaySource]) {
          if (s.kind === 'pool-rank') {
            target.set(s.groupId, (target.get(s.groupId) ?? 0) + 1);
          }
        }
      });
      for (const g of groupNames) {
        expect(topHalfGroups.get(g)).toBe(1);
        expect(botHalfGroups.get(g)).toBe(1);
      }
    }
  });
});
