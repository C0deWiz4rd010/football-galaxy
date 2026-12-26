import { useEffect, useRef, type RefObject } from 'react'

import type { FollowedMatch } from '@/contexts/FavoritesContext'

const lostFocus = () => document.activeElement === document.body

/**
 * Keeps keyboard and screen reader users in the page when the control they used
 * disappears: a star that moves its row keeps the focus in the new place,
 * everything else continues at the heading, which also reads out the new day.
 */
export function useKeepFocus(address: string, followedMatches: FollowedMatch[]): RefObject<HTMLHeadingElement> {
  const heading = useRef<HTMLHeadingElement>(null)

  const lastAddress = useRef(address)
  useEffect(() => {
    if (lastAddress.current === address) return
    lastAddress.current = address
    if (lostFocus()) heading.current?.focus({ preventScroll: true })
  }, [address])

  const lastFollowed = useRef(followedMatches)
  useEffect(() => {
    const before = lastFollowed.current
    lastFollowed.current = followedMatches
    const toggled =
      followedMatches.find((match) => !before.some((other) => other.id === match.id)) ??
      before.find((match) => !followedMatches.some((other) => other.id === match.id))
    if (!toggled || !lostFocus()) return
    const row = [...document.querySelectorAll<HTMLElement>('[data-match]')].find((element) => element.dataset.match === toggled.id)
    row?.querySelector<HTMLElement>('[aria-pressed]')?.focus({ preventScroll: true })
    // The row is gone or sits in a folded league.
    if (lostFocus()) heading.current?.focus({ preventScroll: true })
  }, [followedMatches])

  return heading
}
