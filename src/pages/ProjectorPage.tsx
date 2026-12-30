import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  GitBranch,
  LayoutDashboard,
  LayoutGrid,
  Maximize,
  Minimize,
  Moon,
  Radio,
  RefreshCw,
  Sun,
  Trophy,
} from 'lucide-react';
import { useTournamentStore } from '../store/useTournamentStore';
import { loadProjectorTheme, saveProjectorTheme } from '../store/storage';
import { useTranslation } from '../i18n/useTranslation';
import { localizeMatchLabel } from '../i18n/translations';
import { computeTournamentAnalysis, evaluateMatch, type Match, type Phase } from '../engine';
import { TeamBadge } from '../components/common/TeamBadge';
import { MatchTimerBadge } from '../components/common/MatchTimerBadge';
import { PoolGroupsView } from '../components/graphics/PoolGroupsView';
import { BracketView } from '../components/graphics/BracketView';

type ProjectorLayout = 'split' | 'live' | 'pools' | 'bracket';

export function ProjectorPage() {
  const { id } = useParams<{ id: string }>();
  const { t, language, setLanguage } = useTranslation();
  const tournament = useTournamentStore((s) => (id ? s.tournaments[id] : undefined));
  const [projectorTheme, setProjectorTheme] = useState<'light' | 'dark'>(() =>
    loadProjectorTheme()
  );
  const [wallTime, setWallTime] = useState(() => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  });

  useEffect(() => {
    saveProjectorTheme(projectorTheme);
  }, [projectorTheme]);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setWallTime(
        `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
      );
    };
    updateClock();
    const timer = window.setInterval(updateClock, 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const toggleProjectorTheme = () =>
    setProjectorTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const [layout, setLayout] = useState<ProjectorLayout>('split');
  const [poolPageIndex, setPoolPageIndex] = useState(0);
  const [autoRotate, setAutoRotate] = useState(false);
  const [rotateSeconds, setRotateSeconds] = useState(15);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const analysis = useMemo(
    () => (tournament ? computeTournamentAnalysis(tournament) : null),
    [tournament]
  );

  const poolPhases = useMemo(
    () =>
      tournament
        ? [...tournament.phases].filter((p) => p.type === 'pool').sort((a, b) => a.order - b.order)
        : [],
    [tournament]
  );

  const knockoutPhases = useMemo(
    () =>
      tournament
        ? [...tournament.phases].filter((p) => p.type !== 'pool').sort((a, b) => a.order - b.order)
        : [],
    [tournament]
  );

  const availableRotateLayouts = useMemo<ProjectorLayout[]>(() => {
    const list: ProjectorLayout[] = ['live'];
    if (poolPhases.length > 0) list.push('pools');
    if (knockoutPhases.length > 0) list.push('bracket');
    return list;
  }, [poolPhases.length, knockoutPhases.length]);

  const firstPoolGroupCount = poolPhases[0]?.groups.length ?? 0;
  const poolPageCount = Math.max(1, Math.ceil(firstPoolGroupCount / 2));

  useEffect(() => {
    if (!autoRotate || availableRotateLayouts.length <= 1) return;
    const timer = window.setInterval(() => {
      setLayout((current) => {
        if (current === 'pools' && poolPageCount > 1 && poolPageIndex < poolPageCount - 1) {
          setPoolPageIndex((p) => p + 1);
          return 'pools';
        }
        setPoolPageIndex(0);
        const idx = availableRotateLayouts.indexOf(current);
        return availableRotateLayouts[(idx + 1) % availableRotateLayouts.length];
      });
    }, rotateSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [autoRotate, rotateSeconds, availableRotateLayouts, poolPageCount, poolPageIndex]);

  useEffect(() => {
    let timeoutId: number | undefined;
    const show = () => {
      setControlsVisible(true);
      if (timeoutId) window.clearTimeout(timeoutId);
      if (isFullscreen) {
        timeoutId = window.setTimeout(() => setControlsVisible(false), 3500);
      }
    };
    window.addEventListener('mousemove', show);
    window.addEventListener('touchstart', show);
    return () => {
      window.removeEventListener('mousemove', show);
      window.removeEventListener('touchstart', show);
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [isFullscreen]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked by browser policy
    }
  };

  const teamsById = useMemo(
    () => new Map((tournament?.teams ?? []).map((tm) => [tm.id, tm])),
    [tournament?.teams]
  );
  const phasesById = useMemo(
    () => new Map((tournament?.phases ?? []).map((p) => [p.id, p])),
    [tournament?.phases]
  );
  const fieldsById = useMemo(
    () => new Map((tournament?.fields ?? []).map((f) => [f.id, f])),
    [tournament?.fields]
  );
  const matchesById = useMemo(
    () => new Map((tournament?.matches ?? []).map((m) => [m.id, m])),
    [tournament?.matches]
  );

  if (!tournament || !analysis) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-bg p-8 text-center text-fg">
        <Trophy className="h-12 w-12 text-accent" />
        <h1 className="mt-4 text-2xl font-bold">{t('notFound')}</h1>
        <p className="mt-2 text-sm text-fg-muted">{t('projectorNotFoundHint')}</p>
        <Link
          to="/"
          className="mt-6 rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-accent-fg"
        >
          {t('goToHub')}
        </Link>
      </div>
    );
  }

  const runningMatches = tournament.matches.filter((m) => m.status === 'running');
  const upNextMatches = tournament.matchQueueOrder
    .map((mId) => matchesById.get(mId))
    .filter((m): m is Match => Boolean(m && m.status === 'upcoming'))
    .slice(0, 6);

  const renderLiveAndUpcoming = (compact = false) => (
    <div className={`grid gap-6 ${compact ? 'grid-cols-1' : 'lg:grid-cols-3'}`}>
      <div className={compact ? 'space-y-4' : 'lg:col-span-2 space-y-4'}>
        <div className="flex items-center gap-2.5">
          <span className="h-3 w-3 rounded-full bg-live animate-live-dot" />
          <h2 className="text-lg font-extrabold uppercase tracking-wider text-fg">
            {t('nowPlaying', { count: runningMatches.length })}
          </h2>
        </div>

        {runningMatches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center text-lg text-fg-muted">
            {t('noMatchesOnCourt')}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {runningMatches.map((m) => {
              const phase = phasesById.get(m.phaseId);
              if (!phase) return null;
              const field = m.fieldId ? fieldsById.get(m.fieldId) : null;
              const evalRes = evaluateMatch(m, phase.type, phase.rules);
              const multiSet = phase.rules.bestOfSets > 1;
              return (
                <div
                  key={m.id}
                  className="rounded-2xl border-2 border-live/70 bg-surface p-5 shadow-lg space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-live px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white">
                      <Radio className="h-3.5 w-3.5 animate-live-dot" />
                      {field?.name ?? t('badgeLive')}
                    </span>
                    <MatchTimerBadge timer={m.timer} rules={phase.rules} large />
                  </div>

                  <div className="text-xs font-bold uppercase tracking-wider text-fg-muted">
                    {phase.name} · {localizeMatchLabel(m.label, language)}
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <TeamBadge
                        source={m.homeSource}
                        resolvedTeamId={m.homeTeamId}
                        teamsById={teamsById}
                        highlight={evalRes.winnerSide === 'home'}
                        size="lg"
                      />
                      <span className="font-mono text-3xl font-black tabular-nums text-fg">
                        {multiSet ? evalRes.homeSets : (m.sets[0]?.home ?? 0)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <TeamBadge
                        source={m.awaySource}
                        resolvedTeamId={m.awayTeamId}
                        teamsById={teamsById}
                        highlight={evalRes.winnerSide === 'away'}
                        size="lg"
                      />
                      <span className="font-mono text-3xl font-black tabular-nums text-fg">
                        {multiSet ? evalRes.awaySets : (m.sets[0]?.away ?? 0)}
                      </span>
                    </div>
                  </div>

                  {multiSet && m.sets.length > 0 && (
                    <div className="flex flex-wrap gap-2 border-t border-border pt-3">
                      {m.sets.map((s, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg bg-surface-elevated px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-fg"
                        >
                          S{idx + 1}: {s.home}–{s.away}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="h-5 w-5 text-upcoming" />
          <h2 className="text-lg font-extrabold uppercase tracking-wider text-fg">
            {t('upNext')}
          </h2>
        </div>

        <div className="space-y-2.5">
          {upNextMatches.map((m) => {
            const phase = phasesById.get(m.phaseId);
            const field = m.fieldId ? fieldsById.get(m.fieldId) : null;
            return (
              <div
                key={m.id}
                className="rounded-xl border border-border bg-surface p-3.5 shadow-xs space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs font-bold text-fg-muted">
                  <span>
                    {phase?.name} · {localizeMatchLabel(m.label, language)}
                  </span>
                  <span className="tabular-nums text-accent">
                    {field?.name ? `${field.name} · ` : ''}
                    {m.computedScheduledTime?.slice(11, 16) ?? t('queued')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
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
            );
          })}
          {upNextMatches.length === 0 && (
            <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-fg-muted">
              {t('noUpcomingQueued')}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col">
      <header
        className={`sticky top-0 z-30 border-b border-border bg-surface/95 px-6 py-3 backdrop-blur-md transition-opacity duration-300 ${
          controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-fg">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-fg sm:text-xl">
                {tournament.name}
              </h1>
              <div className="flex items-center gap-3 text-xs text-fg-muted tabular-nums">
                <span>{t('completePct', { pct: analysis.progress.percentComplete })}</span>
                <span>·</span>
                <span>
                  {t('matchesShort', {
                    done: analysis.progress.finished,
                    total: analysis.progress.totalPlayable,
                  })}
                </span>
                <span className="inline-flex items-center gap-1 text-live font-bold">
                  <span className="h-2 w-2 rounded-full bg-live animate-live-dot" />
                  {t('syncedLive')}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Live Wall Clock */}
            <div
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 font-mono text-sm font-black tabular-nums text-fg"
              data-testid="projector-wall-clock"
            >
              <Clock className="h-4 w-4 text-accent" />
              {wallTime}
            </div>

            <div className="flex items-center rounded-xl border border-border bg-surface-elevated p-1">
              {(
                [
                  { id: 'split', label: t('layoutSplit'), icon: LayoutDashboard },
                  { id: 'live', label: t('layoutLive'), icon: Radio },
                  ...(poolPhases.length > 0
                    ? [{ id: 'pools' as const, label: t('layoutPools'), icon: LayoutGrid }]
                    : []),
                  ...(knockoutPhases.length > 0
                    ? [{ id: 'bracket' as const, label: t('layoutBracket'), icon: GitBranch }]
                    : []),
                ] as const
              ).map(({ id: lId, label, icon: Icon }) => (
                <button
                  key={lId}
                  type="button"
                  onClick={() => setLayout(lId)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition-colors ${
                    layout === lId ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:text-fg'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-border bg-surface-elevated px-2.5 py-1">
              <button
                type="button"
                onClick={() => setAutoRotate((v) => !v)}
                className={`inline-flex items-center gap-1 text-xs font-bold ${
                  autoRotate ? 'text-accent' : 'text-fg-muted hover:text-fg'
                }`}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
                {t('autoRotate')}
              </button>
              <select
                value={rotateSeconds}
                onChange={(e) => setRotateSeconds(Number(e.target.value))}
                className="bg-transparent text-xs font-bold text-fg focus:outline-none"
              >
                <option value={10}>10s</option>
                <option value={15}>15s</option>
                <option value={30}>30s</option>
                <option value={60}>60s</option>
              </select>
            </div>

            {/* EN / DE Switcher */}
            <div className="inline-flex items-center rounded-xl border border-border bg-surface-elevated p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-lg px-2 py-1 ${
                  language === 'en' ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:text-fg'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('de')}
                className={`rounded-lg px-2 py-1 ${
                  language === 'de' ? 'bg-accent text-accent-fg' : 'text-fg-muted hover:text-fg'
                }`}
              >
                DE
              </button>
            </div>

            <button
              type="button"
              onClick={toggleProjectorTheme}
              className="rounded-xl border border-border bg-surface-elevated p-2 text-fg-muted hover:text-fg"
              title={t('toggleTheme')}
              aria-label={t('toggleTheme')}
            >
              {projectorTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-bold text-accent-fg"
            >
              {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
              {isFullscreen ? t('exitFullscreen') : t('fullscreen')}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1600px] flex-1 p-6 space-y-8">
        {layout === 'live' && renderLiveAndUpcoming(false)}

        {layout === 'pools' && (
          <div className="space-y-8">
            {poolPhases.map((phase) => {
              const paged = phase.groups.length > 2;
              const safePage = paged ? poolPageIndex % Math.ceil(phase.groups.length / 2) : 0;
              const startIdx = safePage * 2;
              const slicedPhase: Phase = paged
                ? { ...phase, groups: phase.groups.slice(startIdx, startIdx + 2) }
                : phase;
              return (
                <div key={phase.id} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xl font-black tracking-tight text-fg">{phase.name}</h2>
                    {paged && (
                      <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-2.5 py-1 text-xs font-bold text-fg">
                        <button
                          type="button"
                          onClick={() =>
                            setPoolPageIndex(
                              (p) => (p - 1 + poolPageCount) % poolPageCount
                            )
                          }
                          aria-label={t('ariaMoveUp')}
                          className="rounded p-1 text-fg-muted hover:text-fg"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <span className="tabular-nums">
                          {t('projectorSlideLabel', {
                            start: startIdx + 1,
                            end: Math.min(startIdx + 2, phase.groups.length),
                            total: phase.groups.length,
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPoolPageIndex((p) => (p + 1) % poolPageCount)}
                          aria-label={t('ariaMoveDown')}
                          className="rounded p-1 text-fg-muted hover:text-fg"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <PoolGroupsView
                    tournament={tournament}
                    phase={slicedPhase}
                    analysis={analysis}
                    readOnly
                    projectorMode
                  />
                </div>
              );
            })}
          </div>
        )}

        {layout === 'bracket' && (
          <div className="space-y-8">
            {knockoutPhases.map((phase) => (
              <div key={phase.id} className="space-y-4">
                <h2 className="text-xl font-black tracking-tight text-fg">{phase.name}</h2>
                <BracketView tournament={tournament} phase={phase} projectorMode />
              </div>
            ))}
          </div>
        )}

        {layout === 'split' && (
          <div className="space-y-6">
            {tournament.teams.length > 8 && !autoRotate && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/40 bg-accent/10 px-4 py-2 text-xs font-bold text-accent">
                <span>{t('enableAutoRotateHint')}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAutoRotate(true);
                    setLayout('live');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-accent px-3 py-1 text-xs font-bold text-accent-fg"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  {t('autoRotate')}
                </button>
              </div>
            )}
            {renderLiveAndUpcoming(false)}
            {poolPhases.length > 0 && (() => {
              const p0 = poolPhases[0];
              const paged = p0.groups.length > 2;
              const safePage = paged ? poolPageIndex % Math.ceil(p0.groups.length / 2) : 0;
              const startIdx = safePage * 2;
              const sliced: Phase = paged
                ? { ...p0, groups: p0.groups.slice(startIdx, startIdx + 2) }
                : p0;
              return (
                <div className="space-y-4 border-t border-border pt-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-lg font-extrabold uppercase tracking-wider text-fg-muted">
                      {t('poolStandingsSuffix', { name: p0.name })}
                    </h2>
                    {paged && (
                      <div className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface px-2.5 py-1 text-xs font-bold text-fg">
                        <button
                          type="button"
                          onClick={() =>
                            setPoolPageIndex((p) => (p - 1 + poolPageCount) % poolPageCount)
                          }
                          aria-label={t('ariaMoveUp')}
                          className="rounded p-1 text-fg-muted hover:text-fg"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <span className="tabular-nums">
                          {t('projectorSlideLabel', {
                            start: startIdx + 1,
                            end: Math.min(startIdx + 2, p0.groups.length),
                            total: p0.groups.length,
                          })}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPoolPageIndex((p) => (p + 1) % poolPageCount)}
                          aria-label={t('ariaMoveDown')}
                          className="rounded p-1 text-fg-muted hover:text-fg"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <PoolGroupsView
                    tournament={tournament}
                    phase={sliced}
                    analysis={analysis}
                    readOnly
                    projectorMode
                  />
                </div>
              );
            })()}
            {knockoutPhases.length > 0 && tournament.teams.length <= 8 && (
              <div className="space-y-4 border-t border-border pt-6">
                <h2 className="text-lg font-extrabold uppercase tracking-wider text-fg-muted">
                  {knockoutPhases[0].name}
                </h2>
                <BracketView tournament={tournament} phase={knockoutPhases[0]} projectorMode />
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
