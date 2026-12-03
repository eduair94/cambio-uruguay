// El agregador de la suite e2e partida (e2e.yml, job «Playwright»): junta los reportes de las
// particiones y decide el único check que mira la compuerta del merge automático (deploy.yml).
//
// Verde sólo si:
//   1. la build y las cuatro particiones terminaron en `success` (BUILD_RESULT / SHARDS_RESULT);
//   2. ninguna prueba terminó «unexpected» en el reporte juntado;
//   3. el reporte juntado cubre EXACTAMENTE las pruebas que la suite declara (`playwright test
//      --list`): una partición mal configurada, un archivo que no se cargó o un `--shard` mal
//      escrito corren menos pruebas y, sin esto, pasarían en verde.
//
// Deja en GITHUB_OUTPUT `failed` (spec:línea y título de cada prueba en rojo, para el aviso de la
// nocturna) y un resumen en GITHUB_STEP_SUMMARY.
//
// Uso (desde app/): node scripts/e2e-merge-check.mjs   (lee ./all-blob-reports)
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BLOBS = 'all-blob-reports'

// El reporte JSON va a un ARCHIVO (PLAYWRIGHT_JSON_OUTPUT_FILE), no a stdout: en la primera corrida
// real (2026-12-03) `merge-reports --reporter=json` terminó en 0 sin escribir nada en stdout.
function playwrightJson(args) {
  const out = join(mkdtempSync(join(tmpdir(), 'e2e-json-')), 'report.json')
  const run = spawnSync('npx', ['playwright', ...args], {
    encoding: 'utf8',
    maxBuffer: 512 * 1024 * 1024,
    shell: process.platform === 'win32',
    env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: out },
  })
  if (run.error) throw run.error
  try {
    return JSON.parse(readFileSync(out, 'utf8'))
  } catch {
    throw new Error(
      `playwright ${args.join(' ')} no dejó el JSON en ${out} (exit ${run.status}):\n` +
        `${run.stderr}\n${run.stdout.slice(0, 2000)}`
    )
  }
}

/** Every test in a JSON report, with a stable key and its final status. */
export function collectTests(report) {
  const out = []
  const walk = suite => {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests ?? []) {
        out.push({
          key: `${test.projectName ?? ''}|${spec.file}:${spec.line}:${spec.column}|${spec.title}`,
          where: `${spec.file}:${spec.line}`,
          title: spec.title,
          status: test.status,
        })
      }
    }
    for (const child of suite.suites ?? []) walk(child)
  }
  for (const suite of report.suites ?? []) walk(suite)
  return out
}

/** Compare what ran against what the suite declares. Pure, for the unit test. */
export function verdict(listed, merged) {
  const ran = new Map(merged.map(test => [test.key, test]))
  const declared = new Set(listed.map(test => test.key))
  const missing = listed.filter(test => !ran.has(test.key))
  const extra = merged.filter(test => !declared.has(test.key))
  const failed = merged.filter(test => test.status === 'unexpected')
  const flaky = merged.filter(test => test.status === 'flaky')
  return { missing, extra, failed, flaky, ok: !missing.length && !extra.length && !failed.length }
}

function main() {
  const build = process.env.BUILD_RESULT ?? 'success'
  const shards = process.env.SHARDS_RESULT ?? 'success'
  const lines = [`build: ${build} · particiones: ${shards}`]
  let ok = build === 'success' && shards === 'success'
  let failedText = ''

  const haveBlobs = existsSync(BLOBS) && readdirSync(BLOBS).some(file => file.endsWith('.zip'))
  if (!haveBlobs) {
    lines.push('Sin reportes de las particiones.')
    ok = false
  } else {
    const merged = collectTests(playwrightJson(['merge-reports', '--reporter=json', BLOBS]))
    const listed = collectTests(playwrightJson(['test', '--list', '--reporter=json']))
    const result = verdict(listed, merged)
    lines.push(
      `declaradas: ${listed.length} · corridas: ${merged.length} · en rojo: ${result.failed.length} · flaky: ${result.flaky.length}`
    )
    if (result.missing.length) {
      lines.push(
        `::error::${result.missing.length} pruebas declaradas no corrieron en ninguna partición:`
      )
      for (const test of result.missing.slice(0, 30)) lines.push(`  ${test.where} ${test.title}`)
    }
    if (result.extra.length) {
      lines.push(`::error::${result.extra.length} pruebas corridas no figuran en --list:`)
      for (const test of result.extra.slice(0, 30)) lines.push(`  ${test.where} ${test.title}`)
    }
    for (const test of result.failed) lines.push(`  ✗ ${test.where} ${test.title}`)
    for (const test of result.flaky) lines.push(`  ~ ${test.where} ${test.title} (flaky)`)
    failedText = result.failed.map(test => `- ${test.where} ${test.title}`).join('\n')
    ok = ok && result.ok
  }

  const summary = lines.join('\n')
  console.log(summary)
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### E2E\n\n\`\`\`\n${summary}\n\`\`\`\n`)
  if (process.env.GITHUB_OUTPUT && failedText)
    appendFileSync(
      process.env.GITHUB_OUTPUT,
      `failed<<E2E_FAILED_EOF\n${failedText}\nE2E_FAILED_EOF\n`
    )
  if (!ok) process.exit(1)
}

if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('e2e-merge-check.mjs')
)
  main()
