// Sweep every route template for a sub-text that sits UNDER its title and is
// still pushed to the right edge.
//
// Why this exists: a card row is usually written side by side — title or label
// on the left, a price, a date or a note on the right (`justify-space-between`,
// `ml-auto`, `text-right`, the `cu-mobile-cards` tables). On a phone the row runs
// out of room and the second piece drops below the first. The alignment that
// made sense side by side does not follow: the note keeps hugging the right
// edge, one line under a title that starts on the left, and the pair stops
// reading as title + sub-text. Reported by the owner on 2026-11-30; no unit test
// can see it, because it only exists once the browser has wrapped the row
// (DESIGN.md → "The Stack Reads From The Left Rule").
//
// What it measures, per rendered text R (every line of it: a right-aligned text
// that wraps shows it on its short line, usually the last one):
//   1. there is a text line T right above it (gap ≤ 36px) that starts at least
//      40px further left and belongs to another element — or R sits below the
//      first line of a cell whose label is a `::before` (the `cu-mobile-cards`
//      tables), where the label is the title;
//   2. inside their closest common ancestor, T hugs the left edge, R hugs the
//      right edge, and nothing shares R's row to its left (so R is stacked under
//      T, not sitting beside a label);
//   3. the right position has a cause the author wrote: `text-align: right/end`,
//      a flex/grid push (`justify-content`, auto margin, `align-items/self: end`)
//      or a float. An indented block whose lines simply reach the right edge has
//      none of them and is not a finding.
// A real table cell (`display: table-cell`) is skipped — a right-aligned number
// column is a column — and so is a Vuetify data-table row in its mobile mode,
// which puts label and value side by side by construction. A value block that
// STARTS on its label's line and runs to a second one (an amount with its note)
// is beside the label, not under it. A painted box on the row (a slider track, a
// thumbnail) counts as something sharing it, and text hidden for screen readers
// counts as nothing. A column that starts beside the title (a figure and its
// caption, a stack of chips, a button centred on two lines) is beside it too.
//
// Findings:
//   STACKED  — a right-aligned sub-text under a left-aligned title.
//   ACTION   — same geometry, but R is a button or a chip. Usually deliberate
//              (a closing action on the right), listed apart so it can be read.
//
// Usage:
//   node scripts/stacked-align-audit.mjs                       # live site, one route per template
//   BASE=http://localhost:3311 node scripts/stacked-align-audit.mjs
//   PAGES=/,/pizarra node scripts/stacked-align-audit.mjs
//   VIEWPORTS=both node scripts/stacked-align-audit.mjs        # desktop | mobile (default) | both
//   ALL=1 node scripts/stacked-align-audit.mjs                 # every sitemap URL, not one per family
//   CONCURRENCY=1 node scripts/stacked-align-audit.mjs         # pages open at once (default 4)
//   CDP=http://127.0.0.1:9222 node scripts/stacked-align-audit.mjs   # drive a running Chrome
//   OUT=out.json node scripts/stacked-align-audit.mjs          # also write the findings as JSON
//   CSS=fix.css node scripts/stacked-align-audit.mjs           # inject a stylesheet first: try a fix on the live site
// Exits 1 when any STACKED finding remains, so it can gate a deploy check.
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const BASE = process.env.BASE || 'https://cambio-uruguay.com'
const CONCURRENCY = Math.max(1, Number(process.env.CONCURRENCY || 4))
const VIEWPORTS = {
  desktop: { width: 1366, height: 900 },
  mobile: { width: 390, height: 844 },
}

const probe = () => {
  const root =
    document.querySelector('.container_custom') || document.querySelector('main') || document.body
  const sx = window.scrollX
  const sy = window.scrollY
  const MAX_Y = 16000
  const px = v => Number.parseFloat(v) || 0

  const visible = el => {
    if (!el || !el.isConnected) return false
    if (el.checkVisibility)
      return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    const cs = getComputedStyle(el)
    return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0
  }
  // Text that exists for screen readers only: laid out, never painted.
  const srOnly = el => {
    for (let n = el, depth = 0; n && depth < 2; n = n.parentElement, depth++) {
      const cs = getComputedStyle(n)
      if (cs.position !== 'absolute' && cs.position !== 'fixed') continue
      if (/inset\(50%\)/.test(cs.clipPath) || /rect\((?:0px,? ?){3}0px\)/.test(cs.clip)) return true
      if (n.offsetWidth <= 1 && n.offsetHeight <= 1) return true
    }
    return false
  }
  const contentBox = el => {
    const r = el.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return {
      l: r.left + sx + px(cs.borderLeftWidth) + px(cs.paddingLeft),
      r: r.right + sx - px(cs.borderRightWidth) - px(cs.paddingRight),
      t: r.top + sy + px(cs.borderTopWidth) + px(cs.paddingTop),
    }
  }

  // 1. Everything a reader sees as "something on this row": each rendered line of
  //    each text node, plus the atomic boxes (icons, images, fields).
  const items = []
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue.replace(/\s+/g, ' ').trim()
    if (!text) continue
    const el = node.parentElement
    if (!el || /^(?:SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(el.tagName)) continue
    if (!visible(el) || srOnly(el)) continue
    range.selectNodeContents(node)
    // Every line of the node is an item; the first one carries them all, because
    // a right-aligned text that wraps shows it on its SHORT line, usually the last.
    const lines = []
    for (const r of range.getClientRects()) {
      if (r.width < 2 || r.height < 2) continue
      const t = r.top + sy
      if (t > MAX_Y) break
      lines.push({ l: r.left + sx, r: r.right + sx, t, b: r.bottom + sy, el, text: '' })
    }
    if (!lines.length) continue
    lines[0].text = text
    lines[0].lines = lines
    items.push(...lines)
  }
  const ATOMIC = 'img, svg, canvas, video, iframe, input, select, textarea, .v-icon, .v-avatar'
  for (const el of root.querySelectorAll(ATOMIC)) {
    if (!visible(el)) continue
    const r = el.getBoundingClientRect()
    if (r.width < 2 || r.height < 2 || r.top + sy > MAX_Y) continue
    items.push({
      l: r.left + sx,
      r: r.right + sx,
      t: r.top + sy,
      b: r.bottom + sy,
      el,
      text: '',
      atomic: true,
    })
  }
  // A painted box that is not a container of text lines — a slider track, a
  // thumbnail, a swatch — is on its row too.
  const painted = cs =>
    cs.backgroundImage !== 'none' ||
    !/rgba\(.*, 0\)$|^transparent$/.test(cs.backgroundColor) ||
    (px(cs.borderTopWidth) > 0 && px(cs.borderLeftWidth) > 0)
  const rootWidth = root.getBoundingClientRect().width
  for (const el of root.querySelectorAll('div, span, a, figure, picture, li')) {
    const r = el.getBoundingClientRect()
    if (r.width < 12 || r.height < 4 || r.width > 0.5 * rootWidth || r.height > 200) continue
    if (r.top + sy > MAX_Y || !visible(el) || !painted(getComputedStyle(el))) continue
    items.push({
      l: r.left + sx,
      r: r.right + sx,
      t: r.top + sy,
      b: r.bottom + sy,
      el,
      text: '',
      atomic: true,
      box: true,
    })
  }
  items.sort((a, b) => a.t - b.t)

  // Two boxes share a row when they overlap by a third of the shorter one: a
  // value centred beside a two-line label overlaps each of its lines by half.
  const sameRow = (a, b) => {
    const overlap = Math.min(a.b, b.b) - Math.max(a.t, b.t)
    return overlap >= 0.33 * Math.min(a.b - a.t, b.b - b.t)
  }
  const lca = (a, b) => {
    for (let n = a; n; n = n.parentElement) if (n.contains(b)) return n
    return root
  }
  const name = el => {
    const cls = String(el.className?.baseVal ?? el.className ?? '')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3)
      .join('.')
    return el.tagName.toLowerCase() + (cls ? '.' + cls : '')
  }
  const END = new Set(['right', 'end', '-webkit-right'])
  const JUSTIFY_END = new Set([
    'flex-end',
    'end',
    'right',
    'space-between',
    'space-around',
    'space-evenly',
  ])
  const ALIGN_END = new Set(['flex-end', 'end', 'self-end'])

  // The cause the author wrote, or null when the line just reaches the right edge.
  // `stop` is not inspected for its own alignment, only as the flex or grid
  // container of the last element that is.
  const causeOf = (el, stop) => {
    for (let n = el; n && n !== stop; n = n.parentElement) {
      const cs = getComputedStyle(n)
      if (cs.display !== 'inline' && cs.display !== 'contents') {
        if (END.has(cs.textAlign)) return `text-align:${cs.textAlign} on ${name(n)}`
        if (cs.float === 'right') return `float:right on ${name(n)}`
      }
      const parent = n.parentElement
      if (!parent) break
      const pcs = getComputedStyle(parent)
      if (/flex|grid/.test(pcs.display)) {
        const column = pcs.flexDirection.startsWith('column') && /flex/.test(pcs.display)
        if (!column && px(cs.marginLeft) > 24) return `margin-left:auto on ${name(n)}`
        if (!column && JUSTIFY_END.has(pcs.justifyContent))
          return `justify-content:${pcs.justifyContent} on ${name(parent)}`
        if (/grid/.test(pcs.display) && ALIGN_END.has(cs.justifySelf))
          return `justify-self:${cs.justifySelf} on ${name(n)}`
        if (column && (ALIGN_END.has(pcs.alignItems) || ALIGN_END.has(cs.alignSelf)))
          return `align:end in column ${name(parent)}`
      }
    }
    return null
  }
  // A cell that prints its label through `::before` (attr(data-label)): the label
  // is the title of that cell, it is just not a text node.
  const labelHost = el => {
    for (let n = el, depth = 0; n && n !== root && depth < 6; n = n.parentElement, depth++) {
      if (n.matches('.v-icon, .mdi, i')) continue
      const before = getComputedStyle(n, '::before')
      const c = before.content
      if (!c || c === 'none' || c === 'normal') continue
      const label = c.replace(/^["']|["']$/g, '')
      if (label.replace(/\P{L}/gu, '').length < 3) continue
      const line = px(before.lineHeight) || 1.5 * px(before.fontSize)
      return { el: n, label, line }
    }
    return null
  }
  // What touches R on its row inside `scope`, and whether something else shares
  // the row further to the left.
  const runOf = (R, scope) => {
    const row = items.filter(
      o => o !== R && scope.contains(o.el) && !(o.box && o.el.contains(R.el)) && sameRow(o, R)
    )
    let l = R.l
    let r = R.r
    for (let grown = true; grown;) {
      grown = false
      for (const o of row) {
        if (o.r <= l + 2 && l - o.r <= 16 && o.l < l) {
          l = o.l
          grown = true
        } else if (o.l >= r - 2 && o.l - r <= 16 && o.r > r) {
          r = o.r
          grown = true
        }
      }
    }
    return { l, r, shared: row.some(o => o.r <= l + 2 && l - o.r > 16) }
  }

  // A line that is alone on its row, against the right edge of `box`, with room
  // to its left: pushed there, not a full line that merely reaches the edge.
  const pushed = (line, scope, box) => {
    const run = runOf(line, scope)
    return !run.shared && box.r - run.r <= 20 && run.l - box.l >= 40
  }

  const findings = []
  const seen = new Set()
  const report = (R, title, cause, container) => {
    const action = R.el.closest('.v-btn, button, .v-chip, .v-tab, [role="button"]')
    const frame = R.el.closest(
      '.v-card, .v-sheet, .v-alert, .v-list-item, .v-expansion-panel, article, li, tr, [class*="card"], [class*="tile"]'
    )
    const id = `${name(R.el)}|${cause}|${frame ? name(frame) : ''}`
    if (seen.has(id)) return
    seen.add(id)
    findings.push({
      kind: action ? 'ACTION' : 'STACKED',
      title: title.replace(/\s+/g, ' ').trim().slice(0, 60),
      sub: R.text.slice(0, 60),
      el: name(R.el),
      parent: R.el.parentElement ? name(R.el.parentElement) : '',
      container: name(container),
      frame: frame ? name(frame) : '',
      cause,
      y: Math.round(R.t),
    })
  }

  for (let i = 0; i < items.length; i++) {
    const R = items[i]
    if (R.atomic || !R.lines) continue
    const cell = R.el.closest('td, th')
    if (cell && getComputedStyle(cell).display === 'table-cell') continue
    if (R.el.closest('.v-data-table__tr--mobile')) continue

    const host = labelHost(R.el)
    if (host) {
      const box = contentBox(host.el)
      if (R.t - box.t < 0.9 * host.line) continue // on the label's own line
      // The piece of the cell R belongs to: if it starts on the label's line, R is
      // the second line of a value that sits beside the label.
      if (R.el !== host.el) {
        let piece = R.el
        while (piece.parentElement !== host.el) piece = piece.parentElement
        if (piece.getBoundingClientRect().top + sy - box.t < 0.9 * host.line) continue
      }
      if (!R.lines.some(line => pushed(line, host.el, box))) continue
      const cause = causeOf(R.el, host.el.parentElement)
      if (cause) report(R, host.label, cause, host.el)
      continue
    }

    // T: the closest line above that starts well to the left.
    let T = null
    for (let j = i - 1; j >= 0 && R.t - items[j].t < 220; j--) {
      const c = items[j]
      if (c.atomic || c.el === R.el || R.el.contains(c.el) || c.el.contains(R.el)) continue
      if (c.b > R.t + 3 || R.t - c.b > 36) continue
      if (c.l > R.l - 40) continue
      if (!T || c.b > T.b) T = c
    }
    if (!T) continue
    const C = lca(T.el, R.el)
    const box = contentBox(C)
    if (box.r - box.l < 160) continue
    // The piece of C that R belongs to. If it starts before T ends, it is a
    // column BESIDE the title (a figure with its caption, a stack of chips, a
    // share button centred on two lines), not something under it.
    if (R.el !== C) {
      let piece = R.el
      while (piece.parentElement !== C) piece = piece.parentElement
      if (!piece.contains(T.el) && piece.getBoundingClientRect().top + sy < T.b - 2) continue
    }

    if (!R.lines.some(line => pushed(line, C, box))) continue
    if (runOf(T, C).l - box.l > 24) continue // the title does not start on the left

    const cause = causeOf(R.el, C)
    if (cause) report(R, T.text || T.el.textContent || '', cause, C)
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
      // One URL per template, same sampling as gutter-audit.mjs.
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

console.log(`${BASE} · ${routes.length} routes · ${viewports.map(([n]) => n).join(', ')}\n`)

const browser = process.env.CDP
  ? await chromium.connectOverCDP(process.env.CDP)
  : await chromium.launch()
const context = await browser.newContext()
// First-party only: ads and analytics add seconds per page and no layout.
await context.route('**/*', r => {
  const host = new URL(r.request().url()).hostname
  return /cambio-uruguay\.com$|^localhost$|^127\.0\.0\.1$/.test(host) ? r.continue() : r.abort()
})

const trialCss = process.env.CSS ? readFileSync(process.env.CSS, 'utf8') : ''
const findings = []
const errors = []
const pad = (s, n) => String(s).padEnd(n)
const jobs = routes.flatMap(route => viewports.map(([view, size]) => ({ route, view, size })))
const read = async ({ route, view, size }) => {
  const page = await context.newPage()
  await page.setViewportSize(size)
  try {
    await page.goto(BASE + route, { waitUntil: 'load', timeout: 90_000 })
    if (trialCss) await page.addStyleTag({ content: trialCss })
    await page.waitForTimeout(600)
    // Deferred blocks render when they come into view: walk the page once.
    await page.evaluate(async () => {
      const step = window.innerHeight * 1.5
      for (let y = 0; y < Math.min(document.documentElement.scrollHeight, 16000); y += step) {
        window.scrollTo(0, y)
        await new Promise(r => setTimeout(r, 70))
      }
      window.scrollTo(0, 0)
      await new Promise(r => setTimeout(r, 150))
    })
    for (const f of await page.evaluate(probe)) {
      findings.push({ route, view, ...f })
      console.log(
        `${pad(f.kind, 8)} ${pad(view, 7)} ${pad(route, 48)} «${f.title}» / «${f.sub}»\n` +
          `${' '.repeat(17)}${f.el} in ${f.frame || f.container} · ${f.cause}`
      )
    }
  } catch (e) {
    errors.push({ route, view, error: String(e.message).slice(0, 100) })
    console.log(`ERROR    ${pad(view, 7)} ${pad(route, 48)} ${String(e.message).slice(0, 100)}`)
  } finally {
    await page.close()
  }
}
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    while (jobs.length) await read(jobs.shift())
  })
)
await context.close()
if (!process.env.CDP) await browser.close()

findings.sort((a, b) => a.route.localeCompare(b.route) || a.y - b.y)
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(findings, null, 2))
const stacked = findings.filter(f => f.kind === 'STACKED')
console.log(
  `\n${routes.length * viewports.length} reads · ${stacked.length} STACKED on ${new Set(stacked.map(f => f.route)).size} routes · ` +
    `${findings.length - stacked.length} ACTION · ${errors.length} errors`
)
process.exit(stacked.length ? 1 : 0)
