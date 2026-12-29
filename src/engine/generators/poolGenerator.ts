import type { Group, Match, Phase, SlotSource } from '../types';

export function groupNameForIndex(index: number): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (index < alphabet.length) {
    return `Group ${alphabet[index]}`;
  }
  return `Group ${index + 1}`;
}

export function createEmptyMatch(
  base: Pick<
    Match,
    | 'id'
    | 'phaseId'
    | 'roundIndex'
    | 'matchIndex'
    | 'label'
    | 'homeSource'
    | 'awaySource'
  > &
    Partial<Match>
): Match {
  return {
    groupId: undefined,
    bracketSection: undefined,
    placementRank: undefined,
    isBracketReset: false,
    homeManualOverride: null,
    awayManualOverride: null,
    homeTeamId: null,
    awayTeamId: null,
    status: 'upcoming',
    sets: [],
    tiebreak: null,
    forfeitWinner: null,
    winnerSide: null,
    winnerTeamId: null,
    loserTeamId: null,
    fieldId: null,
    scheduledTimeOverride: null,
    computedScheduledTime: null,
    timer: { elapsedSeconds: 0, startedAt: null },
    ...base,
  };
}

/**
 * Distributes slots evenly across n groups using serpentine (snake) seeding
 * so top seeds are balanced across groups and uneven counts distribute cleanly (e.g. 10 -> 4,3,3).
 */
export function distributeSlotsToGroups(
  phaseId: string,
  slots: SlotSource[],
  groupCount: number,
  maxTeamsPerGroup: number | null,
  existingGroups?: Group[]
): Group[] {
  const count = Math.max(1, Math.floor(groupCount));
  const groups: Group[] = Array.from({ length: count }, (_, idx) => ({
    id: existingGroups?.[idx]?.id ?? `${phaseId}_g${idx + 1}`,
    name: existingGroups?.[idx]?.name ?? groupNameForIndex(idx),
    slots: [],
  }));

  const cappedSlots =
    maxTeamsPerGroup !== null && maxTeamsPerGroup > 0
      ? slots.slice(0, count * maxTeamsPerGroup)
      : slots;

  cappedSlots.forEach((slot, idx) => {
    const row = Math.floor(idx / count);
    const col = row % 2 === 0 ? idx % count : count - 1 - (idx % count);
    groups[col].slots.push(slot);
  });

  return groups;
}

/**
 * Berger / Circle-method Round-Robin generator for a single group.
 */
export function generateGroupMatches(phase: Phase, group: Group): Match[] {
  const slots = group.slots;
  const n = slots.length;
  if (n < 2) return [];

  const doubleRR = Boolean(phase.poolConfig?.doubleRoundRobin);
  const padded: (SlotSource | null)[] = n % 2 === 0 ? [...slots] : [...slots, null];
  const m = padded.length;
  const roundsPerLeg = m - 1;
  const matches: Match[] = [];

  const fixed = padded[0];
  const rotating = padded.slice(1);

  const legPairs: Array<{ roundIndex: number; home: SlotSource; away: SlotSource }[]> = [];

  for (let r = 0; r < roundsPerLeg; r++) {
    const roundList: Array<{ roundIndex: number; home: SlotSource; away: SlotSource }> = [];
    const current = [fixed, ...rotating];

    for (let i = 0; i < m / 2; i++) {
      const a = current[i];
      const b = current[m - 1 - i];
      if (!a || !b) continue;
      // Alternate home/away for the fixed team each round for fairness
      const swap = i === 0 && r % 2 === 1;
      roundList.push({
        roundIndex: r,
        home: swap ? b : a,
        away: swap ? a : b,
      });
    }

    legPairs.push(roundList);
    // Rotate clockwise
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  // Leg 1
  legPairs.forEach((roundList, rIdx) => {
    roundList.forEach((pair, mIdx) => {
      matches.push(
        createEmptyMatch({
          id: `${phase.id}_${group.id}_r${rIdx + 1}_m${mIdx + 1}`,
          phaseId: phase.id,
          groupId: group.id,
          roundIndex: rIdx,
          matchIndex: mIdx,
          label: `${group.name} · R${rIdx + 1} M${mIdx + 1}`,
          homeSource: pair.home,
          awaySource: pair.away,
        })
      );
    });
  });

  // Leg 2 (Double Round-Robin: home & away swapped)
  if (doubleRR) {
    legPairs.forEach((roundList, rIdx) => {
      const leg2Round = roundsPerLeg + rIdx;
      roundList.forEach((pair, mIdx) => {
        matches.push(
          createEmptyMatch({
            id: `${phase.id}_${group.id}_r${leg2Round + 1}_m${mIdx + 1}`,
            phaseId: phase.id,
            groupId: group.id,
            roundIndex: leg2Round,
            matchIndex: mIdx,
            label: `${group.name} · R${leg2Round + 1} M${mIdx + 1}`,
            homeSource: pair.away,
            awaySource: pair.home,
          })
        );
      });
    });
  }

  return matches;
}

export function generatePoolPhase(
  phase: Phase,
  inputSlots: SlotSource[],
  preserveExistingGroups = false
): { groups: Group[]; matches: Match[] } {
  const groupCount = phase.poolConfig?.groupCount ?? 1;
  const maxPerGroup = phase.poolConfig?.maxTeamsPerGroup ?? null;

  const groups =
    preserveExistingGroups && phase.groups.length > 0
      ? phase.groups
      : distributeSlotsToGroups(phase.id, inputSlots, groupCount, maxPerGroup, phase.groups);

  const matches = groups.flatMap((group) => generateGroupMatches(phase, group));
  return { groups, matches };
}
