import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Award, CheckCircle2, FileSpreadsheet, Flame, Printer, Shield, TrendingUp, Trophy } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { PoolGroupsView } from '../components/graphics/PoolGroupsView';
import { useTournamentStore } from '../store/useTournamentStore';
import { useTranslation } from '../i18n/useTranslation';
import {
  translateRankingSourceLabel,
  translateStatDetail,
  translateStatLabel,
  translateStatValue,
} from '../i18n/translations';
import { buildStandingsCsv, downloadCsv } from '../utils/csvExport';
import { computeTournamentAnalysis } from '../engine';

export function AnalysisPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t, language } = useTranslation();
  const tournament = useTournamentStore((s) => (id ? s.tournaments[id] : undefined));

  const analysis = useMemo(
    () => (tournament ? computeTournamentAnalysis(tournament) : null),
    [tournament]
  );
  const teamsById = useMemo(
    () => new Map((tournament?.teams ?? []).map((tm) => [tm.id, tm])),
    [tournament?.teams]
  );

  if (!tournament || !analysis) {
    return (
      <AppShell>
        <div className="rounded-2xl border border-border bg-surface p-8 text-center">
          <p className="text-fg-muted">{t('notFound')}</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-fg"
          >
            {t('backToHub')}
          </button>
        </div>
      </AppShell>
    );
  }

  const poolPhases = [...tournament.phases]
    .filter((p) => p.type === 'pool')
    .sort((a, b) => a.order - b.order);

  const statIcons = [Flame, Shield, Trophy, TrendingUp];

  return (
    <AppShell tournament={tournament}>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-fg">{t('analysisTitle')}</h1>
            <p className="text-sm text-fg-muted">{t('analysisSubtitle')}</p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2 self-start">
            <button
              type="button"
              onClick={() => {
                const csv = buildStandingsCsv(tournament, analysis);
                const slug = tournament.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                downloadCsv(`standings-${slug || tournament.id}.csv`, csv);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-fg hover:border-accent"
            >
              <FileSpreadsheet className="h-4 w-4 text-live" />
              {t('exportStandingsCsv')}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-fg hover:border-accent"
            >
              <Printer className="h-4 w-4 text-accent" />
              {t('printPdf')}
            </button>
          </div>
        </div>

        {/* Tournament Progress Bar Card */}
        <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-accent" />
              <h2 className="text-base font-bold text-fg">{t('tournamentProgress')}</h2>
            </div>
            <span className="font-mono text-lg font-extrabold tabular-nums text-accent">
              {analysis.progress.percentComplete}%
            </span>
          </div>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-surface-elevated">
            <div
              className="h-full rounded-full bg-accent transition-all duration-300"
              style={{ width: `${analysis.progress.percentComplete}%` }}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-4 text-xs text-fg-muted tabular-nums">
            <span>
              <strong className="text-fg">{analysis.progress.finished}</strong> {t('finishedStat')}
            </span>
            <span>
              <strong className="text-live">{analysis.progress.running}</strong> {t('runningStat')}
            </span>
            <span>
              <strong className="text-upcoming">{analysis.progress.upcoming}</strong>{' '}
              {t('upcomingStat')}
            </span>
            <span>
              <strong className="text-fg">{analysis.progress.totalPlayable}</strong>{' '}
              {t('totalPlayableStat')}
            </span>
          </div>
        </div>

        {/* Team Statistics Highlights */}
        {analysis.stats.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {analysis.stats.map((stat, idx) => {
              const Icon = statIcons[idx % statIcons.length];
              const team = teamsById.get(stat.teamId);
              return (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-border bg-surface p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-fg-muted">
                    <span>{translateStatLabel(language, stat.label)}</span>
                    <Icon className="h-4 w-4 text-accent" />
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: team?.color ?? '#64748b' }}
                    />
                    <span className="truncate text-base font-extrabold text-fg">
                      {team?.name ?? stat.teamId}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-xl font-black tabular-nums text-accent">
                    {translateStatValue(language, stat.value)}
                  </div>
                  <div className="mt-0.5 text-xs text-fg-muted">
                    {translateStatDetail(language, stat.detail)}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Overall Tournament Ranking */}
        <div className="rounded-2xl border border-border bg-surface shadow-xs overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border bg-surface-elevated/60 px-5 py-3.5">
            <Award className="h-5 w-5 text-warning" />
            <h2 className="text-base font-bold text-fg">{t('overallRanking')}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm tabular-nums">
              <thead>
                <tr className="border-b border-border text-xs uppercase tracking-wider text-fg-muted">
                  <th className="py-2.5 pl-5 pr-3">{t('colRank')}</th>
                  <th className="py-2.5 pr-3">{t('colTeam')}</th>
                  <th className="px-3 py-2.5">{t('colStatusPlacement')}</th>
                  <th className="px-2 py-2.5 text-center">{t('colPlayed')}</th>
                  <th className="px-2 py-2.5 text-center">{t('colWTL')}</th>
                  <th className="px-2 py-2.5 text-center">{t('colSets')}</th>
                  <th className="py-2.5 pl-2 pr-5 text-right">{t('colPointsDiff')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {analysis.overallRanking.map((row) => {
                  const team = teamsById.get(row.teamId);
                  const diff = row.pointsFor - row.pointsAgainst;
                  return (
                    <tr key={row.teamId} className="hover:bg-surface-elevated/50">
                      <td className="py-3 pl-5 pr-3 font-extrabold text-fg">
                        {row.rank === 1
                          ? '🥇 1'
                          : row.rank === 2
                            ? '🥈 2'
                            : row.rank === 3
                              ? '🥉 3'
                              : row.rank}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="h-3 w-3 rounded-full shrink-0"
                            style={{ backgroundColor: team?.color ?? '#64748b' }}
                          />
                          <span className="font-bold text-fg">{team?.name ?? row.teamId}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-xs text-fg-muted">
                        {translateRankingSourceLabel(language, row.sourceLabel)}
                      </td>
                      <td className="px-2 py-3 text-center text-fg-muted">{row.played}</td>
                      <td className="px-2 py-3 text-center font-semibold text-fg">
                        {row.wins}-{row.ties}-{row.losses}
                      </td>
                      <td className="px-2 py-3 text-center text-fg-muted">
                        {row.setsFor}:{row.setsAgainst}
                      </td>
                      <td className="py-3 pl-2 pr-5 text-right font-mono font-bold text-fg">
                        {row.pointsFor}:{row.pointsAgainst}{' '}
                        <span className="text-xs font-normal text-fg-muted">
                          ({diff > 0 ? `+${diff}` : diff})
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Pool Standings Breakdown */}
        {poolPhases.map((phase) => (
          <div key={phase.id} className="space-y-3">
            <h2 className="text-base font-bold text-fg">
              {t('standingsHeading', { name: phase.name })}
            </h2>
            <PoolGroupsView tournament={tournament} phase={phase} analysis={analysis} />
          </div>
        ))}
      </div>
    </AppShell>
  );
}
