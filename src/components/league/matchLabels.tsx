/* eslint-disable react-refresh/only-export-components -- one small vocabulary shared by every match view */
import { useLocale } from '@/contexts/LocaleContext'
import type { MessageKey } from '@/i18n/de'
import { countdown } from '@/lib/today'
import { formatDate, formatDateTime } from '@/lib/utils'
import type { CupStage, Match, MatchEvent } from '@/services/types'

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

type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string

const stageKey: Record<CupStage, MessageKey> = {
  'league-phase': 'leaguePhase',
  'knockout-round-playoffs': 'cupPlayoffs',
  'round-of-16': 'wcStageRoundOf16',
  quarterfinals: 'wcStageQuarterFinal',
  semifinals: 'wcStageSemiFinal',
  final: 'wcStageFinal',
}

export const stageLabel = (stage: CupStage, t: Translate): string => t(stageKey[stage])

/** "Matchday 15" or "Round of 16, second leg"; empty when the feed names no round. */
export function roundLabel(match: Pick<Match, 'matchday' | 'cup'>, t: Translate): string {
  if (!match.cup) return match.matchday > 0 ? `${t('matchday')} ${match.matchday}` : ''
  const { stage, leg } = match.cup
  return [stage && stageLabel(stage, t), leg && t(leg === 1 ? 'firstLeg' : 'secondLeg')].filter(Boolean).join(', ')
}

/** Minute of a running match, "HT" in the app's language. */
export const liveClock = (match: Pick<Match, 'minute'>, t: Translate): string => (match.minute === 'HT' ? t('halftimeShort') : match.minute || t('liveShort'))

/** "Kick-off in 2 h 5 min"; undefined once the time has come. */
export function countdownLabel(utcDate: string, now: number, t: Translate): string | undefined {
  const left = countdown(utcDate, now)
  if (!left) return undefined
  if (left.days) return t('countdownDays', { days: left.days, hours: left.hours })
  return left.hours ? t('countdownHours', { hours: left.hours, minutes: left.minutes }) : t('countdownMinutes', { minutes: left.minutes })
}

/** Player of an event, with own goals and penalties marked. */
export function EventPlayer({ event }: { event: MatchEvent }) {
  const { t } = useLocale()
  const name = event.playerName || t(eventTypeKey[event.type])
  const suffix = event.goalKind === 'own' ? t('ownGoalShort') : event.goalKind === 'penalty' ? t('penaltyShort') : null
  return <>{suffix ? `${name} (${suffix})` : name}</>
}
