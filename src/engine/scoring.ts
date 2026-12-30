import type { Match, MatchRules, PhaseType, SetScore } from './types';

export interface MatchEvaluation {
  homeSets: number;
  awaySets: number;
  homePoints: number;
  awayPoints: number;
  winnerSide: 'home' | 'away' | 'tie' | null;
  isComplete: boolean;
  needsTiebreak: boolean;
  validationError: string | null;
}

/**
 * Enforces domain invariants on MatchRules:
 * - bestOfSets is an odd integer >= 1
 * - allowTie is only permitted for pool phases with timed 1-set matches
 */
export function normalizeMatchRules(phaseType: PhaseType, rules: MatchRules): MatchRules {
  let bestOfSets = Math.max(1, Math.floor(rules.bestOfSets || 1));
  if (bestOfSets % 2 === 0) {
    bestOfSets += 1;
  }
  const canTie = phaseType === 'pool' && bestOfSets === 1 && rules.mode === 'time';
  const targetPoints = Math.max(1, Math.floor(rules.targetPoints || 1));
  const decidingSetTargetPoints =
    bestOfSets > 1 &&
    rules.mode === 'points' &&
    rules.decidingSetTargetPoints !== null &&
    rules.decidingSetTargetPoints !== undefined
      ? Math.max(1, Math.floor(rules.decidingSetTargetPoints))
      : null;
  const pointCap =
    rules.pointCap !== null && rules.pointCap !== undefined
      ? Math.max(targetPoints, Math.floor(rules.pointCap))
      : null;

  return {
    ...rules,
    bestOfSets,
    targetPoints,
    decidingSetTargetPoints,
    pointCap,
    durationMinutes: Math.max(1, Math.floor(rules.durationMinutes || 1)),
    allowTie: canTie ? Boolean(rules.allowTie) : false,
  };
}

export function setsNeededToWin(bestOfSets: number): number {
  return Math.floor(Math.max(1, bestOfSets) / 2) + 1;
}

export function evaluateSet(
  set: SetScore,
  rules: MatchRules,
  isTimeMode: boolean,
  isDecidingSet = false
): { winner: 'home' | 'away' | 'tie' | null; complete: boolean } {
  const { home, away } = set;
  if (home < 0 || away < 0) {
    return { winner: null, complete: false };
  }

  if (isTimeMode) {
    if (home > away) return { winner: 'home', complete: true };
    if (away > home) return { winner: 'away', complete: true };
    return { winner: 'tie', complete: true };
  }

  // Points mode (use decidingSetTargetPoints on the final deciding set if configured, e.g. 15 in Volleyball)
  const effectiveTarget =
    isDecidingSet && rules.decidingSetTargetPoints
      ? rules.decidingSetTargetPoints
      : rules.targetPoints;
  const effectiveCap =
    rules.pointCap !== null && rules.pointCap !== undefined
      ? isDecidingSet && rules.decidingSetTargetPoints && rules.decidingSetTargetPoints < rules.targetPoints
        ? Math.max(effectiveTarget, rules.pointCap - (rules.targetPoints - effectiveTarget))
        : rules.pointCap
      : null;

  const leader = Math.max(home, away);
  const trailer = Math.min(home, away);
  const diff = leader - trailer;

  if (leader < effectiveTarget) {
    return { winner: null, complete: false };
  }

  if (rules.winByTwo) {
    const reachedCap = effectiveCap !== null && leader >= effectiveCap;
    if (diff < 2 && !reachedCap) {
      return { winner: null, complete: false };
    }
    if (diff === 0) {
      return { winner: null, complete: false };
    }
  } else if (diff === 0) {
    return { winner: null, complete: false };
  }

  return {
    winner: home > away ? 'home' : 'away',
    complete: true,
  };
}

export function evaluateMatch(
  match: Match,
  phaseType: PhaseType,
  rawRules: MatchRules
): MatchEvaluation {
  const rules = normalizeMatchRules(phaseType, rawRules);
  const requiredSets = setsNeededToWin(rules.bestOfSets);

  if (match.status === 'bye') {
    const winnerSide = match.homeTeamId ? 'home' : match.awayTeamId ? 'away' : null;
    return {
      homeSets: winnerSide === 'home' ? requiredSets : 0,
      awaySets: winnerSide === 'away' ? requiredSets : 0,
      homePoints: 0,
      awayPoints: 0,
      winnerSide,
      isComplete: winnerSide !== null,
      needsTiebreak: false,
      validationError: null,
    };
  }

  if (match.status === 'forfeit' && match.forfeitWinner) {
    const w = match.forfeitWinner;
    const homeSets = w === 'home' ? requiredSets : 0;
    const awaySets = w === 'away' ? requiredSets : 0;
    const homePoints =
      w === 'home' ? rules.forfeitScore.winner * requiredSets : rules.forfeitScore.loser * requiredSets;
    const awayPoints =
      w === 'away' ? rules.forfeitScore.winner * requiredSets : rules.forfeitScore.loser * requiredSets;
    return {
      homeSets,
      awaySets,
      homePoints,
      awayPoints,
      winnerSide: w,
      isComplete: true,
      needsTiebreak: false,
      validationError: null,
    };
  }

  const isTimeMode = rules.mode === 'time';
  let homeSets = 0;
  let awaySets = 0;
  let homePoints = 0;
  let awayPoints = 0;

  for (let sIdx = 0; sIdx < match.sets.length; sIdx++) {
    const s = match.sets[sIdx];
    const isDecidingSet = rules.bestOfSets > 1 && sIdx === rules.bestOfSets - 1;
    homePoints += s.home;
    awayPoints += s.away;
    const res = evaluateSet(s, rules, isTimeMode, isDecidingSet);
    if (res.complete) {
      if (res.winner === 'home') homeSets += 1;
      else if (res.winner === 'away') awaySets += 1;
    }
  }

  // Single-set timed match
  if (rules.bestOfSets === 1 && isTimeMode) {
    const set0 = match.sets[0] ?? { home: 0, away: 0 };
    if (set0.home > set0.away) {
      return {
        homeSets: 1,
        awaySets: 0,
        homePoints,
        awayPoints,
        winnerSide: 'home',
        isComplete: true,
        needsTiebreak: false,
        validationError: null,
      };
    }
    if (set0.away > set0.home) {
      return {
        homeSets: 0,
        awaySets: 1,
        homePoints,
        awayPoints,
        winnerSide: 'away',
        isComplete: true,
        needsTiebreak: false,
        validationError: null,
      };
    }

    // Tied regulation score
    if (rules.allowTie) {
      return {
        homeSets: 0,
        awaySets: 0,
        homePoints,
        awayPoints,
        winnerSide: 'tie',
        isComplete: true,
        needsTiebreak: false,
        validationError: null,
      };
    }

    // Ties not allowed (knockout or no-tie pool): check overtime/tiebreak score
    if (match.tiebreak && match.tiebreak.home !== match.tiebreak.away) {
      const tbWinner = match.tiebreak.home > match.tiebreak.away ? 'home' : 'away';
      return {
        homeSets: tbWinner === 'home' ? 1 : 0,
        awaySets: tbWinner === 'away' ? 1 : 0,
        homePoints: homePoints + match.tiebreak.home,
        awayPoints: awayPoints + match.tiebreak.away,
        winnerSide: tbWinner,
        isComplete: true,
        needsTiebreak: false,
        validationError: null,
      };
    }

    return {
      homeSets: 0,
      awaySets: 0,
      homePoints,
      awayPoints,
      winnerSide: null,
      isComplete: false,
      needsTiebreak: true,
      validationError: 'Match is tied. Enter an overtime/tiebreak score to decide the winner.',
    };
  }

  // Multi-set or Points mode
  if (homeSets >= requiredSets && homeSets > awaySets) {
    return {
      homeSets,
      awaySets,
      homePoints,
      awayPoints,
      winnerSide: 'home',
      isComplete: true,
      needsTiebreak: false,
      validationError: null,
    };
  }
  if (awaySets >= requiredSets && awaySets > homeSets) {
    return {
      homeSets,
      awaySets,
      homePoints,
      awayPoints,
      winnerSide: 'away',
      isComplete: true,
      needsTiebreak: false,
      validationError: null,
    };
  }

  // Multi-set timed match tied after all sets -> allow tiebreak
  if (isTimeMode && match.sets.length >= rules.bestOfSets && homeSets === awaySets) {
    if (match.tiebreak && match.tiebreak.home !== match.tiebreak.away) {
      const tbWinner = match.tiebreak.home > match.tiebreak.away ? 'home' : 'away';
      return {
        homeSets: homeSets + (tbWinner === 'home' ? 1 : 0),
        awaySets: awaySets + (tbWinner === 'away' ? 1 : 0),
        homePoints: homePoints + match.tiebreak.home,
        awayPoints: awayPoints + match.tiebreak.away,
        winnerSide: tbWinner,
        isComplete: true,
        needsTiebreak: false,
        validationError: null,
      };
    }
    return {
      homeSets,
      awaySets,
      homePoints,
      awayPoints,
      winnerSide: null,
      isComplete: false,
      needsTiebreak: true,
      validationError: 'Sets are tied. Enter an overtime/tiebreak score to decide the winner.',
    };
  }

  return {
    homeSets,
    awaySets,
    homePoints,
    awayPoints,
    winnerSide: null,
    isComplete: false,
    needsTiebreak: false,
    validationError: `A team must win ${requiredSets} set${requiredSets > 1 ? 's' : ''} (${
      isTimeMode
        ? 'timed'
        : `first to ${rules.targetPoints}${rules.winByTwo ? ', win by 2' : ''}`
    }).`,
  };
}
