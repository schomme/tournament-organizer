import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { App } from '../App';
import { useTournamentStore } from '../store/useTournamentStore';

describe('Tournament Organizer UI integration', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '#/';
    useTournamentStore.setState({ tournaments: {}, theme: 'light', language: 'en' });
  });

  it('loads the demo tournament and verifies Live Ops, Graphics, Analysis, Setup, and Projector View', () => {
    const { unmount } = render(<App />);

    // 1. Hub renders empty state and Load Live Demo button
    expect(screen.getByText('Your Tournaments')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /load live demo/i })[0]);

    // 2. Navigated to Live Operations with 2 running matches
    expect(screen.getByRole('heading', { name: 'Live Operations' })).toBeInTheDocument();
    expect(screen.getByText(/2 Running/i)).toBeInTheDocument();

    // Increment a set score on one running match
    const incBtn = screen.getAllByRole('button', { name: /increment home set 1/i })[0];
    fireEvent.click(incBtn);

    // Open Edit modal on a completed match and close it
    const editButtons = screen.getAllByTitle('Edit match score');
    expect(editButtons.length).toBeGreaterThan(0);
    fireEvent.click(editButtons[0]);
    expect(screen.getByText(/Edit Match:/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));

    // 3. Navigate to Graphics -> Pool Play & Double-Out Play Tree placeholders
    fireEvent.click(screen.getAllByRole('link', { name: /graphics/i })[0]);
    expect(screen.getByRole('heading', { name: 'Tournament Graphics' })).toBeInTheDocument();
    expect(screen.getByText('Group A')).toBeInTheDocument();
    expect(screen.getByText('Group B')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /double-out playoffs/i }));
    expect(screen.getByText('Winners Bracket')).toBeInTheDocument();
    expect(screen.getByText('Losers Bracket')).toBeInTheDocument();
    expect(screen.getByText('Grand Final (Reset)')).toBeInTheDocument();
    expect(screen.getByText('1st Group A')).toBeInTheDocument();
    expect(screen.getByText('2nd Group B')).toBeInTheDocument();

    // 4. Navigate to Analysis
    fireEvent.click(screen.getAllByRole('link', { name: /analysis/i })[0]);
    expect(screen.getByRole('heading', { name: 'Analysis & Rankings' })).toBeInTheDocument();
    expect(screen.getByText('Overall Tournament Ranking')).toBeInTheDocument();
    expect(screen.getByText('Top Scoring Offense')).toBeInTheDocument();

    // 5. Navigate to Setup and check Phases + Tie-Breakers + Seeding tabs
    fireEvent.click(screen.getAllByRole('link', { name: /setup/i })[0]);
    expect(screen.getByRole('heading', { name: 'Tournament Setup' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /phases/i }));
    expect(screen.getByText(/Chain any combination of Pool Play/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /tie-breakers/i }));
    expect(screen.getByText('Automatic Tie-Breaker Priority')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /seeding & draw/i }));
    expect(screen.getAllByRole('button', { name: /random draw/i }).length).toBeGreaterThan(0);

    // 6. Toggle Dark Theme
    const themeBtn = screen.getByRole('button', { name: /toggle light\/dark theme/i });
    fireEvent.click(themeBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    // 7. Open Dedicated Projector View in a fresh route mount & switch layouts
    const demoId = Object.keys(useTournamentStore.getState().tournaments)[0];
    unmount();
    window.location.hash = `#/projector/${demoId}`;
    render(<App />);

    expect(screen.getByText(/Synced Live/i)).toBeInTheDocument();
    expect(screen.getByText(/Now Playing/i)).toBeInTheDocument();

    const header = screen.getByRole('banner');
    fireEvent.click(within(header).getByRole('button', { name: /play tree/i }));
    expect(screen.getByText('Grand Final (Reset)')).toBeInTheDocument();

    fireEvent.click(within(header).getByRole('button', { name: /live & next/i }));
    expect(screen.getByText(/Up Next/i)).toBeInTheDocument();
  });

  it('starts the next 3 timed pool matches on 3 fields with one click and synchronized timers', () => {
    const created = useTournamentStore.getState().createTournament({
      name: '3-Field Timed Soccer Cup',
      sportPresetId: 'soccer',
      fieldCount: 3,
      teamNames: ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4'],
    });

    window.location.hash = `#/t/${created.id}/live`;
    render(<App />);

    const startBatchBtn = screen.getAllByRole('button', { name: /start next 3 matches/i })[0];
    fireEvent.click(startBatchBtn);

    const updated = useTournamentStore.getState().tournaments[created.id];
    const running = updated.matches.filter((m) => m.status === 'running');
    expect(running.length).toBe(3);
    // All 3 matches share the exact same timer start timestamp and distinct fields
    const startTimes = new Set(running.map((m) => m.timer.startedAt));
    const fields = new Set(running.map((m) => m.fieldId));
    expect(startTimes.size).toBe(1);
    expect(fields.size).toBe(3);
  });

  it('switches cleanly between English and German across Hub, Live Ops, Graphics, and persists language', () => {
    render(<App />);

    expect(screen.getByText('Your Tournaments')).toBeInTheDocument();

    // Switch to German
    fireEvent.click(screen.getByRole('button', { name: 'DE' }));
    expect(screen.getByText('Deine Turniere')).toBeInTheDocument();
    expect(localStorage.getItem('to_v1_language')).toBe('de');
    expect(document.documentElement.lang).toBe('de');

    // Load Demo in German and inspect Graphics placeholders
    fireEvent.click(screen.getByRole('button', { name: /live-demo laden/i }));
    expect(screen.getByRole('heading', { name: 'Spielbetrieb' })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('link', { name: /grafik/i })[0]);
    expect(screen.getByRole('heading', { name: 'Turniergrafik' })).toBeInTheDocument();
    expect(screen.getByText('Gruppe A')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /double-out playoffs/i }));
    expect(screen.getByText('Gewinnerbaum')).toBeInTheDocument();
    expect(screen.getByText('Verliererbaum')).toBeInTheDocument();
    expect(screen.getByText('1. Gruppe A')).toBeInTheDocument();

    // Switch back to English
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByRole('heading', { name: 'Tournament Graphics' })).toBeInTheDocument();
    expect(screen.getByText('Winners Bracket')).toBeInTheDocument();
    expect(screen.getByText('1st Group A')).toBeInTheDocument();
  });

  it('supports Quick Wins: Escape modal + Delete modal, Live Ops search/busy/forfeit, and Projector clock + independent theme', () => {
    const demo = useTournamentStore.getState().loadDemoTournament();
    render(<App />);

    // 1. Delete modal on Hub closes with Escape key
    fireEvent.click(screen.getByRole('button', { name: /delete tournament/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export json backup first/i })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // 2. Navigate to Live Ops: check search filter, (Busy) field label, and direct queue forfeit
    fireEvent.click(screen.getByRole('button', { name: /^open$/i }));
    const searchInput = screen.getByPlaceholderText(/filter by team or match/i);
    fireEvent.change(searchInput, { target: { value: 'Sky Hawks' } });
    expect(screen.getAllByText(/showing/i).length).toBeGreaterThan(0);
    fireEvent.click(screen.getAllByRole('button', { name: /^clear$/i })[0]);

    // Field 1 & Field 2 are busy on the demo tournament
    const fieldSelect = screen.getAllByRole('combobox', { name: /assign field/i })[0];
    expect(fieldSelect.textContent).toContain('(Busy)');

    // Direct forfeit from queue modal
    const forfeitBtns = screen.getAllByRole('button', { name: /record forfeit/i });
    const completedBefore = useTournamentStore
      .getState()
      .tournaments[demo.id].matches.filter((m) => m.status === 'forfeit').length;
    fireEvent.click(forfeitBtns[0]);
    const dialog = screen.getByRole('dialog');
    const winnerBtn = within(dialog).getAllByRole('button')[1];
    fireEvent.click(winnerBtn);
    const completedAfter = useTournamentStore
      .getState()
      .tournaments[demo.id].matches.filter((m) => m.status === 'forfeit').length;
    expect(completedAfter).toBe(completedBefore + 1);

    // 3. Projector wall clock & independent theme key
    window.location.hash = `#/projector/${demo.id}`;
    const { unmount } = render(<App />);
    expect(screen.getByTestId('projector-wall-clock')).toBeInTheDocument();
    expect(localStorage.getItem('to_v1_projector_theme')).toBe('dark');
    unmount();
  });

  it('supports High-Impact features: Setup guard, Time-Up banner + Finish All Ready, SVG bracket forks, and QuickMatchModal', () => {
    // 1. Setup structural-edit guard on an active tournament
    const demo = useTournamentStore.getState().loadDemoTournament();
    window.location.hash = `#/t/${demo.id}/setup`;
    const view1 = render(<App />);

    expect(screen.getByText(/tournament in progress/i)).toBeInTheDocument();
    // Clicking a Sport Preset opens Confirm Structural Change modal instead of silently rebuilding
    fireEvent.click(screen.getByRole('button', { name: 'Soccer' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Confirm Structural Change')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    view1.unmount();

    // 2. Time's Up banner + Sound toggle + Finish All Ready on timed matches
    const timed = useTournamentStore.getState().createTournament({
      name: 'Timed Horn Test',
      sportPresetId: 'soccer',
      fieldCount: 2,
      teamNames: ['T1', 'T2', 'T3', 'T4'],
    });
    useTournamentStore.getState().startNextBatch(timed.id);
    // Fast-forward both running matches' timers past 15 minutes (900s)
    const cur = useTournamentStore.getState().tournaments[timed.id];
    useTournamentStore.getState().applySyncedTournament({
      ...cur,
      matches: cur.matches.map((m) =>
        m.status === 'running'
          ? { ...m, sets: [{ home: 2, away: 1 }], timer: { elapsedSeconds: 905, startedAt: null } }
          : m
      ),
    });

    window.location.hash = `#/t/${timed.id}/live`;
    const view2 = render(<App />);
    expect(screen.getByRole('alert')).toHaveTextContent(/time's up/i);

    // Toggle sound off -> persists
    fireEvent.click(screen.getByRole('button', { name: /horn on/i }));
    expect(screen.getByRole('button', { name: /horn muted/i })).toBeInTheDocument();
    expect(localStorage.getItem('to_v1_sound_enabled')).toBe('false');

    // Finish All Ready (2) finishes both matches in one click
    fireEvent.click(screen.getAllByRole('button', { name: /finish all ready \(2\)/i })[0]);
    const afterFinish = useTournamentStore.getState().tournaments[timed.id];
    expect(afterFinish.matches.filter((m) => m.status === 'finished').length).toBe(2);
    view2.unmount();

    // 3. SVG Bracket Fork Connectors & Clickable QuickMatchModal from Graphics
    const vb16 = useTournamentStore.getState().loadFinishedVolleyball16Example();
    window.location.hash = `#/t/${vb16.id}/graphics`;
    const view3 = render(<App />);

    // Click a Pool Group match card -> opens QuickMatchModal right in place
    const poolMatchCards = screen.getAllByRole('button', { name: /spike force/i });
    fireEvent.click(poolMatchCards[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Match Details:/i)).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    // Switch to Knockout Playoffs -> verify SVG 2-to-1 fork connectors & clickable bracket card
    fireEvent.click(screen.getByRole('button', { name: /knockout playoffs/i }));
    expect(screen.getAllByTestId('bracket-fork-connector').length).toBeGreaterThanOrEqual(3);
    fireEvent.click(screen.getByText('Quarterfinal 1'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Match Details: Quarterfinal 1/i)).toBeInTheDocument();
    view3.unmount();
  });
});
