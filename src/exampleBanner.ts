import { PROFILE } from 'virtual:casefolio-profile'

/**
 * A strip at the top of the page in development while content/portfolio.json
 * still holds the demo persona. Plain DOM, so no edition has to know about it;
 * it never ships (main.tsx imports it only in development).
 */
export function showExampleBanner(): void {
  let hidden = false
  try {
    hidden = sessionStorage.getItem('casefolio-banner') === 'hidden'
  } catch {
    /* storage blocked: show it */
  }
  if (!PROFILE.isExample || hidden) return
  const bar = document.createElement('div')
  bar.setAttribute('role', 'note')
  bar.style.cssText =
    'position:sticky;top:0;z-index:2147483647;display:flex;gap:12px;align-items:center;justify-content:center;flex-wrap:wrap;' +
    'padding:8px 16px;font:14px/1.4 system-ui,sans-serif;background:#fff4c2;color:#1c1a12;border-bottom:1px solid #d9c46a'
  const text = document.createElement('span')
  text.innerHTML =
    'You are seeing <strong>example content</strong>. Edit <code>content/portfolio.json</code> to make it yours; ' +
    '<code>docs/CUSTOMIZE.md</code> covers the rest. (Shown only in development.)'
  const close = document.createElement('button')
  close.type = 'button'
  close.textContent = 'Hide'
  close.style.cssText = 'font:inherit;padding:2px 10px;border:1px solid #1c1a12;background:transparent;color:inherit;border-radius:4px;cursor:pointer'
  close.onclick = () => {
    try {
      sessionStorage.setItem('casefolio-banner', 'hidden')
    } catch {
      /* private mode: hiding for this page view is enough */
    }
    bar.remove()
  }
  bar.append(text, close)
  document.body.prepend(bar)
}
