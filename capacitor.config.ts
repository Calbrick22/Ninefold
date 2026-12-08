import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  // The store identity. Can be changed until the first upload to Google Play, never after.
  appId: 'app.ninefold.mandala',
  appName: 'Ninefold',
  webDir: 'dist',
  server: {
    // The app's own web address inside Android. Sign-in is only accepted from approved
    // addresses, and this one (an unregistrable name) can't be used by any real website.
    // Changing it later would leave existing installs' data under the old address.
    hostname: 'app.ninefold.mandala',
    androidScheme: 'https',
  },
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
