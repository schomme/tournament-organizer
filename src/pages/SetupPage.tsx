import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Download,
  Layers,
  MapPin,
  Plus,
  Settings,
  Shuffle,
  Sliders,
  Trash2,
  Users,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Modal } from '../components/common/Modal';
import { useTournamentStore } from '../store/useTournamentStore';
import { downloadTournamentJson } from '../store/storage';
import { useTranslation } from '../i18n/useTranslation';
import {
  formatSlotLabelLocalized,
  translatePresetName,
  translateTieBreaker,
  type TranslationKey,
} from '../i18n/translations';
import {
  SPORT_PRESETS,
  TEAM_COLOR_PALETTE,
  type DoubleOutFinalMode,
  type Phase,
  type PhaseType,
  type PlacementMode,
  type SportPresetId,
  type TieBreakerCriterion,
} from '../engine';

type SetupTab = 'general' | 'teams' | 'fields' | 'phases' | 'tiebreakers' | 'seeding';

const ALL_TIE_BREAKERS: TieBreakerCriterion[] = [
  'tournament-points',
  'set-diff',
  'score-diff',
  'score-for',
  'head-to-head',
];

export function SetupPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t, language } = useTranslation();
  const tournament = useTournamentStore((s) => (id ? s.tournaments[id] : undefined));

  const updateTournamentMeta = useTournamentStore((s) => s.updateTournamentMeta);
  const applySportPreset = useTournamentStore((s) => s.applySportPreset);
  const addTeam = useTournamentStore((s) => s.addTeam);
  const addTeamsBulk = useTournamentStore((s) => s.addTeamsBulk);
  const updateTeam = useTournamentStore((s) => s.updateTeam);
  const removeTeam = useTournamentStore((s) => s.removeTeam);
  const addField = useTournamentStore((s) => s.addField);
  const updateField = useTournamentStore((s) => s.updateField);
  const removeField = useTournamentStore((s) => s.removeField);
  const addPhase = useTournamentStore((s) => s.addPhase);
  const updatePhase = useTournamentStore((s) => s.updatePhase);
  const removePhase = useTournamentStore((s) => s.removePhase);
  const reorderPhases = useTournamentStore((s) => s.reorderPhases);
  const randomizePhaseDraw = useTournamentStore((s) => s.randomizePhaseDraw);
  const swapPoolGroupSlots = useTournamentStore((s) => s.swapPoolGroupSlots);
  const swapBracketSlots = useTournamentStore((s) => s.swapBracketSlots);
  const setTieBreakers = useTournamentStore((s) => s.setTieBreakers);

  const [activeTab, setActiveTab] = useState<SetupTab>('general');
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamTag, setNewTeamTag] = useState('');
  const [bulkTeamsText, setBulkTeamsText] = useState('');
  const [newFieldName, setNewFieldName] = useState('');
  const [pendingStructuralAction, setPendingStructuralAction] = useState<{
    label: string;
    run: () => void;
  } | null>(null);

  const [selectedPoolSlot, setSelectedPoolSlot] = useState<{
    phaseId: string;
    groupId: string;
    slotIdx: number;
  } | null>(null);
  const [selectedBracketSlot, setSelectedBracketSlot] = useState<{
    phaseId: string;
    slotIdx: number;
  } | null>(null);

  useEffect(() => {
    if (!selectedPoolSlot && !selectedBracketSlot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedPoolSlot(null);
        setSelectedBracketSlot(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedPoolSlot, selectedBracketSlot]);

  const teamsById = useMemo(
    () => new Map((tournament?.teams ?? []).map((tm) => [tm.id, tm])),
    [tournament?.teams]
  );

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

  const orderedPhases = [...tournament.phases].sort((a, b) => a.order - b.order);
  const activeMatchCount = tournament.matches.filter(
    (m) => m.status === 'running' || m.status === 'finished' || m.status === 'forfeit'
  ).length;

  const guardStructural = (label: string, run: () => void) => {
    if (activeMatchCount === 0) {
      run();
    } else {
      setPendingStructuralAction({ label, run });
    }
  };

  const tabs: { id: SetupTab; label: string; icon: typeof Settings }[] = [
    { id: 'general', label: t('tabGeneral'), icon: Settings },
    { id: 'teams', label: t('tabTeams', { count: tournament.teams.length }), icon: Users },
    { id: 'fields', label: t('tabFields', { count: tournament.fields.length }), icon: MapPin },
    { id: 'phases', label: t('tabPhases', { count: tournament.phases.length }), icon: Layers },
    { id: 'tiebreakers', label: t('tabTieBreakers'), icon: Sliders },
    { id: 'seeding', label: t('tabSeeding'), icon: Shuffle },
  ];

  const phaseTypeLabel = (type: PhaseType) => t(`phaseType_${type}` as TranslationKey);

  return (
    <AppShell tournament={tournament}>
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-fg">{t('setupTitle')}</h1>
            <p className="text-sm text-fg-muted">{t('setupSubtitle')}</p>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/t/${tournament.id}/graphics`)}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-fg hover:opacity-90"
          >
            {t('previewGraphics')}
          </button>
        </div>

        {activeMatchCount > 0 && (
          <div className="flex items-center gap-2.5 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2.5 text-xs font-semibold text-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{t('setupActiveBanner', { count: activeMatchCount })}</span>
          </div>
        )}

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-border pb-3">
          {tabs.map(({ id: tId, label, icon: Icon }) => (
            <button
              key={tId}
              type="button"
              onClick={() => setActiveTab(tId)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                activeTab === tId
                  ? 'bg-accent text-accent-fg'
                  : 'border border-border bg-surface text-fg-muted hover:border-accent/50 hover:text-fg'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {/* GENERAL & SCHEDULE */}
        {activeTab === 'general' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xs">
              <h2 className="text-base font-bold text-fg">{t('generalInfo')}</h2>
              <div>
                <label className="block text-xs font-bold uppercase text-fg-muted">
                  {t('tournamentName')}
                </label>
                <input
                  type="text"
                  value={tournament.name}
                  onChange={(e) => updateTournamentMeta(tournament.id, { name: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm font-semibold text-fg"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase text-fg-muted">
                    {t('startDateTime')}
                  </label>
                  <input
                    type="datetime-local"
                    value={tournament.timespan.start}
                    onChange={(e) =>
                      updateTournamentMeta(tournament.id, {
                        timespan: { ...tournament.timespan, start: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-fg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-fg-muted">
                    {t('endDateTime')}
                  </label>
                  <input
                    type="datetime-local"
                    value={tournament.timespan.end}
                    onChange={(e) =>
                      updateTournamentMeta(tournament.id, {
                        timespan: { ...tournament.timespan, end: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-fg"
                  />
                </div>
              </div>

              {tournament.timespan.start &&
                tournament.timespan.end &&
                tournament.timespan.end < tournament.timespan.start && (
                  <div className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-xs font-semibold text-warning">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    {t('warnEndBeforeStart')}
                  </div>
                )}

              <div className="pt-2">
                <label className="block text-xs font-bold uppercase text-fg-muted">
                  {t('applyPresetLabel')}
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(Object.keys(SPORT_PRESETS) as SportPresetId[]).map((pid) => {
                    const active = tournament.sportPresetId === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() =>
                          guardStructural(translatePresetName(language, pid), () =>
                            applySportPreset(tournament.id, pid)
                          )
                        }
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition-all ${
                          active
                            ? 'border-accent bg-accent/15 text-accent'
                            : 'border-border bg-surface-elevated text-fg hover:border-accent/50'
                        }`}
                      >
                        {translatePresetName(language, pid)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xs">
              <h2 className="text-base font-bold text-fg">{t('schedulingAndSlots')}</h2>
              <label className="flex items-center gap-3 rounded-xl border border-border bg-surface-elevated p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={tournament.scheduleConfig.useTimeSlots}
                  onChange={(e) =>
                    updateTournamentMeta(tournament.id, {
                      scheduleConfig: {
                        ...tournament.scheduleConfig,
                        useTimeSlots: e.target.checked,
                      },
                    })
                  }
                  className="h-4 w-4 accent-accent"
                />
                <div>
                  <div className="text-sm font-bold text-fg">{t('autoCalcClock')}</div>
                  <div className="text-xs text-fg-muted">{t('autoCalcClockDesc')}</div>
                </div>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-fg-muted">
                    {t('matchDurationMin')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={tournament.scheduleConfig.matchDurationMinutes}
                    onChange={(e) =>
                      updateTournamentMeta(tournament.id, {
                        scheduleConfig: {
                          ...tournament.scheduleConfig,
                          matchDurationMinutes: Math.max(1, Number(e.target.value) || 1),
                        },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-fg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-fg-muted">
                    {t('breakDurationMin')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={tournament.scheduleConfig.breakDurationMinutes}
                    onChange={(e) =>
                      updateTournamentMeta(tournament.id, {
                        scheduleConfig: {
                          ...tournament.scheduleConfig,
                          breakDurationMinutes: Math.max(0, Number(e.target.value) || 0),
                        },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-fg"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TEAMS */}
        {activeTab === 'teams' && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-3 rounded-2xl border border-border bg-surface p-5 shadow-xs">
              <h2 className="text-base font-bold text-fg">
                {t('registeredTeams', { count: tournament.teams.length })}
              </h2>
              <div className="space-y-2">
                {tournament.teams.map((team, idx) => (
                  <div
                    key={team.id}
                    className="flex flex-col gap-2 rounded-xl border border-border bg-surface-elevated/50 p-3 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <span className="w-6 text-xs font-bold text-fg-muted">#{idx + 1}</span>
                      <input
                        type="color"
                        aria-label={t('ariaTeamColor')}
                        value={team.color}
                        onChange={(e) =>
                          updateTeam(tournament.id, team.id, { color: e.target.value })
                        }
                        className="h-7 w-7 cursor-pointer rounded border border-border bg-transparent"
                      />
                      <input
                        type="text"
                        value={team.name}
                        onChange={(e) =>
                          updateTeam(tournament.id, team.id, { name: e.target.value })
                        }
                        className="flex-1 min-w-0 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-semibold text-fg"
                        placeholder={t('teamNamePlaceholder')}
                      />
                      <input
                        type="text"
                        maxLength={4}
                        value={team.shortTag ?? ''}
                        onChange={(e) =>
                          updateTeam(tournament.id, team.id, {
                            shortTag: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-16 rounded-lg border border-border bg-surface px-2 py-1.5 text-center text-xs font-bold uppercase text-fg"
                        placeholder={t('tagPlaceholder')}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={team.players.join(', ')}
                        onChange={(e) =>
                          updateTeam(tournament.id, team.id, {
                            players: e.target.value
                              .split(',')
                              .map((p) => p.trim())
                              .filter(Boolean),
                          })
                        }
                        className="flex-1 sm:w-44 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-fg"
                        placeholder={t('playersPlaceholder')}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          guardStructural(`${t('ariaRemoveTeam')}: ${team.name}`, () =>
                            removeTeam(tournament.id, team.id)
                          )
                        }
                        aria-label={t('ariaRemoveTeam')}
                        className="rounded-lg p-1.5 text-fg-muted hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-fg">{t('addSingleTeam')}</h3>
                <input
                  type="text"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder={t('teamNamePlaceholder')}
                  className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-fg"
                />
                <input
                  type="text"
                  maxLength={4}
                  value={newTeamTag}
                  onChange={(e) => setNewTeamTag(e.target.value.toUpperCase())}
                  placeholder={t('shortTagPlaceholder')}
                  className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-fg"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newTeamName.trim()) return;
                    const teamToAdd = {
                      name: newTeamName,
                      shortTag: newTeamTag || undefined,
                      color: TEAM_COLOR_PALETTE[tournament.teams.length % TEAM_COLOR_PALETTE.length],
                      players: [],
                    };
                    guardStructural(`${t('addTeam')}: ${teamToAdd.name}`, () => {
                      addTeam(tournament.id, teamToAdd);
                      setNewTeamName('');
                      setNewTeamTag('');
                    });
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-accent-fg hover:opacity-90"
                >
                  <Plus className="h-4 w-4" />
                  {t('addTeam')}
                </button>
              </div>

              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-fg">{t('bulkAddTeams')}</h3>
                <textarea
                  rows={4}
                  value={bulkTeamsText}
                  onChange={(e) => setBulkTeamsText(e.target.value)}
                  placeholder={t('bulkTeamsPlaceholder')}
                  className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs text-fg"
                />
                <button
                  type="button"
                  onClick={() => {
                    const names = bulkTeamsText.split('\n').filter((s) => s.trim());
                    if (names.length === 0) return;
                    guardStructural(t('bulkAddTeams'), () => {
                      addTeamsBulk(tournament.id, names);
                      setBulkTeamsText('');
                    });
                  }}
                  className="w-full rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-fg hover:border-accent"
                >
                  {t('addListedTeams')}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FIELDS */}
        {activeTab === 'fields' && (
          <div className="max-w-2xl space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <div>
              <h2 className="text-base font-bold text-fg">{t('namedFieldsTitle')}</h2>
              <p className="text-xs text-fg-muted">{t('namedFieldsDesc')}</p>
            </div>

            <div className="space-y-2">
              {tournament.fields.map((field) => (
                <div key={field.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={field.name}
                    onChange={(e) => updateField(tournament.id, field.id, e.target.value)}
                    className="flex-1 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm font-semibold text-fg"
                  />
                  <button
                    type="button"
                    disabled={tournament.fields.length <= 1}
                    onClick={() => removeField(tournament.id, field.id)}
                    aria-label={t('ariaRemoveField')}
                    className="rounded-lg p-2 text-fg-muted hover:bg-danger/10 hover:text-danger disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newFieldName}
                onChange={(e) => setNewFieldName(e.target.value)}
                placeholder={t('fieldPlaceholder', { num: tournament.fields.length + 1 })}
                className="flex-1 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-fg"
              />
              <button
                type="button"
                onClick={() => {
                  addField(tournament.id, newFieldName || undefined);
                  setNewFieldName('');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-accent-fg"
              >
                <Plus className="h-4 w-4" />
                {t('addField')}
              </button>
            </div>

            <div className="border-t border-border pt-4">
              <label className="block text-xs font-bold uppercase text-fg-muted">
                {t('maxParallelLabel', { max: tournament.fields.length })}
              </label>
              <input
                type="number"
                min={1}
                max={tournament.fields.length}
                value={tournament.maxParallelMatches}
                onChange={(e) =>
                  updateTournamentMeta(tournament.id, {
                    maxParallelMatches: Math.min(
                      tournament.fields.length,
                      Math.max(1, Number(e.target.value) || 1)
                    ),
                  })
                }
                className="mt-1 w-32 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm font-bold text-fg"
              />
            </div>
          </div>
        )}

        {/* PHASES */}
        {activeTab === 'phases' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-fg-muted">{t('phasesIntro')}</p>
              <div className="flex flex-wrap gap-2">
                {(['pool', 'single-out', 'double-out'] as PhaseType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() =>
                      guardStructural(t('addPhaseBtn', { type: phaseTypeLabel(type) }), () =>
                        addPhase(tournament.id, {
                          name: `${phaseTypeLabel(type)} ${tournament.phases.length + 1}`,
                          type,
                          sourcePhaseId: orderedPhases[orderedPhases.length - 1]?.id ?? null,
                          sourceRole: orderedPhases.length > 0 ? 'advancing' : 'all',
                        })
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-bold text-fg hover:border-accent"
                  >
                    <Plus className="h-3.5 w-3.5 text-accent" />
                    {t('addPhaseBtn', { type: phaseTypeLabel(type) })}
                  </button>
                ))}
              </div>
            </div>

            {orderedPhases.map((phase, idx) => (
              <PhaseConfigCard
                key={phase.id}
                phase={phase}
                index={idx}
                allPhases={orderedPhases}
                teamCount={tournament.teams.length}
                onUpdate={(patch) => {
                  const isStructural = Boolean(
                    patch.type !== undefined ||
                      patch.sourcePhaseId !== undefined ||
                      patch.sourceRole !== undefined ||
                      patch.poolConfig !== undefined ||
                      patch.knockoutConfig !== undefined
                  );
                  if (isStructural) {
                    guardStructural(phase.name, () => updatePhase(tournament.id, phase.id, patch, true));
                  } else {
                    updatePhase(tournament.id, phase.id, patch, false);
                  }
                }}
                onMoveUp={() =>
                  guardStructural(t('ariaMovePhaseUp'), () =>
                    reorderPhases(tournament.id, idx, idx - 1)
                  )
                }
                onMoveDown={() =>
                  guardStructural(t('ariaMovePhaseDown'), () =>
                    reorderPhases(tournament.id, idx, idx + 1)
                  )
                }
                onRemove={() =>
                  guardStructural(`${t('ariaDeletePhase')}: ${phase.name}`, () =>
                    removePhase(tournament.id, phase.id)
                  )
                }
              />
            ))}
          </div>
        )}

        {/* TIE-BREAKERS */}
        {activeTab === 'tiebreakers' && (
          <div className="max-w-2xl space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <div>
              <h2 className="text-base font-bold text-fg">{t('tieBreakerTitle')}</h2>
              <p className="text-xs text-fg-muted">{t('tieBreakerDesc')}</p>
            </div>

            <div className="space-y-2">
              {tournament.tieBreakers.map((crit, idx) => (
                <div
                  key={crit}
                  className="flex items-center justify-between rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-fg">
                      {idx + 1}
                    </span>
                    <span className="text-sm font-semibold text-fg">
                      {translateTieBreaker(language, crit)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        const next = [...tournament.tieBreakers];
                        [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                        setTieBreakers(tournament.id, next);
                      }}
                      aria-label={t('ariaMoveUp')}
                      className="rounded p-1 text-fg-muted hover:bg-surface hover:text-fg disabled:opacity-30"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === tournament.tieBreakers.length - 1}
                      onClick={() => {
                        const next = [...tournament.tieBreakers];
                        [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                        setTieBreakers(tournament.id, next);
                      }}
                      aria-label={t('ariaMoveDown')}
                      className="rounded p-1 text-fg-muted hover:bg-surface hover:text-fg disabled:opacity-30"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={tournament.tieBreakers.length <= 1}
                      onClick={() =>
                        setTieBreakers(
                          tournament.id,
                          tournament.tieBreakers.filter((c) => c !== crit)
                        )
                      }
                      aria-label={t('ariaDisableCriterion')}
                      className="rounded p-1 text-fg-muted hover:text-danger disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {ALL_TIE_BREAKERS.filter((c) => !tournament.tieBreakers.includes(c)).length > 0 && (
              <div className="pt-2">
                <div className="mb-2 text-xs font-bold uppercase text-fg-muted">
                  {t('availableCriteria')}
                </div>
                <div className="flex flex-wrap gap-2">
                  {ALL_TIE_BREAKERS.filter((c) => !tournament.tieBreakers.includes(c)).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setTieBreakers(tournament.id, [...tournament.tieBreakers, c])}
                      className="inline-flex items-center gap-1 rounded-xl border border-dashed border-border bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-fg hover:border-accent"
                    >
                      <Plus className="h-3.5 w-3.5 text-accent" />
                      {translateTieBreaker(language, c)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SEEDING & DRAW */}
        {activeTab === 'seeding' && (
          <div className="space-y-6">
            <p className="text-sm text-fg-muted">{t('seedingIntro')}</p>
            {orderedPhases.map((phase) => (
              <div
                key={phase.id}
                className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-fg">{phase.name}</h3>
                    <span className="text-xs text-fg-muted">
                      {t('seedingModeLabel')}{' '}
                      <strong className="uppercase">
                        {t(`seedingMode_${phase.seedingMode}` as TranslationKey)}
                      </strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        guardStructural(t('randomDraw'), () =>
                          randomizePhaseDraw(tournament.id, phase.id)
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-fg hover:border-accent"
                    >
                      <Shuffle className="h-3.5 w-3.5 text-accent" />
                      {t('randomDraw')}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        guardStructural(
                          phase.sourcePhaseId ? t('resetToCrossSeeding') : t('resetToSeeded'),
                          () =>
                            updatePhase(
                              tournament.id,
                              phase.id,
                              { seedingMode: phase.sourcePhaseId ? 'cross-seed' : 'seeded' },
                              true
                            )
                        )
                      }
                      className="rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-fg hover:border-accent"
                    >
                      {phase.sourcePhaseId ? t('resetToCrossSeeding') : t('resetToSeeded')}
                    </button>
                  </div>
                </div>

                {phase.type === 'pool' ? (
                  <div className="space-y-3">
                    {selectedPoolSlot && selectedPoolSlot.phaseId === phase.id && (() => {
                      const selGroup = phase.groups.find((g) => g.id === selectedPoolSlot.groupId);
                      const selSlot = selGroup?.slots[selectedPoolSlot.slotIdx];
                      if (!selSlot) return null;
                      return (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-accent/50 bg-accent/10 px-3.5 py-2 text-xs font-bold text-accent">
                          <span>
                            {t('swapSelectedBanner', {
                              label: formatSlotLabelLocalized(selSlot, teamsById, language),
                            })}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedPoolSlot(null)}
                            className="rounded-lg bg-surface px-2.5 py-1 text-xs font-bold text-fg hover:text-accent"
                          >
                            {t('cancel')}
                          </button>
                        </div>
                      );
                    })()}
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {phase.groups.map((group) => (
                      <div
                        key={group.id}
                        className="rounded-xl border border-border bg-surface-elevated/50 p-3 space-y-1.5"
                      >
                        <div className="text-xs font-extrabold uppercase text-fg-muted">
                          {language === 'de' ? group.name.replace(/^Group\b/, 'Gruppe') : group.name}
                        </div>
                        {group.slots.map((slot, sIdx) => {
                          const isSelected =
                            selectedPoolSlot?.phaseId === phase.id &&
                            selectedPoolSlot?.groupId === group.id &&
                            selectedPoolSlot?.slotIdx === sIdx;
                          return (
                            <button
                              key={sIdx}
                              type="button"
                              onClick={() => {
                                if (isSelected) {
                                  setSelectedPoolSlot(null);
                                  return;
                                }
                                if (!selectedPoolSlot || selectedPoolSlot.phaseId !== phase.id) {
                                  setSelectedPoolSlot({
                                    phaseId: phase.id,
                                    groupId: group.id,
                                    slotIdx: sIdx,
                                  });
                                } else {
                                  const fromGroup = selectedPoolSlot.groupId;
                                  const fromIdx = selectedPoolSlot.slotIdx;
                                  setSelectedPoolSlot(null);
                                  guardStructural(t('tabSeeding'), () =>
                                    swapPoolGroupSlots(
                                      tournament.id,
                                      phase.id,
                                      fromGroup,
                                      fromIdx,
                                      group.id,
                                      sIdx
                                    )
                                  );
                                }
                              }}
                              className={`w-full rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition-all ${
                                isSelected
                                  ? 'border-accent bg-accent/15 text-accent ring-1 ring-accent'
                                  : 'border-border bg-surface text-fg hover:border-accent/60'
                              }`}
                            >
                              {sIdx + 1}. {formatSlotLabelLocalized(slot, teamsById, language)}
                            </button>
                          );
                        })}
                      </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedBracketSlot && selectedBracketSlot.phaseId === phase.id && (() => {
                      const selSlot = phase.bracketSlots[selectedBracketSlot.slotIdx];
                      if (!selSlot) return null;
                      return (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-accent/50 bg-accent/10 px-3.5 py-2 text-xs font-bold text-accent">
                          <span>
                            {t('swapSelectedBanner', {
                              label: formatSlotLabelLocalized(selSlot, teamsById, language),
                            })}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedBracketSlot(null)}
                            className="rounded-lg bg-surface px-2.5 py-1 text-xs font-bold text-fg hover:text-accent"
                          >
                            {t('cancel')}
                          </button>
                        </div>
                      );
                    })()}
                    <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4">
                      {phase.bracketSlots.map((slot, sIdx) => {
                      const isSelected =
                        selectedBracketSlot?.phaseId === phase.id &&
                        selectedBracketSlot?.slotIdx === sIdx;
                      return (
                        <button
                          key={sIdx}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setSelectedBracketSlot(null);
                              return;
                            }
                            if (!selectedBracketSlot || selectedBracketSlot.phaseId !== phase.id) {
                              setSelectedBracketSlot({ phaseId: phase.id, slotIdx: sIdx });
                            } else {
                              const fromIdx = selectedBracketSlot.slotIdx;
                              setSelectedBracketSlot(null);
                              guardStructural(t('tabSeeding'), () =>
                                swapBracketSlots(tournament.id, phase.id, fromIdx, sIdx)
                              );
                            }
                          }}
                          className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all ${
                            isSelected
                              ? 'border-accent bg-accent/15 text-accent ring-1 ring-accent'
                              : 'border-border bg-surface-elevated text-fg hover:border-accent/60'
                          }`}
                        >
                          {t('seedLabel', { num: sIdx + 1 })}{' '}
                          {formatSlotLabelLocalized(slot, teamsById, language)}
                        </button>
                      );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Structural Change Confirmation Guard Modal */}
      <Modal
        open={Boolean(pendingStructuralAction)}
        title={t('structuralGuardTitle')}
        onClose={() => setPendingStructuralAction(null)}
      >
        {pendingStructuralAction && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-warning/50 bg-warning/10 p-3 text-xs text-fg">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
              <p>
                {t('structuralGuardBody', {
                  count: activeMatchCount,
                  action: pendingStructuralAction.label,
                })}
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => downloadTournamentJson(tournament)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-fg hover:border-accent"
              >
                <Download className="h-4 w-4 text-accent" />
                {t('exportBackupFirst')}
              </button>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingStructuralAction(null)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-fg-muted hover:text-fg"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const action = pendingStructuralAction.run;
                    setPendingStructuralAction(null);
                    action();
                  }}
                  className="rounded-xl bg-warning px-4 py-2 text-xs font-bold text-slate-950 hover:opacity-90"
                >
                  {t('proceedAnyway')}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}

function PhaseConfigCard({
  phase,
  index,
  allPhases,
  teamCount,
  onUpdate,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  phase: Phase;
  index: number;
  allPhases: Phase[];
  teamCount: number;
  onUpdate: (patch: Partial<Phase>) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const earlierPhases = allPhases.filter((p) => p.order < phase.order);
  const canTie =
    phase.type === 'pool' && phase.rules.bestOfSets === 1 && phase.rules.mode === 'time';

  const warnings: string[] = [];
  if (phase.type === 'pool' && phase.poolConfig) {
    if (!phase.sourcePhaseId && phase.poolConfig.groupCount > teamCount) {
      warnings.push(
        t('warnMoreGroupsThanTeams', { groups: phase.poolConfig.groupCount, teams: teamCount })
      );
    }
    const nonEmptySizes = phase.groups.map((g) => g.slots.length).filter((n) => n > 0);
    const minGroupSize = nonEmptySizes.length > 0 ? Math.min(...nonEmptySizes) : 0;
    if (minGroupSize > 0 && phase.poolConfig.advancePerGroup >= minGroupSize) {
      warnings.push(
        t('warnAdvanceExceedsGroup', {
          adv: phase.poolConfig.advancePerGroup,
          size: minGroupSize,
        })
      );
    }
  } else if (phase.type !== 'pool' && phase.bracketSlots.length < 2) {
    warnings.push(t('warnKnockoutTooFewTeams'));
  }

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-4">
      {warnings.length > 0 && (
        <div className="space-y-1.5">
          {warnings.map((w, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2 rounded-xl border border-warning/40 bg-warning/10 px-3 py-2 text-xs font-semibold text-warning"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/15 text-xs font-extrabold text-accent">
            {index + 1}
          </span>
          <input
            type="text"
            value={phase.name}
            onChange={(e) => onUpdate({ name: e.target.value })}
            className="min-w-[160px] flex-1 max-w-xs rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-sm font-bold text-fg"
          />
          <select
            value={phase.type}
            onChange={(e) => onUpdate({ type: e.target.value as PhaseType })}
            className="rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-bold text-fg"
          >
            <option value="pool">{t('phaseType_pool')}</option>
            <option value="single-out">{t('phaseType_single-out')}</option>
            <option value="double-out">{t('phaseType_double-out')}</option>
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={onMoveUp}
            aria-label={t('ariaMovePhaseUp')}
            className="rounded-lg p-1.5 text-fg-muted hover:bg-surface-elevated hover:text-fg disabled:opacity-30"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={index === allPhases.length - 1}
            onClick={onMoveDown}
            aria-label={t('ariaMovePhaseDown')}
            className="rounded-lg p-1.5 text-fg-muted hover:bg-surface-elevated hover:text-fg disabled:opacity-30"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={allPhases.length <= 1}
            onClick={onRemove}
            aria-label={t('ariaDeletePhase')}
            className="rounded-lg p-1.5 text-fg-muted hover:bg-danger/10 hover:text-danger disabled:opacity-30"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {earlierPhases.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-bold uppercase text-fg-muted">
              {t('feedsFromPhase')}
            </label>
            <select
              value={phase.sourcePhaseId ?? ''}
              onChange={(e) => onUpdate({ sourcePhaseId: e.target.value || null })}
              className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-fg"
            >
              <option value="">{t('allTeamsIndependent')}</option>
              {earlierPhases.map((ep) => (
                <option key={ep.id} value={ep.id}>
                  {ep.name}
                </option>
              ))}
            </select>
          </div>
          {phase.sourcePhaseId && (
            <div>
              <label className="block text-[11px] font-bold uppercase text-fg-muted">
                {t('whichTeamsEnter')}
              </label>
              <select
                value={phase.sourceRole}
                onChange={(e) =>
                  onUpdate({ sourceRole: e.target.value as 'advancing' | 'eliminated' | 'all' })
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-fg"
              >
                <option value="advancing">{t('roleAdvancing')}</option>
                <option value="eliminated">{t('roleEliminated')}</option>
                <option value="all">{t('roleAll')}</option>
              </select>
            </div>
          )}
        </div>
      )}

      {phase.type === 'pool' && phase.poolConfig && (
        <div className="grid gap-3 rounded-xl border border-border bg-surface-elevated/40 p-3.5 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-fg-muted">
              {t('groupsN')}
            </label>
            <input
              type="number"
              min={1}
              max={16}
              value={phase.poolConfig.groupCount}
              onChange={(e) =>
                onUpdate({
                  poolConfig: {
                    ...phase.poolConfig!,
                    groupCount: Math.max(1, Number(e.target.value) || 1),
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-bold text-fg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-fg-muted">
              {t('maxTeamsPerGroup')}
            </label>
            <input
              type="number"
              min={2}
              placeholder={t('autoPlaceholder')}
              value={phase.poolConfig.maxTeamsPerGroup ?? ''}
              onChange={(e) =>
                onUpdate({
                  poolConfig: {
                    ...phase.poolConfig!,
                    maxTeamsPerGroup: e.target.value ? Math.max(2, Number(e.target.value)) : null,
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-bold text-fg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-fg-muted">
              {t('advancePerGroup')}
            </label>
            <input
              type="number"
              min={0}
              value={phase.poolConfig.advancePerGroup}
              onChange={(e) =>
                onUpdate({
                  poolConfig: {
                    ...phase.poolConfig!,
                    advancePerGroup: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-bold text-fg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-fg-muted">
              {t('bestNextPlaced')}
            </label>
            <input
              type="number"
              min={0}
              value={phase.poolConfig.advanceBestNextCount}
              onChange={(e) =>
                onUpdate({
                  poolConfig: {
                    ...phase.poolConfig!,
                    advanceBestNextCount: Math.max(0, Number(e.target.value) || 0),
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-bold text-fg"
            />
          </div>
          <label className="flex items-center gap-2 pt-4 text-xs font-semibold text-fg cursor-pointer">
            <input
              type="checkbox"
              checked={phase.poolConfig.doubleRoundRobin}
              onChange={(e) =>
                onUpdate({
                  poolConfig: {
                    ...phase.poolConfig!,
                    doubleRoundRobin: e.target.checked,
                  },
                })
              }
              className="h-4 w-4 accent-accent"
            />
            {t('doubleRoundRobin')}
          </label>
        </div>
      )}

      {phase.type !== 'pool' && phase.knockoutConfig && (
        <div className="grid gap-3 rounded-xl border border-border bg-surface-elevated/40 p-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-bold uppercase text-fg-muted">
              {t('placementMatches')}
            </label>
            <select
              value={phase.knockoutConfig.placementMode}
              onChange={(e) =>
                onUpdate({
                  knockoutConfig: {
                    ...phase.knockoutConfig!,
                    placementMode: e.target.value as PlacementMode,
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-fg"
            >
              <option value="none">{t('placementNone')}</option>
              {phase.type === 'single-out' && (
                <option value="third-place">{t('placementThird')}</option>
              )}
              <option value="full">{t('placementFull')}</option>
            </select>
          </div>
          {phase.type === 'double-out' && (
            <div>
              <label className="block text-[11px] font-bold uppercase text-fg-muted">
                {t('grandFinalFormat')}
              </label>
              <select
                value={phase.knockoutConfig.doubleOutFinalMode}
                onChange={(e) =>
                  onUpdate({
                    knockoutConfig: {
                      ...phase.knockoutConfig!,
                      doubleOutFinalMode: e.target.value as DoubleOutFinalMode,
                    },
                  })
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-fg"
              >
                <option value="bracket-reset">{t('gfBracketReset')}</option>
                <option value="single-match">{t('gfSingleMatch')}</option>
              </select>
            </div>
          )}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="block text-[11px] font-bold uppercase text-fg-muted">
            {t('bestOfSets')}
          </label>
          <select
            value={phase.rules.bestOfSets}
            onChange={(e) =>
              onUpdate({ rules: { ...phase.rules, bestOfSets: Number(e.target.value) } })
            }
            className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-bold text-fg"
          >
            <option value={1}>{t('oneSetSingleScore')}</option>
            <option value={3}>{t('bestOfKSets', { k: 3 })}</option>
            <option value={5}>{t('bestOfKSets', { k: 5 })}</option>
            <option value={7}>{t('bestOfKSets', { k: 7 })}</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-fg-muted">
            {t('matchMode')}
          </label>
          <select
            value={phase.rules.mode}
            onChange={(e) =>
              onUpdate({
                rules: { ...phase.rules, mode: e.target.value as 'points' | 'time' },
              })
            }
            className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-bold text-fg"
          >
            <option value="points">{t('modePoints')}</option>
            <option value="time">{t('modeTime')}</option>
          </select>
        </div>

        {phase.rules.mode === 'points' ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold uppercase text-fg-muted">
                  {t('targetPoints')}
                </label>
                <input
                  type="number"
                  min={1}
                  value={phase.rules.targetPoints}
                  onChange={(e) =>
                    onUpdate({
                      rules: {
                        ...phase.rules,
                        targetPoints: Math.max(1, Number(e.target.value) || 1),
                      },
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-bold text-fg"
                />
              </div>
              {phase.rules.bestOfSets > 1 && (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-fg-muted truncate">
                    {t('decidingSetTarget')}
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder={t('decidingSetPlaceholder')}
                    value={phase.rules.decidingSetTargetPoints ?? ''}
                    onChange={(e) =>
                      onUpdate({
                        rules: {
                          ...phase.rules,
                          decidingSetTargetPoints: e.target.value
                            ? Math.max(1, Number(e.target.value))
                            : null,
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-bold text-fg"
                  />
                </div>
              )}
            </div>
            <div className="flex items-center gap-3 pt-4">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-fg cursor-pointer">
                <input
                  type="checkbox"
                  checked={phase.rules.winByTwo}
                  onChange={(e) =>
                    onUpdate({ rules: { ...phase.rules, winByTwo: e.target.checked } })
                  }
                  className="h-4 w-4 accent-accent"
                />
                {t('winByTwo')}
              </label>
              {phase.rules.winByTwo && (
                <input
                  type="number"
                  min={phase.rules.targetPoints}
                  placeholder={t('capPlaceholder')}
                  value={phase.rules.pointCap ?? ''}
                  onChange={(e) =>
                    onUpdate({
                      rules: {
                        ...phase.rules,
                        pointCap: e.target.value ? Number(e.target.value) : null,
                      },
                    })
                  }
                  className="w-16 rounded-lg border border-border bg-surface-elevated px-2 py-1 text-xs text-fg"
                />
              )}
            </div>
          </>
        ) : (
          <div>
            <label className="block text-[11px] font-bold uppercase text-fg-muted">
              {t('durationMin')}
            </label>
            <input
              type="number"
              min={1}
              value={phase.rules.durationMinutes}
              onChange={(e) =>
                onUpdate({
                  rules: {
                    ...phase.rules,
                    durationMinutes: Math.max(1, Number(e.target.value) || 1),
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-bold text-fg"
            />
          </div>
        )}
      </div>

      {phase.type === 'pool' && (
        <div className="flex flex-wrap items-center gap-4 border-t border-border/70 pt-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-fg-muted">{t('winPts')}</span>
            <input
              type="number"
              value={phase.rules.winPoints}
              onChange={(e) =>
                onUpdate({ rules: { ...phase.rules, winPoints: Number(e.target.value) || 0 } })
              }
              className="w-14 rounded-lg border border-border bg-surface-elevated px-2 py-1 font-bold text-fg"
            />
          </div>
          <label
            className={`flex items-center gap-1.5 font-semibold ${
              canTie ? 'text-fg cursor-pointer' : 'text-fg-muted/50 cursor-not-allowed'
            }`}
            title={canTie ? t('allowTie') : t('tieTooltipDisabled')}
          >
            <input
              type="checkbox"
              disabled={!canTie}
              checked={phase.rules.allowTie}
              onChange={(e) =>
                onUpdate({ rules: { ...phase.rules, allowTie: e.target.checked } })
              }
              className="h-4 w-4 accent-accent"
            />
            {t('allowTie')}
          </label>
          {phase.rules.allowTie && canTie && (
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-fg-muted">{t('tiePts')}</span>
              <input
                type="number"
                value={phase.rules.tiePoints}
                onChange={(e) =>
                  onUpdate({ rules: { ...phase.rules, tiePoints: Number(e.target.value) || 0 } })
                }
                className="w-14 rounded-lg border border-border bg-surface-elevated px-2 py-1 font-bold text-fg"
              />
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-fg-muted">{t('lossPts')}</span>
            <input
              type="number"
              value={phase.rules.lossPoints}
              onChange={(e) =>
                onUpdate({ rules: { ...phase.rules, lossPoints: Number(e.target.value) || 0 } })
              }
              className="w-14 rounded-lg border border-border bg-surface-elevated px-2 py-1 font-bold text-fg"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-fg-muted">{t('forfeitScore')}</span>
            <input
              type="number"
              min={0}
              value={phase.rules.forfeitScore.winner}
              onChange={(e) =>
                onUpdate({
                  rules: {
                    ...phase.rules,
                    forfeitScore: {
                      ...phase.rules.forfeitScore,
                      winner: Math.max(0, Number(e.target.value) || 0),
                    },
                  },
                })
              }
              className="w-14 rounded-lg border border-border bg-surface-elevated px-2 py-1 font-bold text-fg"
            />
            <span>:</span>
            <input
              type="number"
              min={0}
              value={phase.rules.forfeitScore.loser}
              onChange={(e) =>
                onUpdate({
                  rules: {
                    ...phase.rules,
                    forfeitScore: {
                      ...phase.rules.forfeitScore,
                      loser: Math.max(0, Number(e.target.value) || 0),
                    },
                  },
                })
              }
              className="w-14 rounded-lg border border-border bg-surface-elevated px-2 py-1 font-bold text-fg"
            />
          </div>
        </div>
      )}
    </div>
  );
}
