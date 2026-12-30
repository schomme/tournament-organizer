import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { GitBranch, LayoutGrid, PlayCircle, Printer, X } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { PoolGroupsView } from '../components/graphics/PoolGroupsView';
import { BracketView } from '../components/graphics/BracketView';
import { QuickMatchModal } from '../components/graphics/QuickMatchModal';
import { useTournamentStore } from '../store/useTournamentStore';
import { useTranslation } from '../i18n/useTranslation';
import type { TranslationKey } from '../i18n/translations';
import { computeTournamentAnalysis } from '../engine';

export function GraphicsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const tournament = useTournamentStore((s) => (id ? s.tournaments[id] : undefined));

  const orderedPhases = useMemo(
    () => (tournament ? [...tournament.phases].sort((a, b) => a.order - b.order) : []),
    [tournament]
  );

  const [selectedPhaseId, setSelectedPhaseId] = useState<string>('');
  const [quickMatchId, setQuickMatchId] = useState<string | null>(null);
  const [highlightedTeamId, setHighlightedTeamId] = useState<string | null>(null);
  const activePhase =
    orderedPhases.find((p) => p.id === selectedPhaseId) ?? orderedPhases[0];

  const toggleHighlightTeam = (teamId: string) =>
    setHighlightedTeamId((prev) => (prev === teamId ? null : teamId));
  const highlightedTeam = highlightedTeamId
    ? tournament?.teams.find((tm) => tm.id === highlightedTeamId)
    : undefined;

  const analysis = useMemo(
    () => (tournament ? computeTournamentAnalysis(tournament) : null),
    [tournament]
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

  return (
    <AppShell tournament={tournament}>
      <div className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-fg">
              {t('graphicsTitle')}
            </h1>
            <p className="text-sm text-fg-muted">{t('graphicsSubtitle')}</p>
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-fg hover:border-accent"
            >
              <Printer className="h-4 w-4 text-accent" />
              {t('printPdf')}
            </button>
            <button
              type="button"
              onClick={() => navigate(`/t/${tournament.id}/live`)}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-fg hover:border-accent"
            >
              <PlayCircle className="h-4 w-4 text-live" />
              {t('manageLiveMatches')}
            </button>
          </div>
        </div>

        {/* Team Highlight Active Banner */}
        {highlightedTeam && (
          <div className="no-print flex items-center justify-between gap-2 rounded-xl border border-accent/50 bg-accent/10 px-4 py-2 text-xs font-bold text-accent">
            <div className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: highlightedTeam.color }}
              />
              <span>{t('highlightingTeam', { name: highlightedTeam.name })}</span>
            </div>
            <button
              type="button"
              onClick={() => setHighlightedTeamId(null)}
              className="inline-flex items-center gap-1 rounded-lg bg-surface px-2.5 py-1 text-xs font-bold text-fg hover:text-accent"
            >
              <X className="h-3.5 w-3.5" />
              {t('clearHighlight')}
            </button>
          </div>
        )}

        {/* Phase Tabs */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {orderedPhases.map((phase) => {
              const isSelected = activePhase?.id === phase.id;
              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => setSelectedPhaseId(phase.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                    isSelected
                      ? 'bg-accent text-accent-fg shadow-xs'
                      : 'border border-border bg-surface text-fg-muted hover:border-accent/50 hover:text-fg'
                  }`}
                >
                  {phase.type === 'pool' ? (
                    <LayoutGrid className="h-4 w-4" />
                  ) : (
                    <GitBranch className="h-4 w-4" />
                  )}
                  {phase.name}
                  <span className="rounded-md bg-black/10 px-1.5 py-0.5 text-[10px] uppercase">
                    {t(`phaseType_${phase.type}` as TranslationKey)}
                  </span>
                </button>
              );
            })}
          </div>
          {!highlightedTeam && (
            <span className="text-xs text-fg-muted">{t('clickTeamToHighlight')}</span>
          )}
        </div>

        {activePhase && activePhase.type === 'pool' ? (
          <PoolGroupsView
            tournament={tournament}
            phase={activePhase}
            analysis={analysis}
            onSelectMatch={setQuickMatchId}
            highlightedTeamId={highlightedTeamId}
            onToggleHighlightTeam={toggleHighlightTeam}
          />
        ) : activePhase ? (
          <BracketView
            tournament={tournament}
            phase={activePhase}
            onSelectMatch={setQuickMatchId}
            highlightedTeamId={highlightedTeamId}
            onToggleHighlightTeam={toggleHighlightTeam}
          />
        ) : null}
      </div>

      <QuickMatchModal
        tournament={tournament}
        matchId={quickMatchId}
        onClose={() => setQuickMatchId(null)}
      />
    </AppShell>
  );
}
