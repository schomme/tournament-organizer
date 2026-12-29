import type { Match, Phase, Tournament } from './types';

function addMinutesToLocalIso(isoStart: string, minutesToAdd: number): string | null {
  if (!isoStart) return null;
  const parsed = new Date(isoStart);
  if (Number.isNaN(parsed.getTime())) return null;
  const target = new Date(parsed.getTime() + minutesToAdd * 60_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(target.getDate())}T${pad(
    target.getHours()
  )}:${pad(target.getMinutes())}`;
}

export function getEffectiveParallelLimit(tournament: Tournament): number {
  const fieldCount = Math.max(1, tournament.fields.length);
  const cap = tournament.maxParallelMatches > 0 ? tournament.maxParallelMatches : fieldCount;
  return Math.max(1, Math.min(fieldCount, cap));
}

/**
 * Generates an interleaved default match order across phases/groups/rounds
 * so teams get balanced rest intervals between pool matches and knockout rounds progress cleanly.
 */
export function buildDefaultQueueOrder(phases: Phase[], matches: Match[]): string[] {
  const orderedPhases = [...phases].sort((a, b) => a.order - b.order);
  const result: string[] = [];

  for (const phase of orderedPhases) {
    const pm = matches.filter(
      (m) => m.phaseId === phase.id && m.status !== 'bye' && m.status !== 'skipped'
    );

    if (phase.type === 'pool') {
      // Interleave across groups round-by-round (Group A R1 M1, Group B R1 M1, Group A R1 M2...)
      const maxRound = pm.reduce((acc, m) => Math.max(acc, m.roundIndex), -1);
      for (let r = 0; r <= maxRound; r++) {
        const roundMatches = pm.filter((m) => m.roundIndex === r);
        const byGroup = new Map<string, Match[]>();
        for (const m of roundMatches) {
          const gKey = m.groupId ?? '';
          const list = byGroup.get(gKey) ?? [];
          list.push(m);
          byGroup.set(gKey, list);
        }
        const groupLists = phase.groups.map((g) => byGroup.get(g.id) ?? []);
        const maxLen = groupLists.reduce((acc, l) => Math.max(acc, l.length), 0);
        for (let i = 0; i < maxLen; i++) {
          for (const list of groupLists) {
            if (list[i]) result.push(list[i].id);
          }
        }
      }
    } else {
      // Knockout: order WB/LB interleaved logically, then Placement, then Grand Final
      const sectionOrder = (m: Match): number => {
        if (m.bracketSection === 'winners') return 0;
        if (m.bracketSection === 'losers') return 1;
        if (m.bracketSection === 'placement') return 2;
        if (m.bracketSection === 'grand-final') return 3;
        return 4;
      };
      const sorted = [...pm].sort((a, b) => {
        if (a.bracketSection === 'grand-final' || b.bracketSection === 'grand-final') {
          if (a.bracketSection === b.bracketSection) return a.roundIndex - b.roundIndex;
          return a.bracketSection === 'grand-final' ? 1 : -1;
        }
        if (a.roundIndex !== b.roundIndex) return a.roundIndex - b.roundIndex;
        if (sectionOrder(a) !== sectionOrder(b)) return sectionOrder(a) - sectionOrder(b);
        return a.matchIndex - b.matchIndex;
      });
      for (const m of sorted) result.push(m.id);
    }
  }

  return result;
}

/**
 * Reconciles tournament.matchQueueOrder (preserving manual reordering for existing matches,
 * appending new matches in interleaved order, removing bye/skipped matches) and computes
 * optional clock time slots across parallel lanes.
 */
export function computeSchedule(tournament: Tournament): Tournament {
  const playableIds = new Set(
    tournament.matches
      .filter((m) => m.status !== 'bye' && m.status !== 'skipped')
      .map((m) => m.id)
  );

  const defaultOrder = buildDefaultQueueOrder(tournament.phases, tournament.matches);

  // Preserve manual order for existing playable matches, append any newly added playable matches
  const existingValid = tournament.matchQueueOrder.filter((id) => playableIds.has(id));
  const existingSet = new Set(existingValid);
  const mergedOrder = [...existingValid];
  for (const id of defaultOrder) {
    if (!existingSet.has(id)) {
      mergedOrder.push(id);
    }
  }

  const slotLength =
    Math.max(1, tournament.scheduleConfig.matchDurationMinutes) +
    Math.max(0, tournament.scheduleConfig.breakDurationMinutes);
  const parallelLimit = getEffectiveParallelLimit(tournament);
  const useSlots = tournament.scheduleConfig.useTimeSlots && Boolean(tournament.timespan.start);

  const computedTimeById = new Map<string, string | null>();
  if (useSlots) {
    mergedOrder.forEach((matchId, idx) => {
      const waveIndex = Math.floor(idx / parallelLimit);
      computedTimeById.set(
        matchId,
        addMinutesToLocalIso(tournament.timespan.start, waveIndex * slotLength)
      );
    });
  }

  const updatedMatches = tournament.matches.map((m) => {
    const computed = useSlots ? (computedTimeById.get(m.id) ?? null) : null;
    return {
      ...m,
      computedScheduledTime: m.scheduledTimeOverride ?? computed,
    };
  });

  return {
    ...tournament,
    matchQueueOrder: mergedOrder,
    matches: updatedMatches,
  };
}
