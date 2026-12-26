#!/usr/bin/env node
// Makes the running app serve the editorial content of this checkout without a build: the guides,
// their themes and the pages of `contenido/paginas`. deploy.sh runs it, on the server.
//
//   node scripts/publish-content.mjs            publishes when what is live is something else
//   node scripts/publish-content.mjs --check    only validates and prints the hash
//
// The last line says what happened: `CONTENT=unchanged` or `CONTENT=published`. A failure exits with 1:
// before the file is written, the site serves what it did; after, the workers may already serve the
// new content, and PENDING_PURGE stays so that the next run still has the edge purged.
// docs/app/CONTENIDO_SIN_BUILD.md.
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { get } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build } from 'esbuild'

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** The path `server/utils/liveContent.ts` reads. */
const FILE = join(APP, '.data', 'contenido', 'catalogo.json')
/** Left before the served content changes and removed by deploy.sh once the edge is purged. Without
 *  it, a run cut in between looks finished to the next one, and the edge keeps the old text a day. */
const PENDING_PURGE = join(dirname(FILE), 'purga-pendiente')
const VERSION_URL = `http://127.0.0.1:${process.env.APP_PORT || '3311'}/api/content/version`
/** pm2 hands each request to the next worker: every one of them has to answer the new hash. */
const SAME_ANSWERS = 12
/** Longer than `CONTENT_REFRESH_MS` of `server/utils/liveContent.ts`: past it, whichever worker is
 *  asked looks at the file again. Before it, one could still put the old text back in the edge. */
const SETTLE_MS = 6_000
const DEADLINE_MS = 60_000

const sleep = ms => new Promise(done => setTimeout(done, ms))

async function loadContent() {
  const dir = mkdtempSync(join(tmpdir(), 'cu-content-'))
  try {
    const outfile = join(dir, 'content.mjs')
    await build({
      stdin: {
        contents: `export { compiledCatalog, catalogIssues } from './utils/contentCatalog'
export { contentHash } from './server/utils/contentHash'`,
        resolveDir: APP,
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'esm',
      // The app's own tsconfig extends one that only a build writes.
      tsconfigRaw: {},
      outfile,
      logLevel: 'error',
    })
    return await import(pathToFileURL(outfile).href)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** One request, one connection (`agent: false`): a kept one would ask the same worker every time. */
const ask = url =>
  new Promise((done, fail) => {
    get(url, { agent: false, timeout: 10_000 }, response => {
      let body = ''
      response.setEncoding('utf8')
      response.on('data', chunk => (body += chunk))
      response.on('end', () =>
        response.statusCode === 200
          ? done(body)
          : fail(new Error(`${url} answered ${response.statusCode}`))
      )
    })
      .on('timeout', function () {
        this.destroy(new Error(`${url} did not answer`))
      })
      .on('error', fail)
  })

async function liveVersion() {
  const version = JSON.parse(await ask(VERSION_URL))
  if (!/^[0-9a-f]{64}$/.test(version.hash) || !/^[0-9a-f]{64}$/.test(version.compiled))
    throw new Error(`${VERSION_URL} did not answer two hashes`)
  return version
}

async function waitFor(hash) {
  const deadline = Date.now() + DEADLINE_MS
  let same = 0
  while (same < SAME_ANSWERS) {
    if (Date.now() > deadline) throw new Error('the app is not serving the published content')
    const answer = await liveVersion().catch(() => null)
    same = answer?.hash === hash ? same + 1 : 0
    await sleep(same ? 100 : 1000)
  }
}

async function main() {
  const { compiledCatalog: catalog, catalogIssues, contentHash } = await loadContent()
  const issues = catalogIssues(catalog)
  if (issues.length) throw new Error(`the content has errors:\n${issues.join('\n')}`)
  const hash = contentHash(catalog)
  const summary = `${catalog.guides.length} guides, ${catalog.pages.length} pages, ${hash.slice(0, 12)}`
  if (process.argv.includes('--check')) {
    console.log(`[content] valid: ${summary}`)
    return
  }

  const live = await liveVersion()
  if (live.hash !== hash) {
    mkdirSync(dirname(FILE), { recursive: true })
    writeFileSync(PENDING_PURGE, hash)
  }
  const pending = existsSync(PENDING_PURGE)
  if (live.compiled === hash) {
    // The build already carries it: a file published before would only bring back an older text.
    rmSync(FILE, { force: true })
  } else if (live.hash !== hash || !existsSync(FILE)) {
    mkdirSync(dirname(FILE), { recursive: true })
    const next = `${FILE}.${process.pid}.tmp`
    writeFileSync(next, JSON.stringify({ base: live.compiled, catalog }))
    // A worker never reads half a file.
    renameSync(next, FILE)
  }
  if (pending) await sleep(SETTLE_MS)
  await waitFor(hash)
  console.log(`[content] serving ${summary}`)
  console.log(pending ? 'CONTENT=published' : 'CONTENT=unchanged')
}

main().catch(error => {
  console.error(`[content] ${error.message}`)
  process.exit(1)
})
