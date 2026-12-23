/* eslint-disable react-refresh/only-export-components -- one small vocabulary shared by every match view */
import { useLocale } from '@/contexts/LocaleContext'
import type { MessageKey } from '@/i18n/de'
import { formatDate, formatDateTime } from '@/lib/utils'
import type { Match, MatchEvent } from '@/services/types'

export const calledOffKey = (reason: Match['calledOff']): MessageKey =>
  reason === 'abandoned' ? 'matchAbandoned' : reason === 'cancelled' ? 'matchCancelled' : 'livePostponed'

export const eventTypeKey: Record<MatchEvent['type'], MessageKey> = {
  goal: 'eventGoal',
  yellow: 'eventYellow',
  red: 'eventRed',
  substitution: 'eventSubstitution',
  other: 'eventOther',
}

/** Kick-off date and time, or an honest note while the league has not fixed it. */
export function kickoffLabel(match: Pick<Match, 'utcDate' | 'timeTbd'>, t: (key: MessageKey, vars?: Record<string, string>) => string): string {
  return match.timeTbd ? t('kickoffTbdAround', { date: formatDate(match.utcDate) }) : formatDateTime(match.utcDate)
}

/** Player of an event, with own goals and penalties marked. */
export function EventPlayer({ event }: { event: MatchEvent }) {
  const { t } = useLocale()
  const name = event.playerName || t(eventTypeKey[event.type])
  const suffix = event.goalKind === 'own' ? t('ownGoalShort') : event.goalKind === 'penalty' ? t('penaltyShort') : null
  return <>{suffix ? `${name} (${suffix})` : name}</>
}
