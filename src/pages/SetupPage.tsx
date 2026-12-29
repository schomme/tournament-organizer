import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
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
import { useTournamentStore } from '../store/useTournamentStore';
import {
  SPORT_PRESETS,
  TEAM_COLOR_PALETTE,
  TIE_BREAKER_LABELS,
  formatSlotLabel,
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

  // Seeding manual swap selection state
  const [selectedPoolSlot, setSelectedPoolSlot] = useState<{
    phaseId: string;
    groupId: string;
    slotIdx: number;
  } | null>(null);
  const [selectedBracketSlot, setSelectedBracketSlot] = useState<{
    phaseId: string;
    slotIdx: number;
  } | null>(null);

  const teamsById = useMemo(
    () => new Map((tournament?.teams ?? []).map((t) => [t.id, t])),
    [tournament?.teams]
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

  const orderedPhases = [...tournament.phases].sort((a, b) => a.order - b.order);

  const tabs: { id: SetupTab; label: string; icon: typeof Settings }[] = [
    { id: 'general', label: 'General & Schedule', icon: Settings },
    { id: 'teams', label: `Teams (${tournament.teams.length})`, icon: Users },
    { id: 'fields', label: `Fields (${tournament.fields.length})`, icon: MapPin },
    { id: 'phases', label: `Phases (${tournament.phases.length})`, icon: Layers },
    { id: 'tiebreakers', label: 'Tie-Breakers', icon: Sliders },
    { id: 'seeding', label: 'Seeding & Draw', icon: Shuffle },
  ];

  return (
    <AppShell tournament={tournament}>
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-fg">Tournament Setup</h1>
            <p className="text-sm text-fg-muted">
              Configure teams, named fields, flexible phase order, per-phase rules, tie-breakers, and seeding.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate(`/t/${tournament.id}/graphics`)}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-accent-fg hover:opacity-90"
          >
            Preview Graphics
          </button>
        </div>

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
              <h2 className="text-base font-bold text-fg">General Information</h2>
              <div>
                <label className="block text-xs font-bold uppercase text-fg-muted">
                  Tournament Name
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
                    Start Date & Time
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
                    End Date & Time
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

              <div className="pt-2">
                <label className="block text-xs font-bold uppercase text-fg-muted">
                  Apply Sport Preset (updates phase defaults & tie-breakers)
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(Object.keys(SPORT_PRESETS) as SportPresetId[]).map((pid) => {
                    const p = SPORT_PRESETS[pid];
                    const active = tournament.sportPresetId === pid;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => applySportPreset(tournament.id, pid)}
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-bold transition-all ${
                          active
                            ? 'border-accent bg-accent/15 text-accent'
                            : 'border-border bg-surface-elevated text-fg hover:border-accent/50'
                        }`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xs">
              <h2 className="text-base font-bold text-fg">Scheduling & Time Slots</h2>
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
                  <div className="text-sm font-bold text-fg">Auto-calculate match clock times</div>
                  <div className="text-xs text-fg-muted">
                    Computes estimated start times from tournament start, match length, and breaks (always overridable in Live Ops).
                  </div>
                </div>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-fg-muted">
                    Match Duration (min)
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
                    Break / Changeover (min)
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
                Registered Teams ({tournament.teams.length})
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
                        value={team.color}
                        onChange={(e) =>
                          updateTeam(tournament.id, team.id, { color: e.target.value })
                        }
                        className="h-7 w-7 cursor-pointer rounded border border-border bg-transparent"
                        title="Team color"
                      />
                      <input
                        type="text"
                        value={team.name}
                        onChange={(e) =>
                          updateTeam(tournament.id, team.id, { name: e.target.value })
                        }
                        className="flex-1 min-w-0 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-semibold text-fg"
                        placeholder="Team name"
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
                        placeholder="TAG"
                        title="Short tag"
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
                        placeholder="Players (comma separated)"
                      />
                      <button
                        type="button"
                        onClick={() => removeTeam(tournament.id, team.id)}
                        className="rounded-lg p-1.5 text-fg-muted hover:bg-danger/10 hover:text-danger"
                        title="Remove team"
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
                <h3 className="text-sm font-bold text-fg">Add Single Team</h3>
                <input
                  type="text"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="Team Name"
                  className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-fg"
                />
                <input
                  type="text"
                  maxLength={4}
                  value={newTeamTag}
                  onChange={(e) => setNewTeamTag(e.target.value.toUpperCase())}
                  placeholder="Short Tag (optional, e.g. SHK)"
                  className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-sm text-fg"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newTeamName.trim()) return;
                    addTeam(tournament.id, {
                      name: newTeamName,
                      shortTag: newTeamTag || undefined,
                      color: TEAM_COLOR_PALETTE[tournament.teams.length % TEAM_COLOR_PALETTE.length],
                      players: [],
                    });
                    setNewTeamName('');
                    setNewTeamTag('');
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-accent-fg hover:opacity-90"
                >
                  <Plus className="h-4 w-4" />
                  Add Team
                </button>
              </div>

              <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-fg">Bulk Add Teams</h3>
                <textarea
                  rows={4}
                  value={bulkTeamsText}
                  onChange={(e) => setBulkTeamsText(e.target.value)}
                  placeholder={'One team name per line...\nEagles\nSharks\nTitans'}
                  className="w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs text-fg"
                />
                <button
                  type="button"
                  onClick={() => {
                    addTeamsBulk(tournament.id, bulkTeamsText.split('\n'));
                    setBulkTeamsText('');
                  }}
                  className="w-full rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-bold text-fg hover:border-accent"
                >
                  Add Listed Teams
                </button>
              </div>
            </div>
          </div>
        )}

        {/* FIELDS */}
        {activeTab === 'fields' && (
          <div className="max-w-2xl space-y-5 rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <div>
              <h2 className="text-base font-bold text-fg">Named Fields / Courts</h2>
              <p className="text-xs text-fg-muted">
                Configure available playing areas and optionally cap how many matches can run simultaneously.
              </p>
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
                    className="rounded-lg p-2 text-fg-muted hover:bg-danger/10 hover:text-danger disabled:opacity-30"
                    title="Remove field"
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
                placeholder={`Field ${tournament.fields.length + 1} (e.g., Center Court)`}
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
                Add Field
              </button>
            </div>

            <div className="border-t border-border pt-4">
              <label className="block text-xs font-bold uppercase text-fg-muted">
                Max Parallel Matches (1 to {tournament.fields.length})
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
              <p className="text-sm text-fg-muted">
                Chain any combination of Pool Play, Single Out, Double Out, and parallel Consolation phases.
              </p>
              <div className="flex flex-wrap gap-2">
                {(['pool', 'single-out', 'double-out'] as PhaseType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() =>
                      addPhase(tournament.id, {
                        name:
                          type === 'pool'
                            ? `Pool Phase ${tournament.phases.length + 1}`
                            : type === 'single-out'
                              ? `Single Out ${tournament.phases.length + 1}`
                              : `Double Out ${tournament.phases.length + 1}`,
                        type,
                        sourcePhaseId: orderedPhases[orderedPhases.length - 1]?.id ?? null,
                        sourceRole: orderedPhases.length > 0 ? 'advancing' : 'all',
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs font-bold text-fg hover:border-accent"
                  >
                    <Plus className="h-3.5 w-3.5 text-accent" />
                    Add {type === 'pool' ? 'Pool Play' : type === 'single-out' ? 'Single Out' : 'Double Out'}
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
                onUpdate={(patch) => updatePhase(tournament.id, phase.id, patch, true)}
                onMoveUp={() => reorderPhases(tournament.id, idx, idx - 1)}
                onMoveDown={() => reorderPhases(tournament.id, idx, idx + 1)}
                onRemove={() => removePhase(tournament.id, phase.id)}
              />
            ))}
          </div>
        )}

        {/* TIE-BREAKERS */}
        {activeTab === 'tiebreakers' && (
          <div className="max-w-2xl space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xs">
            <div>
              <h2 className="text-base font-bold text-fg">Automatic Tie-Breaker Priority</h2>
              <p className="text-xs text-fg-muted">
                Enable and reorder the tie-breaker rules used in pool standings. If teams remain tied after all enabled criteria, the app prompts for a manual decision.
              </p>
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
                      {TIE_BREAKER_LABELS[crit] ?? crit}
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
                      className="rounded p-1 text-fg-muted hover:text-danger disabled:opacity-30"
                      title="Disable criterion"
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
                  Available Criteria (Click to Add)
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
                      {TIE_BREAKER_LABELS[c]}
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
            <p className="text-sm text-fg-muted">
              Click any two slots within a phase to manually swap them, use Random Draw, or switch back to automatic Cross-Seeding / Seeded order.
            </p>
            {orderedPhases.map((phase) => (
              <div
                key={phase.id}
                className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-fg">{phase.name}</h3>
                    <span className="text-xs text-fg-muted">
                      Mode: <strong className="uppercase">{phase.seedingMode}</strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => randomizePhaseDraw(tournament.id, phase.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-fg hover:border-accent"
                    >
                      <Shuffle className="h-3.5 w-3.5 text-accent" />
                      Random Draw
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        updatePhase(
                          tournament.id,
                          phase.id,
                          { seedingMode: phase.sourcePhaseId ? 'cross-seed' : 'seeded' },
                          true
                        )
                      }
                      className="rounded-xl border border-border bg-surface-elevated px-3 py-1.5 text-xs font-bold text-fg hover:border-accent"
                    >
                      Reset to {phase.sourcePhaseId ? 'Cross-Seeding' : 'Seeded Order'}
                    </button>
                  </div>
                </div>

                {phase.type === 'pool' ? (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {phase.groups.map((group) => (
                      <div
                        key={group.id}
                        className="rounded-xl border border-border bg-surface-elevated/50 p-3 space-y-1.5"
                      >
                        <div className="text-xs font-extrabold uppercase text-fg-muted">
                          {group.name}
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
                                if (!selectedPoolSlot || selectedPoolSlot.phaseId !== phase.id) {
                                  setSelectedPoolSlot({
                                    phaseId: phase.id,
                                    groupId: group.id,
                                    slotIdx: sIdx,
                                  });
                                } else {
                                  swapPoolGroupSlots(
                                    tournament.id,
                                    phase.id,
                                    selectedPoolSlot.groupId,
                                    selectedPoolSlot.slotIdx,
                                    group.id,
                                    sIdx
                                  );
                                  setSelectedPoolSlot(null);
                                }
                              }}
                              className={`w-full rounded-lg border px-2.5 py-1.5 text-left text-xs font-semibold transition-all ${
                                isSelected
                                  ? 'border-accent bg-accent/15 text-accent ring-1 ring-accent'
                                  : 'border-border bg-surface text-fg hover:border-accent/60'
                              }`}
                            >
                              {sIdx + 1}. {formatSlotLabel(slot, teamsById)}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                ) : (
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
                            if (!selectedBracketSlot || selectedBracketSlot.phaseId !== phase.id) {
                              setSelectedBracketSlot({ phaseId: phase.id, slotIdx: sIdx });
                            } else {
                              swapBracketSlots(
                                tournament.id,
                                phase.id,
                                selectedBracketSlot.slotIdx,
                                sIdx
                              );
                              setSelectedBracketSlot(null);
                            }
                          }}
                          className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-all ${
                            isSelected
                              ? 'border-accent bg-accent/15 text-accent ring-1 ring-accent'
                              : 'border-border bg-surface-elevated text-fg hover:border-accent/60'
                          }`}
                        >
                          Seed #{sIdx + 1}: {formatSlotLabel(slot, teamsById)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

function PhaseConfigCard({
  phase,
  index,
  allPhases,
  onUpdate,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  phase: Phase;
  index: number;
  allPhases: Phase[];
  onUpdate: (patch: Partial<Phase>) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}) {
  const earlierPhases = allPhases.filter((p) => p.order < phase.order);
  const canTie = phase.type === 'pool' && phase.rules.bestOfSets === 1 && phase.rules.mode === 'time';

  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-xs space-y-4">
      {/* Phase Title & Order Row */}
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
            <option value="pool">Pool Play</option>
            <option value="single-out">Single Out</option>
            <option value="double-out">Double Out</option>
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={onMoveUp}
            className="rounded-lg p-1.5 text-fg-muted hover:bg-surface-elevated hover:text-fg disabled:opacity-30"
            title="Move phase earlier"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={index === allPhases.length - 1}
            onClick={onMoveDown}
            className="rounded-lg p-1.5 text-fg-muted hover:bg-surface-elevated hover:text-fg disabled:opacity-30"
            title="Move phase later"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={allPhases.length <= 1}
            onClick={onRemove}
            className="rounded-lg p-1.5 text-fg-muted hover:bg-danger/10 hover:text-danger disabled:opacity-30"
            title="Delete phase"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Upstream Source */}
      {earlierPhases.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-bold uppercase text-fg-muted">
              Feeds From Phase
            </label>
            <select
              value={phase.sourcePhaseId ?? ''}
              onChange={(e) => onUpdate({ sourcePhaseId: e.target.value || null })}
              className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-fg"
            >
              <option value="">All Tournament Teams (Independent)</option>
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
                Which Teams Enter
              </label>
              <select
                value={phase.sourceRole}
                onChange={(e) =>
                  onUpdate({ sourceRole: e.target.value as 'advancing' | 'eliminated' | 'all' })
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-fg"
              >
                <option value="advancing">Advancing Teams (Main Bracket)</option>
                <option value="eliminated">Non-Advancing Teams (Consolation / Placement)</option>
                <option value="all">All Teams</option>
              </select>
            </div>
          )}
        </div>
      )}

      {/* Pool or Knockout Specific Config */}
      {phase.type === 'pool' && phase.poolConfig && (
        <div className="grid gap-3 rounded-xl border border-border bg-surface-elevated/40 p-3.5 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-fg-muted">Groups (n)</label>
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
              Max Teams / Grp (m)
            </label>
            <input
              type="number"
              min={2}
              placeholder="Auto"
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
              Advance / Group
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
              Best Next-Placed (k)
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
            Double Round-Robin
          </label>
        </div>
      )}

      {phase.type !== 'pool' && phase.knockoutConfig && (
        <div className="grid gap-3 rounded-xl border border-border bg-surface-elevated/40 p-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-bold uppercase text-fg-muted">
              Placement Matches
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
              <option value="none">None</option>
              {phase.type === 'single-out' && <option value="third-place">3rd-Place Match Only</option>}
              <option value="full">Full Placement Matches</option>
            </select>
          </div>
          {phase.type === 'double-out' && (
            <div>
              <label className="block text-[11px] font-bold uppercase text-fg-muted">
                Grand Final Format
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
                <option value="bracket-reset">Bracket Reset (WB champ must lose twice)</option>
                <option value="single-match">Single Final Match</option>
              </select>
            </div>
          )}
        </div>
      )}

      {/* Per-Phase Match Rules */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="block text-[11px] font-bold uppercase text-fg-muted">Best of Sets</label>
          <select
            value={phase.rules.bestOfSets}
            onChange={(e) =>
              onUpdate({ rules: { ...phase.rules, bestOfSets: Number(e.target.value) } })
            }
            className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-bold text-fg"
          >
            <option value={1}>1 Set (Single Score)</option>
            <option value={3}>Best of 3 Sets</option>
            <option value={5}>Best of 5 Sets</option>
            <option value={7}>Best of 7 Sets</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-fg-muted">Match Mode</label>
          <select
            value={phase.rules.mode}
            onChange={(e) =>
              onUpdate({
                rules: { ...phase.rules, mode: e.target.value as 'points' | 'time' },
              })
            }
            className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-bold text-fg"
          >
            <option value="points">By Points (First to N)</option>
            <option value="time">By Time (Most points after N min)</option>
          </select>
        </div>

        {phase.rules.mode === 'points' ? (
          <>
            <div>
              <label className="block text-[11px] font-bold uppercase text-fg-muted">
                Target Points
              </label>
              <input
                type="number"
                min={1}
                value={phase.rules.targetPoints}
                onChange={(e) =>
                  onUpdate({
                    rules: { ...phase.rules, targetPoints: Math.max(1, Number(e.target.value) || 1) },
                  })
                }
                className="mt-1 w-full rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs font-bold text-fg"
              />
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
                Win by 2
              </label>
              {phase.rules.winByTwo && (
                <input
                  type="number"
                  min={phase.rules.targetPoints}
                  placeholder="Cap"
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
                  title="Optional point cap"
                />
              )}
            </div>
          </>
        ) : (
          <div>
            <label className="block text-[11px] font-bold uppercase text-fg-muted">
              Duration (min)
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

      {/* Pool Play Points (Win/Tie/Loss) */}
      {phase.type === 'pool' && (
        <div className="flex flex-wrap items-center gap-4 border-t border-border/70 pt-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-fg-muted">Win Pts:</span>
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
            title={canTie ? 'Allow ties in pool play' : 'Ties only allowed in timed 1-set pool games'}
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
            Allow Tie
          </label>
          {phase.rules.allowTie && canTie && (
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-fg-muted">Tie Pts:</span>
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
            <span className="font-bold text-fg-muted">Loss Pts:</span>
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
            <span className="font-bold text-fg-muted">Forfeit Score:</span>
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
