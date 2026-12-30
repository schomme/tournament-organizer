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
});
