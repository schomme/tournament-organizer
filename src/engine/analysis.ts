import type {
  Match,
  OverallRankingRow,
  StandingRow,
  TeamStatHighlight,
  Tournament,
  TournamentAnalysis,
} from './types';
import { evaluateMatch } from './scoring';
import { computeCrossGroupBestNext, computeGroupStandings } from './standings';

export function computeTournamentAnalysis(tournament: Tournament): TournamentAnalysis {
  const poolStandings: Record<string, Record<string, StandingRow[]>> = {};
  const crossGroupBestNext: Record<string, StandingRow[]> = {};
  const phaseMap = new Map(tournament.phases.map((p) => [p.id, p]));

  for (const phase of tournament.phases) {
    if (phase.type !== 'pool') continue;
    poolStandings[phase.id] = {};
    for (const group of phase.groups) {
      const gm = tournament.matches.filter(
        (m) => m.phaseId === phase.id && m.groupId === group.id
      );
      poolStandings[phase.id][group.id] = computeGroupStandings(
        phase,
        group,
        gm,
        tournament.tieBreakers
      );
    }
    crossGroupBestNext[phase.id] = computeCrossGroupBestNext(
      phase,
      poolStandings[phase.id],
      tournament.tieBreakers
    );
  }

  // Progress metrics (exclude byes and skipped matches)
  const playable = tournament.matches.filter(
    (m) => m.status !== 'bye' && m.status !== 'skipped'
  );
  const finished = playable.filter(
    (m) => m.status === 'finished' || m.status === 'forfeit'
  ).length;
  const running = playable.filter((m) => m.status === 'running').length;
  const upcoming = playable.filter((m) => m.status === 'upcoming').length;
  const percentComplete =
    playable.length > 0 ? Math.round((finished / playable.length) * 100) : 0;

  // Aggregate per-team cumulative stats across all phases
  const agg = new Map<
    string,
    {
      teamId: string;
      played: number;
      wins: number;
      ties: number;
      losses: number;
      setsFor: number;
      setsAgainst: number;
      pointsFor: number;
      pointsAgainst: number;
    }
  >();
  for (const team of tournament.teams) {
    agg.set(team.id, {
      teamId: team.id,
      played: 0,
      wins: 0,
      ties: 0,
      losses: 0,
      setsFor: 0,
      setsAgainst: 0,
      pointsFor: 0,
      pointsAgainst: 0,
    });
  }

  for (const match of tournament.matches) {
    if (match.status !== 'finished' && match.status !== 'forfeit') continue;
    if (!match.homeTeamId || !match.awayTeamId) continue;
    const phase = phaseMap.get(match.phaseId);
    if (!phase) continue;

    const evalRes = evaluateMatch(match, phase.type, phase.rules);
    if (!evalRes.isComplete || !evalRes.winnerSide) continue;

    const h = agg.get(match.homeTeamId);
    const a = agg.get(match.awayTeamId);
    if (!h || !a) continue;

    h.played += 1;
    a.played += 1;
    h.setsFor += evalRes.homeSets;
    h.setsAgainst += evalRes.awaySets;
    a.setsFor += evalRes.awaySets;
    a.setsAgainst += evalRes.homeSets;
    h.pointsFor += evalRes.homePoints;
    h.pointsAgainst += evalRes.awayPoints;
    a.pointsFor += evalRes.awayPoints;
    a.pointsAgainst += evalRes.homePoints;

    if (evalRes.winnerSide === 'home') {
      h.wins += 1;
      a.losses += 1;
    } else if (evalRes.winnerSide === 'away') {
      a.wins += 1;
      h.losses += 1;
    } else {
      h.ties += 1;
      a.ties += 1;
    }
  }

  // Overall tournament ranking:
  // Assign explicit ranks from knockout final/placement matches first (latest phase first),
  // then Double-Out LB Final loser (3rd) & LB SF loser (4th), then remaining teams by wins/diff.
  const placedTeams = new Map<string, { rankHint: number; sourceLabel: string }>();
  const orderedPhasesDesc = [...tournament.phases].sort((a, b) => b.order - a.order);

  const assignPlacement = (teamId: string | null, rankHint: number, sourceLabel: string) => {
    if (!teamId || placedTeams.has(teamId)) return;
    placedTeams.set(teamId, { rankHint, sourceLabel });
  };

  for (const phase of orderedPhasesDesc) {
    const pm = tournament.matches.filter((m) => m.phaseId === phase.id);
    const isConsolation = phase.sourceRole === 'eliminated';
    const rankOffset = isConsolation ? 100 : 0;

    if (phase.type === 'double-out') {
      const gf2 = pm.find((m) => m.isBracketReset);
      const gf1 = pm.find((m) => m.bracketSection === 'grand-final' && !m.isBracketReset);
      const gf1Done = gf1 && (gf1.status === 'finished' || gf1.status === 'forfeit');
      const gf2Done = gf2 && (gf2.status === 'finished' || gf2.status === 'forfeit');

      let decidingFinal: Match | undefined;
      if (gf2) {
        // Bracket-reset mode: champion is only decided if WB champ wins GF1 OR GF2 finishes
        if (gf2Done) {
          decidingFinal = gf2;
        } else if (gf1Done && gf1.winnerSide === 'home') {
          decidingFinal = gf1;
        }
      } else if (gf1Done) {
        decidingFinal = gf1;
      }

      if (decidingFinal) {
        assignPlacement(decidingFinal.winnerTeamId, rankOffset + 1, `${phase.name} Champion`);
        assignPlacement(decidingFinal.loserTeamId, rankOffset + 2, `${phase.name} Runner-Up`);
      }

      // Double-Out naturally determines 3rd (LB Final loser) & 4th (LB penultimate loser)
      const lbMatches = pm.filter((m) => m.bracketSection === 'losers');
      if (lbMatches.length > 0) {
        const maxLbRound = Math.max(...lbMatches.map((m) => m.roundIndex));
        const lbFinal = lbMatches.find(
          (m) => m.roundIndex === maxLbRound && (m.status === 'finished' || m.status === 'forfeit')
        );
        if (lbFinal) {
          assignPlacement(lbFinal.loserTeamId, rankOffset + 3, `${phase.name} 3rd Place`);
        }
        const lbSemi = lbMatches.find(
          (m) =>
            m.roundIndex === maxLbRound - 1 &&
            (m.status === 'finished' || m.status === 'forfeit')
        );
        if (lbSemi) {
          assignPlacement(lbSemi.loserTeamId, rankOffset + 4, `${phase.name} 4th Place`);
        }

        // Assign earlier LB elimination tiers (5th-6th, 7th-8th, etc.) when full placement matches are not played
        let tierRank = 5;
        for (let r = maxLbRound - 2; r >= 0; r--) {
          const roundMatches = lbMatches.filter((m) => m.roundIndex === r);
          for (const m of roundMatches) {
            if (m.status === 'finished' || m.status === 'forfeit') {
              assignPlacement(m.loserTeamId, rankOffset + tierRank, `${phase.name} · LB R${r + 1}`);
            }
          }
          tierRank += Math.max(1, roundMatches.length);
        }
      }
    }

    // Explicit placement matches (Single-Out Final = 1, 3rd Place = 3, 5th Place = 5, etc.;
    // Double-Out Grand Final is handled explicitly above to respect Bracket Reset)
    const rankedMatches = pm
      .filter(
        (m) =>
          m.placementRank !== undefined &&
          !m.isBracketReset &&
          m.bracketSection !== 'grand-final' &&
          (m.status === 'finished' || m.status === 'forfeit')
      )
      .sort((a, b) => (a.placementRank ?? 999) - (b.placementRank ?? 999));

    for (const m of rankedMatches) {
      const r = m.placementRank!;
      assignPlacement(m.winnerTeamId, rankOffset + r, `${phase.name} · ${m.label}`);
      assignPlacement(m.loserTeamId, rankOffset + r + 1, `${phase.name} · ${m.label}`);
    }

    // Single-Out elimination tiers (e.g., Quarterfinal losers rank 5-8 above pool-eliminated teams!)
    if (phase.type === 'single-out') {
      const wbMatches = pm.filter((m) => m.bracketSection === 'winners');
      if (wbMatches.length > 0) {
        const maxRound = Math.max(...wbMatches.map((m) => m.roundIndex));
        for (let r = maxRound; r >= 0; r--) {
          const roundMatches = wbMatches.filter((m) => m.roundIndex === r);
          const tierRank = Math.pow(2, maxRound - r) + 1;
          const tierName =
            maxRound - r === 1
              ? 'Semifinal'
              : maxRound - r === 2
                ? 'Quarterfinal'
                : `Round of ${Math.pow(2, maxRound - r + 1)}`;
          for (const m of roundMatches) {
            if (m.status === 'finished' || m.status === 'forfeit') {
              assignPlacement(m.loserTeamId, rankOffset + tierRank, `${phase.name} · ${tierName}`);
            }
          }
        }
      }
    }
  }

  // Build sorted overall ranking list
  const overallRanking: OverallRankingRow[] = tournament.teams
    .map((team) => {
      const stats = agg.get(team.id)!;
      const placement = placedTeams.get(team.id);
      return {
        rank: 0,
        rankHint: placement?.rankHint ?? 500,
        sourceLabel: placement?.sourceLabel ?? 'Active / Pool',
        ...stats,
      };
    })
    .sort((a, b) => {
      if (a.rankHint !== b.rankHint) return a.rankHint - b.rankHint;
      if (b.wins !== a.wins) return b.wins - a.wins;
      const aSetDiff = a.setsFor - a.setsAgainst;
      const bSetDiff = b.setsFor - b.setsAgainst;
      if (bSetDiff !== aSetDiff) return bSetDiff - aSetDiff;
      const aPtDiff = a.pointsFor - a.pointsAgainst;
      const bPtDiff = b.pointsFor - b.pointsAgainst;
      if (bPtDiff !== aPtDiff) return bPtDiff - aPtDiff;
      return b.pointsFor - a.pointsFor;
    })
    .map(({ rankHint: _unused, ...row }, idx) => ({
      ...row,
      rank: idx + 1,
    }));

  // Team Statistics Highlights
  const stats: TeamStatHighlight[] = [];
  const activeTeams = [...agg.values()].filter((t) => t.played > 0);
  if (activeTeams.length > 0) {
    const topOffense = [...activeTeams].sort((a, b) => b.pointsFor - a.pointsFor)[0];
    stats.push({
      label: 'Top Scoring Offense',
      teamId: topOffense.teamId,
      value: `${topOffense.pointsFor} pts`,
      detail: `${(topOffense.pointsFor / topOffense.played).toFixed(1)} avg / match`,
    });

    const bestDefense = [...activeTeams].sort(
      (a, b) => a.pointsAgainst / a.played - b.pointsAgainst / b.played
    )[0];
    stats.push({
      label: 'Best Defense',
      teamId: bestDefense.teamId,
      value: `${(bestDefense.pointsAgainst / bestDefense.played).toFixed(1)} / match`,
      detail: `${bestDefense.pointsAgainst} conceded in ${bestDefense.played} matches`,
    });

    const bestWinRate = [...activeTeams].sort(
      (a, b) => b.wins / b.played - a.wins / a.played || b.wins - a.wins
    )[0];
    stats.push({
      label: 'Highest Win Rate',
      teamId: bestWinRate.teamId,
      value: `${Math.round((bestWinRate.wins / bestWinRate.played) * 100)}%`,
      detail: `${bestWinRate.wins}W – ${bestWinRate.ties}T – ${bestWinRate.losses}L`,
    });

    const bestDiff = [...activeTeams].sort(
      (a, b) => b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst)
    )[0];
    const diffVal = bestDiff.pointsFor - bestDiff.pointsAgainst;
    stats.push({
      label: 'Best Point Differential',
      teamId: bestDiff.teamId,
      value: `${diffVal >= 0 ? '+' : ''}${diffVal}`,
      detail: `${bestDiff.pointsFor} for / ${bestDiff.pointsAgainst} against`,
    });
  }

  return {
    poolStandings,
    crossGroupBestNext,
    overallRanking,
    progress: {
      totalPlayable: playable.length,
      finished,
      running,
      upcoming,
      percentComplete,
    },
    stats,
  };
}
