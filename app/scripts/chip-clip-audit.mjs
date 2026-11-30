// Sweep every route for CHIPS (and chip-like labels: badges, pills, tags) whose text is cut off.
//
// Why this exists: a chip is a short label, and Vuetify's `.v-chip` carries `overflow: hidden` and
// `white-space: nowrap`. Put one in a flex row next to a title (`d-flex justify-space-between`) and
// it is a flex item like any other, with the default `flex-shrink: 1`: when the title is long the
// chip gives up width and its label is clipped mid-word. Reported by the owner on 2026-11-30 on
// /llevar-dolares-o-reales-a-brasil («Más barat|»). No unit test can see it: it only exists once the
// browser has laid the row out at a given width. The rule that prevents it lives in
// `assets/css/legacy-vuetify.css` ("A chip never gives up its label").
//
// What it measures: for every chip-like element that clips (`overflow` hidden or clip), the
// rendered width of its text against the element's content box. Text wider than the box by more
// than a pixel is a finding, unless the element asks for an ellipsis on purpose
// (`text-overflow: ellipsis` on the element or its label).
//
// Findings:
//   CLIPPED — the label is cut off. Always a defect.
//
// Usage:
//   node scripts/chip-clip-audit.mjs                        # live site, one URL per template, phone
//   CDP=http://127.0.0.1:19222 node scripts/chip-clip-audit.mjs   # drive a running Chrome
//   BASE=http://localhost:3311 node scripts/chip-clip-audit.mjs
//   PAGES=/,/llevar-dolares-o-reales-a-brasil node scripts/chip-clip-audit.mjs
//   VIEWPORTS=both node scripts/chip-clip-audit.mjs         # mobile (default) | desktop | both
//   FIX=1 node scripts/chip-clip-audit.mjs                  # re-measure with the shipped rule injected
//   ALL=1 node scripts/chip-clip-audit.mjs                  # every sitemap URL
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const BASE = process.env.BASE || 'https://cambio-uruguay.com'
const CONCURRENCY = Math.max(1, Number(process.env.CONCURRENCY || 4))
const VIEWPORTS = {
  desktop: { width: 1280, height: 900 },
  mobile: { width: 390, height: 844 },
}

// Mirrors assets/css/legacy-vuetify.css — update both together.
const FIX_CSS = `
:where(.v-chip, .v-badge__badge) {
  flex-shrink: 0;
}
:where(.v-chip) {
  height: auto;
  min-height: var(--v-chip-height);
  white-space: normal;
}
:where(.v-chip--density-comfortable) {
  min-height: calc(var(--v-chip-height) - 4px);
}
:where(.v-chip--density-compact) {
  min-height: calc(var(--v-chip-height) - 8px);
}
`

function probe() {
  const SELECTOR = [
    '.v-chip',
    '.v-badge__badge',
    '[class*="chip"]:not(.v-chip-group):not(.v-chip__content):not(.v-chip__prepend):not(.v-chip__append)',
    '[class*="badge"]',
    '[class*="pill"]',
    '[class*="tag"]:not(textarea):not(input)',
  ].join(',')
  const findings = []
  const seen = new Set()
  for (const el of document.querySelectorAll(SELECTOR)) {
    if (seen.has(el)) continue
    seen.add(el)
    if (!el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true })) continue
    const style = getComputedStyle(el)
    if (!/hidden|clip/.test(style.overflowX) && !/hidden|clip/.test(style.overflow)) continue
    const text = (el.textContent || '').trim()
    if (!text || text.length > 60) continue
    if (style.textOverflow === 'ellipsis') continue
    const label = el.querySelector('.v-chip__content')
    if (label && getComputedStyle(label).textOverflow === 'ellipsis') continue
    const box = el.getBoundingClientRect()
    if (box.width < 8 || box.height < 8 || box.height > 80) continue
    // The text's own extent, measured over its text nodes.
    const range = document.createRange()
    let right = -Infinity
    let left = Infinity
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (!node.textContent.trim()) continue
      range.selectNodeContents(node)
      for (const r of range.getClientRects()) {
        if (r.width === 0) continue
        left = Math.min(left, r.left)
        right = Math.max(right, r.right)
      }
    }
    if (!Number.isFinite(right)) continue
    const padR = parseFloat(style.paddingRight) || 0
    const padL = parseFloat(style.paddingLeft) || 0
    const over = Math.max(
      right - (box.right - Math.min(padR, 4)),
      box.left + Math.min(padL, 4) - left
    )
    if (over <= 1) continue
    const cls = (typeof el.className === 'string' ? el.className : '')
      .split(/\s+/)
      .filter(
        c => c && !/^(?:v-chip--|v-theme|text-|bg-|ma?[trblxy]?-|pa?[trblxy]?-|d-|v-size)/.test(c)
      )
      .slice(0, 3)
      .join('.')
    findings.push({
      kind: 'CLIPPED',
      cls: cls || el.tagName.toLowerCase(),
      text,
      over: Math.round(over),
    })
  }
  return findings
}

const routes = process.env.PAGES
  ? process.env.PAGES.split(',').map(r => r.trim())
  : await (async () => {
      const xml = await (await fetch(`${BASE}/__sitemap__/es-ES.xml`)).text()
      const all = [
        ...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname)),
      ]
      if (process.env.ALL) return all
      const seen = new Set()
      return all.filter(route => {
        const segs = route.split('/').filter(Boolean)
        const family = segs.length <= 1 ? route : `${segs[0]}/${segs.length}`
        if (seen.has(family)) return false
        seen.add(family)
        return true
      })
    })()

const wanted = process.env.VIEWPORTS || 'mobile'
const viewports = Object.entries(VIEWPORTS).filter(([name]) => wanted === 'both' || wanted === name)
const css = process.env.FIX ? FIX_CSS : ''

console.log(
  `${BASE} · ${routes.length} routes · ${viewports.map(([n]) => n).join(', ')} · fix=${css ? 'on' : 'off'}\n`
)

const byIdiom = new Map()
const all = []
let failed = 0

const record = (route, name, findings) => {
  for (const f of findings) {
    all.push({ route, view: name, ...f })
    const key = `${f.cls} · ${name}`
    const entry = byIdiom.get(key) ?? { count: 0, routes: new Set(), sample: f }
    entry.count++
    entry.routes.add(route)
    byIdiom.set(key, entry)
  }
}

/**
 * A Chrome that other sessions also use (CDP=): one window of our own, closed at the end. Raw CDP
 * rather than Playwright's connectOverCDP, which aborts on the service worker the site registers.
 */
async function runOverCdp() {
  const base = process.env.CDP.replace(/\/$/, '')
  const connect = url =>
    new Promise((resolve, reject) => {
      const ws = new WebSocket(url)
      let id = 0
      const pending = new Map()
      const listeners = new Set()
      ws.onmessage = e => {
        const m = JSON.parse(e.data)
        if (m.id && pending.has(m.id)) {
          pending.get(m.id)(m)
          pending.delete(m.id)
        } else if (m.method) for (const l of listeners) l(m)
      }
      ws.onerror = reject
      // A socket that drops mid-sweep (a busy shared Chrome, the tunnel restarting) fails every
      // pending call; without this the process exited on an unsettled await, with no report.
      ws.onclose = () => {
        for (const settle of pending.values()) settle({ error: { message: 'CDP socket closed' } })
        pending.clear()
      }
      ws.onopen = () =>
        resolve({
          ws,
          listeners,
          send: (method, params = {}) =>
            new Promise(r => {
              if (ws.readyState !== WebSocket.OPEN) {
                r({ error: { message: 'CDP socket closed' } })
                return
              }
              const n = ++id
              const timer = setTimeout(() => {
                pending.delete(n)
                r({ error: { message: `${method} timed out` } })
              }, 90_000)
              pending.set(n, m => {
                clearTimeout(timer)
                r(m)
              })
              ws.send(JSON.stringify({ id: n, method, params }))
            }),
        })
    })
  const version = await (await fetch(`${base}/json/version`)).json()
  const root = await connect(version.webSocketDebuggerUrl)
  const created = await root.send('Target.createTarget', { url: 'about:blank', newWindow: true })
  root.ws.close()
  const targetId = created.result.targetId
  const target = (await (await fetch(`${base}/json/list`)).json()).find(t => t.id === targetId)
  const page = await connect(target.webSocketDebuggerUrl)
  const sleep = ms => new Promise(r => setTimeout(r, ms))
  try {
    await page.send('Page.enable')
    await page.send('Emulation.setFocusEmulationEnabled', { enabled: true })
    for (const [name, viewport] of viewports) {
      await page.send('Emulation.setDeviceMetricsOverride', {
        ...viewport,
        deviceScaleFactor: 1,
        mobile: name === 'mobile',
      })
      for (const route of routes) {
        try {
          const loaded = new Promise(r => {
            const l = m => {
              if (m.method === 'Page.loadEventFired') {
                page.listeners.delete(l)
                r()
              }
            }
            page.listeners.add(l)
          })
          await page.send('Page.navigate', { url: BASE + route })
          await Promise.race([loaded, sleep(60000)])
          await sleep(1500)
          if (css) {
            await page.send('Runtime.evaluate', {
              expression: `(() => { const s = document.createElement('style'); s.textContent = ${JSON.stringify(css)}; document.head.append(s) })()`,
            })
          }
          const r = await page.send('Runtime.evaluate', {
            expression: `(${probe.toString()})()`,
            returnByValue: true,
          })
          if (r.error) throw new Error(r.error.message)
          if (r.result?.exceptionDetails) throw new Error('probe failed')
          record(route, name, r.result?.result?.value ?? [])
        } catch (error) {
          failed++
          console.log(`  ! ${route}: ${String(error.message).slice(0, 120)}`)
        }
      }
    }
  } finally {
    try {
      page.ws.close()
    } catch {}
    await fetch(`${base}/json/close/${targetId}`).catch(() => {})
  }
}

async function runLocally() {
  const browser = await chromium.launch()
  const context = await browser.newContext()
  try {
    for (const [name, viewport] of viewports) {
      const queue = [...routes]
      const worker = async () => {
        const page = await context.newPage()
        await page.setViewportSize(viewport)
        while (queue.length) {
          const route = queue.shift()
          try {
            await page.goto(BASE + route, { waitUntil: 'load', timeout: 60000 })
            await page.waitForTimeout(1500)
            if (css) await page.addStyleTag({ content: css })
            record(route, name, await page.evaluate(probe))
          } catch (error) {
            failed++
            console.log(`  ! ${route}: ${String(error.message).split('\n')[0].slice(0, 120)}`)
          }
        }
        await page.close()
      }
      await Promise.all(Array.from({ length: CONCURRENCY }, worker))
    }
  } finally {
    await browser.close()
  }
}

if (process.env.CDP) await runOverCdp()
else await runLocally()

for (const [key, v] of [...byIdiom].sort((a, b) => b[1].count - a[1].count)) {
  console.log(
    `CLIPPED ${key} ×${v.count} «${v.sample.text}» +${v.sample.over}px  ${[...v.routes].slice(0, 4).join(' ')}`
  )
}
console.log(
  `\n${all.length} clipped labels on ${new Set(all.map(f => f.route)).size} routes · ${failed} failed loads`
)
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(all, null, 2))
process.exit(0)
