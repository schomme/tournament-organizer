import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  CheckCircle2,
  Clock,
  Edit3,
  FileSpreadsheet,
  Flag,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Modal } from '../components/common/Modal';
import { TeamBadge } from '../components/common/TeamBadge';
import { MatchTimerBadge } from '../components/common/MatchTimerBadge';
import { CourtsideScoreboardModal } from '../components/live/CourtsideScoreboardModal';
import { useTournamentStore } from '../store/useTournamentStore';
import { useTranslation } from '../i18n/useTranslation';
import { localizeMatchLabel, translateScoringValidationError } from '../i18n/translations';
import { loadSoundEnabled, playTimerHorn, saveSoundEnabled } from '../utils/soundAlert';
import { buildScheduleCsv, downloadCsv } from '../utils/csvExport';
import {
  evaluateMatch,
  getDownstreamImpact,
  getEffectiveParallelLimit,
  selectNextStartableBatch,
  type Match,
  type MatchStatus,
  type Phase,
  type SetScore,
  type TiebreakScore,
} from '../engine';

function LiveMatchCard({
  tournamentId,
  match,
  phase,
  teamsById,
  fieldName,
  onOpenCourtside,
}: {
  tournamentId: string;
  match: Match;
  phase: Phase;
  teamsById: Map<string, { id: string; name: string; color: string; shortTag?: string; players: string[] }>;
  fieldName: string;
  onOpenCourtside: (matchId: string) => void;
}) {
  const { t, language } = useTranslation();
  const incrementSetScore = useTournamentStore((s) => s.incrementSetScore);
  const updateMatchSets = useTournamentStore((s) => s.updateMatchSets);
  const setMatchTiebreak = useTournamentStore((s) => s.setMatchTiebreak);
  const toggleMatchTimer = useTournamentStore((s) => s.toggleMatchTimer);
  const resetMatchTimer = useTournamentStore((s) => s.resetMatchTimer);
  const finishMatch = useTournamentStore((s) => s.finishMatch);
  const stopMatchToUpcoming = useTournamentStore((s) => s.stopMatchToUpcoming);
  const markMatchForfeit = useTournamentStore((s) => s.markMatchForfeit);

  const [error, setError] = useState<string | null>(null);
  const [showForfeit, setShowForfeit] = useState(false);

  const evalRes = evaluateMatch(match, phase.type, phase.rules);
  const sets = match.sets.length > 0 ? match.sets : [{ home: 0, away: 0 }];
  const canAddSet = sets.length < phase.rules.bestOfSets;

  const handleFinish = () => {
    setError(null);
    const res = finishMatch(tournamentId, match.id);
    if (!res.ok) {
      setError(translateScoringValidationError(language, res.error));
    }
  };

  return (
    <div className="flex flex-col rounded-2xl border-2 border-live/60 bg-surface shadow-sm overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-live/10 px-4 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-live px-2 py-0.5 text-[11px] font-extrabold text-white">
            <Radio className="h-3 w-3 animate-live-dot" />
            {fieldName}
          </span>
          <span className="truncate text-xs font-bold text-fg">
            {phase.name} · {localizeMatchLabel(match.label, language)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <MatchTimerBadge timer={match.timer} rules={phase.rules} />
          <button
            type="button"
            onClick={() => toggleMatchTimer(tournamentId, match.id)}
            className="rounded-lg border border-border bg-surface p-1 text-fg-muted hover:text-fg"
            title={match.timer.startedAt ? t('pauseTimer') : t('resumeTimer')}
            aria-label={match.timer.startedAt ? t('pauseTimer') : t('resumeTimer')}
          >
            {match.timer.startedAt ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => resetMatchTimer(tournamentId, match.id)}
            className="rounded-lg border border-border bg-surface p-1 text-fg-muted hover:text-fg"
            title={t('resetTimer')}
            aria-label={t('resetTimer')}
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Teams + Set Score Controls */}
      <div className="p-4 space-y-3">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <div className="min-w-0">
            <TeamBadge
              source={match.homeSource}
              resolvedTeamId={match.homeTeamId}
              teamsById={teamsById}
              highlight={evalRes.winnerSide === 'home'}
              size="lg"
            />
          </div>
          <div className="rounded-lg bg-surface-elevated px-2.5 py-1 text-center font-mono text-sm font-extrabold tabular-nums text-fg">
            {phase.rules.bestOfSets > 1
              ? `${evalRes.homeSets} : ${evalRes.awaySets}`
              : `${sets[0]?.home ?? 0} : ${sets[0]?.away ?? 0}`}
          </div>
          <div className="flex justify-end min-w-0">
            <TeamBadge
              source={match.awaySource}
              resolvedTeamId={match.awayTeamId}
              teamsById={teamsById}
              highlight={evalRes.winnerSide === 'away'}
              size="lg"
            />
          </div>
        </div>

        {/* Set-by-set steppers */}
        <div className="space-y-2">
          {sets.map((s, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated/60 px-3 py-2"
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => incrementSetScore(tournamentId, match.id, idx, 'home', -1)}
                  className="rounded-lg border border-border bg-surface p-1.5 text-fg-muted hover:text-fg"
                  aria-label={`Decrement home set ${idx + 1}`}
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  type="number"
                  min={0}
                  value={s.home}
                  onChange={(e) => {
                    const next = sets.map((item, i) =>
                      i === idx ? { ...item, home: Math.max(0, Number(e.target.value) || 0) } : item
                    );
                    updateMatchSets(tournamentId, match.id, next);
                  }}
                  className="w-12 rounded-lg border border-border bg-surface py-1 text-center font-mono text-base font-extrabold tabular-nums text-fg"
                />
                <button
                  type="button"
                  onClick={() => incrementSetScore(tournamentId, match.id, idx, 'home', 1)}
                  className="rounded-lg bg-accent p-1.5 text-accent-fg hover:opacity-90"
                  aria-label={`Increment home set ${idx + 1}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <span className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                {phase.rules.bestOfSets > 1 ? t('setN', { n: idx + 1 }) : t('scoreLabel')}
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => incrementSetScore(tournamentId, match.id, idx, 'away', -1)}
                  className="rounded-lg border border-border bg-surface p-1.5 text-fg-muted hover:text-fg"
                  aria-label={`Decrement away set ${idx + 1}`}
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <input
                  type="number"
                  min={0}
                  value={s.away}
                  onChange={(e) => {
                    const next = sets.map((item, i) =>
                      i === idx ? { ...item, away: Math.max(0, Number(e.target.value) || 0) } : item
                    );
                    updateMatchSets(tournamentId, match.id, next);
                  }}
                  className="w-12 rounded-lg border border-border bg-surface py-1 text-center font-mono text-base font-extrabold tabular-nums text-fg"
                />
                <button
                  type="button"
                  onClick={() => incrementSetScore(tournamentId, match.id, idx, 'away', 1)}
                  className="rounded-lg bg-accent p-1.5 text-accent-fg hover:opacity-90"
                  aria-label={`Increment away set ${idx + 1}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          {phase.rules.bestOfSets > 1 && (
            <div className="flex items-center justify-between text-xs">
              <span className="text-fg-muted">
                {t('bestOfKSets', { k: phase.rules.bestOfSets })} ·{' '}
                {phase.rules.mode === 'points'
                  ? `${phase.rules.targetPoints} ${phase.rules.winByTwo ? `(${t('winByTwo')})` : ''}`
                  : `${phase.rules.durationMinutes} min`}
              </span>
              <div className="flex gap-2">
                {sets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => updateMatchSets(tournamentId, match.id, sets.slice(0, -1))}
                    className="font-semibold text-fg-muted hover:text-danger"
                  >
                    {t('removeSet')}
                  </button>
                )}
                {canAddSet && (
                  <button
                    type="button"
                    onClick={() =>
                      updateMatchSets(tournamentId, match.id, [...sets, { home: 0, away: 0 }])
                    }
                    className="font-semibold text-accent hover:underline"
                  >
                    {t('addSetN', { n: sets.length + 1 })}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Overtime / Tiebreak */}
        {(evalRes.needsTiebreak || match.tiebreak) && (
          <div className="rounded-xl border border-warning/40 bg-warning/10 p-3 space-y-2">
            <div className="text-xs font-bold text-warning">{t('overtimeTiebreakRequired')}</div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={match.tiebreak?.label ?? 'OT / Tiebreak'}
                onChange={(e) =>
                  setMatchTiebreak(tournamentId, match.id, {
                    home: match.tiebreak?.home ?? 0,
                    away: match.tiebreak?.away ?? 0,
                    label: e.target.value,
                  })
                }
                className="w-28 rounded-lg border border-border bg-surface px-2 py-1 text-xs text-fg"
              />
              <input
                type="number"
                min={0}
                value={match.tiebreak?.home ?? 0}
                onChange={(e) =>
                  setMatchTiebreak(tournamentId, match.id, {
                    home: Math.max(0, Number(e.target.value) || 0),
                    away: match.tiebreak?.away ?? 0,
                    label: match.tiebreak?.label ?? 'OT / Tiebreak',
                  })
                }
                className="w-14 rounded-lg border border-border bg-surface py-1 text-center font-mono text-sm font-bold text-fg"
              />
              <span className="font-bold text-fg-muted">:</span>
              <input
                type="number"
                min={0}
                value={match.tiebreak?.away ?? 0}
                onChange={(e) =>
                  setMatchTiebreak(tournamentId, match.id, {
                    home: match.tiebreak?.home ?? 0,
                    away: Math.max(0, Number(e.target.value) || 0),
                    label: match.tiebreak?.label ?? 'OT / Tiebreak',
                  })
                }
                className="w-14 rounded-lg border border-border bg-surface py-1 text-center font-mono text-sm font-bold text-fg"
              />
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
            {error}
          </div>
        )}

        {showForfeit && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/10 p-2.5 text-xs">
            <span className="font-bold text-warning">{t('awardForfeitTo')}</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  markMatchForfeit(tournamentId, match.id, 'home');
                  setShowForfeit(false);
                }}
                className="rounded-lg bg-surface px-2.5 py-1 font-semibold text-fg border border-border hover:border-accent"
              >
                {match.homeTeamId ? teamsById.get(match.homeTeamId)?.name : t('homeWins')}
              </button>
              <button
                type="button"
                onClick={() => {
                  markMatchForfeit(tournamentId, match.id, 'away');
                  setShowForfeit(false);
                }}
                className="rounded-lg bg-surface px-2.5 py-1 font-semibold text-fg border border-border hover:border-accent"
              >
                {match.awayTeamId ? teamsById.get(match.awayTeamId)?.name : t('awayWins')}
              </button>
              <button
                type="button"
                onClick={() => setShowForfeit(false)}
                className="px-2 py-1 text-fg-muted hover:text-fg"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => stopMatchToUpcoming(tournamentId, match.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-fg-muted hover:text-fg"
            >
              <Square className="h-3 w-3" />
              {t('returnToQueue')}
            </button>
            <button
              type="button"
              onClick={() => onOpenCourtside(match.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-accent hover:border-accent"
            >
              <Maximize2 className="h-3 w-3" />
              {t('courtsideBtn')}
            </button>
            <button
              type="button"
              onClick={() => setShowForfeit((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-fg-muted hover:text-warning"
            >
              <Flag className="h-3 w-3" />
              {t('forfeitBtn')}
            </button>
          </div>
          <button
            type="button"
            onClick={handleFinish}
            className="inline-flex items-center gap-1.5 rounded-xl bg-live px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-90"
          >
            <CheckCircle2 className="h-4 w-4" />
            {t('finishMatch')}
          </button>
        </div>
      </div>
    </div>
  );
}

export function LiveOperationsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t, language } = useTranslation();
  const tournament = useTournamentStore((s) => (id ? s.tournaments[id] : undefined));
  const startMatch = useTournamentStore((s) => s.startMatch);
  const startNextBatch = useTournamentStore((s) => s.startNextBatch);
  const finishReadyMatches = useTournamentStore((s) => s.finishReadyMatches);
  const toggleAllRunningTimers = useTournamentStore((s) => s.toggleAllRunningTimers);
  const moveMatchInQueue = useTournamentStore((s) => s.moveMatchInQueue);
  const setMatchField = useTournamentStore((s) => s.setMatchField);
  const setMatchScheduledTime = useTournamentStore((s) => s.setMatchScheduledTime);
  const markMatchForfeit = useTournamentStore((s) => s.markMatchForfeit);
  const saveEditedMatch = useTournamentStore((s) => s.saveEditedMatch);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundEnabled());
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const alertedExpiredRef = useRef<Set<string>>(new Set());

  const [searchQuery, setSearchQuery] = useState('');
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [forfeitQueueMatchId, setForfeitQueueMatchId] = useState<string | null>(null);
  const [courtsideMatchId, setCourtsideMatchId] = useState<string | null>(null);
  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [editSets, setEditSets] = useState<SetScore[]>([]);
  const [editTiebreak, setEditTiebreak] = useState<TiebreakScore | null>(null);
  const [editStatus, setEditStatus] = useState<MatchStatus>('finished');
  const [editForfeitWinner, setEditForfeitWinner] = useState<'home' | 'away' | null>(null);
  const [resetStaleDownstream, setResetStaleDownstream] = useState(true);
  const [editError, setEditError] = useState<string | null>(null);

  const teamsById = useMemo(
    () => new Map((tournament?.teams ?? []).map((tm) => [tm.id, tm])),
    [tournament?.teams]
  );
  const phasesById = useMemo(
    () => new Map((tournament?.phases ?? []).map((p) => [p.id, p])),
    [tournament?.phases]
  );
  const matchesById = useMemo(
    () => new Map((tournament?.matches ?? []).map((m) => [m.id, m])),
    [tournament?.matches]
  );

  // Monitor timed running matches for time-up horn & visual banner
  const hasActiveTimedMatch = useMemo(
    () =>
      (tournament?.matches ?? []).some((m) => {
        if (m.status !== 'running') return false;
        const p = phasesById.get(m.phaseId);
        return p?.rules.mode === 'time';
      }),
    [tournament?.matches, phasesById]
  );

  useEffect(() => {
    if (!hasActiveTimedMatch) return;
    setNowTick(Date.now());
    const idInterval = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(idInterval);
  }, [hasActiveTimedMatch]);

  const expiredTimedMatches = useMemo(() => {
    if (!tournament) return [];
    return tournament.matches.filter((m) => {
      if (m.status !== 'running') return false;
      const p = phasesById.get(m.phaseId);
      if (!p || p.rules.mode !== 'time') return false;
      const elapsed =
        m.timer.elapsedSeconds +
        (m.timer.startedAt !== null ? Math.max(0, Math.floor((nowTick - m.timer.startedAt) / 1000)) : 0);
      return elapsed >= p.rules.durationMinutes * 60;
    });
  }, [tournament, phasesById, nowTick]);

  useEffect(() => {
    const expiredIds = new Set(expiredTimedMatches.map((m) => m.id));
    // Prune cleared matches
    for (const prevId of [...alertedExpiredRef.current]) {
      if (!expiredIds.has(prevId)) alertedExpiredRef.current.delete(prevId);
    }
    let hasNewlyExpired = false;
    for (const m of expiredTimedMatches) {
      if (!alertedExpiredRef.current.has(m.id)) {
        alertedExpiredRef.current.add(m.id);
        hasNewlyExpired = true;
      }
    }
    if (hasNewlyExpired && soundEnabled) {
      playTimerHorn();
    }
  }, [expiredTimedMatches, soundEnabled]);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    saveSoundEnabled(next);
  };

  if (!tournament) {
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

  const runningMatches = tournament.matches.filter((m) => m.status === 'running');
  const busyFieldIds = new Set(runningMatches.map((m) => m.fieldId).filter(Boolean));
  const freeFields = tournament.fields.filter((f) => !busyFieldIds.has(f.id));
  const parallelLimit = getEffectiveParallelLimit(tournament);
  const canStartMore = runningMatches.length < parallelLimit;

  const nextBatch = selectNextStartableBatch(tournament);
  const nextTimedPoolBatch = selectNextStartableBatch(tournament, { timedPoolOnly: true });
  const batchToStart = nextTimedPoolBatch.length > 0 ? nextTimedPoolBatch : nextBatch;
  const batchMatchIds = new Set(batchToStart.map((b) => b.matchId));
  const isBatchTimed =
    batchToStart.length > 0 &&
    batchToStart.every((b) => {
      const m = matchesById.get(b.matchId);
      const p = m ? phasesById.get(m.phaseId) : undefined;
      return p?.rules.mode === 'time';
    });
  const anyRunningTimerActive = runningMatches.some((m) => m.timer.startedAt !== null);
  const anyRunningTimerPaused = runningMatches.some((m) => m.timer.startedAt === null);
  const readyToFinishCount = runningMatches.filter((m) => {
    const p = phasesById.get(m.phaseId);
    return p ? evaluateMatch(m, p.type, p.rules).isComplete : false;
  }).length;

  const upcomingQueue = tournament.matchQueueOrder
    .map((mId) => matchesById.get(mId))
    .filter((m): m is Match => Boolean(m && m.status === 'upcoming'));

  const completedMatches = tournament.matches.filter(
    (m) => m.status === 'finished' || m.status === 'forfeit'
  );

  // Track teams currently on court and teams that played in the previous wave for rest badges
  const runningTeamIds = new Set<string>();
  for (const rm of runningMatches) {
    if (rm.homeTeamId) runningTeamIds.add(rm.homeTeamId);
    if (rm.awayTeamId) runningTeamIds.add(rm.awayTeamId);
  }
  const recentCompletedTeamIds = new Set<string>();
  for (const cm of completedMatches.slice(-parallelLimit)) {
    if (cm.homeTeamId) recentCompletedTeamIds.add(cm.homeTeamId);
    if (cm.awayTeamId) recentCompletedTeamIds.add(cm.awayTeamId);
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isFilterActive = normalizedQuery.length > 0 || phaseFilter !== 'all';

  const matchesFilter = (m: Match) => {
    if (phaseFilter !== 'all' && m.phaseId !== phaseFilter) return false;
    if (!normalizedQuery) return true;
    const homeName = m.homeTeamId ? (teamsById.get(m.homeTeamId)?.name ?? '') : '';
    const awayName = m.awayTeamId ? (teamsById.get(m.awayTeamId)?.name ?? '') : '';
    const phaseName = phasesById.get(m.phaseId)?.name ?? '';
    return (
      homeName.toLowerCase().includes(normalizedQuery) ||
      awayName.toLowerCase().includes(normalizedQuery) ||
      m.label.toLowerCase().includes(normalizedQuery) ||
      phaseName.toLowerCase().includes(normalizedQuery)
    );
  };

  const filteredUpcoming = upcomingQueue.filter(matchesFilter);
  const filteredCompleted = completedMatches.filter(matchesFilter);
  const forfeitQueueMatch = forfeitQueueMatchId ? matchesById.get(forfeitQueueMatchId) : undefined;

  const openEditModal = (m: Match) => {
    setEditingMatchId(m.id);
    setEditSets(m.sets.length > 0 ? m.sets.map((s) => ({ ...s })) : [{ home: 0, away: 0 }]);
    setEditTiebreak(m.tiebreak ? { ...m.tiebreak } : null);
    setEditStatus(m.status);
    setEditForfeitWinner(m.forfeitWinner ?? null);
    setResetStaleDownstream(true);
    setEditError(null);
  };

  const editingMatch = editingMatchId ? matchesById.get(editingMatchId) : undefined;
  const editingPhase = editingMatch ? phasesById.get(editingMatch.phaseId) : undefined;
  const impactedMatches = editingMatch ? getDownstreamImpact(tournament, editingMatch.id) : [];

  const handleSaveEdit = () => {
    if (!editingMatch) return;
    setEditError(null);
    const res = saveEditedMatch(tournament.id, editingMatch.id, {
      sets: editSets,
      tiebreak: editTiebreak,
      status: editStatus,
      forfeitWinner: editForfeitWinner,
      resetStaleDownstream,
    });
    if (!res.ok) {
      setEditError(translateScoringValidationError(language, res.error));
      return;
    }
    setEditingMatchId(null);
  };

  const batchButtonLabel = (longSync: boolean) => {
    const base =
      batchToStart.length === 1
        ? t('startNextMatchSingle')
        : t('startNextMatches', { count: batchToStart.length });
    if (isBatchTimed && batchToStart.length > 1) {
      return `${base} ${longSync ? t('syncedTimerSuffix') : t('syncedShortSuffix')}`;
    }
    return base;
  };

  return (
    <AppShell tournament={tournament}>
      <div className="space-y-8">
        {/* Header Summary */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-fg">{t('liveOpsTitle')}</h1>
            <p className="text-sm text-fg-muted">
              {t('liveOpsSummary', {
                running: runningMatches.length,
                limit: parallelLimit,
                fields: tournament.fields.length,
              })}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                const csv = buildScheduleCsv(tournament);
                const slug = tournament.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
                downloadCsv(`schedule-${slug || tournament.id}.csv`, csv);
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 py-1 text-fg hover:border-accent"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-live" />
              {t('exportScheduleCsv')}
            </button>
            <button
              type="button"
              onClick={toggleSound}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 transition-colors ${
                soundEnabled
                  ? 'border-accent/40 bg-accent/10 text-accent'
                  : 'border-border bg-surface-elevated text-fg-muted'
              }`}
              title={soundEnabled ? t('soundOn') : t('soundOff')}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {soundEnabled ? t('soundOn') : t('soundOff')}
            </button>
            {soundEnabled && (
              <button
                type="button"
                onClick={playTimerHorn}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-elevated px-2.5 py-1 text-fg-muted hover:border-accent hover:text-fg"
                title={t('testHorn')}
              >
                <Bell className="h-3 w-3" />
                {t('testHorn')}
              </button>
            )}
            <span className="rounded-full bg-live/15 px-3 py-1 text-live">
              {t('runningPill', { count: runningMatches.length })}
            </span>
            <span className="rounded-full bg-upcoming/15 px-3 py-1 text-upcoming">
              {t('upcomingPill', { count: upcomingQueue.length })}
            </span>
            <span className="rounded-full bg-surface-elevated px-3 py-1 text-fg-muted border border-border">
              {t('finishedPill', { count: completedMatches.length })}
            </span>
          </div>
        </div>

        {/* Time's Up Alert Banner */}
        {expiredTimedMatches.length > 0 && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-danger/60 bg-danger/10 px-4 py-3 text-sm font-bold text-danger shadow-xs"
          >
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 animate-bounce shrink-0" />
              <span>
                {t('timesUpBanner', {
                  fields: expiredTimedMatches
                    .map(
                      (m) =>
                        tournament.fields.find((f) => f.id === m.fieldId)?.name ?? m.label
                    )
                    .join(', '),
                })}
              </span>
            </div>
            {readyToFinishCount > 0 && (
              <button
                type="button"
                onClick={() => finishReadyMatches(tournament.id)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-danger px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90"
              >
                <CheckCircle2 className="h-4 w-4" />
                {t('finishAllReady', { count: readyToFinishCount })}
              </button>
            )}
          </div>
        )}

        {/* Currently Running Matches */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-fg-muted">
              {t('currentlyRunning')}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5">
              {readyToFinishCount >= 2 && (
                <button
                  type="button"
                  onClick={() => finishReadyMatches(tournament.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-live px-3 py-1 text-xs font-bold text-white shadow-xs hover:opacity-90"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {t('finishAllReady', { count: readyToFinishCount })}
                </button>
              )}
              {runningMatches.length >= 2 && (
                <>
                  {anyRunningTimerActive && (
                    <button
                      type="button"
                      onClick={() => toggleAllRunningTimers(tournament.id, 'pause')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-fg-muted hover:border-accent hover:text-fg"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      {t('pauseAllTimers')}
                    </button>
                  )}
                  {anyRunningTimerPaused && (
                    <button
                      type="button"
                      onClick={() => toggleAllRunningTimers(tournament.id, 'resume')}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-live hover:border-live"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {t('resumeAllTimers')}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
          {runningMatches.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center space-y-3">
              <p className="text-sm text-fg-muted">{t('noRunningMatches')}</p>
              {batchToStart.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    startNextBatch(
                      tournament.id,
                      nextTimedPoolBatch.length > 0 ? { timedPoolOnly: true } : undefined
                    )
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-live px-4 py-2 text-xs sm:text-sm font-bold text-white shadow-xs hover:opacity-90"
                >
                  <Play className="h-4 w-4" />
                  {batchButtonLabel(true)}
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {runningMatches.map((m) => {
                const phase = phasesById.get(m.phaseId);
                if (!phase) return null;
                const field = tournament.fields.find((f) => f.id === m.fieldId);
                return (
                  <LiveMatchCard
                    key={m.id}
                    tournamentId={tournament.id}
                    match={m}
                    phase={phase}
                    teamsById={teamsById}
                    fieldName={field?.name ?? t('unassignedField')}
                    onOpenCourtside={setCourtsideMatchId}
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* Search & Phase Filter Bar */}
        {(upcomingQueue.length > 0 || completedMatches.length > 0) && (
          <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchMatchesPlaceholder')}
                aria-label={t('searchMatchesPlaceholder')}
                className="w-full rounded-xl border border-border bg-surface-elevated py-2 pl-9 pr-8 text-sm text-fg focus:border-accent focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t('clearFilter')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-fg-muted hover:text-fg"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            {tournament.phases.length > 1 && (
              <select
                value={phaseFilter}
                onChange={(e) => setPhaseFilter(e.target.value)}
                aria-label={t('allPhasesFilter')}
                className="rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-fg"
              >
                <option value="all">{t('allPhasesFilter')}</option>
                {[...tournament.phases]
                  .sort((a, b) => a.order - b.order)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </select>
            )}
            {isFilterActive && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setPhaseFilter('all');
                }}
                className="rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-fg-muted hover:text-fg"
              >
                {t('clearFilter')}
              </button>
            )}
          </div>
        )}

        {/* Upcoming Queue */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-fg-muted">
                {t('upNextQueue', { count: upcomingQueue.length })}
              </h2>
              {isFilterActive && (
                <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
                  {t('showingFiltered', {
                    shown: filteredUpcoming.length,
                    total: upcomingQueue.length,
                  })}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canStartMore && batchToStart.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    startNextBatch(
                      tournament.id,
                      nextTimedPoolBatch.length > 0 ? { timedPoolOnly: true } : undefined
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-live px-3.5 py-1.5 text-xs font-bold text-white shadow-xs hover:opacity-90"
                >
                  <Play className="h-3.5 w-3.5" />
                  {batchButtonLabel(false)}
                </button>
              )}
              {!canStartMore && (
                <span className="text-xs font-semibold text-warning">
                  {t('parallelCapReached', { limit: parallelLimit })}
                </span>
              )}
            </div>
          </div>

          {upcomingQueue.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-fg-muted">
              {t('allScheduledDone')}
            </div>
          ) : (
            <div className="space-y-2">
              {filteredUpcoming.map((m) => {
                const phase = phasesById.get(m.phaseId);
                const ready = Boolean(m.homeTeamId && m.awayTeamId);
                const inNextBatch = batchMatchIds.has(m.id);
                const suggestedField =
                  (m.fieldId && !busyFieldIds.has(m.fieldId) ? m.fieldId : null) ??
                  freeFields[0]?.id ??
                  tournament.fields[0]?.id ??
                  null;

                return (
                  <div
                    key={m.id}
                    className={`flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                      inNextBatch && ready
                        ? 'border-upcoming/40 bg-surface shadow-2xs'
                        : 'border-border bg-surface'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex flex-col items-center gap-0.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => moveMatchInQueue(tournament.id, m.id, 'up')}
                          className="rounded p-0.5 text-fg-muted hover:bg-surface-elevated hover:text-fg"
                          title={t('moveEarlier')}
                          aria-label={t('moveEarlier')}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMatchInQueue(tournament.id, m.id, 'down')}
                          className="rounded p-0.5 text-fg-muted hover:bg-surface-elevated hover:text-fg"
                          title={t('moveLater')}
                          aria-label={t('moveLater')}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-fg-muted">
                          <span className="rounded bg-surface-elevated px-1.5 py-0.5 text-fg">
                            {phase?.name}
                          </span>
                          <span>{localizeMatchLabel(m.label, language)}</span>
                          {m.computedScheduledTime && (
                            <span className="inline-flex items-center gap-1 tabular-nums text-accent">
                              <Clock className="h-3 w-3" />
                              {m.computedScheduledTime.slice(11, 16)}
                            </span>
                          )}
                          {((m.homeTeamId && runningTeamIds.has(m.homeTeamId)) ||
                            (m.awayTeamId && runningTeamIds.has(m.awayTeamId))) && (
                            <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[10px] font-bold text-warning">
                              {t('badgeOnCourt')}
                            </span>
                          )}
                          {!(
                            (m.homeTeamId && runningTeamIds.has(m.homeTeamId)) ||
                            (m.awayTeamId && runningTeamIds.has(m.awayTeamId))
                          ) &&
                            ((m.homeTeamId && recentCompletedTeamIds.has(m.homeTeamId)) ||
                              (m.awayTeamId && recentCompletedTeamIds.has(m.awayTeamId))) && (
                              <span className="rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] font-semibold text-fg-muted border border-border">
                                {t('badgeBackToBack')}
                              </span>
                            )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <TeamBadge
                            source={m.homeSource}
                            resolvedTeamId={m.homeTeamId}
                            teamsById={teamsById}
                          />
                          <span className="text-xs font-bold text-fg-muted">{t('vs')}</span>
                          <TeamBadge
                            source={m.awaySource}
                            resolvedTeamId={m.awayTeamId}
                            teamsById={teamsById}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        value={m.fieldId ?? ''}
                        aria-label={t('ariaAssignField')}
                        onChange={(e) => setMatchField(tournament.id, m.id, e.target.value || null)}
                        className="rounded-lg border border-border bg-surface-elevated px-2 py-1.5 text-xs text-fg"
                      >
                        <option value="">{t('autoField')}</option>
                        {tournament.fields.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                            {busyFieldIds.has(f.id) ? ` ${t('fieldBusySuffix')}` : ''}
                          </option>
                        ))}
                      </select>

                      {tournament.scheduleConfig.useTimeSlots && (
                        <input
                          type="time"
                          aria-label={t('ariaOverrideTime')}
                          value={m.computedScheduledTime?.slice(11, 16) ?? ''}
                          onChange={(e) => {
                            const datePrefix =
                              (m.computedScheduledTime ?? tournament.timespan.start).slice(0, 10) ||
                              new Date().toISOString().slice(0, 10);
                            setMatchScheduledTime(
                              tournament.id,
                              m.id,
                              e.target.value ? `${datePrefix}T${e.target.value}` : null
                            );
                          }}
                          className="rounded-lg border border-border bg-surface-elevated px-2 py-1 text-xs tabular-nums text-fg"
                        />
                      )}

                      {ready && (
                        <button
                          type="button"
                          onClick={() => setForfeitQueueMatchId(m.id)}
                          className="rounded-lg border border-border bg-surface-elevated p-1.5 text-fg-muted hover:border-warning hover:text-warning"
                          title={t('forfeitFromQueueTitle')}
                          aria-label={t('forfeitFromQueueTitle')}
                        >
                          <Flag className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={!ready || !canStartMore}
                        onClick={() => startMatch(tournament.id, m.id, suggestedField)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-accent-fg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                        title={
                          !ready
                            ? t('waitingUpstreamTooltip')
                            : !canStartMore
                              ? t('parallelLimitTooltip')
                              : t('startBtn')
                        }
                      >
                        <Play className="h-3.5 w-3.5" />
                        {t('startBtn')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Completed Matches */}
        {completedMatches.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-fg-muted">
                {t('completedMatches', { count: completedMatches.length })}
              </h2>
              {isFilterActive && (
                <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
                  {t('showingFiltered', {
                    shown: filteredCompleted.length,
                    total: completedMatches.length,
                  })}
                </span>
              )}
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {filteredCompleted.map((m) => {
                const phase = phasesById.get(m.phaseId);
                const evalRes = phase ? evaluateMatch(m, phase.type, phase.rules) : null;
                const multiSet = (phase?.rules.bestOfSets ?? 1) > 1;
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-3.5 py-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-fg-muted">
                        {phase?.name} · {localizeMatchLabel(m.label, language)}
                        {m.status === 'forfeit' && (
                          <span className="ml-1.5 text-warning">{t('forfeitTag')}</span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-2 text-xs">
                        <TeamBadge
                          source={m.homeSource}
                          resolvedTeamId={m.homeTeamId}
                          teamsById={teamsById}
                          highlight={m.winnerSide === 'home'}
                          size="sm"
                        />
                        <span className="font-mono font-extrabold tabular-nums text-fg">
                          {multiSet && evalRes
                            ? `${evalRes.homeSets}:${evalRes.awaySets}`
                            : `${m.sets[0]?.home ?? 0}:${m.sets[0]?.away ?? 0}`}
                        </span>
                        <TeamBadge
                          source={m.awaySource}
                          resolvedTeamId={m.awayTeamId}
                          teamsById={teamsById}
                          highlight={m.winnerSide === 'away'}
                          size="sm"
                        />
                      </div>
                      {multiSet && m.sets.length > 0 && (
                        <div className="mt-0.5 font-mono text-[10px] text-fg-muted tabular-nums">
                          {t('setsPrefix')} {m.sets.map((s) => `${s.home}-${s.away}`).join(', ')}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditModal(m)}
                      className="rounded-lg border border-border bg-surface-elevated p-2 text-fg-muted hover:border-accent hover:text-fg"
                      title={t('editMatchScore')}
                      aria-label={t('editMatchScore')}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Edit Past Match Modal */}
      <Modal
        open={Boolean(editingMatch)}
        title={t('editMatchTitle', {
          label: editingMatch ? localizeMatchLabel(editingMatch.label, language) : '',
        })}
        onClose={() => setEditingMatchId(null)}
      >
        {editingMatch && editingPhase && (
          <div className="space-y-4">
            {impactedMatches.length > 0 && (
              <div className="rounded-xl border border-warning/50 bg-warning/10 p-3 text-xs text-warning">
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  {t('downstreamWarningTitle')}
                </div>
                <p className="mt-1 text-fg">
                  {t('downstreamWarningBody', {
                    count: impactedMatches.length,
                    list: impactedMatches.map((im) => im.label).join(', '),
                  })}
                </p>
                <label className="mt-2 flex items-center gap-2 text-fg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resetStaleDownstream}
                    onChange={(e) => setResetStaleDownstream(e.target.checked)}
                    className="h-3.5 w-3.5 accent-warning"
                  />
                  <span className="font-semibold">{t('resetStaleDownstreamCheckbox')}</span>
                </label>
              </div>
            )}

            <div className="flex items-center justify-between rounded-xl bg-surface-elevated px-3 py-2 text-sm">
              <TeamBadge
                source={editingMatch.homeSource}
                resolvedTeamId={editingMatch.homeTeamId}
                teamsById={teamsById}
              />
              <span className="font-bold text-fg-muted">{t('vs')}</span>
              <TeamBadge
                source={editingMatch.awaySource}
                resolvedTeamId={editingMatch.awayTeamId}
                teamsById={teamsById}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-fg-muted">
                {t('matchStatusLabel')}
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as MatchStatus)}
                className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-fg"
              >
                <option value="finished">{t('statusFinishedNormal')}</option>
                <option value="forfeit">{t('statusForfeit')}</option>
                <option value="upcoming">{t('statusResetUpcoming')}</option>
              </select>
            </div>

            {editStatus === 'forfeit' && (
              <div>
                <label className="block text-xs font-bold uppercase text-fg-muted">
                  {t('forfeitWinnerLabel')}
                </label>
                <div className="mt-1 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditForfeitWinner('home')}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                      editForfeitWinner === 'home'
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-border bg-surface-elevated text-fg'
                    }`}
                  >
                    {t('homeWins')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditForfeitWinner('away')}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold ${
                      editForfeitWinner === 'away'
                        ? 'border-accent bg-accent/15 text-accent'
                        : 'border-border bg-surface-elevated text-fg'
                    }`}
                  >
                    {t('awayWins')}
                  </button>
                </div>
              </div>
            )}

            {editStatus === 'finished' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-fg-muted">
                    {t('setScoresLabel')}
                  </span>
                  {editSets.length < editingPhase.rules.bestOfSets && (
                    <button
                      type="button"
                      onClick={() => setEditSets([...editSets, { home: 0, away: 0 }])}
                      className="text-xs font-semibold text-accent hover:underline"
                    >
                      {t('addSet')}
                    </button>
                  )}
                </div>
                {editSets.map((s, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-14 text-xs font-semibold text-fg-muted">
                      {t('setN', { n: idx + 1 })}
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={s.home}
                      onChange={(e) =>
                        setEditSets(
                          editSets.map((item, i) =>
                            i === idx ? { ...item, home: Math.max(0, Number(e.target.value) || 0) } : item
                          )
                        )
                      }
                      className="w-20 rounded-lg border border-border bg-surface-elevated py-1.5 text-center font-mono font-bold text-fg"
                    />
                    <span className="text-fg-muted">:</span>
                    <input
                      type="number"
                      min={0}
                      value={s.away}
                      onChange={(e) =>
                        setEditSets(
                          editSets.map((item, i) =>
                            i === idx ? { ...item, away: Math.max(0, Number(e.target.value) || 0) } : item
                          )
                        )
                      }
                      className="w-20 rounded-lg border border-border bg-surface-elevated py-1.5 text-center font-mono font-bold text-fg"
                    />
                    {editSets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setEditSets(editSets.filter((_, i) => i !== idx))}
                        className="text-xs text-danger hover:underline"
                      >
                        {t('remove')}
                      </button>
                    )}
                  </div>
                ))}

                {editingPhase.rules.mode === 'time' && !editingPhase.rules.allowTie && (
                  <div className="pt-2">
                    <label className="block text-xs font-bold uppercase text-fg-muted">
                      {t('overtimeTiebreakOptional')}
                    </label>
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        value={editTiebreak?.home ?? ''}
                        onChange={(e) =>
                          setEditTiebreak({
                            home: Math.max(0, Number(e.target.value) || 0),
                            away: editTiebreak?.away ?? 0,
                            label: 'OT/TB',
                          })
                        }
                        className="w-20 rounded-lg border border-border bg-surface-elevated py-1.5 text-center font-mono text-sm text-fg"
                      />
                      <span>:</span>
                      <input
                        type="number"
                        min={0}
                        value={editTiebreak?.away ?? ''}
                        onChange={(e) =>
                          setEditTiebreak({
                            home: editTiebreak?.home ?? 0,
                            away: Math.max(0, Number(e.target.value) || 0),
                            label: 'OT/TB',
                          })
                        }
                        className="w-20 rounded-lg border border-border bg-surface-elevated py-1.5 text-center font-mono text-sm text-fg"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {editError && (
              <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
                {editError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMatchId(null)}
                className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-fg-muted"
              >
                {t('cancel')}
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-accent-fg"
              >
                {t('saveChanges')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Direct Forfeit from Queue Modal */}
      <Modal
        open={Boolean(forfeitQueueMatch)}
        title={t('forfeitFromQueueTitle')}
        onClose={() => setForfeitQueueMatchId(null)}
      >
        {forfeitQueueMatch && (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-surface-elevated px-3 py-2 text-sm">
              <TeamBadge
                source={forfeitQueueMatch.homeSource}
                resolvedTeamId={forfeitQueueMatch.homeTeamId}
                teamsById={teamsById}
              />
              <span className="font-bold text-fg-muted">{t('vs')}</span>
              <TeamBadge
                source={forfeitQueueMatch.awaySource}
                resolvedTeamId={forfeitQueueMatch.awayTeamId}
                teamsById={teamsById}
              />
            </div>
            <p className="text-xs font-semibold text-fg-muted">{t('awardForfeitTo')}</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  markMatchForfeit(tournament.id, forfeitQueueMatch.id, 'home');
                  setForfeitQueueMatchId(null);
                }}
                className="rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm font-bold text-fg hover:border-accent"
              >
                {forfeitQueueMatch.homeTeamId
                  ? teamsById.get(forfeitQueueMatch.homeTeamId)?.name
                  : t('homeWins')}
              </button>
              <button
                type="button"
                onClick={() => {
                  markMatchForfeit(tournament.id, forfeitQueueMatch.id, 'away');
                  setForfeitQueueMatchId(null);
                }}
                className="rounded-xl border border-border bg-surface-elevated px-3 py-2.5 text-sm font-bold text-fg hover:border-accent"
              >
                {forfeitQueueMatch.awayTeamId
                  ? teamsById.get(forfeitQueueMatch.awayTeamId)?.name
                  : t('awayWins')}
              </button>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setForfeitQueueMatchId(null)}
                className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-fg-muted"
              >
                {t('cancel')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Courtside Fullscreen Touch Scoreboard */}
      <CourtsideScoreboardModal
        tournament={tournament}
        matchId={courtsideMatchId}
        onClose={() => setCourtsideMatchId(null)}
      />
    </AppShell>
  );
}
