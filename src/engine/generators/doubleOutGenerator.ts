import type { DoubleOutFinalMode, Match, Phase, PlacementMode, SlotSource } from '../types';
import { createEmptyMatch } from './poolGenerator';
import { nextPowerOfTwo, standardSeedOrder } from './singleOutGenerator';

function wbRoundName(matchesInRound: number, roundIdx: number, totalWbRounds: number): string {
  if (roundIdx === totalWbRounds - 1) return 'WB Final';
  if (matchesInRound === 2) return 'WB SF';
  if (matchesInRound === 4) return 'WB QF';
  return `WB R${roundIdx + 1}`;
}

/**
 * Reorders WB losers dropping into LB major rounds to minimize immediate rematches.
 */
function orderDropDowns<T>(items: T[], majorStep: number): T[] {
  if (items.length <= 1) return items;
  if (majorStep % 2 === 1) {
    return [...items].reverse();
  }
  const half = Math.floor(items.length / 2);
  return [...items.slice(half), ...items.slice(0, half)];
}

export function generateDoubleOutPhase(
  phase: Phase,
  inputSlots: SlotSource[]
): { bracketSlots: SlotSource[]; matches: Match[] } {
  const n = inputSlots.length;
  if (n < 2) {
    return { bracketSlots: [...inputSlots], matches: [] };
  }

  const finalMode: DoubleOutFinalMode =
    phase.knockoutConfig?.doubleOutFinalMode ?? 'bracket-reset';
  const placementMode: PlacementMode = phase.knockoutConfig?.placementMode ?? 'none';

  // Edge case: 2 teams in Double Out -> WB Match 1 + optional Reset
  if (n === 2) {
    const gf1 = createEmptyMatch({
      id: `${phase.id}_do_gf1`,
      phaseId: phase.id,
      bracketSection: 'grand-final',
      roundIndex: 0,
      matchIndex: 0,
      placementRank: 1,
      label: 'Grand Final',
      homeSource: inputSlots[0],
      awaySource: inputSlots[1],
    });
    const matches: Match[] = [gf1];
    if (finalMode === 'bracket-reset') {
      matches.push(
        createEmptyMatch({
          id: `${phase.id}_do_gf2`,
          phaseId: phase.id,
          bracketSection: 'grand-final',
          roundIndex: 1,
          matchIndex: 0,
          placementRank: 1,
          isBracketReset: true,
          label: 'Grand Final (Reset)',
          homeSource: { kind: 'match-winner', matchId: gf1.id, matchLabel: gf1.label },
          awaySource: { kind: 'match-loser', matchId: gf1.id, matchLabel: gf1.label },
        })
      );
    }
    return { bracketSlots: [...inputSlots], matches };
  }

  const bracketSize = nextPowerOfTwo(n);
  const totalWbRounds = Math.log2(bracketSize);
  const seedOrder = standardSeedOrder(bracketSize);
  const paddedSlots: SlotSource[] = [
    ...inputSlots,
    ...Array.from({ length: bracketSize - n }, (): SlotSource => ({ kind: 'bye' })),
  ];

  // 1. Winners Bracket
  const wbRounds: Match[][] = [];
  const wbR0: Match[] = [];
  const r0Title = wbRoundName(bracketSize / 2, 0, totalWbRounds);
  for (let i = 0; i < bracketSize / 2; i++) {
    wbR0.push(
      createEmptyMatch({
        id: `${phase.id}_do_wb_r1_m${i + 1}`,
        phaseId: phase.id,
        bracketSection: 'winners',
        roundIndex: 0,
        matchIndex: i,
        label: bracketSize / 2 === 1 ? r0Title : `${r0Title} ${i + 1}`,
        homeSource: paddedSlots[seedOrder[2 * i] - 1],
        awaySource: paddedSlots[seedOrder[2 * i + 1] - 1],
      })
    );
  }
  wbRounds.push(wbR0);

  for (let r = 1; r < totalWbRounds; r++) {
    const prev = wbRounds[r - 1];
    const count = prev.length / 2;
    const title = wbRoundName(count, r, totalWbRounds);
    const roundMatches: Match[] = [];
    for (let i = 0; i < count; i++) {
      roundMatches.push(
        createEmptyMatch({
          id: `${phase.id}_do_wb_r${r + 1}_m${i + 1}`,
          phaseId: phase.id,
          bracketSection: 'winners',
          roundIndex: r,
          matchIndex: i,
          label: count === 1 ? title : `${title} ${i + 1}`,
          homeSource: { kind: 'match-winner', matchId: prev[2 * i].id, matchLabel: prev[2 * i].label },
          awaySource: {
            kind: 'match-winner',
            matchId: prev[2 * i + 1].id,
            matchLabel: prev[2 * i + 1].label,
          },
        })
      );
    }
    wbRounds.push(roundMatches);
  }

  // 2. Losers Bracket (2 * (totalWbRounds - 1) rounds)
  const lbRounds: Match[][] = [];

  // LB Round 0 (Minor): pairs WB R0 losers
  const lbR0: Match[] = [];
  const wbR0Count = wbRounds[0].length;
  for (let i = 0; i < wbR0Count / 2; i++) {
    const mA = wbRounds[0][2 * i];
    const mB = wbRounds[0][2 * i + 1];
    lbR0.push(
      createEmptyMatch({
        id: `${phase.id}_do_lb_r1_m${i + 1}`,
        phaseId: phase.id,
        bracketSection: 'losers',
        roundIndex: 0,
        matchIndex: i,
        label: wbR0Count / 2 === 1 ? 'LB R1' : `LB R1 M${i + 1}`,
        homeSource: { kind: 'match-loser', matchId: mA.id, matchLabel: mA.label },
        awaySource: { kind: 'match-loser', matchId: mB.id, matchLabel: mB.label },
      })
    );
  }
  lbRounds.push(lbR0);

  let lbRoundCursor = 1;
  for (let k = 1; k < totalWbRounds; k++) {
    // Major round: previous LB winners vs WB round k losers
    const prevLb = lbRounds[lbRounds.length - 1];
    const wbDropMatches = orderDropDowns(wbRounds[k], k);
    const majorCount = prevLb.length;
    const isLbFinal = k === totalWbRounds - 1;
    const majorMatches: Match[] = [];

    for (let i = 0; i < majorCount; i++) {
      const wbM = wbDropMatches[i];
      const lbM = prevLb[i];
      majorMatches.push(
        createEmptyMatch({
          id: `${phase.id}_do_lb_r${lbRoundCursor + 1}_m${i + 1}`,
          phaseId: phase.id,
          bracketSection: 'losers',
          roundIndex: lbRoundCursor,
          matchIndex: i,
          label: isLbFinal
            ? 'LB Final'
            : majorCount === 1
              ? `LB R${lbRoundCursor + 1}`
              : `LB R${lbRoundCursor + 1} M${i + 1}`,
          homeSource: { kind: 'match-loser', matchId: wbM.id, matchLabel: wbM.label },
          awaySource: { kind: 'match-winner', matchId: lbM.id, matchLabel: lbM.label },
        })
      );
    }
    lbRounds.push(majorMatches);
    lbRoundCursor += 1;

    // Minor round (pair major winners) unless we just finished LB Final
    if (!isLbFinal) {
      const minorCount = majorMatches.length / 2;
      const minorMatches: Match[] = [];
      for (let i = 0; i < minorCount; i++) {
        const mA = majorMatches[2 * i];
        const mB = majorMatches[2 * i + 1];
        minorMatches.push(
          createEmptyMatch({
            id: `${phase.id}_do_lb_r${lbRoundCursor + 1}_m${i + 1}`,
            phaseId: phase.id,
            bracketSection: 'losers',
            roundIndex: lbRoundCursor,
            matchIndex: i,
            label:
              minorCount === 1
                ? `LB R${lbRoundCursor + 1}`
                : `LB R${lbRoundCursor + 1} M${i + 1}`,
            homeSource: { kind: 'match-winner', matchId: mA.id, matchLabel: mA.label },
            awaySource: { kind: 'match-winner', matchId: mB.id, matchLabel: mB.label },
          })
        );
      }
      lbRounds.push(minorMatches);
      lbRoundCursor += 1;
    }
  }

  // 3. Grand Final (+ optional Bracket Reset)
  const wbFinal = wbRounds[wbRounds.length - 1][0];
  const lbFinal = lbRounds[lbRounds.length - 1][0];

  const gf1 = createEmptyMatch({
    id: `${phase.id}_do_gf1`,
    phaseId: phase.id,
    bracketSection: 'grand-final',
    roundIndex: 0,
    matchIndex: 0,
    placementRank: 1,
    label: 'Grand Final',
    homeSource: { kind: 'match-winner', matchId: wbFinal.id, matchLabel: wbFinal.label },
    awaySource: { kind: 'match-winner', matchId: lbFinal.id, matchLabel: lbFinal.label },
  });

  const gfMatches: Match[] = [gf1];

  if (finalMode === 'bracket-reset') {
    gfMatches.push(
      createEmptyMatch({
        id: `${phase.id}_do_gf2`,
        phaseId: phase.id,
        bracketSection: 'grand-final',
        roundIndex: 1,
        matchIndex: 0,
        placementRank: 1,
        isBracketReset: true,
        label: 'Grand Final (Reset)',
        homeSource: { kind: 'match-winner', matchId: wbFinal.id, matchLabel: wbFinal.label },
        awaySource: { kind: 'match-winner', matchId: lbFinal.id, matchLabel: lbFinal.label },
      })
    );
  }

  // 4. Optional Full Placement Tie-Off Matches for tied LB elimination tiers (5th-6th, 7th-8th, etc.)
  const placementMatches: Match[] = [];
  if (placementMode === 'full' && lbRounds.length >= 3) {
    // Walk backwards from LB rounds before the last two (since LB Final loser = 3rd, LB SF loser = 4th)
    let nextRank = 5;
    for (let r = lbRounds.length - 3; r >= 0; r--) {
      const round = lbRounds[r];
      if (round.length === 2) {
        placementMatches.push(
          createEmptyMatch({
            id: `${phase.id}_do_p${nextRank}`,
            phaseId: phase.id,
            bracketSection: 'placement',
            roundIndex: r,
            matchIndex: 0,
            placementRank: nextRank,
            label: `${nextRank}th Place`,
            homeSource: { kind: 'match-loser', matchId: round[0].id, matchLabel: round[0].label },
            awaySource: { kind: 'match-loser', matchId: round[1].id, matchLabel: round[1].label },
          })
        );
        nextRank += 2;
      } else {
        nextRank += round.length;
      }
    }
  }

  return {
    bracketSlots: [...inputSlots],
    matches: [...wbRounds.flat(), ...lbRounds.flat(), ...gfMatches, ...placementMatches],
  };
}
