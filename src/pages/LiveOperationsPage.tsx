import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  Edit3,
  Flag,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Square,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Modal } from '../components/common/Modal';
import { TeamBadge } from '../components/common/TeamBadge';
import { MatchTimerBadge } from '../components/common/MatchTimerBadge';
import { useTournamentStore } from '../store/useTournamentStore';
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
}: {
  tournamentId: string;
  match: Match;
  phase: Phase;
  teamsById: Map<string, { id: string; name: string; color: string; shortTag?: string; players: string[] }>;
  fieldName: string;
}) {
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
      setError(res.error ?? 'Match cannot be finished yet.');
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
            {phase.name} · {match.label}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <MatchTimerBadge timer={match.timer} rules={phase.rules} />
          <button
            type="button"
            onClick={() => toggleMatchTimer(tournamentId, match.id)}
            className="rounded-lg border border-border bg-surface p-1 text-fg-muted hover:text-fg"
            title={match.timer.startedAt ? 'Pause timer' : 'Resume timer'}
          >
            {match.timer.startedAt ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => resetMatchTimer(tournamentId, match.id)}
            className="rounded-lg border border-border bg-surface p-1 text-fg-muted hover:text-fg"
            title="Reset timer"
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
              {/* Home controls */}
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
                {phase.rules.bestOfSets > 1 ? `Set ${idx + 1}` : 'Score'}
              </span>

              {/* Away controls */}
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
                Best of {phase.rules.bestOfSets} ·{' '}
                {phase.rules.mode === 'points'
                  ? `to ${phase.rules.targetPoints}${phase.rules.winByTwo ? ' (win by 2)' : ''}`
                  : `${phase.rules.durationMinutes} min`}
              </span>
              <div className="flex gap-2">
                {sets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => updateMatchSets(tournamentId, match.id, sets.slice(0, -1))}
                    className="font-semibold text-fg-muted hover:text-danger"
                  >
                    Remove Set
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
                    + Add Set {sets.length + 1}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Overtime / Tiebreak input when needed */}
        {(evalRes.needsTiebreak || match.tiebreak) && (
          <div className="rounded-xl border border-warning/40 bg-warning/10 p-3 space-y-2">
            <div className="text-xs font-bold text-warning">
              Overtime / Tiebreak Score (Required to break tie)
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={match.tiebreak?.label ?? 'OT / Penalties'}
                onChange={(e) =>
                  setMatchTiebreak(tournamentId, match.id, {
                    home: match.tiebreak?.home ?? 0,
                    away: match.tiebreak?.away ?? 0,
                    label: e.target.value,
                  })
                }
                className="w-28 rounded-lg border border-border bg-surface px-2 py-1 text-xs text-fg"
                placeholder="Label"
              />
              <input
                type="number"
                min={0}
                value={match.tiebreak?.home ?? 0}
                onChange={(e) =>
                  setMatchTiebreak(tournamentId, match.id, {
                    home: Math.max(0, Number(e.target.value) || 0),
                    away: match.tiebreak?.away ?? 0,
                    label: match.tiebreak?.label ?? 'OT / Penalties',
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
                    label: match.tiebreak?.label ?? 'OT / Penalties',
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

        {/* Forfeit inline chooser */}
        {showForfeit && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/10 p-2.5 text-xs">
            <span className="font-bold text-warning">Award Forfeit Win To:</span>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => {
                  markMatchForfeit(tournamentId, match.id, 'home');
                  setShowForfeit(false);
                }}
                className="rounded-lg bg-surface px-2.5 py-1 font-semibold text-fg border border-border hover:border-accent"
              >
                {match.homeTeamId ? teamsById.get(match.homeTeamId)?.name : 'Home'}
              </button>
              <button
                type="button"
                onClick={() => {
                  markMatchForfeit(tournamentId, match.id, 'away');
                  setShowForfeit(false);
                }}
                className="rounded-lg bg-surface px-2.5 py-1 font-semibold text-fg border border-border hover:border-accent"
              >
                {match.awayTeamId ? teamsById.get(match.awayTeamId)?.name : 'Away'}
              </button>
              <button
                type="button"
                onClick={() => setShowForfeit(false)}
                className="px-2 py-1 text-fg-muted hover:text-fg"
              >
                Cancel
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
              Return to Queue
            </button>
            <button
              type="button"
              onClick={() => setShowForfeit((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-fg-muted hover:text-warning"
            >
              <Flag className="h-3 w-3" />
              Forfeit
            </button>
          </div>
          <button
            type="button"
            onClick={handleFinish}
            className="inline-flex items-center gap-1.5 rounded-xl bg-live px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-90"
          >
            <CheckCircle2 className="h-4 w-4" />
            Finish Match
          </button>
        </div>
      </div>
    </div>
  );
}

export function LiveOperationsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const tournament = useTournamentStore((s) => (id ? s.tournaments[id] : undefined));
  const startMatch = useTournamentStore((s) => s.startMatch);
  const startNextBatch = useTournamentStore((s) => s.startNextBatch);
  const toggleAllRunningTimers = useTournamentStore((s) => s.toggleAllRunningTimers);
  const moveMatchInQueue = useTournamentStore((s) => s.moveMatchInQueue);
  const setMatchField = useTournamentStore((s) => s.setMatchField);
  const setMatchScheduledTime = useTournamentStore((s) => s.setMatchScheduledTime);
  const saveEditedMatch = useTournamentStore((s) => s.saveEditedMatch);

  const [editingMatchId, setEditingMatchId] = useState<string | null>(null);
  const [editSets, setEditSets] = useState<SetScore[]>([]);
  const [editTiebreak, setEditTiebreak] = useState<TiebreakScore | null>(null);
  const [editStatus, setEditStatus] = useState<MatchStatus>('finished');
  const [editForfeitWinner, setEditForfeitWinner] = useState<'home' | 'away' | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const teamsById = useMemo(
    () => new Map((tournament?.teams ?? []).map((t) => [t.id, t])),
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

  if (!tournament) {
    return (
      <AppShell>
        <div className="rounded-2xl border border-border bg-surface p-8 text-center">
          <p className="text-fg-muted">Tournament not found.</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-4 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-fg"
          >
            Back to Hub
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

  const upcomingQueue = tournament.matchQueueOrder
    .map((mId) => matchesById.get(mId))
    .filter((m): m is Match => Boolean(m && m.status === 'upcoming'));

  const completedMatches = tournament.matches.filter(
    (m) => m.status === 'finished' || m.status === 'forfeit'
  );

  const openEditModal = (m: Match) => {
    setEditingMatchId(m.id);
    setEditSets(m.sets.length > 0 ? m.sets.map((s) => ({ ...s })) : [{ home: 0, away: 0 }]);
    setEditTiebreak(m.tiebreak ? { ...m.tiebreak } : null);
    setEditStatus(m.status);
    setEditForfeitWinner(m.forfeitWinner ?? null);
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
    });
    if (!res.ok) {
      setEditError(res.error ?? 'Could not save score.');
      return;
    }
    setEditingMatchId(null);
  };

  return (
    <AppShell tournament={tournament}>
      <div className="space-y-8">
        {/* Header Summary */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-fg">Live Operations</h1>
            <p className="text-sm text-fg-muted">
              Running {runningMatches.length} of {parallelLimit} max parallel match
              {parallelLimit !== 1 ? 'es' : ''} across {tournament.fields.length} field
              {tournament.fields.length !== 1 ? 's' : ''}.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-live/15 px-3 py-1 text-live">
              {runningMatches.length} Running
            </span>
            <span className="rounded-full bg-upcoming/15 px-3 py-1 text-upcoming">
              {upcomingQueue.length} Upcoming
            </span>
            <span className="rounded-full bg-surface-elevated px-3 py-1 text-fg-muted border border-border">
              {completedMatches.length} Finished
            </span>
          </div>
        </div>

        {/* Currently Running Matches */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-fg-muted">
              Currently Running
            </h2>
            {runningMatches.length >= 2 && (
              <div className="flex items-center gap-1.5">
                {anyRunningTimerActive && (
                  <button
                    type="button"
                    onClick={() => toggleAllRunningTimers(tournament.id, 'pause')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-fg-muted hover:border-accent hover:text-fg"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    Pause All Timers
                  </button>
                )}
                {anyRunningTimerPaused && (
                  <button
                    type="button"
                    onClick={() => toggleAllRunningTimers(tournament.id, 'resume')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-live hover:border-live"
                  >
                    <Play className="h-3.5 w-3.5" />
                    Resume All Timers
                  </button>
                )}
              </div>
            )}
          </div>
          {runningMatches.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-center space-y-3">
              <p className="text-sm text-fg-muted">
                No matches are currently running. Start the next wave across your available fields or pick a match from the queue below.
              </p>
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
                  Start Next {batchToStart.length} Match{batchToStart.length !== 1 ? 'es' : ''}
                  {isBatchTimed && batchToStart.length > 1 ? ' (Synced Timer)' : ''}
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
                    fieldName={field?.name ?? 'Unassigned Field'}
                  />
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Queue */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-fg-muted">
              Up Next Queue ({upcomingQueue.length})
            </h2>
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
                  title="Start the next wave of non-conflicting matches across all available fields with a synchronized timer"
                >
                  <Play className="h-3.5 w-3.5" />
                  Start Next {batchToStart.length} Match{batchToStart.length !== 1 ? 'es' : ''}
                  {isBatchTimed && batchToStart.length > 1 ? ' (Synced)' : ''}
                </button>
              )}
              {!canStartMore && (
                <span className="text-xs font-semibold text-warning">
                  Parallel match cap reached ({parallelLimit}/{parallelLimit}) — finish a match to start another
                </span>
              )}
            </div>
          </div>

          {upcomingQueue.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface p-6 text-center text-sm text-fg-muted">
              All scheduled matches are either running or finished!
            </div>
          ) : (
            <div className="space-y-2">
              {upcomingQueue.map((m) => {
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
                          title="Move earlier in queue"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMatchInQueue(tournament.id, m.id, 'down')}
                          className="rounded p-0.5 text-fg-muted hover:bg-surface-elevated hover:text-fg"
                          title="Move later in queue"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-fg-muted">
                          <span className="rounded bg-surface-elevated px-1.5 py-0.5 text-fg">
                            {phase?.name}
                          </span>
                          <span>{m.label}</span>
                          {m.computedScheduledTime && (
                            <span className="inline-flex items-center gap-1 tabular-nums text-accent">
                              <Clock className="h-3 w-3" />
                              {m.computedScheduledTime.slice(11, 16)}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <TeamBadge
                            source={m.homeSource}
                            resolvedTeamId={m.homeTeamId}
                            teamsById={teamsById}
                          />
                          <span className="text-xs font-bold text-fg-muted">vs</span>
                          <TeamBadge
                            source={m.awaySource}
                            resolvedTeamId={m.awayTeamId}
                            teamsById={teamsById}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Controls */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <select
                        aria-label="Assign field"
                        value={m.fieldId ?? ''}
                        onChange={(e) => setMatchField(tournament.id, m.id, e.target.value || null)}
                        className="rounded-lg border border-border bg-surface-elevated px-2 py-1.5 text-xs text-fg"
                      >
                        <option value="">Auto Field</option>
                        {tournament.fields.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>

                      {tournament.scheduleConfig.useTimeSlots && (
                        <input
                          type="time"
                          aria-label="Override time"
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

                      <button
                        type="button"
                        disabled={!ready || !canStartMore}
                        onClick={() => startMatch(tournament.id, m.id, suggestedField)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-bold text-accent-fg hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                        title={
                          !ready
                            ? 'Waiting for teams from upstream phase'
                            : !canStartMore
                              ? 'Parallel match limit reached'
                              : 'Start match'
                        }
                      >
                        <Play className="h-3.5 w-3.5" />
                        Start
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
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-fg-muted">
              Completed Matches ({completedMatches.length})
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {completedMatches.map((m) => {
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
                        {phase?.name} · {m.label}
                        {m.status === 'forfeit' && (
                          <span className="ml-1.5 text-warning">(Forfeit)</span>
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
                          Sets: {m.sets.map((s) => `${s.home}-${s.away}`).join(', ')}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditModal(m)}
                      className="rounded-lg border border-border bg-surface-elevated p-2 text-fg-muted hover:border-accent hover:text-fg"
                      title="Edit match score"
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

      {/* Edit Past Match Modal with Downstream Impact Guard */}
      <Modal
        open={Boolean(editingMatch)}
        title={`Edit Match: ${editingMatch?.label ?? ''}`}
        onClose={() => setEditingMatchId(null)}
      >
        {editingMatch && editingPhase && (
          <div className="space-y-4">
            {impactedMatches.length > 0 && (
              <div className="rounded-xl border border-warning/50 bg-warning/10 p-3 text-xs text-warning">
                <div className="flex items-center gap-2 font-bold">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Downstream Impact Warning
                </div>
                <p className="mt-1 text-fg">
                  Editing this match may change standings or bracket teams for{' '}
                  <strong>{impactedMatches.length}</strong> already active or completed downstream
                  match{impactedMatches.length !== 1 ? 'es' : ''}:{' '}
                  {impactedMatches.map((im) => im.label).join(', ')}.
                </p>
              </div>
            )}

            <div className="flex items-center justify-between rounded-xl bg-surface-elevated px-3 py-2 text-sm">
              <TeamBadge
                source={editingMatch.homeSource}
                resolvedTeamId={editingMatch.homeTeamId}
                teamsById={teamsById}
              />
              <span className="font-bold text-fg-muted">vs</span>
              <TeamBadge
                source={editingMatch.awaySource}
                resolvedTeamId={editingMatch.awayTeamId}
                teamsById={teamsById}
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-fg-muted">Match Status</label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as MatchStatus)}
                className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-fg"
              >
                <option value="finished">Finished (Normal Score)</option>
                <option value="forfeit">Forfeit / Walkover</option>
                <option value="upcoming">Reset to Upcoming</option>
              </select>
            </div>

            {editStatus === 'forfeit' && (
              <div>
                <label className="block text-xs font-bold uppercase text-fg-muted">
                  Forfeit Winner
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
                    Home Wins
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
                    Away Wins
                  </button>
                </div>
              </div>
            )}

            {editStatus === 'finished' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-fg-muted">Set Scores</span>
                  {editSets.length < editingPhase.rules.bestOfSets && (
                    <button
                      type="button"
                      onClick={() => setEditSets([...editSets, { home: 0, away: 0 }])}
                      className="text-xs font-semibold text-accent hover:underline"
                    >
                      + Add Set
                    </button>
                  )}
                </div>
                {editSets.map((s, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-12 text-xs font-semibold text-fg-muted">Set {idx + 1}</span>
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
                        Remove
                      </button>
                    )}
                  </div>
                ))}

                {/* Optional Overtime/Tiebreak */}
                {editingPhase.rules.mode === 'time' && !editingPhase.rules.allowTie && (
                  <div className="pt-2">
                    <label className="block text-xs font-bold uppercase text-fg-muted">
                      Overtime / Tiebreak (if tied)
                    </label>
                    <div className="mt-1 flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        placeholder="Home"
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
                        placeholder="Away"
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
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="rounded-xl bg-accent px-4 py-2 text-sm font-bold text-accent-fg"
              >
                Save Changes
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
