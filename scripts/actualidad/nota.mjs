#!/usr/bin/env node
// Publishes the articles of /actualidad without a deploy. Guide: docs/app/ACTUALIDAD.md.
//
//   node scripts/actualidad/nota.mjs check    <nota.json>
//   node scripts/actualidad/nota.mjs publish  <nota.json> [--update "Qué cambió"]
//   node scripts/actualidad/nota.mjs withdraw <slug> --reason "Por qué"
//   node scripts/actualidad/nota.mjs get      <slug>
//   node scripts/actualidad/nota.mjs list     [tema]
//
// `check` publishes nothing: the server validates the article and this script opens every link.
// `publish` does the same first and stops on any problem. Exit code: 0 done, 1 rejected, 2 misuse.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const SITE = process.env.ACTUALIDAD_SITE || 'https://cambio-uruguay.com'
const TOKEN_FILE =
  process.env.ACTUALIDAD_TOKEN_FILE || join(homedir(), '.secrets', 'cambio-actualidad.token')
const TIMEOUT_MS = 20_000
const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'

/** Every link of an article: the `[text](href)` of any text, its sources and its related pages. */
export function linksOf(nota) {
  const internal = new Set()
  const external = new Set()
  const add = href => (href.startsWith('/') ? internal : external).add(href.split('#')[0])
  const walk = value => {
    if (typeof value === 'string') {
      for (const [, href] of value.matchAll(/\]\(([^)\s]+)\)/g)) add(href)
      return
    }
    if (!value || typeof value !== 'object') return
    // A source carries its address in `url`; a related page and the link of an answer, in `to`.
    if (typeof value.url === 'string') add(value.url)
    if (typeof value.to === 'string') add(value.to)
    Object.values(value).forEach(walk)
  }
  walk(nota)
  return { internal: [...internal].filter(Boolean), external: [...external].filter(Boolean) }
}

async function statusOf(url) {
  try {
    const response = await fetch(url, {
      headers: { 'user-agent': BROWSER_UA, accept: 'text/html,*/*' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    await response.body?.cancel()
    return response.status
  } catch (error) {
    return error?.name === 'TimeoutError' ? 'sin respuesta' : `error de red (${error?.message})`
  }
}

/**
 * Broken links. A page of the site must answer 200. For someone else's, only 404 and 410 say the page
 * is not there: many newspapers answer 403 or time out to anything that is not a person, and that is
 * reported as something to open by hand.
 */
async function checkLinks(nota) {
  const { internal, external } = linksOf(nota)
  const problems = []
  const warnings = []
  await Promise.all([
    ...internal.map(async path => {
      const status = await statusOf(SITE + path)
      if (status !== 200) problems.push(`enlace interno ${path}: ${status}`)
    }),
    ...external.map(async url => {
      const status = await statusOf(url)
      if (status === 404 || status === 410) problems.push(`fuente ${url}: ${status}`)
      else if (status !== 200) warnings.push(`abrir a mano ${url}: ${status}`)
    }),
  ])
  return { problems, warnings }
}

const readToken = () => {
  try {
    return readFileSync(TOKEN_FILE, 'utf8').trim()
  } catch {
    throw new Error(`no hay token en ${TOKEN_FILE} (docs/app/ACTUALIDAD.md, «El token»)`)
  }
}

async function call(path, body) {
  const response = await fetch(`${SITE}/api/actualidad${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      'user-agent': BROWSER_UA,
      accept: 'application/json',
      ...(body
        ? { 'content-type': 'application/json', 'x-actualidad-token': readToken() }
        : { 'cache-control': 'no-cache' }),
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const text = await response.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    data = null
  }
  if (response.status === 404 && body)
    throw new Error(
      '404: el servidor no reconoce el token, o la sección todavía no está desplegada'
    )
  if (!response.ok && response.status !== 422)
    throw new Error(`${response.status}: ${data?.statusMessage ?? text.slice(0, 200)}`)
  return data
}

const print = value => console.log(JSON.stringify(value, null, 2))

async function validate(nota) {
  const [server, links] = await Promise.all([
    call('/publish', { nota, dryRun: true }),
    checkLinks(nota),
  ])
  const issues = [...(server.issues ?? []), ...links.problems]
  return { ok: issues.length === 0, issues, warnings: links.warnings }
}

async function main([command, target, ...rest]) {
  const option = name => {
    const at = rest.indexOf(`--${name}`)
    return at < 0 ? undefined : rest[at + 1]
  }
  const needsTarget = ['check', 'publish', 'withdraw', 'get']
  if (!command || (needsTarget.includes(command) && !target)) return usage()

  if (command === 'list') {
    const { items } = await call(target ? `?tema=${encodeURIComponent(target)}` : '')
    return print(
      items.map(({ slug, topic, h1, publishedAt }) => ({ slug, topic, h1, publishedAt }))
    )
  }
  if (command === 'get') return print(await call(`/${encodeURIComponent(target)}`))
  if (command === 'withdraw') {
    const reason = option('reason')
    if (!reason) return usage()
    return print(await call('/withdraw', { slug: target, reason }))
  }
  if (command !== 'check' && command !== 'publish') return usage()

  const nota = JSON.parse(readFileSync(target, 'utf8'))
  const checked = await validate(nota)
  if (command === 'check' || !checked.ok) {
    print(checked)
    process.exitCode = checked.ok ? 0 : 1
    return
  }
  const result = await call('/publish', { nota, update: option('update') })
  print({ ...result, warnings: checked.warnings, url: `${SITE}/actualidad/${nota.slug}` })
  process.exitCode = result.ok ? 0 : 1
}

function usage() {
  console.error(
    'uso: nota.mjs check|publish <nota.json> · withdraw <slug> --reason … · get <slug> · list'
  )
  process.exitCode = 2
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  main(process.argv.slice(2)).catch(error => {
    console.error(String(error?.message ?? error))
    process.exitCode = 1
  })
