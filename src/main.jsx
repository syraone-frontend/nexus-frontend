import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './i18n'
import App from './App.jsx'
import { getStoredTheme, applyTheme } from './hooks/useTheme'

// FOUC-proof boot: apply the persisted theme class BEFORE React renders
applyTheme(getStoredTheme())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
