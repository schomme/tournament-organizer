import type { Match, Phase, SlotSource, Tournament } from '../types';
import { normalizeMatchRules } from '../scoring';
import { generatePoolPhase } from './poolGenerator';
import { generateSingleOutPhase } from './singleOutGenerator';
import { generateDoubleOutPhase } from './doubleOutGenerator';

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Produces standard cross-seeded slots from a pool phase so teams from the same
 * group do not meet in Round 1 of the subsequent knockout bracket.
 * Example (2 groups, top 2 each): [1A, 1B, 2B, 2A] -> paired by standardSeedOrder [1,4,2,3] => (1A vs 2B) and (1B vs 2A).
 */
function buildPoolAdvancingSlots(sourcePhase: Phase): SlotSource[] {
  const cfg = sourcePhase.poolConfig;
  if (!cfg || sourcePhase.groups.length === 0) return [];

  const groups = sourcePhase.groups;
  const advPerGroup = Math.max(0, cfg.advancePerGroup);
  const bestNext = Math.max(0, cfg.advanceBestNextCount);
  const slots: SlotSource[] = [];

  for (let rank = 1; rank <= advPerGroup; rank++) {
    // Alternate group order on even ranks so 1st of Group A pairs against 2nd of Group B in standard bracket seeding
    const orderedGroups = rank % 2 === 1 ? groups : [...groups].reverse();
    for (const g of orderedGroups) {
      if (rank <= g.slots.length) {
        slots.push({
          kind: 'pool-rank',
          phaseId: sourcePhase.id,
          groupId: g.id,
          rank,
          groupName: g.name,
        });
      }
    }
  }

  // Best k next-placed teams across all groups (e.g. best 2 third-place teams)
  const nextRank = advPerGroup + 1;
  for (let order = 1; order <= bestNext; order++) {
    slots.push({
      kind: 'pool-best-ranked',
      phaseId: sourcePhase.id,
      rank: nextRank,
      order,
    });
  }

  return slots;
}

/**
 * Produces symbolic slots for non-advancing teams from a pool phase
 * (to feed a parallel consolation/placement phase).
 */
function buildPoolEliminatedSlots(sourcePhase: Phase): SlotSource[] {
  const cfg = sourcePhase.poolConfig;
  if (!cfg || sourcePhase.groups.length === 0) return [];

  const groups = sourcePhase.groups;
  const startRank = Math.max(1, cfg.advancePerGroup + 1);
  const maxGroupSize = Math.max(...groups.map((g) => g.slots.length), 0);
  const slots: SlotSource[] = [];

  for (let rank = startRank; rank <= maxGroupSize; rank++) {
    const orderedGroups = rank % 2 === 1 ? groups : [...groups].reverse();
    for (const g of orderedGroups) {
      if (rank <= g.slots.length) {
        slots.push({
          kind: 'pool-rank',
          phaseId: sourcePhase.id,
          groupId: g.id,
          rank,
          groupName: g.name,
        });
      }
    }
  }

  // If some next-placed teams advanced as best-next wildcards, trim the count accordingly
  if (cfg.advanceBestNextCount > 0 && slots.length > cfg.advanceBestNextCount) {
    return slots.slice(cfg.advanceBestNextCount);
  }
  return slots;
}

/**
 * Produces symbolic slots exiting a knockout phase (for flexible phase orders like Single Out -> Pool).
 */
function buildKnockoutOutputSlots(
  sourcePhase: Phase,
  sourceMatches: Match[],
  role: 'advancing' | 'eliminated' | 'all'
): SlotSource[] {
  const wbMatches = sourceMatches.filter((m) => m.bracketSection === 'winners');
  const gfMatches = sourceMatches.filter((m) => m.bracketSection === 'grand-final');

  if (role === 'eliminated') {
    const r0 = wbMatches.filter((m) => m.roundIndex === 0);
    return r0.map((m) => ({
      kind: 'match-loser',
      matchId: m.id,
      matchLabel: m.label,
    }));
  }

  // Advancing or All: take winners of the penultimate/final matches
  if (gfMatches.length > 0) {
    const lastGf = gfMatches[gfMatches.length - 1];
    return [
      { kind: 'match-winner', matchId: lastGf.id, matchLabel: lastGf.label },
      { kind: 'match-loser', matchId: lastGf.id, matchLabel: lastGf.label },
    ];
  }

  if (wbMatches.length > 0) {
    const maxRound = Math.max(...wbMatches.map((m) => m.roundIndex));
    const finalRound = wbMatches.filter((m) => m.roundIndex === maxRound);
    const result: SlotSource[] = [];
    for (const m of finalRound) {
      result.push({ kind: 'match-winner', matchId: m.id, matchLabel: m.label });
      result.push({ kind: 'match-loser', matchId: m.id, matchLabel: m.label });
    }
    return result;
  }

  return sourcePhase.bracketSlots;
}

export function resolvePhaseInputSlots(
  tournament: Tournament,
  phase: Phase,
  builtPhases: Map<string, Phase>,
  builtMatchesByPhase: Map<string, Match[]>
): SlotSource[] {
  let slots: SlotSource[];

  if (!phase.sourcePhaseId) {
    slots = tournament.teams.map((t): SlotSource => ({ kind: 'team', teamId: t.id }));
  } else {
    const sourcePhase = builtPhases.get(phase.sourcePhaseId);
    if (!sourcePhase) {
      slots = tournament.teams.map((t): SlotSource => ({ kind: 'team', teamId: t.id }));
    } else if (sourcePhase.type === 'pool') {
      if (phase.sourceRole === 'eliminated') {
        slots = buildPoolEliminatedSlots(sourcePhase);
      } else if (phase.sourceRole === 'all') {
        slots = [
          ...buildPoolAdvancingSlots(sourcePhase),
          ...buildPoolEliminatedSlots(sourcePhase),
        ];
      } else {
        slots = buildPoolAdvancingSlots(sourcePhase);
      }
    } else {
      const sourceMatches = builtMatchesByPhase.get(sourcePhase.id) ?? [];
      slots = buildKnockoutOutputSlots(sourcePhase, sourceMatches, phase.sourceRole);
    }
  }

  if (phase.seedingMode === 'random') {
    return shuffleArray(slots);
  }

  return slots;
}

/**
 * Rebuilds all phases and matches for a tournament while preserving existing match
 * results/status/timers/overrides for matches whose IDs remain stable (when preserveMatchProgress is true).
 */
export function buildTournamentStructure(
  tournament: Tournament,
  options?: { preserveMatchProgress?: boolean; preserveManualPhaseIds?: Set<string> }
): Tournament {
  const preserveProgress = options?.preserveMatchProgress ?? true;
  const preserveManualIds = options?.preserveManualPhaseIds ?? new Set<string>();

  const existingMatchMap = new Map<string, Match>();
  if (preserveProgress) {
    for (const m of tournament.matches) {
      existingMatchMap.set(m.id, m);
    }
  }

  const orderedPhases = [...tournament.phases].sort((a, b) => a.order - b.order);
  const builtPhases = new Map<string, Phase>();
  const builtMatchesByPhase = new Map<string, Match[]>();
  const newPhases: Phase[] = [];
  const newMatches: Match[] = [];

  for (const rawPhase of orderedPhases) {
    const normalizedRules = normalizeMatchRules(rawPhase.type, rawPhase.rules);
    const phase: Phase = {
      ...rawPhase,
      rules: normalizedRules,
    };

    const isManualPreserved =
      phase.seedingMode === 'manual' || preserveManualIds.has(phase.id);

    const inputSlots =
      isManualPreserved && phase.type !== 'pool' && phase.bracketSlots.length > 0
        ? phase.bracketSlots
        : resolvePhaseInputSlots(tournament, phase, builtPhases, builtMatchesByPhase);

    let generatedMatches: Match[] = [];
    let updatedPhase: Phase = phase;

    if (phase.type === 'pool') {
      const preserveGroups = isManualPreserved && phase.groups.length > 0;
      const { groups, matches } = generatePoolPhase(phase, inputSlots, preserveGroups);
      updatedPhase = { ...phase, groups, bracketSlots: [] };
      generatedMatches = matches;
    } else if (phase.type === 'single-out') {
      const { bracketSlots, matches } = generateSingleOutPhase(phase, inputSlots);
      updatedPhase = { ...phase, groups: [], bracketSlots };
      generatedMatches = matches;
    } else {
      const { bracketSlots, matches } = generateDoubleOutPhase(phase, inputSlots);
      updatedPhase = { ...phase, groups: [], bracketSlots };
      generatedMatches = matches;
    }

    // Merge preserved runtime state onto newly generated matches with matching IDs
    const mergedMatches = generatedMatches.map((m) => {
      const prev = existingMatchMap.get(m.id);
      if (!prev) return m;
      return {
        ...m,
        homeManualOverride: prev.homeManualOverride ?? null,
        awayManualOverride: prev.awayManualOverride ?? null,
        status: prev.status === 'bye' || prev.status === 'skipped' ? 'upcoming' : prev.status,
        sets: prev.sets,
        tiebreak: prev.tiebreak ?? null,
        forfeitWinner: prev.forfeitWinner ?? null,
        fieldId: prev.fieldId,
        scheduledTimeOverride: prev.scheduledTimeOverride,
        timer: prev.timer,
      };
    });

    builtPhases.set(updatedPhase.id, updatedPhase);
    builtMatchesByPhase.set(updatedPhase.id, mergedMatches);
    newPhases.push(updatedPhase);
    newMatches.push(...mergedMatches);
  }

  return {
    ...tournament,
    phases: newPhases,
    matches: newMatches,
  };
}
