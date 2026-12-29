import { describe, expect, it } from 'vitest';
import { evaluateMatch, normalizeMatchRules } from '../scoring';
import { SPORT_PRESETS } from '../presets';
import { createEmptyMatch } from '../generators/poolGenerator';

describe('scoring engine', () => {
  it('enforces tie rules strictly (only allowed in timed 1-set pool games)', () => {
    const volleyball = normalizeMatchRules('pool', {
      ...SPORT_PRESETS.volleyball.poolRules,
      allowTie: true,
    });
    expect(volleyball.allowTie).toBe(false);

    const knockoutTimed = normalizeMatchRules('single-out', {
      ...SPORT_PRESETS.soccer.poolRules,
      allowTie: true,
    });
    expect(knockoutTimed.allowTie).toBe(false);

    const poolTimed = normalizeMatchRules('pool', {
      ...SPORT_PRESETS.soccer.poolRules,
      allowTie: true,
    });
    expect(poolTimed.allowTie).toBe(true);
  });

  it('evaluates timed 1-set pool tie and knockout overtime/tiebreak', () => {
    const match = createEmptyMatch({
      id: 'm1',
      phaseId: 'p1',
      roundIndex: 0,
      matchIndex: 0,
      label: 'M1',
      homeSource: { kind: 'team', teamId: 't1' },
      awaySource: { kind: 'team', teamId: 't2' },
      homeTeamId: 't1',
      awayTeamId: 't2',
      sets: [{ home: 2, away: 2 }],
    });

    const poolRes = evaluateMatch(match, 'pool', SPORT_PRESETS.soccer.poolRules);
    expect(poolRes.isComplete).toBe(true);
    expect(poolRes.winnerSide).toBe('tie');

    const koUnresolved = evaluateMatch(match, 'single-out', SPORT_PRESETS.soccer.knockoutRules);
    expect(koUnresolved.isComplete).toBe(false);
    expect(koUnresolved.needsTiebreak).toBe(true);

    const koResolved = evaluateMatch(
      { ...match, tiebreak: { home: 4, away: 3, label: 'Penalties' } },
      'single-out',
      SPORT_PRESETS.soccer.knockoutRules
    );
    expect(koResolved.isComplete).toBe(true);
    expect(koResolved.winnerSide).toBe('home');
  });

  it('enforces Best-of-3 volleyball win-by-2 and point cap', () => {
    const rules = SPORT_PRESETS.volleyball.poolRules; // Best of 3, to 25, winByTwo, cap 30
    const incomplete = createEmptyMatch({
      id: 'v1',
      phaseId: 'p1',
      roundIndex: 0,
      matchIndex: 0,
      label: 'V1',
      homeSource: { kind: 'team', teamId: 't1' },
      awaySource: { kind: 'team', teamId: 't2' },
      sets: [
        { home: 25, away: 24 }, // not win by 2 and below cap 30
        { home: 25, away: 20 },
      ],
    });
    expect(evaluateMatch(incomplete, 'pool', rules).isComplete).toBe(false);

    const capWin = createEmptyMatch({
      ...incomplete,
      sets: [
        { home: 30, away: 29 }, // hits cap 30 -> valid set win!
        { home: 25, away: 20 },
      ],
    });
    const res = evaluateMatch(capWin, 'pool', rules);
    expect(res.isComplete).toBe(true);
    expect(res.winnerSide).toBe('home');
    expect(res.homeSets).toBe(2);
    expect(res.awaySets).toBe(0);
  });

  it('evaluates forfeit with configured forfeitScore', () => {
    const match = createEmptyMatch({
      id: 'f1',
      phaseId: 'p1',
      roundIndex: 0,
      matchIndex: 0,
      label: 'F1',
      homeSource: { kind: 'team', teamId: 't1' },
      awaySource: { kind: 'team', teamId: 't2' },
      status: 'forfeit',
      forfeitWinner: 'away',
    });
    const res = evaluateMatch(match, 'pool', SPORT_PRESETS.volleyball.poolRules);
    expect(res.isComplete).toBe(true);
    expect(res.winnerSide).toBe('away');
    expect(res.awaySets).toBe(2);
    expect(res.awayPoints).toBe(50);
  });
});
