import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react'

import type { MessageKey } from '@/i18n/de'

/** `system` follows the device and is the default. */
export const themeModes: Array<{ id: 'system' | 'light' | 'dark'; labelKey: MessageKey; icon: LucideIcon }> = [
  { id: 'system', labelKey: 'systemMode', icon: Monitor },
  { id: 'light', labelKey: 'lightMode', icon: Sun },
  { id: 'dark', labelKey: 'darkMode', icon: Moon },
]
