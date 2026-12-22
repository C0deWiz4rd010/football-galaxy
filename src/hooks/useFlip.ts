import { useLayoutEffect, useRef, type RefObject } from 'react'

/**
 * Lets rows glide to their new place when `order` changes. Rows are the
 * elements with `data-flip="<id>"` inside `container`. Without motion for
 * people who prefer that.
 */
export function useFlip(container: RefObject<HTMLElement | null>, order: string): void {
  const places = useRef(new Map<string, number>())
  useLayoutEffect(() => {
    const before = places.current
    const after = new Map<string, number>()
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    for (const row of container.current?.querySelectorAll<HTMLElement>('[data-flip]') ?? []) {
      const id = row.dataset.flip!
      // offsetTop ignores running transforms, unlike getBoundingClientRect.
      const top = row.offsetTop - (row.parentElement?.offsetTop ?? 0)
      const moved = (before.get(id) ?? top) - top
      after.set(id, top)
      if (moved && !still) row.animate?.([{ transform: `translateY(${moved}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(0.2, 0, 0, 1)' })
    }
    places.current = after
  }, [container, order])
}
