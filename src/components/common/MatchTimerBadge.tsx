import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import type { MatchRules, MatchTimerState } from '../../engine';

interface MatchTimerBadgeProps {
  timer: MatchTimerState;
  rules: MatchRules;
  large?: boolean;
}

export function formatSeconds(totalSeconds: number): string {
  const abs = Math.abs(Math.floor(totalSeconds));
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  const sign = totalSeconds < 0 ? '-' : '';
  return `${sign}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function MatchTimerBadge({ timer, rules, large = false }: MatchTimerBadgeProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (timer.startedAt === null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [timer.startedAt]);

  const elapsed =
    timer.elapsedSeconds +
    (timer.startedAt !== null ? Math.max(0, Math.floor((now - timer.startedAt) / 1000)) : 0);

  const isTimed = rules.mode === 'time';
  const remaining = isTimed ? rules.durationMinutes * 60 - elapsed : elapsed;
  const isOvertime = isTimed && remaining <= 0;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-mono tabular-nums font-semibold ${
        large ? 'px-3 py-1 text-base' : 'px-2.5 py-0.5 text-xs'
      } ${
        isOvertime
          ? 'bg-danger/15 text-danger ring-1 ring-danger/40'
          : timer.startedAt !== null
            ? 'bg-live/15 text-live ring-1 ring-live/40'
            : 'bg-surface-elevated text-fg-muted ring-1 ring-border'
      }`}
    >
      <Clock className={large ? 'h-4 w-4' : 'h-3 w-3'} />
      {isTimed ? (isOvertime ? `OT ${formatSeconds(Math.abs(remaining))}` : formatSeconds(remaining)) : formatSeconds(elapsed)}
    </span>
  );
}
