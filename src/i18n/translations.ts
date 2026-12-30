import type { SlotSource, SportPresetId, Team, TieBreakerCriterion } from '../engine';

export type Language = 'en' | 'de';

export const TRANSLATIONS = {
  en: {
    // App & Nav
    appTitle: 'Tournament Organizer',
    navHub: 'Hub',
    navLive: 'Live Ops',
    navGraphics: 'Graphics',
    navAnalysis: 'Analysis',
    navSetup: 'Setup',
    projector: 'Projector',
    projectorTooltip: 'Open synced read-only Projector / TV View in a new tab',
    export: 'Export',
    exportTooltip: 'Export tournament as JSON backup',
    switchTournament: 'Switch tournament',
    toggleTheme: 'Toggle Light/Dark theme',
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
    switchLanguage: 'Switch language',
    closeModal: 'Close modal',
    notFound: 'Tournament not found.',
    backToHub: 'Back to Hub',
    cancel: 'Cancel',
    save: 'Save',
    saveChanges: 'Save Changes',
    open: 'Open',
    setup: 'Setup',
    vs: 'vs',

    // Hub Page
    hubTitle: 'Your Tournaments',
    hubSubtitle:
      '100% local-first in your browser with automatic saving, JSON backups, and live projector sync.',
    newTournament: 'New Tournament',
    loadLiveDemo: 'Load Live Demo',
    finished16Example: '16-Team Finished Example',
    importJson: 'Import JSON',
    noTournamentsTitle: 'No tournaments yet',
    noTournamentsBody:
      'Create your first tournament using a sport preset (Soccer, Volleyball, Basketball, Table Tennis, or Custom) or load an interactive example to explore.',
    createTournament: 'Create Tournament',
    exploreDemoCup: 'Explore Demo Cup',
    teamsCount: '{count} teams',
    phasesCount: '{count} phases',
    phaseCountSingle: '1 phase',
    matchesProgress: '{finished} / {total} matches',
    liveCount: '{count} Live',
    exportJsonTitle: 'Export JSON',
    duplicateTitle: 'Duplicate tournament',
    deleteTitle: 'Delete tournament',
    deleteConfirm: 'Delete "{name}" permanently?',
    deleteModalTitle: 'Delete Tournament',
    deleteModalBody:
      'Are you sure you want to permanently delete "{name}"? All local matches and standings for this tournament will be removed from this browser.',
    exportBackupFirst: 'Export JSON Backup First',
    deletePermanently: 'Delete Permanently',
    createModalTitle: 'Create New Tournament',
    tournamentName: 'Tournament Name',
    tournamentNamePlaceholder: 'e.g., City Summer Cup 2026',
    quickStartPreset: 'Quick-Start Sport Preset',
    availableFieldsLabel: 'Available Fields / Courts',
    teamsTextareaLabel: 'Teams (one per line — editable anytime in Setup)',
    createAndConfigure: 'Create & Configure',

    // Presets
    preset_soccer_name: 'Soccer',
    preset_soccer_desc: 'Timed 1-set matches with 3/1/0 pool points and goal difference tie-breakers.',
    preset_volleyball_name: 'Volleyball',
    preset_volleyball_desc: 'Best-of-3 sets to 25 points (win by 2) with set-difference tie-breakers.',
    preset_basketball_name: 'Basketball',
    preset_basketball_desc: 'Timed 1-set games (2/0 points) with point-differential tie-breakers.',
    'preset_table-tennis_name': 'Table Tennis',
    'preset_table-tennis_desc': 'Best-of-5 sets to 11 points (win by 2) with set and point difference.',
    preset_custom_name: 'Custom',
    preset_custom_desc: 'Start with a clean, flexible configuration you can customize freely.',

    // Tie-breakers
    'tb_tournament-points': 'Tournament Points',
    'tb_set-diff': 'Set Difference',
    'tb_score-diff': 'Score Difference (+/-)',
    'tb_score-for': 'Points / Goals Scored',
    'tb_head-to-head': 'Head-to-Head',

    // Phase types
    phaseType_pool: 'Pool Play',
    'phaseType_single-out': 'Single Out',
    'phaseType_double-out': 'Double Out',

    // Setup Page
    setupTitle: 'Tournament Setup',
    setupSubtitle:
      'Configure teams, named fields, flexible phase order, per-phase rules, tie-breakers, and seeding.',
    previewGraphics: 'Preview Graphics',
    tabGeneral: 'General & Schedule',
    tabTeams: 'Teams ({count})',
    tabFields: 'Fields ({count})',
    tabPhases: 'Phases ({count})',
    tabTieBreakers: 'Tie-Breakers',
    tabSeeding: 'Seeding & Draw',
    generalInfo: 'General Information',
    startDateTime: 'Start Date & Time',
    endDateTime: 'End Date & Time',
    applyPresetLabel: 'Apply Sport Preset (updates phase defaults & tie-breakers)',
    schedulingAndSlots: 'Scheduling & Time Slots',
    autoCalcClock: 'Auto-calculate match clock times',
    autoCalcClockDesc:
      'Computes estimated start times from tournament start, match length, and breaks (always overridable in Live Ops).',
    matchDurationMin: 'Match Duration (min)',
    breakDurationMin: 'Break / Changeover (min)',
    registeredTeams: 'Registered Teams ({count})',
    teamNamePlaceholder: 'Team name',
    tagPlaceholder: 'TAG',
    playersPlaceholder: 'Players (comma separated)',
    addSingleTeam: 'Add Single Team',
    shortTagPlaceholder: 'Short Tag (optional, e.g. SHK)',
    addTeam: 'Add Team',
    bulkAddTeams: 'Bulk Add Teams',
    bulkTeamsPlaceholder: 'One team name per line...\nEagles\nSharks\nTitans',
    addListedTeams: 'Add Listed Teams',
    namedFieldsTitle: 'Named Fields / Courts',
    namedFieldsDesc:
      'Configure available playing areas and optionally cap how many matches can run simultaneously.',
    fieldPlaceholder: 'Field {num} (e.g., Center Court)',
    addField: 'Add Field',
    maxParallelLabel: 'Max Parallel Matches (1 to {max})',
    phasesIntro:
      'Chain any combination of Pool Play, Single Out, Double Out, and parallel Consolation phases.',
    addPhaseBtn: 'Add {type}',
    feedsFromPhase: 'Feeds From Phase',
    allTeamsIndependent: 'All Tournament Teams (Independent)',
    whichTeamsEnter: 'Which Teams Enter',
    roleAdvancing: 'Advancing Teams (Main Bracket)',
    roleEliminated: 'Non-Advancing Teams (Consolation / Placement)',
    roleAll: 'All Teams',
    groupsN: 'Groups (n)',
    maxTeamsPerGroup: 'Max Teams / Grp (m)',
    autoPlaceholder: 'Auto',
    advancePerGroup: 'Advance / Group',
    bestNextPlaced: 'Best Next-Placed (k)',
    doubleRoundRobin: 'Double Round-Robin',
    placementMatches: 'Placement Matches',
    placementNone: 'None',
    placementThird: '3rd-Place Match Only',
    placementFull: 'Full Placement Matches',
    grandFinalFormat: 'Grand Final Format',
    gfBracketReset: 'Bracket Reset (WB champ must lose twice)',
    gfSingleMatch: 'Single Final Match',
    bestOfSets: 'Best of Sets',
    oneSetSingleScore: '1 Set (Single Score)',
    bestOfKSets: 'Best of {k} Sets',
    matchMode: 'Match Mode',
    modePoints: 'By Points (First to N)',
    modeTime: 'By Time (Most points after N min)',
    targetPoints: 'Target Points',
    winByTwo: 'Win by 2',
    capPlaceholder: 'Cap',
    durationMin: 'Duration (min)',
    winPts: 'Win Pts:',
    allowTie: 'Allow Tie',
    tieTooltipDisabled: 'Ties only allowed in timed 1-set pool games',
    tiePts: 'Tie Pts:',
    lossPts: 'Loss Pts:',
    forfeitScore: 'Forfeit Score:',
    tieBreakerTitle: 'Automatic Tie-Breaker Priority',
    tieBreakerDesc:
      'Enable and reorder the tie-breaker rules used in pool standings. If teams remain tied after all enabled criteria, the app prompts for a manual decision.',
    availableCriteria: 'Available Criteria (Click to Add)',
    seedingIntro:
      'Click any two slots within a phase to manually swap them, use Random Draw, or switch back to automatic Cross-Seeding / Seeded order.',
    seedingModeLabel: 'Mode:',
    'seedingMode_cross-seed': 'Cross-Seeding',
    seedingMode_seeded: 'Seeded Order',
    seedingMode_random: 'Random Draw',
    seedingMode_manual: 'Manual',
    randomDraw: 'Random Draw',
    resetToCrossSeeding: 'Reset to Cross-Seeding',
    resetToSeeded: 'Reset to Seeded Order',
    seedLabel: 'Seed #{num}:',
    ariaTeamColor: 'Team color',
    ariaRemoveTeam: 'Remove team',
    ariaRemoveField: 'Remove field',
    ariaMovePhaseUp: 'Move phase earlier',
    ariaMovePhaseDown: 'Move phase later',
    ariaDeletePhase: 'Delete phase',
    ariaMoveUp: 'Move up',
    ariaMoveDown: 'Move down',
    ariaDisableCriterion: 'Disable criterion',
    ariaZoomIn: 'Zoom in',
    ariaZoomOut: 'Zoom out',
    ariaAssignField: 'Assign field',
    ariaOverrideTime: 'Override scheduled time',

    // Live Operations Page
    liveOpsTitle: 'Live Operations',
    searchMatchesPlaceholder: 'Filter by team or match...',
    allPhasesFilter: 'All Phases',
    clearFilter: 'Clear',
    showingFiltered: 'Showing {shown} of {total}',
    fieldBusySuffix: '(Busy)',
    forfeitFromQueueTitle: 'Record Forfeit / Walkover',
    errMatchTied: 'Match is tied. Enter an overtime/tiebreak score to decide the winner.',
    errSetsTied: 'Sets are tied. Enter an overtime/tiebreak score to decide the winner.',
    errMustWinSets: 'A team must win {sets} sets ({rule}) to finish the match.',
    errMustWinOneSet: 'A team must win 1 set ({rule}) to finish the match.',
    errRuleTimed: 'timed',
    errRuleFirstTo: 'first to {points}',
    errRuleWinByTwo: ', win by 2',
    errMatchNotComplete: 'Match score is not complete yet.',
    // High-Impact Features
    setupActiveBanner:
      'Tournament in progress ({count} active or finished matches). Structural changes will ask for confirmation.',
    structuralGuardTitle: 'Confirm Structural Change',
    structuralGuardBody:
      'This tournament already has {count} started or finished matches. Applying "{action}" will rebuild the tournament structure and may reset affected matches.',
    proceedAnyway: 'Proceed Anyway',
    soundOn: 'Horn On',
    soundOff: 'Horn Muted',
    testHorn: 'Test Horn',
    timesUpBanner: "Time's up on {fields}!",
    finishAllReady: 'Finish All Ready ({count})',
    quickMatchTitle: 'Match Details: {label}',
    openInLiveOps: 'Open in Live Ops',
    manualSlotOverride: 'Manual Team Override (Optional)',
    useAutoSeeded: 'Automatic (from seeding/upstream)',
    homeSlot: 'Home Slot',
    awaySlot: 'Away Slot',
    matchCannotStartYet: 'Waiting for both teams or an available parallel slot.',
    byeMatchInfo: 'Automatic bye — team advances automatically.',
    skippedMatchInfo: 'This match is skipped and does not need to be played.',
    // Nice to Have Features
    undoBtn: 'Undo',
    toastMatchFinished: 'Finished {label}',
    toastBatchFinished: 'Finished {count} matches',
    toastMatchForfeited: 'Recorded forfeit for {label}',
    printPdf: 'Print / PDF',
    highlightingTeam: 'Highlighting: {name}',
    clearHighlight: 'Clear',
    clickTeamToHighlight: 'Click any team name to highlight all of its matches',
    backupRecommended: 'Backup recommended',
    backedUp: 'Backed up',
    // Final Polish
    warnEndBeforeStart: 'End date/time is earlier than start date/time.',
    warnAdvanceExceedsGroup:
      'Advance per group ({adv}) is greater than or equal to the smallest group size ({size}).',
    warnMoreGroupsThanTeams: 'More groups ({groups}) than teams ({teams}) — some groups will be empty.',
    warnKnockoutTooFewTeams:
      'Fewer than 2 teams enter this knockout phase. Check upstream advancing rules.',
    swapSelectedBanner: 'Selected: {label} — click another slot in this phase to swap.',
    clickHighlightTooltip: 'Click to highlight this team',
    clickDetailsTooltip: 'Click to open match details',
    projectorSlideLabel: 'Groups {start}–{end} of {total}',
    enableAutoRotateHint: 'Tip: Enable Auto-Rotate for 16-team TV display',
    // Audit Fixes & Upgrades
    decidingSetTarget: 'Deciding Set Pts',
    decidingSetPlaceholder: 'Same',
    resetStaleDownstreamCheckbox: 'Reset downstream matches whose teams changed',
    storageErrorBanner:
      'Browser storage is full or blocked. Export a JSON backup now and delete older tournaments to avoid losing data.',
    exportCsv: 'Export CSV',
    exportScheduleCsv: 'Schedule CSV',
    exportStandingsCsv: 'Standings CSV',
    courtsideBtn: 'Courtside',
    courtsideTapHint: 'Tap a team score panel to add +1 point',
    badgeOnCourt: 'On Court',
    badgeBackToBack: 'Back-to-Back',
    offlineBanner: 'Offline — Local Mode',
    updateReadyBanner: 'A new app version is ready.',
    reloadNow: 'Reload Now',
    crashTitle: 'Something went wrong',
    crashBody:
      'An unexpected error occurred. Your tournament data is still stored locally—you can download a rescue backup before reloading.',
    downloadRescueBackup: 'Download Rescue Backup',
    reloadApp: 'Reload App',
    liveOpsSummary:
      'Running {running} of {limit} max parallel matches across {fields} fields.',
    runningPill: '{count} Running',
    upcomingPill: '{count} Upcoming',
    finishedPill: '{count} Finished',
    currentlyRunning: 'Currently Running',
    pauseAllTimers: 'Pause All Timers',
    resumeAllTimers: 'Resume All Timers',
    noRunningMatches:
      'No matches are currently running. Start the next wave across your available fields or pick a match from the queue below.',
    startNextMatches: 'Start Next {count} Matches',
    startNextMatchSingle: 'Start Next Match',
    syncedTimerSuffix: '(Synced Timer)',
    syncedShortSuffix: '(Synced)',
    upNextQueue: 'Up Next Queue ({count})',
    parallelCapReached:
      'Parallel match cap reached ({limit}/{limit}) — finish a match to start another',
    allScheduledDone: 'All scheduled matches are either running or finished!',
    autoField: 'Auto Field',
    startBtn: 'Start',
    waitingUpstreamTooltip: 'Waiting for teams from upstream phase',
    parallelLimitTooltip: 'Parallel match limit reached',
    completedMatches: 'Completed Matches ({count})',
    forfeitTag: '(Forfeit)',
    setsPrefix: 'Sets:',
    editMatchTitle: 'Edit Match: {label}',
    downstreamWarningTitle: 'Downstream Impact Warning',
    downstreamWarningBody:
      'Editing this match may change standings or bracket teams for {count} already active or completed downstream matches: {list}.',
    matchStatusLabel: 'Match Status',
    statusFinishedNormal: 'Finished (Normal Score)',
    statusForfeit: 'Forfeit / Walkover',
    statusResetUpcoming: 'Reset to Upcoming',
    forfeitWinnerLabel: 'Forfeit Winner',
    homeWins: 'Home Wins',
    awayWins: 'Away Wins',
    setScoresLabel: 'Set Scores',
    addSet: '+ Add Set',
    addSetN: '+ Add Set {n}',
    removeSet: 'Remove Set',
    remove: 'Remove',
    setN: 'Set {n}',
    scoreLabel: 'Score',
    overtimeTiebreakOptional: 'Overtime / Tiebreak (if tied)',
    overtimeTiebreakRequired: 'Overtime / Tiebreak Score (Required to break tie)',
    awardForfeitTo: 'Award Forfeit Win To:',
    returnToQueue: 'Return to Queue',
    forfeitBtn: 'Forfeit',
    finishMatch: 'Finish Match',
    unassignedField: 'Unassigned Field',
    pauseTimer: 'Pause timer',
    resumeTimer: 'Resume timer',
    resetTimer: 'Reset timer',
    editMatchScore: 'Edit match score',
    moveEarlier: 'Move earlier in queue',
    moveLater: 'Move later in queue',

    // Graphics Page & Pool/Bracket Views
    graphicsTitle: 'Tournament Graphics',
    graphicsSubtitle:
      'Live pool groups, standings, and interactive play trees with real-time placeholders.',
    manageLiveMatches: 'Manage Live Matches',
    doneCount: '{done}/{total} done',
    colTeam: 'Team',
    colPlayed: 'P',
    colWins: 'W',
    colTies: 'T',
    colLosses: 'L',
    colSets: 'Sets',
    colDiff: '+/-',
    colPts: 'Pts',
    waitingUpstreamTeams: 'Waiting for teams from upstream phase...',
    manualTieBreakTitle:
      'Manual Tie-Break Required — Teams remain tied after automatic tie-breakers',
    applyManualTieBreak: 'Apply Manual Tie-Break Order',
    groupMatchesTitle: 'Group Matches',
    bestNextPlacedTitle: 'Best Next-Placed Teams Across Groups (Top {count} Advance)',
    legendRunning: 'Running',
    legendUpNext: 'Up Next',
    legendPlaceholder: 'Italic = Placeholder awaiting upstream result',
    bracketEmpty:
      'Add at least 2 teams (or configure advancing teams from an upstream phase) to generate this bracket.',
    winnersBracket: 'Winners Bracket',
    mainBracket: 'Main Bracket',
    losersBracket: 'Losers Bracket',
    grandFinal: 'Grand Final',
    placementSection: 'Placement Matches',
    roundN: 'Round {n}',
    badgeLive: 'LIVE',
    badgeUpNext: 'UP NEXT',
    badgeBye: 'BYE',
    badgeSkipped: 'SKIPPED',
    badgeNotNeeded: 'NOT NEEDED',
    badgeForfeit: 'FORFEIT',

    // Analysis Page
    analysisTitle: 'Analysis & Rankings',
    analysisSubtitle:
      'Automatically updated after every match with live progress, overall rankings, pool standings, and team statistics.',
    tournamentProgress: 'Tournament Progress',
    finishedStat: 'finished',
    runningStat: 'running',
    upcomingStat: 'upcoming',
    totalPlayableStat: 'total playable matches',
    overallRanking: 'Overall Tournament Ranking',
    colRank: 'Rank',
    colStatusPlacement: 'Status / Placement',
    colWTL: 'W-T-L',
    colPointsDiff: 'Points +/-',
    standingsHeading: '{name} — Standings',
    stat_topOffense: 'Top Scoring Offense',
    stat_bestDefense: 'Best Defense',
    stat_bestWinRate: 'Highest Win Rate',
    stat_bestDiff: 'Best Point Differential',

    // Projector Page
    projectorNotFoundHint:
      'Open this projector view from the same browser where the tournament is stored.',
    goToHub: 'Go to Tournament Hub',
    nowPlaying: 'Now Playing ({count})',
    noMatchesOnCourt: 'No matches currently on court',
    upNext: 'Up Next',
    queued: 'Queued',
    noUpcomingQueued: 'No upcoming matches queued.',
    completePct: '{pct}% complete',
    matchesShort: '{done}/{total} matches',
    syncedLive: 'Synced Live',
    layoutSplit: 'Split',
    layoutLive: 'Live & Next',
    layoutPools: 'Pools',
    layoutBracket: 'Play Tree',
    autoRotate: 'Auto-Rotate',
    fullscreen: 'Fullscreen',
    exitFullscreen: 'Exit',
    poolStandingsSuffix: '{name} Standings',
  },
  de: {
    // App & Nav
    appTitle: 'Turnier-Organizer',
    navHub: 'Übersicht',
    navLive: 'Spielbetrieb',
    navGraphics: 'Grafik',
    navAnalysis: 'Auswertung',
    navSetup: 'Einrichtung',
    projector: 'Beamer',
    projectorTooltip: 'Synchronisierte Beamer-/TV-Ansicht in neuem Tab öffnen',
    export: 'Export',
    exportTooltip: 'Turnier als JSON-Backup exportieren',
    switchTournament: 'Turnier wechseln',
    toggleTheme: 'Hell-/Dunkelmodus umschalten',
    switchToLight: 'Zum hellen Modus wechseln',
    switchToDark: 'Zum dunklen Modus wechseln',
    switchLanguage: 'Sprache wechseln',
    closeModal: 'Dialog schließen',
    notFound: 'Turnier nicht gefunden.',
    backToHub: 'Zur Übersicht',
    cancel: 'Abbrechen',
    save: 'Speichern',
    saveChanges: 'Änderungen speichern',
    open: 'Öffnen',
    setup: 'Einrichten',
    vs: 'vs.',

    // Hub Page
    hubTitle: 'Deine Turniere',
    hubSubtitle:
      '100 % lokal im Browser mit automatischer Speicherung, JSON-Backups und synchronisierter Beamer-Ansicht.',
    newTournament: 'Neues Turnier',
    loadLiveDemo: 'Live-Demo laden',
    finished16Example: '16-Teams Beispiel (Fertig)',
    importJson: 'JSON importieren',
    noTournamentsTitle: 'Noch keine Turniere',
    noTournamentsBody:
      'Erstelle dein erstes Turnier mit einer Sport-Vorlage (Fußball, Volleyball, Basketball, Tischtennis oder Benutzerdefiniert) oder lade ein Beispiel.',
    createTournament: 'Turnier erstellen',
    exploreDemoCup: 'Demo-Cup erkunden',
    teamsCount: '{count} Teams',
    phasesCount: '{count} Phasen',
    phaseCountSingle: '1 Phase',
    matchesProgress: '{finished} / {total} Spiele',
    liveCount: '{count} Live',
    exportJsonTitle: 'JSON exportieren',
    duplicateTitle: 'Turnier duplizieren',
    deleteTitle: 'Turnier löschen',
    deleteConfirm: '„{name}“ dauerhaft löschen?',
    deleteModalTitle: 'Turnier löschen',
    deleteModalBody:
      'Möchtest du „{name}“ wirklich dauerhaft löschen? Alle lokalen Spiele und Tabellen dieses Turniers werden aus diesem Browser entfernt.',
    exportBackupFirst: 'Zuerst JSON-Backup exportieren',
    deletePermanently: 'Endgültig löschen',
    createModalTitle: 'Neues Turnier erstellen',
    tournamentName: 'Turniername',
    tournamentNamePlaceholder: 'z. B. Stadtpokal Sommer 2026',
    quickStartPreset: 'Sportart-Vorlage',
    availableFieldsLabel: 'Verfügbare Spielfelder',
    teamsTextareaLabel: 'Teams (eines pro Zeile — jederzeit änderbar)',
    createAndConfigure: 'Erstellen & Einrichten',

    // Presets
    preset_soccer_name: 'Fußball',
    preset_soccer_desc: 'Zeitspiele (1 Satz) mit 3/1/0 Punkten und Tordifferenz als Tie-Breaker.',
    preset_volleyball_name: 'Volleyball',
    preset_volleyball_desc: 'Best-of-3 Sätze bis 25 Punkte (2 Punkte Vorsprung) mit Satzdifferenz.',
    preset_basketball_name: 'Basketball',
    preset_basketball_desc: 'Zeitspiele (2/0 Punkte) mit Korbdifferenz als Tie-Breaker.',
    'preset_table-tennis_name': 'Tischtennis',
    'preset_table-tennis_desc': 'Best-of-5 Sätze bis 11 Punkte (2 Punkte Vorsprung).',
    preset_custom_name: 'Benutzerdefiniert',
    preset_custom_desc: 'Flexibles Standard-Setup zum freien Anpassen aller Regeln.',

    // Tie-breakers
    'tb_tournament-points': 'Turnierpunkte',
    'tb_set-diff': 'Satzdifferenz',
    'tb_score-diff': 'Punkte- / Tordifferenz (+/-)',
    'tb_score-for': 'Erzielte Punkte / Tore',
    'tb_head-to-head': 'Direkter Vergleich',

    // Phase types
    phaseType_pool: 'Gruppenphase',
    'phaseType_single-out': 'Einfach-K.-o.',
    'phaseType_double-out': 'Doppel-K.-o.',

    // Setup Page
    setupTitle: 'Turnier-Einrichtung',
    setupSubtitle:
      'Konfiguriere Teams, Spielfelder, Phasenreihenfolge, Spielregeln pro Phase, Tie-Breaker und Setzliste.',
    previewGraphics: 'Grafik ansehen',
    tabGeneral: 'Allgemein & Zeitplan',
    tabTeams: 'Teams ({count})',
    tabFields: 'Felder ({count})',
    tabPhases: 'Phasen ({count})',
    tabTieBreakers: 'Tie-Breaker',
    tabSeeding: 'Setzliste & Auslosung',
    generalInfo: 'Allgemeine Daten',
    startDateTime: 'Startdatum & Uhrzeit',
    endDateTime: 'Enddatum & Uhrzeit',
    applyPresetLabel: 'Sportart-Vorlage anwenden (setzt Regeln & Tie-Breaker zurück)',
    schedulingAndSlots: 'Zeitplan & Zeitfenster',
    autoCalcClock: 'Spielzeiten automatisch berechnen',
    autoCalcClockDesc:
      'Berechnet geplante Startzeiten aus Turnierbeginn, Spieldauer und Pausen (im Spielbetrieb manuell überschreibbar).',
    matchDurationMin: 'Spieldauer (Min.)',
    breakDurationMin: 'Pause / Wechselzeit (Min.)',
    registeredTeams: 'Gemeldete Teams ({count})',
    teamNamePlaceholder: 'Teamname',
    tagPlaceholder: 'KÜRZEL',
    playersPlaceholder: 'Spieler (kommagetrennt)',
    addSingleTeam: 'Einzelnes Team hinzufügen',
    shortTagPlaceholder: 'Kürzel (optional, z. B. FCB)',
    addTeam: 'Team hinzufügen',
    bulkAddTeams: 'Mehrere Teams hinzufügen',
    bulkTeamsPlaceholder: 'Ein Teamname pro Zeile...\nAdler\nHaie\nTitanen',
    addListedTeams: 'Teams hinzufügen',
    namedFieldsTitle: 'Benannte Spielfelder',
    namedFieldsDesc:
      'Lege die verfügbaren Felder fest und begrenze optional die Anzahl gleichzeitiger Spiele.',
    fieldPlaceholder: 'Feld {num} (z. B. Halle 1)',
    addField: 'Feld hinzufügen',
    maxParallelLabel: 'Max. parallele Spiele (1 bis {max})',
    phasesIntro:
      'Verkette beliebig Gruppenphasen, Einfach-K.-o., Doppel-K.-o. und parallele Trostrunden.',
    addPhaseBtn: '{type} hinzufügen',
    feedsFromPhase: 'Bezieht Teams aus Phase',
    allTeamsIndependent: 'Alle Turnier-Teams (Unabhängig)',
    whichTeamsEnter: 'Welche Teams rücken ein',
    roleAdvancing: 'Weiterkommende Teams (Hauptrunde)',
    roleEliminated: 'Ausgeschiedene Teams (Trostrunde / Platzierung)',
    roleAll: 'Alle Teams',
    groupsN: 'Gruppen (n)',
    maxTeamsPerGroup: 'Max. Teams / Grp. (m)',
    autoPlaceholder: 'Auto',
    advancePerGroup: 'Weiter / Gruppe',
    bestNextPlaced: 'Beste Nächstplatzierte (k)',
    doubleRoundRobin: 'Hin- & Rückrunde',
    placementMatches: 'Platzierungsspiele',
    placementNone: 'Keine',
    placementThird: 'Nur Spiel um Platz 3',
    placementFull: 'Alle Platzierungsspiele',
    grandFinalFormat: 'Finale-Modus (Doppel-K.-o.)',
    gfBracketReset: 'Bracket Reset (Gewinnerbaum-Sieger muss 2× verlieren)',
    gfSingleMatch: 'Einzelnes Endspiel',
    bestOfSets: 'Sätze (Best of)',
    oneSetSingleScore: '1 Satz (Einzelergebnis)',
    bestOfKSets: 'Best of {k} Sätze',
    matchMode: 'Spielmodus',
    modePoints: 'Nach Punkten (zuerst N Punkte)',
    modeTime: 'Nach Zeit (meiste Punkte nach N Min.)',
    targetPoints: 'Zielpunkte',
    winByTwo: '2 Punkte Vorsprung',
    capPlaceholder: 'Limit',
    durationMin: 'Dauer (Min.)',
    winPts: 'Sieg-Pkt.:',
    allowTie: 'Unentschieden erlaubt',
    tieTooltipDisabled: 'Unentschieden ist nur in 1-Satz-Zeitspielen der Gruppenphase möglich',
    tiePts: 'Remis-Pkt.:',
    lossPts: 'Niederl.-Pkt.:',
    forfeitScore: 'Wertung bei Aufgabe:',
    tieBreakerTitle: 'Automatische Tie-Breaker-Reihenfolge',
    tieBreakerDesc:
      'Aktiviere und sortiere die Kriterien für die Gruppentabelle. Bei vollständigem Gleichstand wird eine manuelle Entscheidung abgefragt.',
    availableCriteria: 'Verfügbare Kriterien (zum Hinzufügen klicken)',
    seedingIntro:
      'Klicke zwei Plätze in einer Phase an, um sie manuell zu tauschen, nutze die Zufallsauslosung oder setze auf automatisches Überkreuz-Setzen zurück.',
    seedingModeLabel: 'Modus:',
    'seedingMode_cross-seed': 'Überkreuz-Setzen',
    seedingMode_seeded: 'Standard-Setzliste',
    seedingMode_random: 'Zufallsauslosung',
    seedingMode_manual: 'Manuell',
    randomDraw: 'Zufallsauslosung',
    resetToCrossSeeding: 'Überkreuz-Setzen wiederherstellen',
    resetToSeeded: 'Standard-Setzliste wiederherstellen',
    seedLabel: 'Setzplatz #{num}:',
    ariaTeamColor: 'Teamfarbe',
    ariaRemoveTeam: 'Team entfernen',
    ariaRemoveField: 'Feld entfernen',
    ariaMovePhaseUp: 'Phase nach oben verschieben',
    ariaMovePhaseDown: 'Phase nach unten verschieben',
    ariaDeletePhase: 'Phase löschen',
    ariaMoveUp: 'Nach oben',
    ariaMoveDown: 'Nach unten',
    ariaDisableCriterion: 'Kriterium deaktivieren',
    ariaZoomIn: 'Vergrößern',
    ariaZoomOut: 'Verkleinern',
    ariaAssignField: 'Spielfeld zuweisen',
    ariaOverrideTime: 'Spielzeit überschreiben',

    // Live Operations Page
    liveOpsTitle: 'Spielbetrieb',
    searchMatchesPlaceholder: 'Nach Team oder Spiel filtern...',
    allPhasesFilter: 'Alle Phasen',
    clearFilter: 'Zurücksetzen',
    showingFiltered: '{shown} von {total} angezeigt',
    fieldBusySuffix: '(Belegt)',
    forfeitFromQueueTitle: 'Aufgabe / Wertung eintragen',
    errMatchTied: 'Unentschieden. Gib ein Verlängerungs-/Tiebreak-Ergebnis ein, um den Sieger zu bestimmen.',
    errSetsTied: 'Sätze stehen unentschieden. Gib ein Verlängerungs-/Tiebreak-Ergebnis ein.',
    errMustWinSets: 'Ein Team muss {sets} Sätze gewinnen ({rule}), um das Spiel zu beenden.',
    errMustWinOneSet: 'Ein Team muss 1 Satz gewinnen ({rule}), um das Spiel zu beenden.',
    errRuleTimed: 'nach Zeit',
    errRuleFirstTo: 'zuerst {points} Punkte',
    errRuleWinByTwo: ', 2 Punkte Vorsprung',
    errMatchNotComplete: 'Das Spielergebnis ist noch nicht vollständig.',
    // High-Impact Features
    setupActiveBanner:
      'Turnier läuft ({count} gestartete oder beendete Spiele). Strukturänderungen erfordern eine Bestätigung.',
    structuralGuardTitle: 'Strukturänderung bestätigen',
    structuralGuardBody:
      'Dieses Turnier hat bereits {count} gestartete oder beendete Spiele. „{action}“ baut die Turnierstruktur neu auf und kann betroffene Spiele zurücksetzen.',
    proceedAnyway: 'Trotzdem ausführen',
    soundOn: 'Signalton An',
    soundOff: 'Signalton Aus',
    testHorn: 'Ton testen',
    timesUpBanner: 'Spielzeit abgelaufen auf {fields}!',
    finishAllReady: 'Alle fertigen beenden ({count})',
    quickMatchTitle: 'Spieldetails: {label}',
    openInLiveOps: 'Im Spielbetrieb öffnen',
    manualSlotOverride: 'Manuelle Team-Zuweisung (Optional)',
    useAutoSeeded: 'Automatisch (aus Setzliste / Vorrunde)',
    homeSlot: 'Heim-Platz',
    awaySlot: 'Gast-Platz',
    matchCannotStartYet: 'Wartet auf beide Teams oder ein freies paralleles Feld.',
    byeMatchInfo: 'Automatisches Freilos — Team rückt automatisch weiter.',
    skippedMatchInfo: 'Dieses Spiel entfällt und muss nicht gespielt werden.',
    // Nice to Have Features
    undoBtn: 'Rückgängig',
    toastMatchFinished: 'Beendet: {label}',
    toastBatchFinished: '{count} Spiele beendet',
    toastMatchForfeited: 'Aufgabe eingetragen: {label}',
    printPdf: 'Drucken / PDF',
    highlightingTeam: 'Hervorgehoben: {name}',
    clearHighlight: 'Aufheben',
    clickTeamToHighlight: 'Klicke ein Team an, um alle Spiele hervorzuheben',
    backupRecommended: 'Backup empfohlen',
    backedUp: 'Gesichert',
    // Final Polish
    warnEndBeforeStart: 'Das Enddatum liegt vor dem Startdatum.',
    warnAdvanceExceedsGroup:
      'Weiterkommende pro Gruppe ({adv}) ist größer oder gleich der kleinsten Gruppengröße ({size}).',
    warnMoreGroupsThanTeams:
      'Mehr Gruppen ({groups}) als Teams ({teams}) — einige Gruppen bleiben leer.',
    warnKnockoutTooFewTeams:
      'Weniger als 2 Teams rücken in diese K.-o.-Phase vor. Prüfe die Vorrunden-Einstellungen.',
    swapSelectedBanner: 'Ausgewählt: {label} — klicke einen zweiten Platz zum Tauschen an.',
    clickHighlightTooltip: 'Klicken, um dieses Team hervorzuheben',
    clickDetailsTooltip: 'Klicken für Spieldetails',
    projectorSlideLabel: 'Gruppen {start}–{end} von {total}',
    enableAutoRotateHint: 'Tipp: Auto-Wechsel für 16-Teams TV-Anzeige aktivieren',
    // Audit Fixes & Upgrades
    decidingSetTarget: 'Entscheidungssatz-Pkt.',
    decidingSetPlaceholder: 'Wie Satz',
    resetStaleDownstreamCheckbox: 'Betroffene Folgespiele mit geänderten Teams zurücksetzen',
    storageErrorBanner:
      'Browserspeicher ist voll oder gesperrt. Exportiere jetzt ein JSON-Backup und lösche ältere Turniere.',
    exportCsv: 'CSV-Export',
    exportScheduleCsv: 'Spielplan CSV',
    exportStandingsCsv: 'Tabellen CSV',
    courtsideBtn: 'Feld-Ansicht',
    courtsideTapHint: 'Tippe auf ein Teamfeld für +1 Punkt',
    badgeOnCourt: 'Auf dem Feld',
    badgeBackToBack: 'Direkt danach',
    offlineBanner: 'Offline — Lokalmodus',
    updateReadyBanner: 'Eine neue App-Version ist verfügbar.',
    reloadNow: 'Neu laden',
    crashTitle: 'Etwas ist schiefgelaufen',
    crashBody:
      'Ein unerwarteter Fehler ist aufgetreten. Deine Turnierdaten liegen weiterhin lokal vor — du kannst vor dem Neuladen ein Notfall-Backup sichern.',
    downloadRescueBackup: 'Notfall-Backup laden',
    reloadApp: 'App neu laden',
    liveOpsSummary:
      '{running} von max. {limit} parallelen Spielen aktiv auf {fields} Feldern.',
    runningPill: '{count} Aktiv',
    upcomingPill: '{count} Ausstehend',
    finishedPill: '{count} Beendet',
    currentlyRunning: 'Aktuell laufende Spiele',
    pauseAllTimers: 'Alle Timer pausieren',
    resumeAllTimers: 'Alle Timer fortsetzen',
    noRunningMatches:
      'Derzeit laufen keine Spiele. Starte die nächste Runde auf deinen freien Feldern oder wähle unten ein Spiel aus.',
    startNextMatches: 'Nächste {count} Spiele starten',
    startNextMatchSingle: 'Nächstes Spiel starten',
    syncedTimerSuffix: '(Synchroner Timer)',
    syncedShortSuffix: '(Synchron)',
    upNextQueue: 'Nächste Spiele ({count})',
    parallelCapReached:
      'Paralleles Limit erreicht ({limit}/{limit}) — beende zuerst ein Spiel',
    allScheduledDone: 'Alle geplanten Spiele laufen bereits oder sind beendet!',
    autoField: 'Auto-Feld',
    startBtn: 'Starten',
    waitingUpstreamTooltip: 'Wartet auf Teams aus vorheriger Phase',
    parallelLimitTooltip: 'Maximale parallele Spiele erreicht',
    completedMatches: 'Beendete Spiele ({count})',
    forfeitTag: '(Aufgabe)',
    setsPrefix: 'Sätze:',
    editMatchTitle: 'Spiel bearbeiten: {label}',
    downstreamWarningTitle: 'Warnung: Nachfolgende Spiele betroffen',
    downstreamWarningBody:
      'Das Ändern dieses Ergebnisses kann Tabellen oder Paarungen für {count} bereits laufende oder beendete Folgespiele verändern: {list}.',
    matchStatusLabel: 'Spielstatus',
    statusFinishedNormal: 'Beendet (Reguläres Ergebnis)',
    statusForfeit: 'Aufgabe / Wertung',
    statusResetUpcoming: 'Auf Ausstehend zurücksetzen',
    forfeitWinnerLabel: 'Sieger durch Aufgabe',
    homeWins: 'Heim gewinnt',
    awayWins: 'Gast gewinnt',
    setScoresLabel: 'Satzergebnisse',
    addSet: '+ Satz hinzufügen',
    addSetN: '+ Satz {n} hinzufügen',
    removeSet: 'Satz entfernen',
    remove: 'Entfernen',
    setN: 'Satz {n}',
    scoreLabel: 'Punkte',
    overtimeTiebreakOptional: 'Verlängerung / Tiebreak (bei Gleichstand)',
    overtimeTiebreakRequired: 'Verlängerung / Tiebreak-Ergebnis (erforderlich)',
    awardForfeitTo: 'Sieg durch Aufgabe vergeben an:',
    returnToQueue: 'Zurück in Warteliste',
    forfeitBtn: 'Aufgabe',
    finishMatch: 'Spiel beenden',
    unassignedField: 'Kein Feld',
    pauseTimer: 'Timer pausieren',
    resumeTimer: 'Timer fortsetzen',
    resetTimer: 'Timer zurücksetzen',
    editMatchScore: 'Ergebnis bearbeiten',
    moveEarlier: 'In der Warteliste nach oben',
    moveLater: 'In der Warteliste nach unten',

    // Graphics Page & Pool/Bracket Views
    graphicsTitle: 'Turniergrafik',
    graphicsSubtitle:
      'Live-Gruppentabellen und interaktive K.-o.-Spielbäume mit Echtzeit-Platzhaltern.',
    manageLiveMatches: 'Zum Spielbetrieb',
    doneCount: '{done}/{total} fertig',
    colTeam: 'Team',
    colPlayed: 'Sp',
    colWins: 'S',
    colTies: 'U',
    colLosses: 'N',
    colSets: 'Sätze',
    colDiff: '+/-',
    colPts: 'Pkt',
    waitingUpstreamTeams: 'Wartet auf Teams aus vorheriger Phase...',
    manualTieBreakTitle:
      'Manueller Tie-Break erforderlich — Teams nach automatischen Kriterien punktgleich',
    applyManualTieBreak: 'Manuelle Reihenfolge übernehmen',
    groupMatchesTitle: 'Gruppenspiele',
    bestNextPlacedTitle: 'Beste Nächstplatzierte über alle Gruppen (Top {count} weiter)',
    legendRunning: 'Läuft',
    legendUpNext: 'Als Nächstes',
    legendPlaceholder: 'Kursiv = Platzhalter (wartet auf Vorrunde)',
    bracketEmpty:
      'Füge mindestens 2 Teams hinzu (oder konfiguriere Aufsteiger aus einer Vorphase), um diesen Baum zu erzeugen.',
    winnersBracket: 'Gewinnerbaum',
    mainBracket: 'Hauptbaum',
    losersBracket: 'Verliererbaum',
    grandFinal: 'Finale',
    placementSection: 'Platzierungsspiele',
    roundN: 'Runde {n}',
    badgeLive: 'LIVE',
    badgeUpNext: 'NÄCHSTES',
    badgeBye: 'FREILOS',
    badgeSkipped: 'ENTFÄLLT',
    badgeNotNeeded: 'NICHT NÖTIG',
    badgeForfeit: 'AUFGABE',

    // Analysis Page
    analysisTitle: 'Auswertung & Rangliste',
    analysisSubtitle:
      'Wird nach jedem Spiel automatisch aktualisiert: Turnierfortschritt, Gesamtrangliste, Tabellen und Statistiken.',
    tournamentProgress: 'Turnierfortschritt',
    finishedStat: 'beendet',
    runningStat: 'aktiv',
    upcomingStat: 'ausstehend',
    totalPlayableStat: 'Spiele gesamt',
    overallRanking: 'Gesamtrangliste',
    colRank: 'Platz',
    colStatusPlacement: 'Status / Platzierung',
    colWTL: 'S-U-N',
    colPointsDiff: 'Punkte +/-',
    standingsHeading: '{name} — Tabellen',
    stat_topOffense: 'Beste Offensive',
    stat_bestDefense: 'Beste Defensive',
    stat_bestWinRate: 'Höchste Siegquote',
    stat_bestDiff: 'Beste Punktedifferenz',

    // Projector Page
    projectorNotFoundHint:
      'Öffne diese Beamer-Ansicht im selben Browser, in dem das Turnier gespeichert ist.',
    goToHub: 'Zur Turnier-Übersicht',
    nowPlaying: 'Läuft gerade ({count})',
    noMatchesOnCourt: 'Derzeit keine Spiele auf dem Feld',
    upNext: 'Als Nächstes',
    queued: 'Geplant',
    noUpcomingQueued: 'Keine weiteren Spiele in der Warteliste.',
    completePct: '{pct} % abgeschlossen',
    matchesShort: '{done}/{total} Spiele',
    syncedLive: 'Live synchronisiert',
    layoutSplit: 'Übersicht',
    layoutLive: 'Live & Nächste',
    layoutPools: 'Gruppen',
    layoutBracket: 'Spielbaum',
    autoRotate: 'Auto-Wechsel',
    fullscreen: 'Vollbild',
    exitFullscreen: 'Beenden',
    poolStandingsSuffix: '{name} — Tabellen',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

export function translate(
  lang: Language,
  key: TranslationKey,
  params?: Record<string, string | number>
): string {
  const dict = TRANSLATIONS[lang] ?? TRANSLATIONS.en;
  let text: string = dict[key] ?? TRANSLATIONS.en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v));
    }
  }
  return text;
}

export function translatePresetName(lang: Language, presetId: SportPresetId): string {
  const key = `preset_${presetId}_name` as TranslationKey;
  return translate(lang, key);
}

export function translatePresetDescription(lang: Language, presetId: SportPresetId): string {
  const key = `preset_${presetId}_desc` as TranslationKey;
  return translate(lang, key);
}

export function translateTieBreaker(lang: Language, criterion: TieBreakerCriterion): string {
  const key = `tb_${criterion}` as TranslationKey;
  return translate(lang, key);
}

export function translateStatLabel(lang: Language, label: string): string {
  if (lang === 'en') return label;
  const map: Record<string, TranslationKey> = {
    'Top Scoring Offense': 'stat_topOffense',
    'Best Defense': 'stat_bestDefense',
    'Highest Win Rate': 'stat_bestWinRate',
    'Best Point Differential': 'stat_bestDiff',
  };
  const key = map[label];
  return key ? translate(lang, key) : label;
}

export function translateStatValue(lang: Language, value: string): string {
  if (lang !== 'de') return value;
  return value.replace(/\bpts\b/g, 'Pkt.').replace(/\s*\/\s*match\b/g, ' / Spiel');
}

export function translateStatDetail(lang: Language, detail: string): string {
  if (lang !== 'de') return detail;
  return detail
    .replace(/\bavg \/ match\b/g, 'Ø / Spiel')
    .replace(/^(\d+)\s+conceded in\s+(\d+)\s+matches$/i, '$1 Gegenpunkte in $2 Spielen')
    .replace(/^(\d+)W\s*–\s*(\d+)T\s*–\s*(\d+)L$/, '$1S – $2U – $3N')
    .replace(/^(\d+)\s+for\s*\/\s*(\d+)\s+against$/i, '$1 dafür / $2 dagegen');
}

export function translateRankingSourceLabel(lang: Language, label: string): string {
  if (lang !== 'de') return label;
  if (label === 'Active / Pool') return 'Aktiv / Gruppenphase';
  return label
    .replace(/\bChampion\b/g, 'Turniersieger')
    .replace(/\bRunner-Up\b/g, '2. Platz')
    .replace(/\b3rd Place\b/g, 'Spiel um Platz 3')
    .replace(/\b4th Place\b/g, '4. Platz')
    .replace(/\bFinal\b/g, 'Finale')
    .replace(/\bSemifinal\b/g, 'Halbfinale')
    .replace(/\bQuarterfinal\b/g, 'Viertelfinale');
}

export function translateScoringValidationError(lang: Language, rawError: string | null | undefined): string {
  if (!rawError) return translate(lang, 'errMatchNotComplete');
  if (lang === 'en') return rawError;

  if (rawError.startsWith('Match is tied.')) {
    return translate(lang, 'errMatchTied');
  }
  if (rawError.startsWith('Sets are tied.')) {
    return translate(lang, 'errSetsTied');
  }
  const setsMatch = rawError.match(/^A team must win (\d+) sets? \((.+)\)\.$/);
  if (setsMatch) {
    const setsCount = Number(setsMatch[1]);
    const rawRule = setsMatch[2];
    let ruleDe = rawRule;
    if (rawRule === 'timed') {
      ruleDe = translate(lang, 'errRuleTimed');
    } else {
      const ptsMatch = rawRule.match(/^first to (\d+)(, win by 2)?$/);
      if (ptsMatch) {
        ruleDe =
          translate(lang, 'errRuleFirstTo', { points: ptsMatch[1] }) +
          (ptsMatch[2] ? translate(lang, 'errRuleWinByTwo') : '');
      }
    }
    return setsCount === 1
      ? translate(lang, 'errMustWinOneSet', { rule: ruleDe })
      : translate(lang, 'errMustWinSets', { sets: setsCount, rule: ruleDe });
  }
  return rawError;
}

export function localizeMatchLabel(label: string, lang: Language): string {
  if (lang !== 'de') return label;
  return label
    .replace(/^Group\b/, 'Gruppe')
    .replace(/\bM(\d+)\b/g, 'Sp$1')
    .replace(/^Quarterfinal\b/, 'Viertelfinale')
    .replace(/^Semifinal\b/, 'Halbfinale')
    .replace(/^Final\b/, 'Finale')
    .replace(/^3rd Place\b/, 'Spiel um Platz 3')
    .replace(/^Grand Final \(Reset\)/, 'Finale (Reset)')
    .replace(/^Grand Final\b/, 'Finale')
    .replace(/^Round of 16\b/, 'Achtelfinale')
    .replace(/^Round of (\d+)/, 'Runde der letzten $1');
}

export function formatSlotLabelLocalized(
  source: SlotSource,
  teamsById: Map<string, Team>,
  lang: Language,
  resolvedTeamId?: string | null
): string {
  if (resolvedTeamId) {
    const t = teamsById.get(resolvedTeamId);
    if (t) return t.name;
  }

  const localizeGroup = (name: string) =>
    lang === 'de' ? name.replace(/^Group\b/, 'Gruppe') : name;

  switch (source.kind) {
    case 'team':
      return teamsById.get(source.teamId)?.name ?? (lang === 'de' ? 'Unbekanntes Team' : 'Unknown Team');
    case 'bye':
      return lang === 'de' ? 'FREILOS' : 'BYE';
    case 'pool-rank': {
      const gName = localizeGroup(source.groupName ?? source.groupId);
      if (lang === 'de') return `${source.rank}. ${gName}`;
      const mod100 = source.rank % 100;
      const ord =
        mod100 >= 11 && mod100 <= 13
          ? `${source.rank}th`
          : source.rank % 10 === 1
            ? `${source.rank}st`
            : source.rank % 10 === 2
              ? `${source.rank}nd`
              : source.rank % 10 === 3
                ? `${source.rank}rd`
                : `${source.rank}th`;
      return `${ord} ${gName}`;
    }
    case 'pool-best-ranked':
      return lang === 'de'
        ? `Bester ${source.rank}. #${source.order}`
        : `Best ${source.rank}th #${source.order}`;
    case 'match-winner': {
      const mLabel = localizeMatchLabel(source.matchLabel ?? source.matchId, lang);
      return lang === 'de' ? `Sieger ${mLabel}` : `Winner ${mLabel}`;
    }
    case 'match-loser': {
      const mLabel = localizeMatchLabel(source.matchLabel ?? source.matchId, lang);
      return lang === 'de' ? `Verlierer ${mLabel}` : `Loser ${mLabel}`;
    }
    case 'tbd':
      return source.label;
  }
}
