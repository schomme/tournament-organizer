import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  Copy,
  Download,
  Plus,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  Users,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { Modal } from '../components/common/Modal';
import { useTournamentStore } from '../store/useTournamentStore';
import { downloadTournamentJson } from '../store/storage';
import { useTranslation } from '../i18n/useTranslation';
import { translatePresetDescription, translatePresetName } from '../i18n/translations';
import {
  SPORT_PRESETS,
  computeTournamentAnalysis,
  type SportPresetId,
} from '../engine';

export function TournamentHubPage() {
  const navigate = useNavigate();
  const { t, language } = useTranslation();
  const tournamentsMap = useTournamentStore((s) => s.tournaments);
  const createTournament = useTournamentStore((s) => s.createTournament);
  const loadDemoTournament = useTournamentStore((s) => s.loadDemoTournament);
  const loadFinishedVolleyball16Example = useTournamentStore(
    (s) => s.loadFinishedVolleyball16Example
  );
  const duplicateTournament = useTournamentStore((s) => s.duplicateTournament);
  const deleteTournament = useTournamentStore((s) => s.deleteTournament);
  const importTournamentJson = useTournamentStore((s) => s.importTournamentJson);
  const lastExportedById = useTournamentStore((s) => s.lastExportedById);
  const recordExportBackup = useTournamentStore((s) => s.recordExportBackup);

  const tournaments = Object.values(tournamentsMap).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [presetId, setPresetId] = useState<SportPresetId>('volleyball');
  const [fieldCount, setFieldCount] = useState(2);
  const [teamsText, setTeamsText] = useState(
    'Team Alpha\nTeam Bravo\nTeam Charlie\nTeam Delta\nTeam Echo\nTeam Foxtrot\nTeam Golf\nTeam Hotel'
  );
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingDeleteTournament = pendingDeleteId ? tournamentsMap[pendingDeleteId] : undefined;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const teamNames = teamsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const created = createTournament({
      name:
        name.trim() ||
        `${translatePresetName(language, presetId)} ${language === 'de' ? 'Turnier' : 'Tournament'}`,
      sportPresetId: presetId,
      teamNames: teamNames.length >= 2 ? teamNames : undefined,
      fieldCount,
    });
    setShowCreate(false);
    setName('');
    navigate(`/t/${created.id}/setup`);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importTournamentJson(text);
    if (res.error) {
      setImportError(res.error);
    } else if (res.tournament) {
      navigate(`/t/${res.tournament.id}/live`);
    }
    e.target.value = '';
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Hero Header */}
        <div className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-fg sm:text-3xl">
              {t('hubTitle')}
            </h1>
            <p className="mt-1 text-sm text-fg-muted">{t('hubSubtitle')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-fg shadow-xs hover:opacity-90 transition-opacity"
            >
              <Plus className="h-4 w-4" />
              {t('newTournament')}
            </button>
            <button
              type="button"
              onClick={() => {
                const demo = loadDemoTournament();
                navigate(`/t/${demo.id}/live`);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm font-semibold text-fg hover:border-accent transition-colors"
            >
              <Sparkles className="h-4 w-4 text-accent" />
              {t('loadLiveDemo')}
            </button>
            <button
              type="button"
              onClick={() => {
                const ex = loadFinishedVolleyball16Example();
                navigate(`/t/${ex.id}/graphics`);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm font-semibold text-fg hover:border-accent transition-colors"
            >
              <Trophy className="h-4 w-4 text-warning" />
              {t('finished16Example')}
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-elevated px-3.5 py-2.5 text-sm font-semibold text-fg hover:border-accent transition-colors"
            >
              <Upload className="h-4 w-4" />
              {t('importJson')}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportFile}
              className="hidden"
            />
          </div>
        </div>

        {importError && (
          <div className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm font-medium text-danger">
            {importError}
          </div>
        )}

        {/* Tournament Grid */}
        {tournaments.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface px-6 py-16 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <Trophy className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-lg font-bold text-fg">{t('noTournamentsTitle')}</h2>
            <p className="mt-1 max-w-md text-sm text-fg-muted">{t('noTournamentsBody')}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-fg"
              >
                <Plus className="h-4 w-4" />
                {t('createTournament')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const demo = loadDemoTournament();
                  navigate(`/t/${demo.id}/live`);
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-sm font-semibold text-fg"
              >
                <Sparkles className="h-4 w-4 text-accent" />
                {t('exploreDemoCup')}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tournaments.map((tour) => {
              const analysis = computeTournamentAnalysis(tour);
              const lastExport = lastExportedById[tour.id];
              const isBackedUp = Boolean(lastExport && lastExport >= tour.updatedAt);
              const hasMatchesPlayed =
                analysis.progress.finished > 0 || analysis.progress.running > 0;
              return (
                <div
                  key={tour.id}
                  className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs transition-all hover:border-accent/60 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/t/${tour.id}/live`)}
                        className="text-left"
                      >
                        <span className="inline-block rounded-full bg-accent/12 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-accent">
                          {translatePresetName(language, tour.sportPresetId)}
                        </span>
                        <h3 className="mt-2 text-lg font-bold text-fg group-hover:text-accent transition-colors">
                          {tour.name}
                        </h3>
                      </button>
                      {analysis.progress.running > 0 && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-live/15 px-2.5 py-0.5 text-xs font-semibold text-live">
                          <span className="h-2 w-2 rounded-full bg-live animate-live-dot" />
                          {t('liveCount', { count: analysis.progress.running })}
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        {t('teamsCount', { count: tour.teams.length })} ·{' '}
                        {tour.phases.length === 1
                          ? t('phaseCountSingle')
                          : t('phasesCount', { count: tour.phases.length })}
                      </span>
                      {tour.timespan.start && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          {tour.timespan.start.replace('T', ' ')}
                        </span>
                      )}
                      {hasMatchesPlayed && (
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            isBackedUp ? 'text-live' : 'text-warning'
                          }`}
                        >
                          {isBackedUp ? t('backedUp') : t('backupRecommended')}
                        </span>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-4">
                      <div className="flex justify-between text-xs text-fg-muted tabular-nums">
                        <span>
                          {t('matchesProgress', {
                            finished: analysis.progress.finished,
                            total: analysis.progress.totalPlayable,
                          })}
                        </span>
                        <span className="font-semibold text-fg">
                          {analysis.progress.percentComplete}%
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-elevated">
                        <div
                          className="h-full rounded-full bg-accent transition-all"
                          style={{ width: `${analysis.progress.percentComplete}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(`/t/${tour.id}/live`)}
                        className="rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-fg hover:opacity-90"
                      >
                        {t('open')}
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/t/${tour.id}/setup`)}
                        className="rounded-lg border border-border bg-surface-elevated px-3 py-1.5 text-xs font-semibold text-fg hover:border-accent"
                      >
                        {t('setup')}
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const ts = downloadTournamentJson(tour);
                          recordExportBackup(tour.id, ts);
                        }}
                        className="rounded-lg p-1.5 text-fg-muted hover:bg-surface-elevated hover:text-fg"
                        title={t('exportJsonTitle')}
                        aria-label={t('exportJsonTitle')}
                      >
                        <Download className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicateTournament(tour.id)}
                        className="rounded-lg p-1.5 text-fg-muted hover:bg-surface-elevated hover:text-fg"
                        title={t('duplicateTitle')}
                        aria-label={t('duplicateTitle')}
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteId(tour.id)}
                        className="rounded-lg p-1.5 text-fg-muted hover:bg-danger/10 hover:text-danger"
                        title={t('deleteTitle')}
                        aria-label={t('deleteTitle')}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create Tournament Modal */}
      <Modal
        open={showCreate}
        title={t('createModalTitle')}
        onClose={() => setShowCreate(false)}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-fg">{t('tournamentName')}</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('tournamentNamePlaceholder')}
              className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-fg focus:border-accent focus:outline-none"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-fg">{t('quickStartPreset')}</label>
            <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(Object.keys(SPORT_PRESETS) as SportPresetId[]).map((id) => {
                const selected = presetId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPresetId(id)}
                    className={`rounded-xl border p-2.5 text-left transition-all ${
                      selected
                        ? 'border-accent bg-accent/10 ring-1 ring-accent'
                        : 'border-border bg-surface-elevated hover:border-accent/50'
                    }`}
                  >
                    <div className="text-sm font-bold text-fg">
                      {translatePresetName(language, id)}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-fg-muted">
                      {translatePresetDescription(language, id)}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-semibold text-fg">
                {t('availableFieldsLabel')}
              </label>
              <input
                type="number"
                min={1}
                max={32}
                value={fieldCount}
                onChange={(e) => setFieldCount(Math.max(1, Number(e.target.value) || 1))}
                className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-sm text-fg focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-fg">{t('teamsTextareaLabel')}</label>
            <textarea
              rows={5}
              value={teamsText}
              onChange={(e) => setTeamsText(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border bg-surface-elevated px-3.5 py-2 font-mono text-xs text-fg focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-fg-muted hover:text-fg"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-accent px-5 py-2 text-sm font-semibold text-accent-fg hover:opacity-90"
            >
              {t('createAndConfigure')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Tournament Confirmation Modal */}
      <Modal
        open={Boolean(pendingDeleteTournament)}
        title={t('deleteModalTitle')}
        onClose={() => setPendingDeleteId(null)}
      >
        {pendingDeleteTournament && (
          <div className="space-y-5">
            <p className="text-sm text-fg">
              {t('deleteModalBody', { name: pendingDeleteTournament.name })}
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => {
                  const ts = downloadTournamentJson(pendingDeleteTournament);
                  recordExportBackup(pendingDeleteTournament.id, ts);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3.5 py-2 text-xs font-bold text-fg hover:border-accent"
              >
                <Download className="h-4 w-4 text-accent" />
                {t('exportBackupFirst')}
              </button>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingDeleteId(null)}
                  className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-fg-muted hover:text-fg"
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    deleteTournament(pendingDeleteTournament.id);
                    setPendingDeleteId(null);
                  }}
                  className="rounded-xl bg-danger px-4 py-2 text-xs font-bold text-white hover:opacity-90"
                >
                  {t('deletePermanently')}
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </AppShell>
  );
}
