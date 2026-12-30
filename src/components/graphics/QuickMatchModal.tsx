import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Flag,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Square,
} from 'lucide-react';
import {
  evaluateMatch,
  getDownstreamImpact,
  getEffectiveParallelLimit,
  type MatchStatus,
  type SetScore,
  type TiebreakScore,
  type Tournament,
} from '../../engine';
import { useTournamentStore } from '../../store/useTournamentStore';
import { useTranslation } from '../../i18n/useTranslation';
import { localizeMatchLabel, translateScoringValidationError } from '../../i18n/translations';
import { Modal } from '../common/Modal';
import { TeamBadge } from '../common/TeamBadge';
import { MatchTimerBadge } from '../common/MatchTimerBadge';

interface QuickMatchModalProps {
  tournament: Tournament;
  matchId: string | null;
  onClose: () => void;
}

export function QuickMatchModal({ tournament, matchId, onClose }: QuickMatchModalProps) {
  const navigate = useNavigate();
  const { t, language } = useTranslation();

  const startMatch = useTournamentStore((s) => s.startMatch);
  const stopMatchToUpcoming = useTournamentStore((s) => s.stopMatchToUpcoming);
  const incrementSetScore = useTournamentStore((s) => s.incrementSetScore);
  const updateMatchSets = useTournamentStore((s) => s.updateMatchSets);
  const setMatchTiebreak = useTournamentStore((s) => s.setMatchTiebreak);
  const toggleMatchTimer = useTournamentStore((s) => s.toggleMatchTimer);
  const resetMatchTimer = useTournamentStore((s) => s.resetMatchTimer);
  const finishMatch = useTournamentStore((s) => s.finishMatch);
  const markMatchForfeit = useTournamentStore((s) => s.markMatchForfeit);
  const saveEditedMatch = useTournamentStore((s) => s.saveEditedMatch);
  const setMatchField = useTournamentStore((s) => s.setMatchField);
  const setMatchManualOverride = useTournamentStore((s) => s.setMatchManualOverride);

  const match = matchId ? tournament.matches.find((m) => m.id === matchId) : undefined;
  const phase = match ? tournament.phases.find((p) => p.id === match.phaseId) : undefined;

  const teamsById = useMemo(
    () => new Map(tournament.teams.map((tm) => [tm.id, tm])),
    [tournament.teams]
  );

  // Local editor state for finished/forfeit editing
  const [editSets, setEditSets] = useState<SetScore[]>([{ home: 0, away: 0 }]);
  const [editTiebreak, setEditTiebreak] = useState<TiebreakScore | null>(null);
  const [editStatus, setEditStatus] = useState<MatchStatus>('finished');
  const [editForfeitWinner, setEditForfeitWinner] = useState<'home' | 'away' | null>(null);
  const [resetStaleDownstream, setResetStaleDownstream] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForfeit, setShowForfeit] = useState(false);

  useEffect(() => {
    if (!match) return;
    setEditSets(
      match.sets.length > 0 ? match.sets.map((s) => ({ ...s })) : [{ home: 0, away: 0 }]
    );
    setEditTiebreak(match.tiebreak ? { ...match.tiebreak } : null);
    setEditStatus(match.status);
    setEditForfeitWinner(match.forfeitWinner ?? null);
    setResetStaleDownstream(true);
    setError(null);
    setShowForfeit(false);
  }, [match?.id, match?.status]);

  if (!match || !phase) return null;

  const runningMatches = tournament.matches.filter((m) => m.status === 'running');
  const busyFieldIds = new Set(runningMatches.map((m) => m.fieldId).filter(Boolean));
  const freeFields = tournament.fields.filter((f) => !busyFieldIds.has(f.id));
  const parallelLimit = getEffectiveParallelLimit(tournament);
  const canStartMore = runningMatches.length < parallelLimit;
  const ready = Boolean(match.homeTeamId && match.awayTeamId);
  const suggestedField =
    (match.fieldId && !busyFieldIds.has(match.fieldId) ? match.fieldId : null) ??
    freeFields[0]?.id ??
    tournament.fields[0]?.id ??
    null;

  const evalRes = evaluateMatch(match, phase.type, phase.rules);
  const liveSets = match.sets.length > 0 ? match.sets : [{ home: 0, away: 0 }];
  const impactedMatches =
    match.status === 'finished' || match.status === 'forfeit'
      ? getDownstreamImpact(tournament, match.id)
      : [];

  return (
    <Modal
      open={Boolean(match)}
      title={t('quickMatchTitle', { label: localizeMatchLabel(match.label, language) })}
      onClose={onClose}
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {/* Matchup Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-elevated px-3.5 py-2.5">
          <TeamBadge
            source={match.homeSource}
            resolvedTeamId={match.homeTeamId}
            teamsById={teamsById}
            highlight={match.winnerSide === 'home'}
          />
          <span className="text-xs font-bold text-fg-muted">{t('vs')}</span>
          <TeamBadge
            source={match.awaySource}
            resolvedTeamId={match.awayTeamId}
            teamsById={teamsById}
            highlight={match.winnerSide === 'away'}
          />
        </div>

        {/* BYE / SKIPPED */}
        {match.status === 'bye' && (
          <p className="rounded-xl border border-border bg-surface-elevated p-3 text-xs text-fg-muted">
            {t('byeMatchInfo')}
          </p>
        )}
        {match.status === 'skipped' && (
          <p className="rounded-xl border border-dashed border-border bg-surface-elevated p-3 text-xs text-fg-muted">
            {t('skippedMatchInfo')}
          </p>
        )}

        {/* UPCOMING */}
        {match.status === 'upcoming' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={match.fieldId ?? ''}
                aria-label={t('ariaAssignField')}
                onChange={(e) => setMatchField(tournament.id, match.id, e.target.value || null)}
                className="flex-1 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-fg"
              >
                <option value="">{t('autoField')}</option>
                {tournament.fields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                    {busyFieldIds.has(f.id) ? ` ${t('fieldBusySuffix')}` : ''}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!ready || !canStartMore}
                onClick={() => startMatch(tournament.id, match.id, suggestedField)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-live px-4 py-2 text-xs font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Play className="h-3.5 w-3.5" />
                {t('startBtn')}
              </button>
              {ready && (
                <button
                  type="button"
                  onClick={() => setShowForfeit((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-semibold text-fg-muted hover:border-warning hover:text-warning"
                >
                  <Flag className="h-3.5 w-3.5" />
                  {t('forfeitBtn')}
                </button>
              )}
            </div>

            {(!ready || !canStartMore) && (
              <p className="text-xs text-fg-muted">{t('matchCannotStartYet')}</p>
            )}

            {showForfeit && ready && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning/10 p-3 text-xs">
                <span className="font-bold text-warning">{t('awardForfeitTo')}</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      markMatchForfeit(tournament.id, match.id, 'home');
                      onClose();
                    }}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1 font-semibold text-fg hover:border-accent"
                  >
                    {match.homeTeamId ? teamsById.get(match.homeTeamId)?.name : t('homeWins')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      markMatchForfeit(tournament.id, match.id, 'away');
                      onClose();
                    }}
                    className="rounded-lg border border-border bg-surface px-2.5 py-1 font-semibold text-fg hover:border-accent"
                  >
                    {match.awayTeamId ? teamsById.get(match.awayTeamId)?.name : t('awayWins')}
                  </button>
                </div>
              </div>
            )}

            {/* Manual Team Override */}
            <div className="space-y-2 rounded-xl border border-border bg-surface-elevated/40 p-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-fg-muted">
                {t('manualSlotOverride')}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted">
                    {t('homeSlot')}
                  </label>
                  <select
                    value={match.homeManualOverride ?? ''}
                    onChange={(e) =>
                      setMatchManualOverride(tournament.id, match.id, 'home', e.target.value || null)
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg"
                  >
                    <option value="">{t('useAutoSeeded')}</option>
                    {tournament.teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted">
                    {t('awaySlot')}
                  </label>
                  <select
                    value={match.awayManualOverride ?? ''}
                    onChange={(e) =>
                      setMatchManualOverride(tournament.id, match.id, 'away', e.target.value || null)
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg"
                  >
                    <option value="">{t('useAutoSeeded')}</option>
                    {tournament.teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* RUNNING */}
        {match.status === 'running' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <MatchTimerBadge timer={match.timer} rules={phase.rules} large />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleMatchTimer(tournament.id, match.id)}
                  className="rounded-lg border border-border bg-surface-elevated p-1.5 text-fg-muted hover:text-fg"
                  aria-label={match.timer.startedAt ? t('pauseTimer') : t('resumeTimer')}
                >
                  {match.timer.startedAt ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => resetMatchTimer(tournament.id, match.id)}
                  className="rounded-lg border border-border bg-surface-elevated p-1.5 text-fg-muted hover:text-fg"
                  aria-label={t('resetTimer')}
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </div>

            {liveSets.map((s, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-elevated/60 px-3 py-2"
              >
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => incrementSetScore(tournament.id, match.id, idx, 'home', -1)}
                    className="rounded-lg border border-border bg-surface p-1.5 text-fg-muted hover:text-fg"
                    aria-label={`Decrement home set ${idx + 1}`}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono text-base font-extrabold tabular-nums text-fg">
                    {s.home}
                  </span>
                  <button
                    type="button"
                    onClick={() => incrementSetScore(tournament.id, match.id, idx, 'home', 1)}
                    className="rounded-lg bg-accent p-1.5 text-accent-fg hover:opacity-90"
                    aria-label={`Increment home set ${idx + 1}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <span className="text-[11px] font-bold uppercase text-fg-muted">
                  {phase.rules.bestOfSets > 1 ? t('setN', { n: idx + 1 }) : t('scoreLabel')}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => incrementSetScore(tournament.id, match.id, idx, 'away', -1)}
                    className="rounded-lg border border-border bg-surface p-1.5 text-fg-muted hover:text-fg"
                    aria-label={`Decrement away set ${idx + 1}`}
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono text-base font-extrabold tabular-nums text-fg">
                    {s.away}
                  </span>
                  <button
                    type="button"
                    onClick={() => incrementSetScore(tournament.id, match.id, idx, 'away', 1)}
                    className="rounded-lg bg-accent p-1.5 text-accent-fg hover:opacity-90"
                    aria-label={`Increment away set ${idx + 1}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}

            {phase.rules.bestOfSets > 1 && liveSets.length < phase.rules.bestOfSets && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    updateMatchSets(tournament.id, match.id, [...liveSets, { home: 0, away: 0 }])
                  }
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  {t('addSetN', { n: liveSets.length + 1 })}
                </button>
              </div>
            )}

            {(evalRes.needsTiebreak || match.tiebreak) && (
              <div className="rounded-xl border border-warning/40 bg-warning/10 p-3 space-y-2">
                <div className="text-xs font-bold text-warning">{t('overtimeTiebreakRequired')}</div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={match.tiebreak?.home ?? 0}
                    onChange={(e) =>
                      setMatchTiebreak(tournament.id, match.id, {
                        home: Math.max(0, Number(e.target.value) || 0),
                        away: match.tiebreak?.away ?? 0,
                        label: 'OT/TB',
                      })
                    }
                    className="w-16 rounded-lg border border-border bg-surface py-1 text-center font-mono text-sm font-bold text-fg"
                  />
                  <span>:</span>
                  <input
                    type="number"
                    min={0}
                    value={match.tiebreak?.away ?? 0}
                    onChange={(e) =>
                      setMatchTiebreak(tournament.id, match.id, {
                        home: match.tiebreak?.home ?? 0,
                        away: Math.max(0, Number(e.target.value) || 0),
                        label: 'OT/TB',
                      })
                    }
                    className="w-16 rounded-lg border border-border bg-surface py-1 text-center font-mono text-sm font-bold text-fg"
                  />
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => stopMatchToUpcoming(tournament.id, match.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-fg-muted hover:text-fg"
              >
                <Square className="h-3 w-3" />
                {t('returnToQueue')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  const res = finishMatch(tournament.id, match.id);
                  if (!res.ok) {
                    setError(translateScoringValidationError(language, res.error));
                  } else {
                    onClose();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-live px-4 py-2 text-xs font-bold text-white shadow-xs hover:opacity-90"
              >
                <CheckCircle2 className="h-4 w-4" />
                {t('finishMatch')}
              </button>
            </div>
          </div>
        )}

        {/* FINISHED / FORFEIT EDITOR */}
        {(match.status === 'finished' || match.status === 'forfeit') && (
          <div className="space-y-3">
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
              <div className="flex gap-2">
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
            )}

            {editStatus === 'finished' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase text-fg-muted">
                    {t('setScoresLabel')}
                  </span>
                  {editSets.length < phase.rules.bestOfSets && (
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
                            i === idx
                              ? { ...item, home: Math.max(0, Number(e.target.value) || 0) }
                              : item
                          )
                        )
                      }
                      className="w-20 rounded-lg border border-border bg-surface-elevated py-1.5 text-center font-mono font-bold text-fg"
                    />
                    <span>:</span>
                    <input
                      type="number"
                      min={0}
                      value={s.away}
                      onChange={(e) =>
                        setEditSets(
                          editSets.map((item, i) =>
                            i === idx
                              ? { ...item, away: Math.max(0, Number(e.target.value) || 0) }
                              : item
                          )
                        )
                      }
                      className="w-20 rounded-lg border border-border bg-surface-elevated py-1.5 text-center font-mono font-bold text-fg"
                    />
                  </div>
                ))}
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
                {error}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  const res = saveEditedMatch(tournament.id, match.id, {
                    sets: editSets,
                    tiebreak: editTiebreak,
                    status: editStatus,
                    forfeitWinner: editForfeitWinner,
                    resetStaleDownstream,
                  });
                  if (!res.ok) {
                    setError(translateScoringValidationError(language, res.error));
                  } else {
                    onClose();
                  }
                }}
                className="rounded-xl bg-accent px-4 py-2 text-xs font-bold text-accent-fg"
              >
                {t('saveChanges')}
              </button>
            </div>
          </div>
        )}

        {/* Footer link to full Live Ops */}
        <div className="flex items-center justify-between border-t border-border pt-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              navigate(`/t/${tournament.id}/live`);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {t('openInLiveOps')}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border px-3.5 py-1.5 text-xs font-semibold text-fg-muted hover:text-fg"
          >
            {t('cancel')}
          </button>
        </div>
      </div>
    </Modal>
  );
}
