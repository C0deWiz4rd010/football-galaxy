import { type RefObject, useEffect, useRef } from 'react'

const MIN_DISTANCE = 60
const MAX_DURATION_MS = 700
/** Swipes from the screen edge belong to the browser's back gesture. */
const EDGE = 24
/** Movement below this has no direction yet. */
const SLOP = 10

const scrollsSideways = (element: Element) =>
  element.scrollWidth > element.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(element).overflowX)

function isReserved(target: EventTarget | null, container: Element) {
  if (!(target instanceof Element)) return true
  if (target.closest('input, textarea, select, [contenteditable], [role="slider"]')) return true
  for (let node: Element | null = target; node && node !== container; node = node.parentElement) {
    if (scrollsSideways(node)) return true
  }
  return false
}

/** A lifted finger can still produce a click; it must not open the link under it. */
function swallowNextClick() {
  const swallow = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
  }
  window.addEventListener('click', swallow, { capture: true, once: true })
  window.setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 350)
}

/**
 * Calls `onSwipe` after a clearly horizontal one-finger swipe inside `target`:
 * 1 for left (next), -1 for right (previous). Listeners are passive, so
 * scrolling never waits for them.
 */
export function useSwipe(target: RefObject<HTMLElement | null>, onSwipe: (step: 1 | -1) => void): void {
  const handler = useRef(onSwipe)
  useEffect(() => {
    handler.current = onSwipe
  }, [onSwipe])

  useEffect(() => {
    const element = target.current
    if (!element) return
    let start: { x: number; y: number; time: number } | null = null
    const cancel = () => {
      start = null
    }

    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0]
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.01
      if (!touch || event.touches.length > 1 || zoomed) return cancel()
      if (touch.clientX < EDGE || touch.clientX > window.innerWidth - EDGE || isReserved(event.target, element)) return cancel()
      start = { x: touch.clientX, y: touch.clientY, time: event.timeStamp }
    }
    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0]
      if (!start || !touch) return
      const dx = Math.abs(touch.clientX - start.x)
      const dy = Math.abs(touch.clientY - start.y)
      if (dy > SLOP && dy > dx) cancel()
    }
    const onEnd = (event: TouchEvent) => {
      const touch = event.changedTouches[0]
      if (!start || !touch) return
      const dx = touch.clientX - start.x
      const dy = Math.abs(touch.clientY - start.y)
      const quick = event.timeStamp - start.time <= MAX_DURATION_MS
      cancel()
      if (!quick || Math.abs(dx) < MIN_DISTANCE || Math.abs(dx) < 2 * dy) return
      if (window.getSelection()?.isCollapsed === false) return
      swallowNextClick()
      handler.current(dx < 0 ? 1 : -1)
    }

    const passive = { passive: true } as const
    element.addEventListener('touchstart', onStart, passive)
    element.addEventListener('touchmove', onMove, passive)
    element.addEventListener('touchend', onEnd, passive)
    element.addEventListener('touchcancel', cancel, passive)
    return () => {
      element.removeEventListener('touchstart', onStart)
      element.removeEventListener('touchmove', onMove)
      element.removeEventListener('touchend', onEnd)
      element.removeEventListener('touchcancel', cancel)
    }
  }, [target])
}
