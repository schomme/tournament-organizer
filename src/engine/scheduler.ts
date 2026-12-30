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

export interface BatchStartAssignment {
  matchId: string;
  fieldId: string | null;
}

/**
 * Selects the next batch of ready upcoming matches to start simultaneously across
 * available fields, respecting maxParallelMatches, avoiding field collisions,
 * and never double-booking a team on two courts at once.
 */
export function selectNextStartableBatch(
  tournament: Tournament,
  options?: { timedPoolOnly?: boolean }
): BatchStartAssignment[] {
  const runningMatches = tournament.matches.filter((m) => m.status === 'running');
  const parallelLimit = getEffectiveParallelLimit(tournament);
  const availableSlots = Math.max(0, parallelLimit - runningMatches.length);
  if (availableSlots === 0) return [];

  const phasesById = new Map(tournament.phases.map((p) => [p.id, p]));
  const matchesById = new Map(tournament.matches.map((m) => [m.id, m]));
  const validFieldIds = new Set(tournament.fields.map((f) => f.id));

  const busyFieldIds = new Set<string>();
  const busyTeamIds = new Set<string>();
  for (const m of runningMatches) {
    if (m.fieldId) busyFieldIds.add(m.fieldId);
    if (m.homeTeamId) busyTeamIds.add(m.homeTeamId);
    if (m.awayTeamId) busyTeamIds.add(m.awayTeamId);
  }

  const picked: Match[] = [];
  for (const matchId of tournament.matchQueueOrder) {
    if (picked.length >= availableSlots) break;
    const m = matchesById.get(matchId);
    if (!m || m.status !== 'upcoming' || !m.homeTeamId || !m.awayTeamId) continue;
    if (busyTeamIds.has(m.homeTeamId) || busyTeamIds.has(m.awayTeamId)) continue;

    if (options?.timedPoolOnly) {
      const phase = phasesById.get(m.phaseId);
      if (!phase || phase.type !== 'pool' || phase.rules.mode !== 'time') continue;
    }

    picked.push(m);
    busyTeamIds.add(m.homeTeamId);
    busyTeamIds.add(m.awayTeamId);
  }

  // Reserve explicitly pre-assigned free fields first, then fill remaining matches with free fields
  const assignedField = new Map<string, string | null>();
  for (const m of picked) {
    if (m.fieldId && validFieldIds.has(m.fieldId) && !busyFieldIds.has(m.fieldId)) {
      assignedField.set(m.id, m.fieldId);
      busyFieldIds.add(m.fieldId);
    }
  }

  const remainingFreeFields = tournament.fields
    .map((f) => f.id)
    .filter((fId) => !busyFieldIds.has(fId));

  let freeCursor = 0;
  return picked.map((m) => {
    if (assignedField.has(m.id)) {
      return { matchId: m.id, fieldId: assignedField.get(m.id) ?? null };
    }
    const fieldId = remainingFreeFields[freeCursor] ?? null;
    if (fieldId) freeCursor += 1;
    return { matchId: m.id, fieldId };
  });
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
