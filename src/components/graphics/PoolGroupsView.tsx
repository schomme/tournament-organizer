import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Check, Radio } from 'lucide-react';
import type { Phase, StandingRow, Team, Tournament, TournamentAnalysis } from '../../engine';
import { evaluateMatch } from '../../engine';
import { useTournamentStore } from '../../store/useTournamentStore';
import { useTranslation } from '../../i18n/useTranslation';
import { TeamBadge } from '../common/TeamBadge';
import { MatchTimerBadge } from '../common/MatchTimerBadge';

interface PoolGroupsViewProps {
  tournament: Tournament;
  phase: Phase;
  analysis: TournamentAnalysis;
  readOnly?: boolean;
  projectorMode?: boolean;
  onSelectMatch?: (matchId: string) => void;
  highlightedTeamId?: string | null;
  onToggleHighlightTeam?: (teamId: string) => void;
}

function ManualTieBreakResolver({
  tournamentId,
  phaseId,
  tieKey,
  rows,
  teamsById,
}: {
  tournamentId: string;
  phaseId: string;
  tieKey: string;
  rows: StandingRow[];
  teamsById: Map<string, Team>;
}) {
  const { t } = useTranslation();
  const setManualTieBreakOrder = useTournamentStore((s) => s.setManualTieBreakOrder);
  const tiedRows = rows.filter((r) => r.needsManualTieBreak);
  const [draftOrder, setDraftOrder] = useState<string[]>(() => rows.map((r) => r.teamId));

  if (tiedRows.length < 2) return null;

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draftOrder.length) return;
    const next = [...draftOrder];
    [next[idx], next[target]] = [next[target], next[idx]];
    setDraftOrder(next);
  };

  return (
    <div className="mt-3 rounded-xl border border-warning/40 bg-warning/10 p-3">
      <div className="flex items-center gap-2 text-xs font-bold text-warning">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        {t('manualTieBreakTitle')}
      </div>
      <div className="mt-2 space-y-1.5">
        {draftOrder.map((teamId, idx) => {
          const team = teamsById.get(teamId);
          return (
            <div
              key={teamId}
              className="flex items-center justify-between rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs"
            >
              <span className="font-semibold text-fg">
                #{idx + 1} {team?.name ?? teamId}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => move(idx, -1)}
                  disabled={idx === 0}
                  aria-label={t('ariaMoveUp')}
                  className="rounded p-1 text-fg-muted hover:bg-surface-elevated hover:text-fg disabled:opacity-30"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => move(idx, 1)}
                  disabled={idx === draftOrder.length - 1}
                  aria-label={t('ariaMoveDown')}
                  className="rounded p-1 text-fg-muted hover:bg-surface-elevated hover:text-fg disabled:opacity-30"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        onClick={() => setManualTieBreakOrder(tournamentId, phaseId, tieKey, draftOrder)}
        className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-warning px-3 py-1.5 text-xs font-bold text-slate-950 hover:opacity-90"
      >
        <Check className="h-3.5 w-3.5" />
        {t('applyManualTieBreak')}
      </button>
    </div>
  );
}

export function PoolGroupsView({
  tournament,
  phase,
  analysis,
  readOnly = false,
  projectorMode = false,
  onSelectMatch,
  highlightedTeamId = null,
  onToggleHighlightTeam,
}: PoolGroupsViewProps) {
  const { t, language } = useTranslation();
  const teamsById = useMemo(
    () => new Map(tournament.teams.map((tm) => [tm.id, tm])),
    [tournament.teams]
  );
  const fieldsById = useMemo(
    () => new Map(tournament.fields.map((f) => [f.id, f])),
    [tournament.fields]
  );

  const standingsByGroup = analysis.poolStandings[phase.id] ?? {};
  const crossGroupBest = analysis.crossGroupBestNext[phase.id] ?? [];
  const showSets = phase.rules.bestOfSets > 1;
  const advCount = phase.poolConfig?.advancePerGroup ?? 0;

  return (
    <div className="space-y-6">
      <div
        className={`grid gap-5 ${
          projectorMode
            ? phase.groups.length <= 2
              ? 'grid-cols-1 lg:grid-cols-2'
              : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
            : 'grid-cols-1 lg:grid-cols-2'
        }`}
      >
        {phase.groups.map((group) => {
          const rows = standingsByGroup[group.id] ?? [];
          const matches = tournament.matches.filter(
            (m) => m.phaseId === phase.id && m.groupId === group.id
          );
          const runningCount = matches.filter((m) => m.status === 'running').length;
          const finishedCount = matches.filter(
            (m) => m.status === 'finished' || m.status === 'forfeit'
          ).length;
          const displayGroupName =
            language === 'de' ? group.name.replace(/^Group\b/, 'Gruppe') : group.name;

          return (
            <div
              key={group.id}
              className="print-card flex flex-col rounded-2xl border border-border bg-surface shadow-xs overflow-hidden"
            >
              {/* Group Header */}
              <div className="flex items-center justify-between border-b border-border bg-surface-elevated/60 px-4 py-3">
                <div className="flex items-center gap-2">
                  <h3 className={projectorMode ? 'text-lg font-extrabold text-fg' : 'text-base font-bold text-fg'}>
                    {displayGroupName}
                  </h3>
                  <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-fg-muted border border-border tabular-nums">
                    {t('doneCount', { done: finishedCount, total: matches.length })}
                  </span>
                </div>
                {runningCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-live/15 px-2.5 py-0.5 text-xs font-bold text-live">
                    <span className="h-2 w-2 rounded-full bg-live animate-live-dot" />
                    {t('liveCount', { count: runningCount })}
                  </span>
                )}
              </div>

              {/* Standings Table */}
              <div className="overflow-x-auto">
                <table className={`w-full text-left ${projectorMode ? 'text-sm' : 'text-xs'}`}>
                  <thead>
                    <tr className="border-b border-border text-[11px] uppercase tracking-wider text-fg-muted">
                      <th className="py-2 pl-4 pr-2">#</th>
                      <th className="py-2 pr-2">{t('colTeam')}</th>
                      <th className="px-2 py-2 text-center">{t('colPlayed')}</th>
                      <th className="px-1.5 py-2 text-center">{t('colWins')}</th>
                      {phase.rules.allowTie && (
                        <th className="px-1.5 py-2 text-center">{t('colTies')}</th>
                      )}
                      <th className="px-1.5 py-2 text-center">{t('colLosses')}</th>
                      {showSets && <th className="px-2 py-2 text-center">{t('colSets')}</th>}
                      <th className="px-2 py-2 text-center">{t('colDiff')}</th>
                      <th className="py-2 pl-2 pr-4 text-right">{t('colPts')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 tabular-nums">
                    {rows.map((row) => {
                      const isAdvancing = advCount > 0 && row.rank <= advCount;
                      const team = teamsById.get(row.teamId);
                      const isHighlighted = highlightedTeamId === row.teamId;
                      return (
                        <tr
                          key={row.teamId}
                          onClick={() => onToggleHighlightTeam?.(row.teamId)}
                          className={`${
                            onToggleHighlightTeam ? 'cursor-pointer' : ''
                          } ${
                            isHighlighted
                              ? 'bg-accent/15 ring-1 ring-inset ring-accent'
                              : highlightedTeamId
                                ? 'opacity-60'
                                : isAdvancing
                                  ? 'bg-live/5'
                                  : ''
                          } hover:bg-surface-elevated/60`}
                        >
                          <td className="relative py-2.5 pl-4 pr-2 font-bold text-fg-muted">
                            {isAdvancing && (
                              <span className="absolute left-0 top-1 bottom-1 w-1 rounded-r bg-live" />
                            )}
                            {row.rank}
                            {row.needsManualTieBreak && (
                              <span className="ml-1 text-warning">*</span>
                            )}
                          </td>
                          <td className="py-2.5 pr-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 shrink-0 rounded-full"
                                style={{ backgroundColor: team?.color ?? '#64748b' }}
                              />
                              <span className="font-semibold text-fg truncate max-w-[160px]">
                                {team?.name ?? row.teamId}
                              </span>
                            </div>
                          </td>
                          <td className="px-2 py-2.5 text-center text-fg-muted">{row.played}</td>
                          <td className="px-1.5 py-2.5 text-center text-fg">{row.wins}</td>
                          {phase.rules.allowTie && (
                            <td className="px-1.5 py-2.5 text-center text-fg-muted">{row.ties}</td>
                          )}
                          <td className="px-1.5 py-2.5 text-center text-fg-muted">{row.losses}</td>
                          {showSets && (
                            <td className="px-2 py-2.5 text-center text-fg-muted">
                              {row.setsFor}:{row.setsAgainst}
                            </td>
                          )}
                          <td className="px-2 py-2.5 text-center text-fg-muted">
                            {row.pointDiff > 0 ? `+${row.pointDiff}` : row.pointDiff}
                          </td>
                          <td className="py-2.5 pl-2 pr-4 text-right font-extrabold text-fg">
                            {row.tournamentPoints}
                          </td>
                        </tr>
                      );
                    })}
                    {rows.length === 0 && (
                      <tr>
                        <td colSpan={9} className="py-6 text-center text-fg-muted italic">
                          {t('waitingUpstreamTeams')}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {!readOnly && rows.some((r) => r.needsManualTieBreak) && (
                <div className="px-4 pb-3">
                  <ManualTieBreakResolver
                    tournamentId={tournament.id}
                    phaseId={phase.id}
                    tieKey={group.id}
                    rows={rows}
                    teamsById={teamsById}
                  />
                </div>
              )}

              {!projectorMode && matches.length > 0 && (
                <div className="border-t border-border bg-surface-elevated/40 px-4 py-3">
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                    {t('groupMatchesTitle')}
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {matches.map((m) => {
                      const evalRes = evaluateMatch(m, phase.type, phase.rules);
                      const field = m.fieldId ? fieldsById.get(m.fieldId) : null;
                      const involvesHighlighted = Boolean(
                        highlightedTeamId &&
                          (m.homeTeamId === highlightedTeamId || m.awayTeamId === highlightedTeamId)
                      );
                      return (
                        <div
                          key={m.id}
                          role={!readOnly && onSelectMatch ? 'button' : undefined}
                          tabIndex={!readOnly && onSelectMatch ? 0 : undefined}
                          onClick={() => !readOnly && onSelectMatch?.(m.id)}
                          onKeyDown={(e) => {
                            if (!readOnly && onSelectMatch && (e.key === 'Enter' || e.key === ' ')) {
                              e.preventDefault();
                              onSelectMatch(m.id);
                            }
                          }}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-all ${
                            !readOnly && onSelectMatch ? 'cursor-pointer hover:border-accent' : ''
                          } ${
                            involvesHighlighted
                              ? 'border-accent bg-accent/10 ring-1 ring-accent'
                              : highlightedTeamId
                                ? 'opacity-45 border-border/60 bg-surface/60'
                                : m.status === 'running'
                                  ? 'border-live/50 bg-live/10'
                                  : m.status === 'finished' || m.status === 'forfeit'
                                    ? 'border-border bg-surface'
                                    : 'border-border/60 bg-surface/60'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center justify-between gap-1">
                              <TeamBadge
                                source={m.homeSource}
                                resolvedTeamId={m.homeTeamId}
                                teamsById={teamsById}
                                highlight={m.winnerSide === 'home'}
                                size="sm"
                              />
                              <span className="font-mono font-bold tabular-nums text-fg">
                                {m.status === 'upcoming'
                                  ? '–'
                                  : showSets
                                    ? evalRes.homeSets
                                    : (m.sets[0]?.home ?? 0)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-1">
                              <TeamBadge
                                source={m.awaySource}
                                resolvedTeamId={m.awayTeamId}
                                teamsById={teamsById}
                                highlight={m.winnerSide === 'away'}
                                size="sm"
                              />
                              <span className="font-mono font-bold tabular-nums text-fg">
                                {m.status === 'upcoming'
                                  ? '–'
                                  : showSets
                                    ? evalRes.awaySets
                                    : (m.sets[0]?.away ?? 0)}
                              </span>
                            </div>
                          </div>
                          {m.status === 'running' && (
                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-live">
                                <Radio className="h-3 w-3 animate-live-dot" />
                                {field?.name ?? t('badgeLive')}
                              </span>
                              <MatchTimerBadge timer={m.timer} rules={phase.rules} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {phase.poolConfig && phase.poolConfig.advanceBestNextCount > 0 && crossGroupBest.length > 0 && (
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <h3 className="text-sm font-bold text-fg">
            {t('bestNextPlacedTitle', { count: phase.poolConfig.advanceBestNextCount })}
          </h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-xs tabular-nums">
              <thead>
                <tr className="border-b border-border text-[11px] uppercase text-fg-muted">
                  <th className="py-1.5 pr-2">#</th>
                  <th className="py-1.5 pr-2">{t('colTeam')}</th>
                  <th className="px-2 py-1.5 text-center">{t('colPlayed')}</th>
                  <th className="px-2 py-1.5 text-center">{t('colPts')}</th>
                  <th className="px-2 py-1.5 text-center">{t('colDiff')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {crossGroupBest.map((row) => {
                  const team = teamsById.get(row.teamId);
                  const qualifies = row.rank <= (phase.poolConfig?.advanceBestNextCount ?? 0);
                  return (
                    <tr key={row.teamId} className={qualifies ? 'bg-live/5' : ''}>
                      <td className="py-2 pr-2 font-bold">{row.rank}</td>
                      <td className="py-2 pr-2 font-semibold text-fg">
                        {team?.name ?? row.teamId}
                      </td>
                      <td className="px-2 py-2 text-center text-fg-muted">{row.played}</td>
                      <td className="px-2 py-2 text-center font-bold">{row.tournamentPoints}</td>
                      <td className="px-2 py-2 text-center text-fg-muted">
                        {row.pointDiff > 0 ? `+${row.pointDiff}` : row.pointDiff}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!readOnly && crossGroupBest.some((r) => r.needsManualTieBreak) && (
            <ManualTieBreakResolver
              tournamentId={tournament.id}
              phaseId={phase.id}
              tieKey="cross-group"
              rows={crossGroupBest}
              teamsById={teamsById}
            />
          )}
        </div>
      )}
    </div>
  );
}
