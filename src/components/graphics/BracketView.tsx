import { useMemo, useState } from 'react';
import { Award, Radio, ZoomIn, ZoomOut } from 'lucide-react';
import type { Match, Phase, Team, Tournament } from '../../engine';
import { evaluateMatch } from '../../engine';
import { TeamBadge } from '../common/TeamBadge';
import { MatchTimerBadge } from '../common/MatchTimerBadge';

interface BracketViewProps {
  tournament: Tournament;
  phase: Phase;
  projectorMode?: boolean;
  onSelectMatch?: (matchId: string) => void;
}

function BracketMatchCard({
  match,
  phase,
  teamsById,
  fieldName,
  isNextUp,
  onSelectMatch,
}: {
  match: Match;
  phase: Phase;
  teamsById: Map<string, Team>;
  fieldName?: string;
  isNextUp: boolean;
  onSelectMatch?: (matchId: string) => void;
}) {
  const evalRes = evaluateMatch(match, phase.type, phase.rules);
  const showSets = phase.rules.bestOfSets > 1;
  const isLive = match.status === 'running';
  const isFinished = match.status === 'finished' || match.status === 'forfeit';
  const isSkipped = match.status === 'skipped';
  const isBye = match.status === 'bye';

  const homeMainScore =
    match.status === 'upcoming' || isBye || isSkipped
      ? ''
      : showSets
        ? String(evalRes.homeSets)
        : String(match.sets[0]?.home ?? 0);
  const awayMainScore =
    match.status === 'upcoming' || isBye || isSkipped
      ? ''
      : showSets
        ? String(evalRes.awaySets)
        : String(match.sets[0]?.away ?? 0);

  return (
    <div
      onClick={() => onSelectMatch?.(match.id)}
      className={`w-[250px] shrink-0 rounded-xl border transition-all ${
        onSelectMatch ? 'cursor-pointer hover:border-accent' : ''
      } ${
        isLive
          ? 'border-live bg-surface shadow-md ring-2 ring-live/25'
          : isNextUp
            ? 'border-upcoming/60 bg-surface shadow-xs ring-1 ring-upcoming/20'
            : isSkipped
              ? 'border-dashed border-border/60 bg-surface-elevated/40 opacity-55'
              : 'border-border bg-surface shadow-2xs'
      }`}
    >
      {/* Match Header */}
      <div className="flex items-center justify-between gap-2 border-b border-border/70 px-3 py-1.5 text-[11px]">
        <span className="font-bold text-fg-muted truncate">{match.label}</span>
        <div className="flex items-center gap-1.5 shrink-0">
          {isLive && (
            <span className="inline-flex items-center gap-1 rounded-full bg-live/15 px-1.5 py-0.5 text-[10px] font-extrabold text-live">
              <Radio className="h-2.5 w-2.5 animate-live-dot" />
              {fieldName ?? 'LIVE'}
            </span>
          )}
          {isNextUp && !isLive && (
            <span className="rounded-full bg-upcoming/15 px-1.5 py-0.5 text-[10px] font-bold text-upcoming">
              UP NEXT
            </span>
          )}
          {isBye && (
            <span className="rounded-full bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-fg-muted">
              BYE
            </span>
          )}
          {isSkipped && (
            <span className="rounded-full bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold text-fg-muted">
              {match.isBracketReset ? 'NOT NEEDED' : 'SKIPPED'}
            </span>
          )}
          {match.status === 'forfeit' && (
            <span className="rounded-full bg-warning/15 px-1.5 py-0.5 text-[10px] font-bold text-warning">
              FORFEIT
            </span>
          )}
        </div>
      </div>

      {/* Team Rows */}
      <div className="divide-y divide-border/50">
        {/* Home */}
        <div
          className={`flex items-center justify-between gap-2 px-3 py-2 ${
            isFinished && match.winnerSide === 'home' ? 'bg-live/8' : ''
          }`}
        >
          <TeamBadge
            source={match.homeSource}
            resolvedTeamId={match.homeTeamId}
            teamsById={teamsById}
            highlight={match.winnerSide === 'home'}
            muted={isFinished && match.winnerSide === 'away'}
            size="sm"
          />
          <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
            {showSets && match.sets.length > 0 && (
              <span className="text-[10px] text-fg-muted">
                {match.sets.map((s) => s.home).join(' ')}
              </span>
            )}
            <span
              className={`min-w-[18px] text-right text-sm font-extrabold ${
                match.winnerSide === 'home' ? 'text-live' : 'text-fg'
              }`}
            >
              {homeMainScore}
            </span>
          </div>
        </div>

        {/* Away */}
        <div
          className={`flex items-center justify-between gap-2 px-3 py-2 ${
            isFinished && match.winnerSide === 'away' ? 'bg-live/8' : ''
          }`}
        >
          <TeamBadge
            source={match.awaySource}
            resolvedTeamId={match.awayTeamId}
            teamsById={teamsById}
            highlight={match.winnerSide === 'away'}
            muted={isFinished && match.winnerSide === 'home'}
            size="sm"
          />
          <div className="flex items-center gap-1.5 shrink-0 font-mono tabular-nums">
            {showSets && match.sets.length > 0 && (
              <span className="text-[10px] text-fg-muted">
                {match.sets.map((s) => s.away).join(' ')}
              </span>
            )}
            <span
              className={`min-w-[18px] text-right text-sm font-extrabold ${
                match.winnerSide === 'away' ? 'text-live' : 'text-fg'
              }`}
            >
              {awayMainScore}
            </span>
          </div>
        </div>
      </div>

      {/* Footer: live timer or tiebreak/time slot */}
      {(isLive || match.tiebreak || (!isFinished && !isBye && !isSkipped && match.computedScheduledTime)) && (
        <div className="flex items-center justify-between border-t border-border/60 bg-surface-elevated/50 px-3 py-1 text-[10px] text-fg-muted">
          {isLive ? (
            <MatchTimerBadge timer={match.timer} rules={phase.rules} />
          ) : match.tiebreak ? (
            <span className="font-semibold text-accent">
              {match.tiebreak.label || 'OT/TB'}: {match.tiebreak.home}–{match.tiebreak.away}
            </span>
          ) : (
            <span className="tabular-nums">
              {match.computedScheduledTime?.slice(11, 16) ?? ''}
            </span>
          )}
          {fieldName && !isLive && <span>{fieldName}</span>}
        </div>
      )}
    </div>
  );
}

function BracketSectionColumns({
  title,
  accentClass,
  matches,
  phase,
  teamsById,
  fieldsById,
  nextUpIds,
  onSelectMatch,
}: {
  title: string;
  accentClass: string;
  matches: Match[];
  phase: Phase;
  teamsById: Map<string, Team>;
  fieldsById: Map<string, { id: string; name: string }>;
  nextUpIds: Set<string>;
  onSelectMatch?: (matchId: string) => void;
}) {
  if (matches.length === 0) return null;

  const roundMap = new Map<number, Match[]>();
  for (const m of matches) {
    const list = roundMap.get(m.roundIndex) ?? [];
    list.push(m);
    roundMap.set(m.roundIndex, list);
  }
  const rounds = [...roundMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([roundIndex, list]) => ({
      roundIndex,
      matches: list.sort((a, b) => a.matchIndex - b.matchIndex),
    }));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-full ${accentClass}`} />
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-fg-muted">{title}</h4>
      </div>
      <div className="flex items-stretch gap-8 pb-2">
        {rounds.map((round, rIdx) => (
          <div key={round.roundIndex} className="flex flex-col">
            <div className="mb-2 text-center text-[11px] font-bold uppercase tracking-wider text-fg-muted">
              {round.matches.length === 1
                ? round.matches[0].label
                : `Round ${rIdx + 1}`}
            </div>
            <div className="flex flex-1 flex-col justify-around gap-4">
              {round.matches.map((m) => (
                <div key={m.id} className="relative flex items-center">
                  <BracketMatchCard
                    match={m}
                    phase={phase}
                    teamsById={teamsById}
                    fieldName={m.fieldId ? fieldsById.get(m.fieldId)?.name : undefined}
                    isNextUp={nextUpIds.has(m.id)}
                    onSelectMatch={onSelectMatch}
                  />
                  {/* Connector line stub to next round */}
                  {rIdx < rounds.length - 1 && (
                    <div className="h-[2px] w-8 bg-border/80 shrink-0" />
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BracketView({
  tournament,
  phase,
  projectorMode = false,
  onSelectMatch,
}: BracketViewProps) {
  const [zoom, setZoom] = useState(1);

  const teamsById = useMemo(
    () => new Map(tournament.teams.map((t) => [t.id, t])),
    [tournament.teams]
  );
  const fieldsById = useMemo(
    () => new Map(tournament.fields.map((f) => [f.id, f])),
    [tournament.fields]
  );

  // Identify up to 3 "Up Next" playable matches from global queue
  const nextUpIds = useMemo(() => {
    const byId = new Map(tournament.matches.map((m) => [m.id, m]));
    const upcoming = tournament.matchQueueOrder
      .map((id) => byId.get(id))
      .filter((m): m is Match => Boolean(m && m.status === 'upcoming' && m.homeTeamId && m.awayTeamId))
      .slice(0, 3);
    return new Set(upcoming.map((m) => m.id));
  }, [tournament.matches, tournament.matchQueueOrder]);

  const phaseMatches = tournament.matches.filter((m) => m.phaseId === phase.id);
  const winnersMatches = phaseMatches.filter((m) => m.bracketSection === 'winners');
  const losersMatches = phaseMatches.filter((m) => m.bracketSection === 'losers');
  const grandFinalMatches = phaseMatches.filter((m) => m.bracketSection === 'grand-final');
  const placementMatches = phaseMatches.filter((m) => m.bracketSection === 'placement');

  if (phaseMatches.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center text-sm text-fg-muted">
        Add at least 2 teams (or configure advancing teams from an upstream phase) to generate this bracket.
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border bg-surface shadow-xs overflow-hidden">
      {/* Toolbar */}
      {!projectorMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-elevated/60 px-4 py-2.5">
          <div className="flex items-center gap-3 text-xs text-fg-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-live" /> Running
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-upcoming" /> Up Next
            </span>
            <span className="italic">Italic = Placeholder awaiting upstream result</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(2)))}
              className="rounded-lg border border-border bg-surface p-1.5 text-fg-muted hover:text-fg"
              title="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[44px] text-center text-xs font-mono tabular-nums text-fg-muted">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.25, +(z + 0.1).toFixed(2)))}
              className="rounded-lg border border-border bg-surface p-1.5 text-fg-muted hover:text-fg"
              title="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Bracket Canvas */}
      <div className="overflow-x-auto p-5">
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
            width: zoom < 1 ? `${100 / zoom}%` : 'auto',
          }}
          className="space-y-8"
        >
          {/* Winners Bracket + Grand Final side-by-side */}
          <div className="flex items-stretch gap-8">
            <BracketSectionColumns
              title={phase.type === 'double-out' ? 'Winners Bracket' : 'Main Bracket'}
              accentClass="bg-accent"
              matches={winnersMatches}
              phase={phase}
              teamsById={teamsById}
              fieldsById={fieldsById}
              nextUpIds={nextUpIds}
              onSelectMatch={onSelectMatch}
            />

            {grandFinalMatches.length > 0 && (
              <div className="flex flex-col border-l border-dashed border-border pl-8">
                <div className="mb-3 flex items-center gap-2">
                  <Award className="h-4 w-4 text-warning" />
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-warning">
                    Grand Final
                  </h4>
                </div>
                <div className="flex flex-1 items-center gap-6">
                  {grandFinalMatches.map((m) => (
                    <BracketMatchCard
                      key={m.id}
                      match={m}
                      phase={phase}
                      teamsById={teamsById}
                      fieldName={m.fieldId ? fieldsById.get(m.fieldId)?.name : undefined}
                      isNextUp={nextUpIds.has(m.id)}
                      onSelectMatch={onSelectMatch}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Losers Bracket */}
          {losersMatches.length > 0 && (
            <div className="border-t border-border pt-6">
              <BracketSectionColumns
                title="Losers Bracket"
                accentClass="bg-warning"
                matches={losersMatches}
                phase={phase}
                teamsById={teamsById}
                fieldsById={fieldsById}
                nextUpIds={nextUpIds}
                onSelectMatch={onSelectMatch}
              />
            </div>
          )}

          {/* Placement Matches */}
          {placementMatches.length > 0 && (
            <div className="border-t border-border pt-6">
              <BracketSectionColumns
                title="Placement Matches"
                accentClass="bg-fg-muted"
                matches={placementMatches}
                phase={phase}
                teamsById={teamsById}
                fieldsById={fieldsById}
                nextUpIds={nextUpIds}
                onSelectMatch={onSelectMatch}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
