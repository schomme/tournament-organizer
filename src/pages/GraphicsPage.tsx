import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { GitBranch, LayoutGrid, PlayCircle } from 'lucide-react';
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
  const activePhase =
    orderedPhases.find((p) => p.id === selectedPhaseId) ?? orderedPhases[0];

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
          <button
            type="button"
            onClick={() => navigate(`/t/${tournament.id}/live`)}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2 text-sm font-semibold text-fg hover:border-accent"
          >
            <PlayCircle className="h-4 w-4 text-live" />
            {t('manageLiveMatches')}
          </button>
        </div>

        {/* Phase Tabs */}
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

        {activePhase && activePhase.type === 'pool' ? (
          <PoolGroupsView
            tournament={tournament}
            phase={activePhase}
            analysis={analysis}
            onSelectMatch={setQuickMatchId}
          />
        ) : activePhase ? (
          <BracketView
            tournament={tournament}
            phase={activePhase}
            onSelectMatch={setQuickMatchId}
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
