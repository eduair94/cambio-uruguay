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
//   3. el tarball (lleva app/.env horneado) se borra si no se publicó, y deploy.sh barre los viejos;
//   4. build-app dice "no hay nada que compilar" sólo con el mismo health check que `--check`;
//   5. nada viaja de build-app a deploy como output de job (el runner descarta el que contiene un
//      secreto, y un hash de 64 hex contiene el puerto SSH de cuatro dígitos ~1 de cada 1.000 veces);
//   6. el build de un PR se publica sólo si salió del mismo árbol que quedó en `main`, y nada de un PR
//      llega a producción sin la compuerta de `main`.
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
const automerge = workflow.slice(workflow.indexOf('\n  automerge:\n'))
const GATE = ['secret-scan', 'lint', 'test', 'backend-test', 'backend-types']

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
    // La misma receta en las dos puntas: el árbol sin lo que se publica sin compilar.
    expect(build).toContain('bash scripts/build-tree.sh')
    expect(script).toContain('app/scripts/build-tree.sh')
    // Y el árbol viaja adentro del build: sin él no se publica contenido encima.
    const tree = /^TREE_STAMP="([^"]+)"$/m.exec(script)?.[1]
    expect(tree, 'deploy.sh perdió TREE_STAMP').toBeTruthy()
    expect(build.indexOf(`> .output/${tree}`)).toBeGreaterThan(-1)
    expect(build.indexOf(`> .output/${tree}`)).toBeLessThan(build.indexOf('tar -C .output'))
    expect(build + script).not.toContain("'HEAD:app'")
    // La app "contesta" con tres 200 SEGUIDOS, como wait_healthy() de deploy.sh (pm2 reparte
    // round-robin: un solo 200 sale de una instancia sana con la otra en crash-loop). Con un curl
    // solo, build-app salteaba el build y `--check` en `deploy` decía `build` sin nada compilado.
    const healthy = /\nwait_healthy\(\) \{\n([\s\S]*?)\n\}\n/.exec(script)?.[1] ?? ''
    expect(healthy, 'deploy.sh perdió wait_healthy()').toContain('[ "$hits" -ge 3 ] && return 0')
    const serverTries = Number(/seq 1 (\d+)/.exec(healthy)?.[1])
    expect(build).toContain('[ "$hits" -ge 3 ] && exit 0')
    expect(build).toMatch(/\n\s*hits=0\n\s*fi\n/)
    const buildTries = Number(/for _ in \$\(seq 1 (\d+)\)/.exec(build)?.[1])
    expect(buildTries).toBeGreaterThan(0)
    expect(
      buildTries,
      'build-app tiene que ser igual o más estricto que wait_healthy()'
    ).toBeLessThanOrEqual(serverTries)
    expect(build).not.toMatch(/code="\$\(ssh prod "curl/)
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
    expect(deploy).toContain(
      "needs.backend-types.result == 'success' || needs.backend-types.result == 'skipped'"
    )
    expect(deploy).toContain('bash scripts/deploy.sh --artifact')
    // Sin build nuevo se confirma con el health check completo, y si no da skip, falla.
    expect(deploy).toContain('bash scripts/deploy.sh --check $FP')
    expect(deploy).toMatch(
      /if ! grep -q 'DEPLOY_DECISION=skip'[^\n]*\n[^\n]*::error::[^\n]*\n\s*exit 1/
    )
  })

  it('los dos deploys nunca corren a la vez, y uno roto no frena al otro', () => {
    // Comparten el árbol de git del servidor: el del app espera al del backend.
    const needs = /\n {4}needs: \[([^\]]+)\]/.exec(deploy)?.[1].split(/,\s*/) ?? []
    expect(needs).toContain('backend-deploy')
    expect(deploy).toContain('!cancelled() &&')
    expect(deploy).not.toContain('needs.backend-deploy.result')
    const backend = workflow.slice(
      workflow.indexOf('\n  backend-deploy:\n'),
      workflow.indexOf('\n  automerge:\n')
    )
    const before = /\n {4}needs: \[([^\]]+)\]/.exec(backend)?.[1].split(/,\s*/) ?? []
    for (const name of [...GATE, 'mcp-test']) expect(before).toContain(name)
    expect(before).not.toContain('deploy')
    expect(before).not.toContain('build-app')
    // El app lo espera: colgado, sin tope, lo frenaría las 6 h de GitHub.
    expect(backend).toMatch(/\n {4}timeout-minutes: 20\n/)
  })

  it('un build que nadie va a publicar se borra del servidor, con su registro', () => {
    expect(discard).toMatch(/\n {4}needs: \[build-app, deploy, automerge\]\n/)
    const rule = discard.replace(/\s+/g, ' ')
    expect(rule).toContain("always() && needs.build-app.result != 'skipped' &&")
    // El de un PR mergeado lo publica (o lo borra) el deploy de ese merge.
    expect(rule).toContain(
      "(github.event_name == 'pull_request' && needs.automerge.result != 'success')"
    )
    expect(rule).toContain(
      "(github.event_name != 'pull_request' && needs.deploy.result != 'success')"
    )
    // `automerge` puede fallar después de despachar: el de un PR ya mergeado no se toca.
    expect(discard).toContain('case "$state" in merged | unreadable)')
    expect(discard.indexOf('merged | unreadable')).toBeLessThan(discard.indexOf('rm -f --'))
    expect(discard).toContain('for sha in "$GITHUB_SHA" ${PREBUILT:+"$PREBUILT"}; do')
    expect(discard).toContain('base=".cache/cambio-uruguay-deploy/app-$sha"')
    expect(discard).toContain("rm -f -- '$base.tgz' '$base.meta'")
  })

  it('un PR compila sólo si se va a mergear solo, con las mismas reglas que automerge', () => {
    const rules = [
      "(github.event.pull_request.draft == false || startsWith(github.event.pull_request.head.ref, 'diaria/'))",
      "github.event.pull_request.base.ref == 'main'",
      'github.event.pull_request.head.repo.full_name == github.repository',
      'github.event.pull_request.user.login == github.repository_owner',
      "!contains(github.event.pull_request.labels.*.name, 'no-automerge')",
    ]
    for (const rule of rules) {
      expect(build, rule).toContain(rule)
      expect(automerge, rule).toContain(rule)
    }
    // Publicar es sólo de `main`.
    expect(deploy).toContain("github.ref == 'refs/heads/main'")
    expect(deploy).not.toContain('pull_request')
  })

  it('el build del PR se publica sólo con la huella de lo que quedó en main', () => {
    const start = build.indexOf('- name: Take the build of the pull request')
    const step = build.slice(start, build.indexOf('- name: Install dependencies'))
    expect(start).toBeGreaterThan(build.indexOf('- name: Fingerprint the build'))
    expect(step).toContain("if: env.FORCE != 'true' && inputs.prebuilt != ''")
    expect(step).toContain('[[ "$PREBUILT" =~ ^[0-9a-f]{40}$ && "$PREBUILT_RUN" =~ ^[0-9]+$ ]]')
    expect(step).toContain('= "$FP" ]')
    expect(step.indexOf('= "$FP" ]')).toBeLessThan(step.indexOf('ready=true'))
    // Ni el nombre del job que espera ni el del input se pueden mover de un solo lado.
    expect(step).toContain('select(.name == "Build app for deploy")')
    expect(build).toContain('name: Build app for deploy')
    expect(automerge).toContain('-f "prebuilt=$PREBUILT" -f "prebuilt_run=$GITHUB_RUN_ID"')
    // Si no sirve, se compila: los pasos del build corren salvo que esté listo o ya esté vivo.
    const skip = "steps.live.outputs.same != 'true' && steps.prebuilt.outputs.ready != 'true'"
    for (const name of ['Install dependencies', 'Build', 'Package the build', 'Upload the build']) {
      const at = build.indexOf(`- name: ${name}`)
      expect(build.slice(at, at + 200), name).toContain(`if: ${skip}`)
    }
    expect(build).toContain('run: bash scripts/ci-build.sh')
  })

  it('nada pasa de build-app a deploy como output de job', () => {
    // build-app lee secretos (DEPLOY_PORT entre ellos): un output que contenga el valor de uno se
    // descarta en silencio, y la huella o el sha256 vacíos rompen el deploy en cada reintento.
    expect(build).not.toMatch(/\n {4}outputs:/)
    expect(build).toContain('secrets.DEPLOY_PORT')
    for (const body of [deploy, discard]) expect(body).not.toContain('needs.build-app.outputs')
    // Viajan por el servidor, en un archivo al lado del tarball, escrito después de subirlo.
    const record = 'RECORD=".cache/cambio-uruguay-deploy/app-$GITHUB_SHA.meta"'
    expect(build).toContain(record)
    expect(build).toContain('REMOTE=".cache/cambio-uruguay-deploy/app-$GITHUB_SHA.tgz"')
    expect(build.indexOf(record)).toBeGreaterThan(build.indexOf("cat > '$REMOTE'"))
    expect(deploy).toContain(record)
    expect(deploy).toContain(`"cat -- '$RECORD' && rm -f -- '$RECORD'"`)
    // El tarball puede ser el que subió el PR: el registro dice con qué SHA.
    expect(build).toContain("printf 'fingerprint=%s\\nsha256=%s\\nbuild=%s\\n'")
    expect(deploy).toContain('REMOTE=".cache/cambio-uruguay-deploy/app-$BUILD.tgz"')
    expect(deploy).toContain('[[ "$build" =~ ^[0-9a-f]{40}$ ]]')
    // Validados antes de llegar a una línea de comando.
    expect(deploy).toContain('[[ "$fp" =~ ^[0-9a-f]{64}$ ]]')
    expect(deploy).toContain("if: steps.record.outputs.built == 'true'")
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

  it('borra los app-*.tgz de más de una hora, salvo el que esta corrida publica', () => {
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
    for (const name of ['app-old.tgz', 'app-old.meta', 'app-propio.tgz', 'otro-old.tgz']) {
      writeFileSync(join(cache, name), 'x')
      utimesSync(join(cache, name), old, old)
    }
    writeFileSync(join(cache, 'app-new.tgz'), 'x')
    writeFileSync(join(cache, 'app-new.meta'), 'x')
    const runner = join(home, 'purge.sh')
    writeFileSync(runner, ['set -euo pipefail', script.slice(start, end)].join('\n'))
    const shell = (path: string) =>
      process.platform === 'win32'
        ? path.replace(/\\/g, '/').replace(/^([A-Z]):/i, (_, d: string) => `/${d.toLowerCase()}`)
        : path
    const result = spawnSync(bash, [shell(runner)], {
      // El build de un PR que esperó la cola de deploys puede tener más de una hora.
      env: {
        ...process.env,
        HOME: shell(home),
        ARTIFACT: `${shell(cache)}/app-propio.tgz`,
      },
      encoding: 'utf8',
      timeout: 20_000,
    })
    expect(result.status, result.stderr).toBe(0)
    const left = spawnSync(bash, ['-c', `ls "${shell(cache)}"`], { encoding: 'utf8' }).stdout
    expect(left.split('\n').filter(Boolean).sort()).toEqual([
      'app-new.meta',
      'app-new.tgz',
      'app-propio.tgz',
      'otro-old.tgz',
    ])
  }, 30_000)
})
