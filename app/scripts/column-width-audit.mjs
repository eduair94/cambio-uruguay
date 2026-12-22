#!/usr/bin/env node
// Column-width audit: does each page use the reading column the layout gives it?
//
// Reported 2026-12-01 on /tarjetas-de-debito-uruguay/oca-blue: next to the desktop ad rail the
// reading column is ~932px, but ~50 pages wrap their content in a centred `<VCol md="10" lg="8|9">`
// sized for a full-width container, so the page used 66–75 % of the column (621–700px) and left a
// strip of nothing beside the ad. Vuetify also caps `.v-container` by VIEWPORT (1000px from 1145,
// 1400px from 1545), not by the column it sits in, so between 1145 and 1544 a page without the rail
// was 1000px inside a 1256px frame and its edges did not meet the layout's own blocks.
//
// For every template (one URL per sitemap family) and viewport it measures the reading column
// (`.container_custom` content box minus the rail) and the block that holds the page's <h1>, and
// reports every page whose title block uses less than RATIO of the column. Until 2026-12-21 a block
// wider than 860px passed even when the column was 1224, which is how 125 pages with a `max-width`
// of their own went unreported; READ=860 brings that exemption back.
//
// Runs on a Chrome reached over CDP (the OMEN 15 tunnel by default), in a window of its own that it
// closes; never drives another tab. FIX=1 injects the layout rules from layouts/default.vue
// («Reading column») before measuring, to compare before/after on production.
//
//   MSYS_NO_PATHCONV=1 PAGES=/tarjetas-de-debito-uruguay/oca-blue node scripts/column-width-audit.mjs
//   FIX=1 node scripts/column-width-audit.mjs          # one URL per family, with the fix
//   VIEWPORTS=1366,1600,1920 RATIO=0.95 ...
const CDP = process.env.CDP || 'http://127.0.0.1:19222'
const BASE = process.env.BASE || 'https://cambio-uruguay.com'
const VIEWPORTS = (process.env.VIEWPORTS || '1366,1920').split(',').map(Number)
const RATIO = Number(process.env.RATIO || 0.95)
const READ = Number(process.env.READ || Infinity)

// Mirrors the «Reading column» block of layouts/default.vue — keep both in step.
const FIX_CSS = `
@layer vuetify-overrides.cu-frame {
  .container_custom > .v-container,
  .container_custom > :not(.v-container) > .v-container {
    max-width: none;
  }
  .container_custom
    > .v-container
    > .v-row:is(.justify--center, .justify-center):not(.cu-form-column)
    > .v-col:only-child,
  .container_custom
    > :not(.v-container)
    > .v-container
    > .v-row:is(.justify--center, .justify-center):not(.cu-form-column)
    > .v-col:only-child {
    flex: 0 0 100%;
    max-width: 100%;
  }
  .container_custom
    > .v-container
    > .v-row:is(.justify--center, .justify-center):not(.cu-form-column)
    > .v-col:only-child
    :where(p, blockquote, ul:not([class]), ol:not([class])),
  .container_custom
    > :not(.v-container)
    > .v-container
    > .v-row:is(.justify--center, .justify-center):not(.cu-form-column)
    > .v-col:only-child
    :where(p, blockquote, ul:not([class]), ol:not([class])) {
    max-width: 72ch;
  }
}
@layer vuetify-overrides.cu-reset {
  .container_custom
    > .v-container
    > .v-row:is(.justify--center, .justify-center):not(.cu-form-column)
    > .v-col:only-child
    :where(p.text-center, .text-center p),
  .container_custom
    > :not(.v-container)
    > .v-container
    > .v-row:is(.justify--center, .justify-center):not(.cu-form-column)
    > .v-col:only-child
    :where(p.text-center, .text-center p) {
    margin-inline: auto;
  }
}`

const PROBE = `(() => {
  const cc = document.querySelector('.container_custom')
  const h1 = document.querySelector('main h1, #main h1')
  if (!cc || !h1) return null
  const pad = parseFloat(getComputedStyle(cc).paddingLeft) + 16
  const box = cc.getBoundingClientRect()
  const rail = cc.querySelector(':scope > .cu-ad-rail')
  const railOn = !!(rail && rail.getBoundingClientRect().width)
  const right = railOn ? rail.getBoundingClientRect().left - 24 - 16 : box.right - pad
  const column = right - (box.left + pad)
  // The page's own top-level column: the <h1>'s ancestor that sits right under the page
  // <VContainer>, or under a row that does. A title kept short on purpose inside a full-width page
  // is not a narrow page.
  let el = h1
  while (el.parentElement && !el.parentElement.matches('.v-container')) {
    const p = el.parentElement
    if (p.matches('.v-row') && p.parentElement && p.parentElement.matches('.v-container')) break
    el = p
  }
  const block = el.getBoundingClientRect().width
  return { column: Math.round(column), block: Math.round(block), rail: railOn }
})()`

async function connect(url) {
  const ws = new WebSocket(url)
  await new Promise((resolve, reject) => {
    ws.onopen = resolve
    ws.onerror = reject
  })
  let n = 0
  const pending = new Map()
  const listeners = new Set()
  ws.onmessage = e => {
    const m = JSON.parse(e.data)
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m)
      pending.delete(m.id)
    } else if (m.method) for (const l of listeners) l(m)
  }
  ws.onclose = () => {
    for (const [, resolve] of pending) resolve({ error: { message: 'socket closed' } })
    pending.clear()
  }
  const send = (method, params = {}) =>
    new Promise(resolve => {
      const id = ++n
      const timer = setTimeout(() => {
        pending.delete(id)
        resolve({ error: { message: `timeout ${method}` } })
      }, 90000)
      pending.set(id, m => {
        clearTimeout(timer)
        resolve(m)
      })
      ws.send(JSON.stringify({ id, method, params }))
    })
  return { ws, send, listeners }
}

const routes = process.env.PAGES
  ? process.env.PAGES.split(',').map(r => r.trim())
  : await (async () => {
      const xml = await (await fetch(`${BASE}/__sitemap__/es-ES.xml`)).text()
      const all = [
        ...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname)),
      ]
      const seen = new Set()
      return all.filter(route => {
        const segs = route.split('/').filter(Boolean)
        const family = segs.length <= 1 ? route : `${segs[0]}/${segs.length}`
        if (seen.has(family)) return false
        seen.add(family)
        return true
      })
    })()

const version = await (await fetch(`${CDP}/json/version`)).json()
const browser = await connect(version.webSocketDebuggerUrl)
const created = await browser.send('Target.createTarget', { url: 'about:blank', newWindow: true })
browser.ws.close()
const targetId = created.result.targetId
const target = (await (await fetch(`${CDP}/json/list`)).json()).find(t => t.id === targetId)
const page = await connect(target.webSocketDebuggerUrl)
const close = () => fetch(`${CDP}/json/close/${targetId}`).catch(() => {})
process.on('SIGINT', async () => {
  await close()
  process.exit(130)
})

await page.send('Page.enable')
await page.send('Emulation.setFocusEmulationEnabled', { enabled: true })
if (process.env.FIX) {
  await page.send('Page.addScriptToEvaluateOnNewDocument', {
    source: `document.addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(FIX_CSS)}; document.head.appendChild(s) })`,
  })
}

const navigate = async url => {
  const loaded = new Promise(resolve => {
    const l = m => {
      if (m.method === 'Page.loadEventFired') {
        page.listeners.delete(l)
        resolve()
      }
    }
    page.listeners.add(l)
  })
  await page.send('Page.navigate', { url })
  await Promise.race([loaded, new Promise(r => setTimeout(r, 30000))])
  await new Promise(r => setTimeout(r, 2500))
}

console.log(
  `${BASE} · ${routes.length} routes · ${VIEWPORTS.join('/')} px · fix=${process.env.FIX ? 'on' : 'off'} · flag < ${RATIO} of the column\n`
)
const narrow = []
try {
  for (const width of VIEWPORTS) {
    await page.send('Emulation.setDeviceMetricsOverride', {
      width,
      height: 1000,
      deviceScaleFactor: 1,
      mobile: false,
    })
    for (const route of routes) {
      await navigate(BASE + route)
      const r = (await page.send('Runtime.evaluate', { expression: PROBE, returnByValue: true }))
        .result?.result?.value
      if (!r) continue
      if (r.block < r.column * RATIO && r.block < READ) {
        narrow.push({ width, route, ...r })
        console.log(
          `NARROW ${width} ${route} block ${r.block}/${r.column}${r.rail ? ' (rail)' : ''}`
        )
      }
    }
  }
} finally {
  await close()
}
console.log(`\n${narrow.length} narrow page-views`)
process.exit(0)
