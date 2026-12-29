# Tournament Organizer

A local-first, sport-agnostic **Tournament Organizer** Progressive Web App (PWA) for running tournaments, tracking live scores and countdown timers across multiple fields, automatically calculating standings and tie-breakers, and displaying real-time progress on a synced Projector/TV view.

**Live App:** [https://schomme.github.io/tournament-organizer/](https://schomme.github.io/tournament-organizer/)

---

## Features

- **100% Local-First & Offline-Ready (PWA)**
  - No backend or database required—all tournaments auto-save to browser `localStorage`.
  - Full **JSON export & import** for backups and transferring tournaments between devices.
  - Installable as a Progressive Web App for offline use in gyms and sports venues.
- **Sport-Agnostic with Quick-Start Presets**
  - Built-in presets for **Soccer**, **Volleyball**, **Basketball**, **Table Tennis**, and **Custom** formats—every rule remains editable.
- **Flexible Multi-Phase Architecture**
  - Combine **Pool Play**, **Single Out**, **Double Out**, and parallel **Consolation / Placement** phases in any order.
  - Full tournament structure is generated upfront with live symbolic placeholders (e.g., `1st Group A vs. 2nd Group B`, `Winner WB SF 1`).
  - Supports cross-seeding, random draw, and manual slot swapping before phases begin.
  - Pool Play supports uneven group auto-balancing, single or double round-robin, top `n` per group, and best `k` next-placed teams across groups.
  - Knockouts support automatic Round 1 byes, configurable **Double-Out Grand Final** (*Bracket Reset* vs. *Single Final*), and configurable placement matches (*None*, *3rd Place*, *Full Placement*).
- **Per-Phase Scoring & Set Rules**
  - Configure **Best-of-K sets** (`K = 1` for single-score sports), **Points mode** (first to `N`, optional *win by 2* + *point cap*), or **Time mode** (most points after `N` minutes).
  - Explicit **Win / Tie / Loss** points (ties permitted in timed 1-set pool games) and **overtime / tiebreak** score entry for timed knockout matches.
- **Live Match Operations & Scheduling**
  - Named fields/courts with an optional parallel match cap, interleaved match queue, and optional clock time slots (with manual overrides and reordering).
  - Match lifecycle (`Upcoming` → `Running` → `Finished`), built-in countdown/elapsed timers, quick `+1/-1` set score controls, forfeit/walkover support, and past-score editing with **downstream impact warnings**.
- **Automatic Analysis & Configurable Tie-Breakers**
  - Real-time Pool Standings (`P`, `W`, `T`, `L`, `Sets +/-`, `Score +/-`, `Pts`), Overall Tournament Ranking, completion progress, and team stats.
  - Pick and reorder automatic tie-breakers per tournament (*Tournament Points*, *Set Diff*, *Score Diff*, *Points Scored*, *Head-to-Head*), falling back to an inline **manual tie-break resolver** when teams remain deadlocked.
- **Dedicated Live / Projector View**
  - Open `#/projector/:id` in a second browser tab synced in real time via `BroadcastChannel`.
  - Fullscreen-ready high-contrast broadcast mode (Light & Dark themes) with selectable layouts (*Split*, *Live & Next*, *Pools*, *Play Tree*) and an optional **auto-rotate timer**.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, React Router (`HashRouter`), Tailwind CSS v4, Lucide Icons
- **State & Sync:** Zustand, `localStorage`, `BroadcastChannel`
- **Build & PWA:** Vite 6, `vite-plugin-pwa` (Workbox)
- **Testing:** Vitest, React Testing Library, jsdom

---

## Getting Started

### Prerequisites
- Node.js 20+ and `npm`

### Local Development
```bash
npm install
npm run dev
```
Open [http://localhost:5173/](http://localhost:5173/) in your browser. Click **Load Demo** on the Tournament Hub to explore a pre-configured Pool Play → Double-Out tournament right away.

### Scripts
| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Typecheck and build the production PWA bundle to `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run TypeScript typechecking (`tsc --noEmit`) |
| `npm run test:run` | Run all unit and UI integration tests once |
| `npm run test` | Run Vitest in watch mode |

---

## Project Structure

```text
src/
├── engine/                 # Pure TypeScript tournament engine (zero React dependencies)
│   ├── types.ts            # Versioned serializable data model (schemaVersion: 1)
│   ├── presets.ts          # Quick-start sport presets
│   ├── scoring.ts          # Set/match evaluation, win-by-2, caps, forfeits, tiebreaks
│   ├── standings.ts        # Pool standings, custom tie-breakers, head-to-head, manual fallback
│   ├── propagation.ts      # Symbolic slot resolution, byes, GF2 reset, downstream impact check
│   ├── scheduler.ts        # Interleaved match queue, field caps, optional clock slots
│   ├── analysis.ts         # Overall rankings, progress, and team statistics
│   └── generators/         # Pool, Single-Out, Double-Out, and multi-phase builders
├── store/                  # Zustand state store, localStorage/JSON persistence, BroadcastChannel sync
├── components/             # Reusable UI, navigation shell, Pool Groups, and Play Tree graphics
└── pages/                  # Hub, Setup, Live Operations, Graphics, Analysis, and Projector views
```

---

## Deploying to GitHub Pages

This repository includes an automated GitHub Actions deployment workflow at [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml):

1. Push your code (including `.github/workflows/deploy.yml` and `package-lock.json`) to the `main` branch.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Every push to `main` automatically runs tests, typechecks, builds the static PWA bundle into `dist/`, and publishes it to GitHub Pages.
