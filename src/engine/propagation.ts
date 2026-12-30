import type { Match, Phase, SlotSource, StandingRow, Team, Tournament } from './types';
import { evaluateMatch } from './scoring';
import {
  computeCrossGroupBestNext,
  computeGroupStandings,
  isGroupComplete,
} from './standings';
import { computeSchedule } from './scheduler';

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

export function formatSlotLabel(
  source: SlotSource,
  teamsById: Map<string, Team>,
  resolvedTeamId?: string | null
): string {
  if (resolvedTeamId) {
    const t = teamsById.get(resolvedTeamId);
    if (t) return t.name;
  }

  switch (source.kind) {
    case 'team':
      return teamsById.get(source.teamId)?.name ?? 'Unknown Team';
    case 'bye':
      return 'BYE';
    case 'pool-rank':
      return `${ordinal(source.rank)} ${source.groupName ?? source.groupId}`;
    case 'pool-best-ranked':
      return `Best ${ordinal(source.rank)} #${source.order}`;
    case 'match-winner':
      return `Winner ${source.matchLabel ?? source.matchId}`;
    case 'match-loser':
      return `Loser ${source.matchLabel ?? source.matchId}`;
    case 'tbd':
      return source.label;
  }
}

interface ResolvedSlot {
  teamId: string | null;
  isBye: boolean;
}

function resolveSlot(
  source: SlotSource,
  manualOverride: string | null | undefined,
  matchesById: Map<string, Match>,
  poolStandings: Record<string, Record<string, StandingRow[]>>,
  groupCompleteMap: Record<string, boolean>,
  crossGroupBestNext: Record<string, StandingRow[]>,
  phaseAllGroupsComplete: Record<string, boolean>
): ResolvedSlot {
  if (manualOverride) {
    return { teamId: manualOverride, isBye: false };
  }

  switch (source.kind) {
    case 'team':
      return { teamId: source.teamId, isBye: false };
    case 'bye':
      return { teamId: null, isBye: true };
    case 'pool-rank': {
      const key = `${source.phaseId}:${source.groupId}`;
      if (!groupCompleteMap[key]) {
        return { teamId: null, isBye: false };
      }
      const rows = poolStandings[source.phaseId]?.[source.groupId] ?? [];
      const row = rows[source.rank - 1];
      if (!row) return { teamId: null, isBye: true };
      // Wait for manual tie-break if this exact advancing slot is deadlocked
      if (row.needsManualTieBreak) {
        return { teamId: null, isBye: false };
      }
      return { teamId: row.teamId, isBye: false };
    }
    case 'pool-best-ranked': {
      if (!phaseAllGroupsComplete[source.phaseId]) {
        return { teamId: null, isBye: false };
      }
      const rows = crossGroupBestNext[source.phaseId] ?? [];
      const row = rows[source.order - 1];
      if (!row) return { teamId: null, isBye: true };
      if (row.needsManualTieBreak) {
        return { teamId: null, isBye: false };
      }
      return { teamId: row.teamId, isBye: false };
    }
    case 'match-winner': {
      const m = matchesById.get(source.matchId);
      if (!m) return { teamId: null, isBye: false };
      if (m.status === 'skipped') return { teamId: null, isBye: true };
      if (m.status === 'finished' || m.status === 'forfeit' || m.status === 'bye') {
        return { teamId: m.winnerTeamId, isBye: m.winnerTeamId === null };
      }
      return { teamId: null, isBye: false };
    }
    case 'match-loser': {
      const m = matchesById.get(source.matchId);
      if (!m) return { teamId: null, isBye: false };
      if (m.status === 'skipped' || m.status === 'bye') {
        // A bye match has no real loser -> propagate as bye
        return { teamId: null, isBye: true };
      }
      if (m.status === 'finished' || m.status === 'forfeit') {
        return { teamId: m.loserTeamId, isBye: m.loserTeamId === null };
      }
      return { teamId: null, isBye: false };
    }
    case 'tbd':
      return { teamId: null, isBye: false };
  }
}

/**
 * Pure propagation pass: resolves symbolic slots, evaluates completed/forfeit/bye matches,
 * activates or skips Double-Out bracket reset (GF2), and recomputes the schedule.
 */
export function recomputeTournament(tournament: Tournament): Tournament {
  const phaseMap = new Map<string, Phase>();
  for (const p of tournament.phases) {
    phaseMap.set(p.id, p);
  }

  let matches = tournament.matches.map((m) => ({ ...m }));

  // Run fixed-point convergence passes (max 12 passes handles deep brackets + multi-phase chains)
  for (let pass = 0; pass < 12; pass++) {
    let changed = false;
    const matchesById = new Map<string, Match>();
    for (const m of matches) matchesById.set(m.id, m);

    // 1. Compute pool standings for all pool phases
    const poolStandings: Record<string, Record<string, StandingRow[]>> = {};
    const groupCompleteMap: Record<string, boolean> = {};
    const crossGroupBestNext: Record<string, StandingRow[]> = {};
    const phaseAllGroupsComplete: Record<string, boolean> = {};

    for (const phase of tournament.phases) {
      if (phase.type !== 'pool') continue;
      poolStandings[phase.id] = {};
      let allDone = phase.groups.length > 0;
      for (const group of phase.groups) {
        const gm = matches.filter((m) => m.phaseId === phase.id && m.groupId === group.id);
        poolStandings[phase.id][group.id] = computeGroupStandings(
          phase,
          group,
          gm,
          tournament.tieBreakers
        );
        const complete = isGroupComplete(gm);
        groupCompleteMap[`${phase.id}:${group.id}`] = complete;
        if (!complete) allDone = false;
      }
      phaseAllGroupsComplete[phase.id] = allDone;
      crossGroupBestNext[phase.id] = computeCrossGroupBestNext(
        phase,
        poolStandings[phase.id],
        tournament.tieBreakers
      );
    }

    // 2. Resolve each match's participants, status (bye/skipped/reset), and winner/loser
    for (const match of matches) {
      const phase = phaseMap.get(match.phaseId);
      if (!phase) continue;

      const prevHome = match.homeTeamId;
      const prevAway = match.awayTeamId;
      const prevStatus = match.status;
      const prevWinner = match.winnerTeamId;
      const prevLoser = match.loserTeamId;
      const prevWinnerSide = match.winnerSide;

      const homeRes = resolveSlot(
        match.homeSource,
        match.homeManualOverride,
        matchesById,
        poolStandings,
        groupCompleteMap,
        crossGroupBestNext,
        phaseAllGroupsComplete
      );
      const awayRes = resolveSlot(
        match.awaySource,
        match.awayManualOverride,
        matchesById,
        poolStandings,
        groupCompleteMap,
        crossGroupBestNext,
        phaseAllGroupsComplete
      );

      match.homeTeamId = homeRes.teamId;
      match.awayTeamId = awayRes.teamId;

      // Double-Out Grand Final Reset (GF2) handling:
      // Keep GF2 unpopulated until GF1 finishes with the Losers Bracket finalist winning (away).
      if (match.isBracketReset) {
        const gf1 = matches.find(
          (m) =>
            m.phaseId === match.phaseId &&
            m.bracketSection === 'grand-final' &&
            !m.isBracketReset
        );
        if (gf1) {
          if (gf1.status === 'finished' || gf1.status === 'forfeit') {
            if (gf1.winnerSide === 'home') {
              // Winners Bracket champion won GF1 -> no reset needed
              match.homeTeamId = null;
              match.awayTeamId = null;
              match.status = 'skipped';
              match.winnerSide = null;
              match.winnerTeamId = null;
              match.loserTeamId = null;
            } else if (gf1.winnerSide === 'away') {
              // Losers Bracket champion beat WB champion -> unlock GF2 with both finalists!
              if (match.status === 'skipped') {
                match.status = 'upcoming';
              }
            } else {
              match.homeTeamId = null;
              match.awayTeamId = null;
            }
          } else {
            // GF1 has not finished yet -> GF2 stays locked as placeholder (cannot be started early)
            match.homeTeamId = null;
            match.awayTeamId = null;
            if (match.status === 'skipped') {
              match.status = 'upcoming';
            }
          }
        }
      } else if (
        match.status !== 'finished' &&
        match.status !== 'forfeit' &&
        match.status !== 'running'
      ) {
        if (homeRes.isBye && awayRes.isBye) {
          match.status = 'skipped';
        } else if (homeRes.isBye && awayRes.teamId) {
          match.status = 'bye';
        } else if (awayRes.isBye && homeRes.teamId) {
          match.status = 'bye';
        } else if (match.status === 'bye' || match.status === 'skipped') {
          match.status = 'upcoming';
        }
      }

      // Compute winner/loser for finished, forfeit, or bye matches
      if (match.status === 'bye') {
        const evalRes = evaluateMatch(match, phase.type, phase.rules);
        match.winnerSide = evalRes.winnerSide;
        match.winnerTeamId =
          evalRes.winnerSide === 'home'
            ? match.homeTeamId
            : evalRes.winnerSide === 'away'
              ? match.awayTeamId
              : null;
        match.loserTeamId = null;
      } else if (match.status === 'finished' || match.status === 'forfeit') {
        const evalRes = evaluateMatch(match, phase.type, phase.rules);
        match.winnerSide = evalRes.winnerSide;
        if (evalRes.winnerSide === 'home') {
          match.winnerTeamId = match.homeTeamId;
          match.loserTeamId = match.awayTeamId;
        } else if (evalRes.winnerSide === 'away') {
          match.winnerTeamId = match.awayTeamId;
          match.loserTeamId = match.homeTeamId;
        } else {
          match.winnerTeamId = null;
          match.loserTeamId = null;
        }
      } else {
        match.winnerSide = null;
        match.winnerTeamId = null;
        match.loserTeamId = null;
      }

      if (
        prevHome !== match.homeTeamId ||
        prevAway !== match.awayTeamId ||
        prevStatus !== match.status ||
        prevWinner !== match.winnerTeamId ||
        prevLoser !== match.loserTeamId ||
        prevWinnerSide !== match.winnerSide
      ) {
        changed = true;
      }
    }

    if (!changed) break;
  }

  return computeSchedule({
    ...tournament,
    matches,
  });
}

/**
 * Traverses the dependency graph from matchId and returns any downstream matches
 * that are already running, finished, or forfeited so the UI can warn the organizer
 * before editing a past score.
 */
export function getDownstreamImpact(tournament: Tournament, matchId: string): Match[] {
  const startMatch = tournament.matches.find((m) => m.id === matchId);
  if (!startMatch) return [];

  const dependentsOf = (sourceMatch: Match): Match[] => {
    const deps: Match[] = [];
    for (const candidate of tournament.matches) {
      if (candidate.id === sourceMatch.id) continue;
      const sources = [candidate.homeSource, candidate.awaySource];
      const dependsDirectly = sources.some(
        (s) =>
          (s.kind === 'match-winner' && s.matchId === sourceMatch.id) ||
          (s.kind === 'match-loser' && s.matchId === sourceMatch.id) ||
          (sourceMatch.groupId &&
            s.kind === 'pool-rank' &&
            s.phaseId === sourceMatch.phaseId &&
            s.groupId === sourceMatch.groupId) ||
          (sourceMatch.groupId &&
            s.kind === 'pool-best-ranked' &&
            s.phaseId === sourceMatch.phaseId)
      );
      if (dependsDirectly) {
        deps.push(candidate);
      }
    }
    return deps;
  };

  const visited = new Set<string>([matchId]);
  const queue: Match[] = [startMatch];
  const impacted: Match[] = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const dep of dependentsOf(current)) {
      if (visited.has(dep.id)) continue;
      visited.add(dep.id);
      if (dep.status === 'running' || dep.status === 'finished' || dep.status === 'forfeit') {
        impacted.push(dep);
      }
      queue.push(dep);
    }
  }

  return impacted;
}

/**
 * Resets any downstream matches impacted by editing `editedMatchId` whose resolved
 * participants changed compared to `beforeTournament`, preventing stale scores from
 * attaching to a newly advancing team.
 */
export function resetStaleDownstreamMatches(
  beforeTournament: Tournament,
  afterTournament: Tournament,
  editedMatchId: string
): Tournament {
  const impacted = getDownstreamImpact(beforeTournament, editedMatchId);
  if (impacted.length === 0) return afterTournament;

  const beforeById = new Map(beforeTournament.matches.map((m) => [m.id, m]));
  const staleIds = new Set<string>();

  for (const dep of impacted) {
    const beforeM = beforeById.get(dep.id);
    const afterM = afterTournament.matches.find((m) => m.id === dep.id);
    if (!beforeM || !afterM) continue;
    if (beforeM.homeTeamId !== afterM.homeTeamId || beforeM.awayTeamId !== afterM.awayTeamId) {
      staleIds.add(dep.id);
    }
  }

  if (staleIds.size === 0) return afterTournament;

  const cleaned: Tournament = {
    ...afterTournament,
    matches: afterTournament.matches.map((m) =>
      staleIds.has(m.id)
        ? {
            ...m,
            status: 'upcoming' as const,
            sets: [],
            tiebreak: null,
            forfeitWinner: null,
            winnerSide: null,
            winnerTeamId: null,
            loserTeamId: null,
            timer: { elapsedSeconds: 0, startedAt: null },
          }
        : m
    ),
  };

  return recomputeTournament(cleaned);
}
