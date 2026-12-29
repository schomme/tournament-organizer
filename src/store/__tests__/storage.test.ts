import { describe, expect, it } from 'vitest';
import {
  createDemoTournament,
  exportTournamentJson,
  parseImportedTournamentJson,
} from '../storage';
import { computeTournamentAnalysis } from '../../engine';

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
});
