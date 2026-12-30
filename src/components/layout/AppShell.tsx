import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Download,
  GitBranch,
  Home,
  Moon,
  PlayCircle,
  Settings2,
  Sun,
  Trophy,
  Tv,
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
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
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
                  onClick={() => downloadTournamentJson(tournament)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-2.5 py-1.5 text-xs sm:text-sm font-medium text-fg-muted hover:text-fg transition-colors"
                  title={t('exportTooltip')}
                >
                  <Download className="h-4 w-4" />
                  <span className="hidden lg:inline">{t('export')}</span>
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

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-24 md:pb-8">
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      {tournament && (
        <nav className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-border bg-surface/95 px-2 py-1.5 backdrop-blur-sm md:hidden">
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
