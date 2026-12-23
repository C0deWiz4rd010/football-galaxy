import { useSyncExternalStore } from 'react'

import { onlineManager } from '@tanstack/react-query'

/** The same signal that pauses and resumes the queries. */
export function useIsOnline(): boolean {
  return useSyncExternalStore(
    (onChange) => onlineManager.subscribe(onChange),
    () => onlineManager.isOnline(),
    () => true,
  )
}
