import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { checkWidthAxis } from './lib/fontCheck'

declare global {
  interface Window {
    /** Set once React has taken over #root; the inline script in index.html checks it. */
    __mmMounted?: boolean
  }
}

checkWidthAxis()

// The build prerenders each page's text into #root for crawlers; render() replaces it.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
window.__mmMounted = true
