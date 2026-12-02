import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applyTheme } from './theme/theme'
import './index.css'
import App from './App.tsx'
// Catches Chrome's install prompt early, for the Welcome screen's "Play like an app" chip.
import './components/InstallHint/installApp'
import { reloadOnce } from './components/LoadError/reloadOnce'
import { hideLaunchScreen } from './launchScreen'

applyTheme()

// A piece of the app didn't download (slow internet, or a new version just
// went live): reload once, quietly. If that already happened, the error goes
// on to the "We got dizzy" screen (components/LoadError).
window.addEventListener('vite:preloadError', (event) => {
  if (reloadOnce()) event.preventDefault()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// The app has drawn its first screen: fill the launch bar and fade it out.
requestAnimationFrame(() => requestAnimationFrame(hideLaunchScreen))
