import type { MessageKey } from '@/i18n/de'
import type { Player } from '@/services/types'

export type FormLabel = 'Top Form' | 'In Form' | 'Steady' | 'Cold'
export type Trait =
  | 'Clinical Finisher'
  | 'Goal Threat'
  | 'Chance Creator'
  | 'Provider'
  | 'Workhorse'
  | 'Rising Star'
  | 'Composed Defender'
  | 'Reliable Keeper'

/** Visible labels; the values above are stable ids (also used for styling). */
export const formLabelKey: Record<FormLabel, MessageKey> = {
  'Top Form': 'formTop',
  'In Form': 'formIn',
  Steady: 'formSteady',
  Cold: 'formCold',
}

export const traitKey: Record<Trait, MessageKey> = {
  'Clinical Finisher': 'traitClinical',
  'Goal Threat': 'traitGoalThreat',
  'Chance Creator': 'traitCreator',
  Provider: 'traitProvider',
  Workhorse: 'traitWorkhorse',
  'Rising Star': 'traitRisingStar',
  'Composed Defender': 'traitComposedDefender',
  'Reliable Keeper': 'traitReliableKeeper',
}

/** Up to three short descriptions from the season totals. */
export function playerTraits(player: Player): Trait[] {
  const traits: Trait[] = []
  const { goals, assists, appearances, starts, yellowCards, redCards } = player.stats
  const apps = Math.max(1, appearances)

  if (goals / apps >= 0.6) traits.push('Clinical Finisher')
  else if (goals >= 8) traits.push('Goal Threat')

  if (assists / apps >= 0.4) traits.push('Chance Creator')
  else if (assists >= 6) traits.push('Provider')

  if (appearances >= 5 && starts / apps >= 0.9) traits.push('Workhorse')
  if (player.age !== undefined && player.age <= 21 && goals + assists >= 6) traits.push('Rising Star')
  if (player.position === 'DF' && appearances >= 5 && yellowCards + redCards * 2 <= 3) traits.push('Composed Defender')
  if (player.position === 'GK' && appearances >= 10) traits.push('Reliable Keeper')

  return traits.slice(0, 3)
}
