import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Download,
  GitBranch,
  Home,
  Moon,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Settings2,
  Sun,
  Trophy,
  Tv,
  WifiOff,
  X,
} from 'lucide-react';
import { useTournamentStore } from '../../store/useTournamentStore';
import { downloadTournamentJson } from '../../store/storage';
import { useTranslation } from '../../i18n/useTranslation';
import type { Tournament } from '../../engine';

interface AppShellProps {
  tournament?: Tournament;
  children: ReactNode;
}

export function AppShell({ tournament, children }: AppShellProps) {
  const navigate = useNavigate();
  const { t, language, setLanguage } = useTranslation();
  const theme = useTournamentStore((s) => s.theme);
  const toggleTheme = useTournamentStore((s) => s.toggleTheme);
  const tournamentsMap = useTournamentStore((s) => s.tournaments);
  const lastExportedById = useTournamentStore((s) => s.lastExportedById);
  const recordExportBackup = useTournamentStore((s) => s.recordExportBackup);
  const undoSnapshot = useTournamentStore((s) => s.undoSnapshot);
  const undoLastAction = useTournamentStore((s) => s.undoLastAction);
  const dismissUndo = useTournamentStore((s) => s.dismissUndo);
  const storageError = useTournamentStore((s) => s.storageError);
  const clearStorageError = useTournamentStore((s) => s.clearStorageError);

  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    const goOffline = () => setIsOffline(true);
    const goOnline = () => setIsOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    let mounted = true;
    navigator.serviceWorker.getRegistration?.().then((reg) => {
      if (!reg || !mounted) return;
      if (reg.waiting) setUpdateReady(true);
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'installed' && navigator.serviceWorker.controller && mounted) {
            setUpdateReady(true);
          }
        });
      });
    }).catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!undoSnapshot) return;
    const timer = window.setTimeout(() => dismissUndo(), 6000);
    return () => window.clearTimeout(timer);
  }, [undoSnapshot, dismissUndo]);

  const hasActivity = tournament
    ? tournament.matches.some(
        (m) => m.status === 'running' || m.status === 'finished' || m.status === 'forfeit'
      )
    : false;
  const lastExportedAt = tournament ? lastExportedById[tournament.id] : undefined;
  const isBackedUp = Boolean(
    tournament && lastExportedAt && lastExportedAt >= tournament.updatedAt
  );
  const needsBackup = Boolean(tournament && hasActivity && !isBackedUp);
  const tournamentList = Object.values(tournamentsMap).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );

  const openProjector = () => {
    if (!tournament) return;
    const url = `${window.location.origin}${window.location.pathname}#/projector/${tournament.id}`;
    window.open(url, `projector_${tournament.id}`, 'noopener');
  };

  const navItems = tournament
    ? [
        { to: `/t/${tournament.id}/live`, label: t('navLive'), icon: PlayCircle },
        { to: `/t/${tournament.id}/graphics`, label: t('navGraphics'), icon: GitBranch },
        { to: `/t/${tournament.id}/analysis`, label: t('navAnalysis'), icon: BarChart3 },
        { to: `/t/${tournament.id}/setup`, label: t('navSetup'), icon: Settings2 },
      ]
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-bg text-fg">
      {/* Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/"
              className="flex items-center gap-2 font-bold tracking-tight text-fg hover:text-accent shrink-0"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-fg shadow-xs">
                <Trophy className="h-4 w-4" />
              </div>
              <span className="hidden sm:inline">{t('appTitle')}</span>
            </Link>

            {tournament && (
              <>
                <span className="text-fg-muted/50">/</span>
                <select
                  aria-label={t('switchTournament')}
                  value={tournament.id}
                  onChange={(e) => navigate(`/t/${e.target.value}/live`)}
                  className="max-w-[160px] sm:max-w-[240px] truncate rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-sm font-semibold text-fg focus:border-accent focus:outline-none"
                >
                  {tournamentList.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>

          {/* Desktop nav tabs */}
          {tournament && (
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-accent text-accent-fg shadow-xs'
                        : 'text-fg-muted hover:bg-surface-elevated hover:text-fg'
                    }`
                  }
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </NavLink>
              ))}
            </nav>
          )}

          {/* Right actions */}
          <div className="flex items-center gap-1.5 shrink-0">
            {isOffline && (
              <span
                className="inline-flex items-center gap-1 rounded-full border border-warning/40 bg-warning/10 px-2.5 py-1 text-[11px] font-bold text-warning"
                title={t('offlineBanner')}
              >
                <WifiOff className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">{t('offlineBanner')}</span>
              </span>
            )}
            {tournament && (
              <>
                <button
                  type="button"
                  onClick={openProjector}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-live/15 px-2.5 py-1.5 text-xs sm:text-sm font-semibold text-live ring-1 ring-live/30 hover:bg-live/25 transition-colors"
                  title={t('projectorTooltip')}
                >
                  <Tv className="h-4 w-4" />
                  <span className="hidden sm:inline">{t('projector')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const ts = downloadTournamentJson(tournament);
                    recordExportBackup(tournament.id, ts);
                  }}
                  className={`relative inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs sm:text-sm font-medium transition-colors ${
                    needsBackup
                      ? 'border-warning/60 bg-warning/10 text-warning hover:bg-warning/20'
                      : isBackedUp
                        ? 'border-live/40 bg-live/10 text-live hover:bg-live/20'
                        : 'border-border bg-surface-elevated text-fg-muted hover:text-fg'
                  }`}
                  title={
                    needsBackup
                      ? `${t('exportTooltip')} — ${t('backupRecommended')}`
                      : isBackedUp
                        ? `${t('exportTooltip')} — ${t('backedUp')}`
                        : t('exportTooltip')
                  }
                >
                  {isBackedUp ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
                  <span className="hidden lg:inline">{t('export')}</span>
                  {needsBackup && (
                    <span
                      className="h-2 w-2 rounded-full bg-warning"
                      aria-label={t('backupRecommended')}
                    />
                  )}
                </button>
              </>
            )}

            {/* EN / DE Language Switcher */}
            <div
              className="inline-flex items-center rounded-lg border border-border bg-surface-elevated p-0.5 text-xs font-bold"
              role="group"
              aria-label={t('switchLanguage')}
            >
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`rounded-md px-2 py-1 transition-colors ${
                  language === 'en'
                    ? 'bg-accent text-accent-fg'
                    : 'text-fg-muted hover:text-fg'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLanguage('de')}
                className={`rounded-md px-2 py-1 transition-colors ${
                  language === 'de'
                    ? 'bg-accent text-accent-fg'
                    : 'text-fg-muted hover:text-fg'
                }`}
              >
                DE
              </button>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-border bg-surface-elevated p-2 text-fg-muted hover:text-fg transition-colors"
              aria-label={t('toggleTheme')}
              title={theme === 'dark' ? t('switchToLight') : t('switchToDark')}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Storage Quota Warning & PWA Update Banners */}
      {storageError && (
        <div
          role="alert"
          className="no-print border-b border-danger/40 bg-danger/10 px-4 py-2.5 text-xs font-bold text-danger"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{t('storageErrorBanner')}</span>
            </div>
            <div className="flex items-center gap-2">
              {tournament && (
                <button
                  type="button"
                  onClick={() => {
                    const ts = downloadTournamentJson(tournament);
                    recordExportBackup(tournament.id, ts);
                  }}
                  className="rounded-lg bg-danger px-2.5 py-1 text-white hover:opacity-90"
                >
                  {t('export')}
                </button>
              )}
              <button
                type="button"
                onClick={clearStorageError}
                aria-label={t('closeModal')}
                className="rounded p-1 hover:bg-danger/20"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {updateReady && (
        <div className="no-print border-b border-accent/40 bg-accent/10 px-4 py-2 text-xs font-bold text-accent">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <RefreshCw className="h-3.5 w-3.5" />
              {t('updateReadyBanner')}
            </span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-accent px-3 py-1 text-accent-fg hover:opacity-90"
            >
              {t('reloadNow')}
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 md:pb-8">
        {children}
      </main>

      {/* 6-second Floating Undo Toast */}
      {undoSnapshot && (
        <div
          role="status"
          className="no-print fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-border bg-slate-900 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-2xl md:bottom-6"
        >
          <span>
            {undoSnapshot.kind === 'batch-finish'
              ? t('toastBatchFinished', { count: undoSnapshot.count })
              : undoSnapshot.kind === 'forfeit'
                ? t('toastMatchForfeited', { label: undoSnapshot.label })
                : t('toastMatchFinished', { label: undoSnapshot.label })}
          </span>
          <button
            type="button"
            onClick={undoLastAction}
            className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-xs font-extrabold text-accent-fg hover:opacity-90"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            {t('undoBtn')}
          </button>
          <button
            type="button"
            onClick={dismissUndo}
            aria-label={t('closeModal')}
            className="rounded p-0.5 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      {tournament && (
        <nav className="no-print fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-border bg-surface/95 px-2 py-1.5 backdrop-blur-sm md:hidden">
          <Link
            to="/"
            className="flex flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-medium text-fg-muted"
          >
            <Home className="h-4 w-4" />
            {t('navHub')}
          </Link>
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                  isActive ? 'text-accent' : 'text-fg-muted'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
