import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { App } from '../App';
import { useTournamentStore } from '../store/useTournamentStore';

describe('Tournament Organizer UI integration', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '#/';
    useTournamentStore.setState({ tournaments: {}, theme: 'light' });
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
});
