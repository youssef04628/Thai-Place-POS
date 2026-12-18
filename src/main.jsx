import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import BackupWarning from '@/components/BackupWarning.jsx'
import ErrorBoundary from '@/components/ErrorBoundary.jsx'
import { restoreSettings, reportError } from '@/lib/settingsStore'
import '@/index.css'
import './theme-light.css'
import './autoBackup'
import '@/lib/tapCheck' // F9 shows where taps land (for finding touch problems)

// The empty pop-up message area (from the original template) sits invisibly in the bottom-right corner on top of
// everything and was catching clicks meant for the Misc and Done buttons. Let clicks pass through it; the
// messages themselves (its children) can still be clicked. Done straight on the element, and again whenever
// the page changes, so no stylesheet can undo it.
{
  const fix = () => {
    document.querySelectorAll('div.fixed, ol.fixed').forEach((el) => {
      const c = el.classList
      if (c.contains('top-0') && c.contains('z-[100]') && el.style.pointerEvents !== 'none') {
        el.style.setProperty('pointer-events', 'none', 'important')
        for (const child of el.children) child.style.setProperty('pointer-events', 'auto', 'important')
      }
    })
  }
  new MutationObserver(fix).observe(document.documentElement, { childList: true, subtree: true })
  window.addEventListener('load', fix)
  setTimeout(fix, 0)
}

// Errors that happen outside of screens (timers, promises) go to the crash log too, so they can be found later.
window.addEventListener('error', (e) => reportError('window error: ' + e.message + ' (' + (e.filename || '') + ':' + (e.lineno || '') + ')'))
window.addEventListener('unhandledrejection', (e) => reportError('unhandled promise: ' + (e.reason && e.reason.stack ? e.reason.stack : e.reason)))

// Put the saved menu / prices back first (if the app started without them), then draw the screen.
restoreSettings().finally(() => {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <ErrorBoundary>
      <BackupWarning />
      <App />
    </ErrorBoundary>
  )
})
