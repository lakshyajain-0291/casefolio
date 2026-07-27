import { createRoot } from 'react-dom/client'
import { TEMPLATE_CONFIG } from '../shared/config/env'
import './index.css'

const edition = TEMPLATE_CONFIG.EDITION

// Start the edition's fonts downloading in parallel with its chunk.
for (const href of edition.fonts) {
  const link = document.createElement('link')
  Object.assign(link, { rel: 'preload', as: 'font', type: 'font/woff2', href, crossOrigin: 'anonymous' })
  document.head.appendChild(link)
}

// Earlier versions registered a service worker. Remove it from browsers that
// still have it (public/portfolio-service-worker.js now unregisters itself too).
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.getRegistrations()
    .then((registrations) => registrations.forEach((r) => r.unregister()))
    .catch(() => undefined);
}

// Development only: say so while the content is still the demo persona.
if (import.meta.env.DEV) void import('./exampleBanner').then((m) => m.showExampleBanner())

edition.load().then(({ default: App }) => {
  createRoot(document.getElementById('root')!).render(<App />)
})
