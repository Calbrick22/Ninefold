// First, so it records anything that goes wrong while the rest loads.
import './lib/diagnostics'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import { installNativeHandlers, onDeepLink, onNotificationTap } from './lib/native'

installNativeHandlers()
onNotificationTap((route) => (location.hash = `#${route}`))
onDeepLink((route) => (location.hash = `#${route}`))

// Ask the browser to keep IndexedDB data even under storage pressure.
navigator.storage?.persist?.().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
