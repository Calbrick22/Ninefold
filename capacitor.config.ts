import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  // The store identity. Can be changed until the first upload to Google Play, never after.
  appId: 'app.ninefold.mandala',
  appName: 'Ninefold',
  webDir: 'dist',
  android: {
    // Matches the app's dark background while the web view loads.
    backgroundColor: '#070816',
  },
  plugins: {
    // The page uses viewport-fit=cover and env(safe-area-inset-*) padding, so draw edge to edge.
    SystemBars: { insetsHandling: 'native', initialViewportFitValueHint: 'cover' },
    LocalNotifications: {
      smallIcon: 'ic_stat_ninefold',
      iconColor: '#2dd4bf',
    },
  },
}

export default config
