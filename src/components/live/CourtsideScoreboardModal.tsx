import { useMemo, useState } from 'react';
import { CheckCircle2, Minus, Pause, Play, RotateCcw, X } from 'lucide-react';
import { evaluateMatch, type Tournament } from '../../engine';
import { useTournamentStore } from '../../store/useTournamentStore';
import { useTranslation } from '../../i18n/useTranslation';
import { localizeMatchLabel, translateScoringValidationError } from '../../i18n/translations';
import { MatchTimerBadge } from '../common/MatchTimerBadge';

interface CourtsideScoreboardModalProps {
  tournament: Tournament;
  matchId: string | null;
  onClose: () => void;
}

export function CourtsideScoreboardModal({
  tournament,
  matchId,
  onClose,
}: CourtsideScoreboardModalProps) {
  const { t, language } = useTranslation();
  const incrementSetScore = useTournamentStore((s) => s.incrementSetScore);
  const toggleMatchTimer = useTournamentStore((s) => s.toggleMatchTimer);
  const resetMatchTimer = useTournamentStore((s) => s.resetMatchTimer);
  const finishMatch = useTournamentStore((s) => s.finishMatch);

  const [error, setError] = useState<string | null>(null);

  const teamsById = useMemo(
    () => new Map(tournament.teams.map((tm) => [tm.id, tm])),
    [tournament.teams]
  );

  const match = matchId ? tournament.matches.find((m) => m.id === matchId) : undefined;
  const phase = match ? tournament.phases.find((p) => p.id === match.phaseId) : undefined;

  if (!match || !phase) return null;

  const sets = match.sets.length > 0 ? match.sets : [{ home: 0, away: 0 }];
  const activeSetIdx = sets.length - 1;
  const currentSet = sets[activeSetIdx];
  const evalRes = evaluateMatch(match, phase.type, phase.rules);
  const homeTeam = match.homeTeamId ? teamsById.get(match.homeTeamId) : undefined;
  const awayTeam = match.awayTeamId ? teamsById.get(match.awayTeamId) : undefined;
  const field = tournament.fields.find((f) => f.id === match.fieldId);

  const handleFinish = () => {
    setError(null);
    const res = finishMatch(tournament.id, match.id);
    if (!res.ok) {
      setError(translateScoringValidationError(language, res.error));
    } else {
      onClose();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('courtsideBtn')}
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {field?.name ?? t('unassignedField')} · {phase.name} ·{' '}
            {localizeMatchLabel(match.label, language)}
          </div>
          <div className="text-xs text-slate-400">{t('courtsideTapHint')}</div>
        </div>

        <div className="flex items-center gap-2">
          <MatchTimerBadge timer={match.timer} rules={phase.rules} large />
          <button
            type="button"
            onClick={() => toggleMatchTimer(tournament.id, match.id)}
            aria-label={match.timer.startedAt ? t('pauseTimer') : t('resumeTimer')}
            className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-200 hover:border-sky-400"
          >
            {match.timer.startedAt ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={() => resetMatchTimer(tournament.id, match.id)}
            aria-label={t('resetTimer')}
            className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-200 hover:border-sky-400"
          >
            <RotateCcw className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('closeModal')}
            className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-200 hover:border-rose-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Set Summary Strip */}
      {phase.rules.bestOfSets > 1 && (
        <div className="flex flex-wrap items-center justify-center gap-3 border-b border-slate-800 bg-slate-900/60 px-4 py-2 text-sm font-bold tabular-nums">
          <span className="text-sky-400">
            {t('colSets')}: {evalRes.homeSets} – {evalRes.awaySets}
          </span>
          <span className="text-slate-600">|</span>
          {sets.map((s, idx) => (
            <span
              key={idx}
              className={`rounded-lg px-2.5 py-0.5 font-mono text-xs ${
                idx === activeSetIdx
                  ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/50'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              S{idx + 1}: {s.home}–{s.away}
            </span>
          ))}
        </div>
      )}

      {/* Oversized Touch Score Panels */}
      <div className="grid flex-1 grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6">
        {/* Home Panel */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => incrementSetScore(tournament.id, match.id, activeSetIdx, 'home', 1)}
            className="flex flex-1 flex-col items-center justify-center rounded-3xl border-2 border-slate-800 bg-slate-900 p-6 transition-transform active:scale-[0.98] hover:border-sky-500/60"
            style={{
              borderTopColor: homeTeam?.color ?? '#38bdf8',
              borderTopWidth: '6px',
            }}
          >
            <span className="text-xl font-extrabold tracking-tight sm:text-3xl">
              {homeTeam?.name ?? t('homeWins')}
            </span>
            <span className="mt-4 font-mono text-7xl font-black tabular-nums sm:text-9xl">
              {currentSet.home}
            </span>
            <span className="mt-3 rounded-full bg-slate-800 px-3 py-1 text-xs font-bold uppercase tracking-wider text-slate-300">
              +1
            </span>
          </button>
          <button
            type="button"
            onClick={() => incrementSetScore(tournament.id, match.id, activeSetIdx, 'home', -1)}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-slate-900 py-3 text-sm font-bold text-slate-300 hover:border-slate-600"
          >
            <Minus className="h-4 w-4" />
            -1 ({homeTeam?.shortTag ?? homeTeam?.name ?? 'Home'})
          </button>
        </div>

        {/* Away Panel */}
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => incrementSetScore(tournament.id, match.id, activeSetIdx, 'away', 1)}
            className="flex flex-1 flex-col items-center justify-center rounded-3xl border-2 border-slate-800 bg-slate-900 p-6 transition-transform active:scale-[0.98] hover:border-sky-500/60"
            style={{
              borderTopColor: awayTeam?.color ?? '#f43f5e',
              borderTopWidth: '6px',
            }}
          >
            <span className="text-xl font-extrabold tracking-tight sm:text-3xl">
              {awayTeam?.name ?? t('awayWins')}
            </span>
            <span className="mt-4 font-mono text-7xl font-black tabular-nums sm:text-9xl">
              {currentSet.away}
            </span>
            <span className="mt-3 rounded-full bg-slate-800 px-3 py-1 text-xs font-bold uppercase tracking-wider text-slate-300">
              +1
            </span>
          </button>
          <button
            type="button"
            onClick={() => incrementSetScore(tournament.id, match.id, activeSetIdx, 'away', -1)}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-800 bg-slate-900 py-3 text-sm font-bold text-slate-300 hover:border-slate-600"
          >
            <Minus className="h-4 w-4" />
            -1 ({awayTeam?.shortTag ?? awayTeam?.name ?? 'Away'})
          </button>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-900/80 px-4 py-3 sm:px-6">
        <div className="text-xs font-semibold text-rose-400">{error ?? ''}</div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={handleFinish}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-500"
          >
            <CheckCircle2 className="h-5 w-5" />
            {t('finishMatch')}
          </button>
        </div>
      </div>
    </div>
  );
}
