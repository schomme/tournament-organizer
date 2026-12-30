import type { Match, Phase, SlotSource, Tournament } from '../types';
import { normalizeMatchRules } from '../scoring';
import { generatePoolPhase } from './poolGenerator';
import {
  generateSingleOutPhase,
  nextPowerOfTwo,
  standardSeedOrder,
} from './singleOutGenerator';
import { generateDoubleOutPhase } from './doubleOutGenerator';

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function slotGroupId(slot: SlotSource | null | undefined): string | null {
  return slot && slot.kind === 'pool-rank' ? slot.groupId : null;
}

/**
 * Arranges tier-ordered pool slots into standard bracket seed positions (1..N)
 * so that when paired via standardSeedOrder(nextPowerOfTwo(N)):
 * 1. Top ranks always keep the highest seeds (receiving Round 1 byes first).
 * 2. Teams from the same pool group never meet in Round 1 (whenever mathematically possible).
 * 3. Teams from the same pool group are placed on opposite halves of the bracket
 *    so 1st and 2nd from the same group cannot rematch until the Final.
 */
export function crossSeedPoolSlotsForBracket(tiers: SlotSource[][]): SlotSource[] {
  const flat = tiers.flat();
  const n = flat.length;
  if (n < 2) return flat;

  const bracketSize = nextPowerOfTwo(n);
  const seedOrder = standardSeedOrder(bracketSize);

  const seedPos = new Array<number>(bracketSize);
  for (let pos = 0; pos < bracketSize; pos++) {
    seedPos[seedOrder[pos] - 1] = pos;
  }

  const halfOf = (seedIdx: number) => (seedPos[seedIdx] < bracketSize / 2 ? 0 : 1);
  const quarterOf = (seedIdx: number) => Math.floor((seedPos[seedIdx] * 4) / bracketSize);
  const oppSeedOf = (seedIdx: number) => bracketSize - 1 - seedIdx;

  const placed: (SlotSource | null)[] = new Array(n).fill(null);

  const placementCost = (slot: SlotSource, seedIdx: number): number => {
    const gId = slotGroupId(slot);
    if (!gId) return 0;

    let cost = 0;
    const oppIdx = oppSeedOf(seedIdx);
    if (oppIdx < n && slotGroupId(placed[oppIdx]) === gId) {
      cost += 10000; // Hard penalty: same-group Round 1 matchup
    }

    const myHalf = halfOf(seedIdx);
    const myQuarter = quarterOf(seedIdx);
    for (let j = 0; j < n; j++) {
      if (j === seedIdx || !placed[j]) continue;
      if (slotGroupId(placed[j]) !== gId) continue;
      if (halfOf(j) === myHalf) cost += 100; // Avoid same-half rematch before Final
      if (bracketSize >= 4 && quarterOf(j) === myQuarter) cost += 10;
    }
    return cost;
  };

  let offset = 0;
  for (let tIdx = 0; tIdx < tiers.length; tIdx++) {
    const tier = tiers[tIdx];
    const len = tier.length;
    if (len === 0) continue;

    // Tier 0 (e.g., all 1st-place winners) or non-group tiers (e.g., wildcards) keep natural seed order
    const hasGroupSlots = tier.some((s) => s.kind === 'pool-rank');
    if (tIdx === 0 || !hasGroupSlots || len === 1) {
      for (let i = 0; i < len; i++) {
        placed[offset + i] = tier[i];
      }
      offset += len;
      continue;
    }

    if (len <= 8) {
      // Exact branch-and-bound search over permutations of this tier (fast: stops on 0 cost)
      let bestCost = Infinity;
      let bestAssign: SlotSource[] | null = null;
      const used = new Array<boolean>(len).fill(false);
      const current: SlotSource[] = new Array(len);

      const search = (step: number, accCost: number) => {
        if (accCost >= bestCost) return;
        if (step === len) {
          bestCost = accCost;
          bestAssign = [...current];
          return;
        }
        const seedIdx = offset + step;
        for (let i = 0; i < len; i++) {
          if (used[i]) continue;
          const slot = tier[i];
          const delta = placementCost(slot, seedIdx);
          if (accCost + delta >= bestCost) continue;
          used[i] = true;
          placed[seedIdx] = slot;
          current[step] = slot;
          search(step + 1, accCost + delta);
          placed[seedIdx] = null;
          used[i] = false;
          if (bestCost === 0) return;
        }
      };

      search(0, 0);
      const chosen = bestAssign ?? tier;
      for (let i = 0; i < len; i++) {
        placed[offset + i] = chosen[i];
      }
    } else {
      // Greedy + pairwise 2-opt swap for very large group counts (> 8 groups)
      const remaining = [...tier];
      for (let step = 0; step < len; step++) {
        const seedIdx = offset + step;
        let bestIdx = 0;
        let bestC = Infinity;
        for (let i = 0; i < remaining.length; i++) {
          const c = placementCost(remaining[i], seedIdx);
          if (c < bestC) {
            bestC = c;
            bestIdx = i;
          }
        }
        placed[seedIdx] = remaining.splice(bestIdx, 1)[0];
      }
      // 2-opt local refinement
      for (let pass = 0; pass < 4; pass++) {
        let improved = false;
        for (let a = 0; a < len; a++) {
          for (let b = a + 1; b < len; b++) {
            const idxA = offset + a;
            const idxB = offset + b;
            const slotA = placed[idxA]!;
            const slotB = placed[idxB]!;
            const before = placementCost(slotA, idxA) + placementCost(slotB, idxB);
            placed[idxA] = slotB;
            placed[idxB] = slotA;
            const after = placementCost(slotB, idxA) + placementCost(slotA, idxB);
            if (after < before) {
              improved = true;
            } else {
              placed[idxA] = slotA;
              placed[idxB] = slotB;
            }
          }
        }
        if (!improved) break;
      }
    }

    offset += len;
  }

  return placed.filter((s): s is SlotSource => s !== null);
}

/**
 * Produces advancing slots from a pool phase, grouped by rank tier.
 * When targeting a knockout bracket, applies bracket-aware cross-seeding so teams
 * from the same group avoid Round 1 rematches and are split onto opposite halves.
 */
function buildPoolAdvancingSlots(sourcePhase: Phase, forKnockout: boolean): SlotSource[] {
  const cfg = sourcePhase.poolConfig;
  if (!cfg || sourcePhase.groups.length === 0) return [];

  const groups = sourcePhase.groups;
  const advPerGroup = Math.max(0, cfg.advancePerGroup);
  const bestNext = Math.max(0, cfg.advanceBestNextCount);
  const tiers: SlotSource[][] = [];

  for (let rank = 1; rank <= advPerGroup; rank++) {
    const tier: SlotSource[] = [];
    for (const g of groups) {
      if (rank <= g.slots.length) {
        tier.push({
          kind: 'pool-rank',
          phaseId: sourcePhase.id,
          groupId: g.id,
          rank,
          groupName: g.name,
        });
      }
    }
    if (tier.length > 0) tiers.push(tier);
  }

  // Best k next-placed teams across all groups (e.g. best 2 third-place teams)
  if (bestNext > 0) {
    const nextRank = advPerGroup + 1;
    const wildcardTier: SlotSource[] = [];
    for (let order = 1; order <= bestNext; order++) {
      wildcardTier.push({
        kind: 'pool-best-ranked',
        phaseId: sourcePhase.id,
        rank: nextRank,
        order,
      });
    }
    tiers.push(wildcardTier);
  }

  return forKnockout ? crossSeedPoolSlotsForBracket(tiers) : tiers.flat();
}

/**
 * Produces symbolic slots for non-advancing teams from a pool phase
 * (to feed a parallel consolation/placement phase).
 */
function buildPoolEliminatedSlots(sourcePhase: Phase, forKnockout: boolean): SlotSource[] {
  const cfg = sourcePhase.poolConfig;
  if (!cfg || sourcePhase.groups.length === 0) return [];

  const groups = sourcePhase.groups;
  const startRank = Math.max(1, cfg.advancePerGroup + 1);
  const maxGroupSize = Math.max(...groups.map((g) => g.slots.length), 0);
  const tiers: SlotSource[][] = [];

  let wildcardsToTrim = cfg.advanceBestNextCount;
  for (let rank = startRank; rank <= maxGroupSize; rank++) {
    let tier: SlotSource[] = [];
    for (const g of groups) {
      if (rank <= g.slots.length) {
        tier.push({
          kind: 'pool-rank',
          phaseId: sourcePhase.id,
          groupId: g.id,
          rank,
          groupName: g.name,
        });
      }
    }
    if (wildcardsToTrim > 0) {
      const trim = Math.min(wildcardsToTrim, tier.length);
      tier = tier.slice(trim);
      wildcardsToTrim -= trim;
    }
    if (tier.length > 0) tiers.push(tier);
  }

  return forKnockout ? crossSeedPoolSlotsForBracket(tiers) : tiers.flat();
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
      const forKnockout = phase.type !== 'pool' && phase.seedingMode !== 'random';
      if (phase.sourceRole === 'eliminated') {
        slots = buildPoolEliminatedSlots(sourcePhase, forKnockout);
      } else if (phase.sourceRole === 'all') {
        slots = [
          ...buildPoolAdvancingSlots(sourcePhase, forKnockout),
          ...buildPoolEliminatedSlots(sourcePhase, forKnockout),
        ];
      } else {
        slots = buildPoolAdvancingSlots(sourcePhase, forKnockout);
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
