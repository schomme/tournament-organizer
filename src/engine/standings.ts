import type {
  Group,
  Match,
  Phase,
  StandingRow,
  TieBreakerCriterion,
} from './types';
import { evaluateMatch, normalizeMatchRules } from './scoring';

function createEmptyRow(teamId: string, groupId: string): StandingRow {
  return {
    teamId,
    groupId,
    rank: 1,
    played: 0,
    wins: 0,
    ties: 0,
    losses: 0,
    tournamentPoints: 0,
    setsFor: 0,
    setsAgainst: 0,
    setDiff: 0,
    pointsFor: 0,
    pointsAgainst: 0,
    pointDiff: 0,
    tieClusterId: null,
    needsManualTieBreak: false,
  };
}

function tallyRows(
  teamIds: string[],
  groupId: string,
  matches: Match[],
  phase: Phase
): Map<string, StandingRow> {
  const rules = normalizeMatchRules(phase.type, phase.rules);
  const rows = new Map<string, StandingRow>();
  for (const id of teamIds) {
    rows.set(id, createEmptyRow(id, groupId));
  }

  for (const match of matches) {
    if (match.status !== 'finished' && match.status !== 'forfeit') continue;
    if (!match.homeTeamId || !match.awayTeamId) continue;
    const home = rows.get(match.homeTeamId);
    const away = rows.get(match.awayTeamId);
    if (!home || !away) continue;

    const evalRes = evaluateMatch(match, phase.type, rules);
    if (!evalRes.isComplete || !evalRes.winnerSide) continue;

    home.played += 1;
    away.played += 1;
    home.setsFor += evalRes.homeSets;
    home.setsAgainst += evalRes.awaySets;
    away.setsFor += evalRes.awaySets;
    away.setsAgainst += evalRes.homeSets;
    home.pointsFor += evalRes.homePoints;
    home.pointsAgainst += evalRes.awayPoints;
    away.pointsFor += evalRes.awayPoints;
    away.pointsAgainst += evalRes.homePoints;

    if (evalRes.winnerSide === 'home') {
      home.wins += 1;
      away.losses += 1;
      home.tournamentPoints += rules.winPoints;
      away.tournamentPoints += rules.lossPoints;
    } else if (evalRes.winnerSide === 'away') {
      away.wins += 1;
      home.losses += 1;
      away.tournamentPoints += rules.winPoints;
      home.tournamentPoints += rules.lossPoints;
    } else {
      home.ties += 1;
      away.ties += 1;
      home.tournamentPoints += rules.tiePoints;
      away.tournamentPoints += rules.tiePoints;
    }
  }

  for (const row of rows.values()) {
    row.setDiff = row.setsFor - row.setsAgainst;
    row.pointDiff = row.pointsFor - row.pointsAgainst;
  }

  return rows;
}

function splitClusterByMetric(
  cluster: StandingRow[],
  metricFn: (row: StandingRow) => number
): StandingRow[][] {
  if (cluster.length <= 1) return [cluster];
  const scored = cluster.map((row) => ({ row, val: metricFn(row) }));
  scored.sort((a, b) => b.val - a.val);

  const subClusters: StandingRow[][] = [];
  for (const item of scored) {
    const last = subClusters[subClusters.length - 1];
    if (last && Math.abs(metricFn(last[0]) - item.val) < 1e-9) {
      last.push(item.row);
    } else {
      subClusters.push([item.row]);
    }
  }
  return subClusters;
}

function splitClusterByHeadToHead(
  cluster: StandingRow[],
  groupMatches: Match[],
  phase: Phase
): StandingRow[][] {
  if (cluster.length <= 1) return [cluster];
  const teamSet = new Set(cluster.map((r) => r.teamId));
  const h2hMatches = groupMatches.filter(
    (m) =>
      (m.status === 'finished' || m.status === 'forfeit') &&
      m.homeTeamId &&
      m.awayTeamId &&
      teamSet.has(m.homeTeamId) &&
      teamSet.has(m.awayTeamId)
  );
  if (h2hMatches.length === 0) return [cluster];

  const miniMap = tallyRows([...teamSet], cluster[0].groupId, h2hMatches, phase);

  // Rank within mini-table by tournamentPoints -> setDiff -> pointDiff
  let sub: StandingRow[][] = [cluster];
  sub = sub.flatMap((c) => splitClusterByMetric(c, (r) => miniMap.get(r.teamId)?.tournamentPoints ?? 0));
  sub = sub.flatMap((c) => splitClusterByMetric(c, (r) => miniMap.get(r.teamId)?.setDiff ?? 0));
  sub = sub.flatMap((c) => splitClusterByMetric(c, (r) => miniMap.get(r.teamId)?.pointDiff ?? 0));
  return sub;
}

function metricForCriterion(
  criterion: TieBreakerCriterion,
  row: StandingRow,
  normalizeByPlayed: boolean
): number {
  const denom = normalizeByPlayed ? Math.max(1, row.played) : 1;
  switch (criterion) {
    case 'tournament-points':
      return row.tournamentPoints / denom;
    case 'set-diff':
      return row.setDiff / denom;
    case 'score-diff':
      return row.pointDiff / denom;
    case 'score-for':
      return row.pointsFor / denom;
    case 'head-to-head':
      return 0;
  }
}

export function sortStandingsWithTieBreakers(
  rows: StandingRow[],
  groupMatches: Match[],
  phase: Phase,
  tieBreakers: TieBreakerCriterion[],
  manualOrder: string[] | undefined,
  clusterKeyPrefix: string,
  normalizeByPlayed = false
): StandingRow[] {
  if (rows.length === 0) return [];

  const criteria: TieBreakerCriterion[] =
    tieBreakers.length > 0 ? tieBreakers : ['tournament-points'];

  let clusters: StandingRow[][] = [rows.map((r) => ({ ...r }))];

  for (const criterion of criteria) {
    const nextClusters: StandingRow[][] = [];
    for (const cluster of clusters) {
      if (cluster.length <= 1) {
        nextClusters.push(cluster);
        continue;
      }
      if (criterion === 'head-to-head') {
        if (normalizeByPlayed) {
          // Cross-group comparison cannot use head-to-head
          nextClusters.push(cluster);
        } else {
          nextClusters.push(...splitClusterByHeadToHead(cluster, groupMatches, phase));
        }
      } else {
        nextClusters.push(
          ...splitClusterByMetric(cluster, (r) =>
            metricForCriterion(criterion, r, normalizeByPlayed)
          )
        );
      }
    }
    clusters = nextClusters;
  }

  const manualIndex = new Map<string, number>();
  (manualOrder ?? []).forEach((teamId, idx) => manualIndex.set(teamId, idx));

  const sorted: StandingRow[] = [];
  let rankCursor = 1;

  clusters.forEach((cluster, cIdx) => {
    if (cluster.length === 1) {
      sorted.push({
        ...cluster[0],
        rank: rankCursor,
        tieClusterId: null,
        needsManualTieBreak: false,
      });
      rankCursor += 1;
      return;
    }

    const clusterId = `${clusterKeyPrefix}_tie_${cIdx + 1}`;
    const anyPlayed = cluster.some((r) => r.played > 0);
    const hasCompleteManualOrder = cluster.every((r) => manualIndex.has(r.teamId));

    if (hasCompleteManualOrder) {
      const ordered = [...cluster].sort(
        (a, b) => (manualIndex.get(a.teamId) ?? 0) - (manualIndex.get(b.teamId) ?? 0)
      );
      ordered.forEach((row) => {
        sorted.push({
          ...row,
          rank: rankCursor,
          tieClusterId: clusterId,
          needsManualTieBreak: false,
        });
        rankCursor += 1;
      });
    } else {
      // Stable fallback order by teamId, flagged for manual resolution if matches have been played
      const ordered = [...cluster].sort((a, b) => a.teamId.localeCompare(b.teamId));
      ordered.forEach((row) => {
        sorted.push({
          ...row,
          rank: rankCursor,
          tieClusterId: anyPlayed ? clusterId : null,
          needsManualTieBreak: anyPlayed,
        });
        rankCursor += 1;
      });
    }
  });

  return sorted;
}

export function computeGroupStandings(
  phase: Phase,
  group: Group,
  groupMatches: Match[],
  tieBreakers: TieBreakerCriterion[]
): StandingRow[] {
  const teamIds: string[] = [];
  const seen = new Set<string>();

  for (const slot of group.slots) {
    if (slot.kind === 'team' && !seen.has(slot.teamId)) {
      seen.add(slot.teamId);
      teamIds.push(slot.teamId);
    }
  }
  for (const m of groupMatches) {
    if (m.homeTeamId && !seen.has(m.homeTeamId)) {
      seen.add(m.homeTeamId);
      teamIds.push(m.homeTeamId);
    }
    if (m.awayTeamId && !seen.has(m.awayTeamId)) {
      seen.add(m.awayTeamId);
      teamIds.push(m.awayTeamId);
    }
  }

  const rowMap = tallyRows(teamIds, group.id, groupMatches, phase);
  const rows = teamIds.map((id) => rowMap.get(id)!);

  return sortStandingsWithTieBreakers(
    rows,
    groupMatches,
    phase,
    tieBreakers,
    phase.manualTieBreakOrder[group.id],
    `${phase.id}_${group.id}`,
    false
  );
}

/**
 * Computes the cross-group leaderboard for the "best k next-placed teams"
 * (e.g., best 2 third-place teams across 4 groups). Normalizes metrics per match
 * played if groups have uneven sizes.
 */
export function computeCrossGroupBestNext(
  phase: Phase,
  groupStandings: Record<string, StandingRow[]>,
  tieBreakers: TieBreakerCriterion[]
): StandingRow[] {
  const cfg = phase.poolConfig;
  if (!cfg || cfg.advanceBestNextCount <= 0) return [];

  const targetRank = cfg.advancePerGroup + 1;
  const candidates: StandingRow[] = [];
  const groupSizes = new Set<number>();

  for (const group of phase.groups) {
    const rows = groupStandings[group.id] ?? [];
    groupSizes.add(rows.length);
    const candidate = rows[targetRank - 1];
    if (candidate) {
      candidates.push({ ...candidate });
    }
  }

  const unevenGroups = groupSizes.size > 1;
  return sortStandingsWithTieBreakers(
    candidates,
    [],
    phase,
    tieBreakers,
    phase.manualTieBreakOrder['cross-group'],
    `${phase.id}_cross`,
    unevenGroups
  );
}

export function isGroupComplete(groupMatches: Match[]): boolean {
  const playable = groupMatches.filter((m) => m.status !== 'bye' && m.status !== 'skipped');
  if (playable.length === 0) return false;
  return playable.every((m) => m.status === 'finished' || m.status === 'forfeit');
}
