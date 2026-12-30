import { describe, expect, it } from 'vitest';
import {
  createDemoTournament,
  createFinishedVolleyball16Example,
  exportTournamentJson,
  parseImportedTournamentJson,
} from '../storage';
import { computeTournamentAnalysis } from '../../engine';
import { buildScheduleCsv, buildStandingsCsv } from '../../utils/csvExport';

describe('storage and demo tournament', () => {
  it('creates a valid demo tournament with live matches and round-trips through JSON export/import', () => {
    const demo = createDemoTournament();
    const analysis = computeTournamentAnalysis(demo);

    expect(demo.teams.length).toBe(8);
    expect(demo.phases.length).toBe(2);
    expect(demo.phases[1].type).toBe('double-out');
    expect(analysis.progress.running).toBe(2);
    expect(analysis.progress.finished).toBe(4);

    const json = exportTournamentJson(demo);
    const imported = parseImportedTournamentJson(json, new Set([demo.id]));
    expect(imported.error).toBeUndefined();
    expect(imported.tournament).toBeDefined();
    // ID collision should safely remap ID while preserving name & teams
    expect(imported.tournament!.id).not.toBe(demo.id);
    expect(imported.tournament!.name).toBe(demo.name);
    expect(imported.tournament!.teams.length).toBe(8);
  });

  it('rejects malformed or unsupported schema versions on JSON import', () => {
    const bad = parseImportedTournamentJson('{"schemaVersion": 99}', new Set());
    expect(bad.error).toContain('Unsupported');

    const invalid = parseImportedTournamentJson('not json', new Set());
    expect(invalid.error).toBeDefined();
  });

  it('creates a 100% finished 16-team Volleyball example (4 timed 15-min pools -> QF Single Out + 3rd place)', () => {
    const ex = createFinishedVolleyball16Example();
    const analysis = computeTournamentAnalysis(ex);

    expect(ex.teams.length).toBe(16);
    expect(ex.sportPresetId).toBe('volleyball');
    expect(ex.phases.length).toBe(2);

    const pool = ex.phases[0];
    const ko = ex.phases[1];
    expect(pool.type).toBe('pool');
    expect(pool.groups.length).toBe(4);
    expect(pool.rules.bestOfSets).toBe(1);
    expect(pool.rules.mode).toBe('time');
    expect(pool.rules.durationMinutes).toBe(15);

    expect(ko.type).toBe('single-out');
    expect(ko.knockoutConfig?.placementMode).toBe('third-place');

    // 24 pool matches + 4 QF + 2 SF + 1 Final + 1 3rd Place = 32 matches, all finished!
    expect(analysis.progress.totalPlayable).toBe(32);
    expect(analysis.progress.finished).toBe(32);
    expect(analysis.progress.percentComplete).toBe(100);

    // Verify cross-seeding: no Quarterfinal pits two teams from the same group
    const qfs = ex.matches.filter(
      (m) => m.phaseId === ko.id && m.bracketSection === 'winners' && m.roundIndex === 0
    );
    expect(qfs.length).toBe(4);
    for (const qf of qfs) {
      expect(qf.homeTeamId).not.toBeNull();
      expect(qf.awayTeamId).not.toBeNull();
      if (qf.homeSource.kind === 'pool-rank' && qf.awaySource.kind === 'pool-rank') {
        expect(qf.homeSource.groupId).not.toBe(qf.awaySource.groupId);
      }
    }

    // Verify 3rd place match and final both have resolved teams and winners
    const thirdPlace = ex.matches.find(
      (m) => m.phaseId === ko.id && m.bracketSection === 'placement' && m.placementRank === 3
    );
    expect(thirdPlace?.status).toBe('finished');
    expect(thirdPlace?.winnerTeamId).not.toBeNull();
    expect(analysis.overallRanking[0].rank).toBe(1);
    expect(analysis.overallRanking[2].rank).toBe(3);

    // Ranks 5-8 must be the 4 Quarterfinalists (above the 8 pool-eliminated teams!)
    for (let i = 4; i <= 7; i++) {
      expect(analysis.overallRanking[i].sourceLabel).toContain('Quarterfinal');
    }
    for (let i = 8; i <= 15; i++) {
      expect(analysis.overallRanking[i].sourceLabel).toBe('Active / Pool');
    }

    // CSV exports generate clean rows for Standings & Schedule
    const standingsCsv = buildStandingsCsv(ex, analysis);
    expect(standingsCsv).toContain('Overall Ranking');
    expect(standingsCsv).toContain('Spike Force');

    const scheduleCsv = buildScheduleCsv(ex);
    expect(scheduleCsv).toContain('Quarterfinal 1');
    expect(scheduleCsv).toContain('3rd Place');
  });
});
