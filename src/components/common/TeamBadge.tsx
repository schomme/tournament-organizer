import type { SlotSource, Team } from '../../engine';
import { formatSlotLabelLocalized } from '../../i18n/translations';
import { useTranslation } from '../../i18n/useTranslation';

interface TeamBadgeProps {
  source: SlotSource;
  resolvedTeamId: string | null;
  teamsById: Map<string, Team>;
  highlight?: boolean;
  muted?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function TeamBadge({
  source,
  resolvedTeamId,
  teamsById,
  highlight = false,
  muted = false,
  size = 'md',
}: TeamBadgeProps) {
  const { language } = useTranslation();
  const team = resolvedTeamId ? teamsById.get(resolvedTeamId) : undefined;
  const label = formatSlotLabelLocalized(source, teamsById, language, resolvedTeamId);
  const isPlaceholder = !team;
  const isBye = source.kind === 'bye' && !team;

  const textSize =
    size === 'lg' ? 'text-base sm:text-lg' : size === 'sm' ? 'text-xs' : 'text-sm';

  return (
    <span className={`inline-flex items-center gap-2 min-w-0 ${textSize}`}>
      <span
        className={`shrink-0 rounded-full ${size === 'lg' ? 'h-3 w-3' : 'h-2.5 w-2.5'}`}
        style={{
          backgroundColor: team ? team.color : 'transparent',
          border: team ? 'none' : '1.5px dashed currentColor',
          opacity: team ? 1 : 0.45,
        }}
      />
      <span
        className={`truncate ${
          highlight
            ? 'font-bold text-fg'
            : isBye
              ? 'italic text-fg-muted/70'
              : isPlaceholder
                ? 'italic text-fg-muted'
                : muted
                  ? 'text-fg-muted'
                  : 'font-medium text-fg'
        }`}
        title={label}
      >
        {label}
      </span>
      {team?.shortTag && size !== 'sm' && (
        <span className="hidden sm:inline-block shrink-0 rounded bg-surface-elevated px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-fg-muted">
          {team.shortTag}
        </span>
      )}
    </span>
  );
}
