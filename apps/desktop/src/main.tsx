import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@epe/client/styles.css'
import { initTheme } from '@epe/client/theme'
import { App } from './App'

initTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
