import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts/latin'   // self-hosted fonts (no runtime Google Fonts dependency)
import './index.css'
import './i18n'
import App from './App.jsx'
import { getStoredTheme, applyTheme } from './hooks/useTheme'

// Lazy-loaded route chunks (JS/CSS) can fail to fetch on a transient network
// blip, or when a new deploy swaps the hashed assets a stale tab still points
// at. Vite emits `vite:preloadError` for exactly this case. Recover by
// reloading ONCE — a full reload rebuilds the module graph (a React re-render
// can't, because the browser memoizes the rejected import()). The timestamp
// guard means a genuinely missing chunk surfaces to the ErrorBoundary instead
// of looping forever.
window.addEventListener('vite:preloadError', (event) => {
  const KEY = 'preload-error-reload-at'
  const last = Number(sessionStorage.getItem(KEY) || 0)
  if (Date.now() - last < 10_000) return // already reloaded recently — give up, let the boundary show
  sessionStorage.setItem(KEY, String(Date.now()))
  event.preventDefault()
  window.location.reload()
})

// FOUC-proof boot: apply the persisted theme class BEFORE React renders
applyTheme(getStoredTheme())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
