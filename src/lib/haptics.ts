import { isNative } from './native'

type HapticsModule = typeof import('@capacitor/haptics')
let native: Promise<HapticsModule> | undefined

/**
 * A light haptic tick. In the Android app this uses the phone's haptic engine (crisp taps
 * rather than buzzes); in browsers it falls back to navigator.vibrate where supported.
 * Patterns (arrays) are celebrations.
 */
export function haptic(pattern: number | number[] = 10) {
  if (isNative) {
    native ??= import('@capacitor/haptics')
    void native
      .then(({ Haptics, ImpactStyle, NotificationType }) =>
        Array.isArray(pattern)
          ? Haptics.notification({ type: NotificationType.Success })
          : Haptics.impact({ style: pattern >= 12 ? ImpactStyle.Medium : ImpactStyle.Light }),
      )
      .catch(() => {})
    return
  }
  try {
    navigator.vibrate?.(pattern)
  } catch {
    /* unsupported */
  }
}
