import {
  evaluateMatch,
  formatSlotLabel,
  type Tournament,
  type TournamentAnalysis,
} from '../engine';

function csvEscape(value: string | number | null | undefined): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

function toCsvRow(cells: Array<string | number | null | undefined>): string {
  return cells.map(csvEscape).join(',');
}

export function buildStandingsCsv(
  tournament: Tournament,
  analysis: TournamentAnalysis
): string {
  const teamsById = new Map(tournament.teams.map((t) => [t.id, t]));
  const lines: string[] = [];

  // Overall Ranking Section
  lines.push(
    toCsvRow([
      'Section',
      'Group',
      'Rank',
      'Team',
      'Status / Placement',
      'Played',
      'Wins',
      'Ties',
      'Losses',
      'Points',
      'Sets For',
      'Sets Against',
      'Score For',
      'Score Against',
      'Score Diff',
    ])
  );

  for (const row of analysis.overallRanking) {
    const team = teamsById.get(row.teamId);
    lines.push(
      toCsvRow([
        'Overall Ranking',
        '',
        row.rank,
        team?.name ?? row.teamId,
        row.sourceLabel,
        row.played,
        row.wins,
        row.ties,
        row.losses,
        '',
        row.setsFor,
        row.setsAgainst,
        row.pointsFor,
        row.pointsAgainst,
        row.pointsFor - row.pointsAgainst,
      ])
    );
  }

  // Per-Phase Pool Standings
  for (const phase of [...tournament.phases].sort((a, b) => a.order - b.order)) {
    if (phase.type !== 'pool') continue;
    const byGroup = analysis.poolStandings[phase.id] ?? {};
    for (const group of phase.groups) {
      const rows = byGroup[group.id] ?? [];
      for (const row of rows) {
        const team = teamsById.get(row.teamId);
        lines.push(
          toCsvRow([
            phase.name,
            group.name,
            row.rank,
            team?.name ?? row.teamId,
            '',
            row.played,
            row.wins,
            row.ties,
            row.losses,
            row.tournamentPoints,
            row.setsFor,
            row.setsAgainst,
            row.pointsFor,
            row.pointsAgainst,
            row.pointDiff,
          ])
        );
      }
    }
  }

  return lines.join('\r\n');
}

export function buildScheduleCsv(tournament: Tournament): string {
  const teamsById = new Map(tournament.teams.map((t) => [t.id, t]));
  const phasesById = new Map(tournament.phases.map((p) => [p.id, p]));
  const fieldsById = new Map(tournament.fields.map((f) => [f.id, f]));
  const matchesById = new Map(tournament.matches.map((m) => [m.id, m]));

  const lines: string[] = [
    toCsvRow([
      'Order',
      'Phase',
      'Match',
      'Field',
      'Scheduled Time',
      'Status',
      'Home',
      'Away',
      'Home Score',
      'Away Score',
      'Sets Detail',
      'Tiebreak',
    ]),
  ];

  const orderedIds = [
    ...tournament.matchQueueOrder,
    ...tournament.matches
      .map((m) => m.id)
      .filter((id) => !tournament.matchQueueOrder.includes(id)),
  ];

  orderedIds.forEach((mId, idx) => {
    const m = matchesById.get(mId);
    if (!m || m.status === 'skipped') return;
    const phase = phasesById.get(m.phaseId);
    const evalRes = phase ? evaluateMatch(m, phase.type, phase.rules) : null;
    const multiSet = (phase?.rules.bestOfSets ?? 1) > 1;
    const homeScore =
      m.status === 'upcoming' || m.status === 'bye'
        ? ''
        : multiSet && evalRes
          ? evalRes.homeSets
          : (m.sets[0]?.home ?? 0);
    const awayScore =
      m.status === 'upcoming' || m.status === 'bye'
        ? ''
        : multiSet && evalRes
          ? evalRes.awaySets
          : (m.sets[0]?.away ?? 0);

    lines.push(
      toCsvRow([
        idx + 1,
        phase?.name ?? '',
        m.label,
        m.fieldId ? (fieldsById.get(m.fieldId)?.name ?? '') : '',
        m.computedScheduledTime ? m.computedScheduledTime.replace('T', ' ') : '',
        m.status,
        formatSlotLabel(m.homeSource, teamsById, m.homeTeamId),
        formatSlotLabel(m.awaySource, teamsById, m.awayTeamId),
        homeScore,
        awayScore,
        m.sets.map((s) => `${s.home}-${s.away}`).join(' / '),
        m.tiebreak ? `${m.tiebreak.home}-${m.tiebreak.away}` : '',
      ])
    );
  });

  return lines.join('\r\n');
}

export function downloadCsv(filename: string, csvContent: string): void {
  // Prepend UTF-8 BOM so Excel opens accented/German characters cleanly
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
