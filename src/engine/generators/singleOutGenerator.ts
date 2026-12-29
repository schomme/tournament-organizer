import type { Match, Phase, PlacementMode, SlotSource } from '../types';
import { createEmptyMatch } from './poolGenerator';

export function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/**
 * Standard tournament bracket seeding order.
 * e.g., size=4 -> [1,4,2,3], size=8 -> [1,8,4,5,2,7,3,6].
 * Top seeds get Round 1 byes when entrants < size and cannot meet until the final.
 */
export function standardSeedOrder(size: number): number[] {
  if (size <= 1) return [1];
  if (size === 2) return [1, 2];
  const prev = standardSeedOrder(size / 2);
  const result: number[] = [];
  for (const seed of prev) {
    result.push(seed, size + 1 - seed);
  }
  return result;
}

function mainRoundLabel(matchesInRound: number, roundIdx: number, totalRounds: number): string {
  if (roundIdx === totalRounds - 1 || matchesInRound === 1) return 'Final';
  if (matchesInRound === 2) return 'Semifinal';
  if (matchesInRound === 4) return 'Quarterfinal';
  return `Round of ${matchesInRound * 2}`;
}

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

/**
 * Recursively builds placement classification sub-brackets for losers
 * so every entrant in a power-of-2 bracket gets an exact rank.
 */
function buildPlacementSubBracket(
  phaseId: string,
  sources: SlotSource[],
  startRank: number,
  roundOffset: number,
  idPrefix: string
): Match[] {
  const count = sources.length;
  if (count < 2) return [];

  if (count === 2) {
    return [
      createEmptyMatch({
        id: `${phaseId}_${idPrefix}_p${startRank}`,
        phaseId,
        bracketSection: 'placement',
        roundIndex: roundOffset,
        matchIndex: 0,
        placementRank: startRank,
        label: `${ordinal(startRank)} Place`,
        homeSource: sources[0],
        awaySource: sources[1],
      }),
    ];
  }

  const firstRound: Match[] = [];
  for (let i = 0; i < count / 2; i++) {
    const label = `${ordinal(startRank)}–${ordinal(startRank + count - 1)} SF ${i + 1}`;
    firstRound.push(
      createEmptyMatch({
        id: `${phaseId}_${idPrefix}_p${startRank}_r${roundOffset}_m${i + 1}`,
        phaseId,
        bracketSection: 'placement',
        roundIndex: roundOffset,
        matchIndex: i,
        label,
        homeSource: sources[2 * i],
        awaySource: sources[2 * i + 1],
      })
    );
  }

  const winnerSources: SlotSource[] = firstRound.map((m) => ({
    kind: 'match-winner',
    matchId: m.id,
    matchLabel: m.label,
  }));
  const loserSources: SlotSource[] = firstRound.map((m) => ({
    kind: 'match-loser',
    matchId: m.id,
    matchLabel: m.label,
  }));

  const upper = buildPlacementSubBracket(
    phaseId,
    winnerSources,
    startRank,
    roundOffset + 1,
    `${idPrefix}_u`
  );
  const lower = buildPlacementSubBracket(
    phaseId,
    loserSources,
    startRank + count / 2,
    roundOffset + 1,
    `${idPrefix}_l`
  );

  return [...firstRound, ...upper, ...lower];
}

export function generateSingleOutPhase(
  phase: Phase,
  inputSlots: SlotSource[]
): { bracketSlots: SlotSource[]; matches: Match[] } {
  const n = inputSlots.length;
  if (n < 2) {
    return { bracketSlots: [...inputSlots], matches: [] };
  }

  const placementMode: PlacementMode = phase.knockoutConfig?.placementMode ?? 'none';
  const bracketSize = nextPowerOfTwo(n);
  const totalRounds = Math.log2(bracketSize);
  const seedOrder = standardSeedOrder(bracketSize);

  const paddedSlots: SlotSource[] = [
    ...inputSlots,
    ...Array.from({ length: bracketSize - n }, (): SlotSource => ({ kind: 'bye' })),
  ];

  const rounds: Match[][] = [];

  // Round 0
  const r0Matches: Match[] = [];
  const r0Name = mainRoundLabel(bracketSize / 2, 0, totalRounds);
  for (let i = 0; i < bracketSize / 2; i++) {
    const home = paddedSlots[seedOrder[2 * i] - 1];
    const away = paddedSlots[seedOrder[2 * i + 1] - 1];
    const label = totalRounds === 1 ? 'Final' : `${r0Name} ${i + 1}`;
    r0Matches.push(
      createEmptyMatch({
        id: `${phase.id}_so_r1_m${i + 1}`,
        phaseId: phase.id,
        bracketSection: 'winners',
        roundIndex: 0,
        matchIndex: i,
        placementRank: totalRounds === 1 ? 1 : undefined,
        label,
        homeSource: home,
        awaySource: away,
      })
    );
  }
  rounds.push(r0Matches);

  // Subsequent rounds
  for (let r = 1; r < totalRounds; r++) {
    const prevRound = rounds[r - 1];
    const count = prevRound.length / 2;
    const roundName = mainRoundLabel(count, r, totalRounds);
    const roundMatches: Match[] = [];

    for (let i = 0; i < count; i++) {
      const mA = prevRound[2 * i];
      const mB = prevRound[2 * i + 1];
      const isFinal = r === totalRounds - 1;
      const label = isFinal ? 'Final' : `${roundName} ${i + 1}`;
      roundMatches.push(
        createEmptyMatch({
          id: `${phase.id}_so_r${r + 1}_m${i + 1}`,
          phaseId: phase.id,
          bracketSection: 'winners',
          roundIndex: r,
          matchIndex: i,
          placementRank: isFinal ? 1 : undefined,
          label,
          homeSource: { kind: 'match-winner', matchId: mA.id, matchLabel: mA.label },
          awaySource: { kind: 'match-winner', matchId: mB.id, matchLabel: mB.label },
        })
      );
    }
    rounds.push(roundMatches);
  }

  const allMatches: Match[] = rounds.flat();

  // Placement matches
  if (placementMode === 'third-place' && totalRounds >= 2 && n >= 4) {
    const semis = rounds[totalRounds - 2];
    allMatches.push(
      createEmptyMatch({
        id: `${phase.id}_so_p3`,
        phaseId: phase.id,
        bracketSection: 'placement',
        roundIndex: totalRounds - 1,
        matchIndex: 0,
        placementRank: 3,
        label: '3rd Place',
        homeSource: { kind: 'match-loser', matchId: semis[0].id, matchLabel: semis[0].label },
        awaySource: { kind: 'match-loser', matchId: semis[1].id, matchLabel: semis[1].label },
      })
    );
  } else if (placementMode === 'full' && totalRounds >= 2) {
    // For each main round before the final, losers play a classification sub-bracket
    for (let r = 0; r < totalRounds - 1; r++) {
      const roundMatches = rounds[r];
      const loserCount = roundMatches.length;
      const startRank = loserCount + 1;
      const loserSources: SlotSource[] = roundMatches.map((m) => ({
        kind: 'match-loser',
        matchId: m.id,
        matchLabel: m.label,
      }));
      const subMatches = buildPlacementSubBracket(
        phase.id,
        loserSources,
        startRank,
        r + 1,
        `so_pl_r${r + 1}`
      );
      allMatches.push(...subMatches);
    }
  }

  return { bracketSlots: [...inputSlots], matches: allMatches };
}
