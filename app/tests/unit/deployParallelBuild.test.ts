import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

// Desde el 2026-12-03 el `nuxt build` del deploy corre AL MISMO TIEMPO que la compuerta post-merge
// (gitleaks, lint, tests): `build-app` compila y sube el tarball, `deploy` lo publica recién con la
// compuerta en verde. Este test fija lo que hace seguro ese paralelo, porque cada pieza se puede
// romper sin que ningún deploy falle:
//   1. antes de los tests nada toca el árbol de git del servidor: `build-app` no llama a deploy.sh
//      (su `--check` sincroniza el árbol, y ese árbol lo leen los cron de producción);
//   2. lo único que publica espera a TODA la compuerta;
//   3. el tarball (lleva app/.env horneado) se borra si no se publicó, y deploy.sh barre los viejos.
const repoRoot = resolve(__dirname, '../../..')
const workflow = readFileSync(resolve(repoRoot, '.github/workflows/deploy.yml'), 'utf8')
const script = readFileSync(resolve(repoRoot, 'app/scripts/deploy.sh'), 'utf8')
const bash = process.platform === 'win32' ? 'C:/Program Files/Git/bin/bash.exe' : 'bash'

function job(id: string, next: string): string {
  const start = workflow.indexOf(`\n  ${id}:\n`)
  const end = workflow.indexOf(next, start + 1)
  expect(start, `deploy.yml perdió el job ${id}`).toBeGreaterThan(-1)
  expect(end, `no encuentro el final del job ${id}`).toBeGreaterThan(start)
  return workflow.slice(start, end)
}

const build = job('build-app', '\n  deploy:\n')
const deploy = job('deploy', '\n  discard-app-build:\n')
const discard = job('discard-app-build', '\n  # --- Root Express backend')
const GATE = ['secret-scan', 'lint', 'test', 'backend-test']

describe('deploy del app: build en paralelo con la compuerta', () => {
  it('build-app no espera la compuerta y nunca llama a deploy.sh', () => {
    expect(build).toMatch(/\n {4}needs: changes\n/)
    // Sin los comentarios, que sí nombran a deploy.sh para explicar por qué no se lo llama.
    const code = build
      .split('\n')
      .filter(line => !line.trimStart().startsWith('#'))
      .join('\n')
    expect(code).not.toContain('deploy.sh')
    expect(code).not.toContain('--check')
    // El tarball va derecho al servidor: un artifact de Actions en un repo público lo baja cualquiera.
    expect(build).not.toContain('upload-artifact')
    expect(build).toContain("cat > '$REMOTE'\"")
  })

  it('build-app lee la huella viva del mismo archivo que escribe deploy.sh', () => {
    const stamp = /^BUILD_STAMP="([^"]+)"$/m.exec(script)?.[1]
    expect(stamp, 'deploy.sh perdió BUILD_STAMP').toBe('.build-fingerprint')
    expect(build).toContain(`cat '$APP_DIR/.output/${stamp}'`)
    expect(build).toContain("test -f '$APP_DIR/.output/server/index.mjs'")
    const port = /^APP_PORT="\$\{APP_PORT:-(\d+)\}"$/m.exec(script)?.[1]
    expect(port, 'deploy.sh perdió APP_PORT').toBeTruthy()
    expect(build).toContain(`APP_PORT: ${port}\n`)
    // `force` compila sin mirar lo que sirve el servidor.
    expect(build).toContain("if: env.FORCE != 'true'")
  })

  it('deploy espera a build-app y a toda la compuerta antes de publicar', () => {
    const needs = /\n {4}needs: \[([^\]]+)\]/.exec(deploy)?.[1].split(/,\s*/) ?? []
    for (const name of [...GATE, 'changes', 'build-app']) expect(needs).toContain(name)
    expect(deploy).toContain("needs.build-app.result == 'success'")
    for (const name of ['secret-scan', 'lint', 'test'])
      expect(deploy).toContain(`needs.${name}.result == 'success'`)
    expect(deploy).toContain(
      "needs.backend-test.result == 'success' || needs.backend-test.result == 'skipped'"
    )
    expect(deploy).toContain('bash scripts/deploy.sh --artifact')
    // Sin build nuevo se confirma con el health check completo, y si no da skip, falla.
    expect(deploy).toContain('bash scripts/deploy.sh --check $FP')
    expect(deploy).toMatch(
      /if ! grep -q 'DEPLOY_DECISION=skip'[^\n]*\n[^\n]*::error::[^\n]*\n\s*exit 1/
    )
  })

  it('el backend sigue detrás del deploy del app', () => {
    const backend = workflow.slice(workflow.indexOf('\n  backend-deploy:\n'))
    expect(/\n {4}needs: \[([^\]]+)\]/.exec(backend)?.[1]).toMatch(/\bdeploy\b/)
  })

  it('un build que no se publicó se borra del servidor', () => {
    expect(discard).toMatch(/\n {4}needs: \[build-app, deploy\]\n/)
    expect(discard).toContain(
      "if: always() && needs.build-app.outputs.artifact != '' && needs.deploy.result != 'success'"
    )
    expect(discard).toContain('rm -f --')
    // La ruta se publica antes de subir, para que también se borre uno que quedó a medio subir.
    const pack = build.indexOf('echo "artifact=')
    expect(pack).toBeGreaterThan(-1)
    expect(pack).toBeLessThan(build.indexOf("cat > '$REMOTE'"))
  })
})

describe('deploy.sh barre los tarballs huérfanos', () => {
  let home: string | undefined
  afterEach(() => {
    if (!home) return
    const target = resolve(home)
    expect(dirname(target)).toBe(repoRoot)
    expect(basename(target)).toMatch(/^\.sdd-test-deploy-cache-/)
    rmSync(target, { recursive: true, force: true })
    home = undefined
  })

  it('borra los app-*.tgz de más de una hora y deja el resto', () => {
    const start = script.indexOf('DEPLOY_CACHE="${HOME:-}/.cache/cambio-uruguay-deploy"')
    expect(start, 'deploy.sh ya no barre el caché de CI').toBeGreaterThan(-1)
    // El mismo directorio al que sube `build-app`.
    expect(build).toContain('mkdir -p .cache/cambio-uruguay-deploy')
    const end = script.indexOf('\nfi\n', start) + '\nfi\n'.length
    // Antes de la decisión de la huella: corre también cuando el deploy saltea el build.
    expect(start).toBeLessThan(script.indexOf('BUILD_STAMP=".build-fingerprint"'))

    home = mkdtempSync(join(repoRoot, '.sdd-test-deploy-cache-'))
    const cache = join(home, '.cache', 'cambio-uruguay-deploy')
    mkdirSync(cache, { recursive: true })
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000)
    for (const name of ['app-old.tgz', 'otro-old.tgz']) {
      writeFileSync(join(cache, name), 'x')
      utimesSync(join(cache, name), old, old)
    }
    writeFileSync(join(cache, 'app-new.tgz'), 'x')
    const runner = join(home, 'purge.sh')
    writeFileSync(runner, ['set -euo pipefail', script.slice(start, end)].join('\n'))
    const shell = (path: string) =>
      process.platform === 'win32'
        ? path.replace(/\\/g, '/').replace(/^([A-Z]):/i, (_, d: string) => `/${d.toLowerCase()}`)
        : path
    const result = spawnSync(bash, [shell(runner)], {
      env: { ...process.env, HOME: shell(home) },
      encoding: 'utf8',
      timeout: 20_000,
    })
    expect(result.status, result.stderr).toBe(0)
    const left = spawnSync(bash, ['-c', `ls "${shell(cache)}"`], { encoding: 'utf8' }).stdout
    expect(left.split('\n').filter(Boolean).sort()).toEqual(['app-new.tgz', 'otro-old.tgz'])
  }, 30_000)
})
