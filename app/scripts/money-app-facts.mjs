#!/usr/bin/env node
// Checks that every fact of the app pages is still on the official page it was read from.
//
//   npm run apps:facts                 every app
//   npm run apps:facts -- prex oca     only those
//
// Each fact of `server/data/moneyAppFacts.json` keeps the literal `quote` it came from. This reads each
// page once, looks for its quotes and prints the ones that are gone: a phone, a cost or a limit that
// may have changed. It never edits the file; a person or the daily task reads the page and does.
// Exit code 1 when something is missing. Reading PDFs needs `pdftotext`.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const FILE = new URL('../server/data/moneyAppFacts.json', import.meta.url)
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'
/** Pages that draw their text with JavaScript, and the public answer that text comes from. */
const TEXT_BEHIND = {
  'https://www.creditel.com.uy/centro-ayuda/preguntas-frecuentes':
    'https://www.creditel.com.uy/api/v1/faqs',
}
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ' }

const decode = text =>
  text
    .replace(/\\+[nrt](?![a-z])/g, ' ')
    .replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&([aeiou]|n)(?:acute|tilde|uml);/gi, '$1')
    .replace(/&(\w+);/g, (match, name) => ENTITIES[name] ?? match)

/** Letters and digits only: spaces, accents, quotation marks and line breaks change between reads. */
const normalize = text =>
  decode(text)
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')

function pdfText(bytes) {
  const dir = mkdtempSync(join(tmpdir(), 'app-facts-'))
  try {
    const file = join(dir, 'page.pdf')
    writeFileSync(file, bytes)
    return ['-layout', '-raw']
      .map(mode =>
        execFileSync('pdftotext', ['-enc', 'UTF-8', mode, file, '-'], { encoding: 'utf8' })
      )
      .map(normalize)
      .join('|')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

async function download(url) {
  // The BCU does not send its intermediate certificate, so Node refuses it. We only read public text.
  if (new URL(url).hostname === 'www.bcu.gub.uy') {
    const args = ['-sfLk', '-m', '60', '-A', UA, url]
    return execFileSync('curl', args, { maxBuffer: 64 * 1024 * 1024 })
  }
  const response = await fetch(url, {
    headers: { 'user-agent': UA, 'accept-language': 'es-UY,es;q=0.9' },
    signal: AbortSignal.timeout(60_000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}

async function readPage(url) {
  const bytes = await download(TEXT_BEHIND[url] ?? url)
  if (bytes.subarray(0, 4).toString() === '%PDF') return pdfText(bytes)
  const utf8 = bytes.toString('utf8')
  const html = utf8.includes('\uFFFD') ? bytes.toString('latin1') : utf8
  // With and without its scripts: some sites carry the text in a JSON inside the page.
  const visible = html.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
  return [visible, html, decode(html)]
    .map(text => normalize(text.replace(/<[^>]+>/g, ' ')))
    .join('|')
}

function* quotesOf(value, path) {
  if (!value || typeof value !== 'object') return
  if (value.quote) yield { path, url: value.url, quote: value.quote }
  for (const [key, child] of Object.entries(value)) yield* quotesOf(child, `${path}.${key}`)
}

const only = process.argv.slice(2)
const apps = JSON.parse(readFileSync(FILE, 'utf8')).filter(
  app => !only.length || only.includes(app.id)
)
const quotes = apps.flatMap(app => [...quotesOf(app, app.id)])
const urls = [...new Set(quotes.map(entry => entry.url))]
const pages = new Map()
const queue = [...urls]
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let url = queue.shift(); url; url = queue.shift()) {
      pages.set(url, await readPage(url).catch(error => error))
    }
  })
)

const unread = urls.filter(url => pages.get(url) instanceof Error)
const gone = quotes.filter(
  ({ url, quote }) => !unread.includes(url) && !pages.get(url).includes(normalize(quote))
)
for (const url of unread) console.log(`NO SE PUDO LEER  ${url}  (${pages.get(url).message})`)
for (const { path, url, quote } of gone) console.log(`YA NO ESTÁ  ${path}\n  ${url}\n  «${quote}»`)
console.log(
  `${quotes.length} datos en ${urls.length} páginas: ${gone.length} ya no están, ${unread.length} páginas sin leer.`
)
process.exitCode = gone.length || unread.length ? 1 : 0
