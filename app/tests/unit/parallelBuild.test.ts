import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { build } from 'vite'
import { announceBuild, delegateBuild, STUB_ID } from '../../modules/parallel-build/stub'
import { startWorker } from '../../modules/parallel-build/workers'

// modules/parallel-build.ts parte `nuxt build` en tres procesos. Lo que no puede pasar: que el
// proceso principal siga antes de que el otro haya terminado de escribir, que un proceso muerto
// parezca un build terminado, o que el build vacío del principal borre los archivos del otro.
const dir = mkdtempSync(join(tmpdir(), 'cu-parallel-build-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const run = (config: object) =>
  build({ configFile: false, logLevel: 'silent', root: dir, ...config }) as Promise<unknown>

describe('el build que se delega', () => {
  it('no escribe nada ni vacía la carpeta, y espera al otro proceso', async () => {
    const steps: string[] = []
    const config = { build: { outDir: join(dir, 'out'), emptyOutDir: true }, plugins: [] }
    delegateBuild(config, async () => {
      await new Promise(resolve => setTimeout(resolve, 30))
      steps.push('el otro terminó')
    })
    config.plugins.push({ name: 'fin', closeBundle: () => void steps.push('cierra') } as never)
    expect(config.build).toMatchObject({ write: false, emptyOutDir: false, manifest: false })
    const result = (await run(config)) as { output: { facadeModuleId?: string }[] }
    expect(steps).toEqual(['el otro terminó', 'cierra'])
    expect(result.output.map(chunk => chunk.facadeModuleId)).toContain(STUB_ID)
  })

  it('falla si el otro falló', async () => {
    const config = { build: {}, plugins: [] }
    delegateBuild(config, () => Promise.reject(new Error('server: salió con 1')))
    await expect(run(config)).rejects.toThrow('salió con 1')
  })
})

describe('el aviso de que un build terminó', () => {
  const entry = join(dir, 'entry.js')
  writeFileSync(entry, 'export const uno = 1')
  const config = (plugins: unknown[]) => ({
    build: { outDir: join(dir, 'real'), rollupOptions: { input: entry } },
    plugins,
  })

  it('llega después del último plugin, aunque sea lento', async () => {
    const steps: string[] = []
    const real = config([
      {
        name: 'lento',
        async writeBundle() {
          await new Promise(resolve => setTimeout(resolve, 30))
          steps.push('escribe')
        },
        async closeBundle() {
          await new Promise(resolve => setTimeout(resolve, 30))
          steps.push('cierra')
        },
      },
    ])
    announceBuild(real as never, () => steps.push('avisa'))
    await run(real)
    expect(steps).toEqual(['escribe', 'cierra', 'avisa'])
  })

  it('no llega si el build falló', async () => {
    let told = false
    const broken = config([
      {
        name: 'roto',
        renderChunk() {
          throw new Error('roto')
        },
      },
    ])
    announceBuild(broken as never, () => (told = true))
    await expect(run(broken)).rejects.toThrow('roto')
    expect(told).toBe(false)
  })
})

describe('el proceso que compila', () => {
  const worker = (code: string) => {
    const script = join(dir, `w${Math.random().toString(36).slice(2)}.mjs`)
    writeFileSync(script, code)
    return startWorker(script, 'server', { cwd: dir, env: process.env, execArgv: [] })
  }

  it('avisa que está listo, espera la orden y avisa que terminó', async () => {
    const part = worker(
      `process.on('message', m => m === 'start' && process.send('built', () => process.exit(0)))
       process.send('ready')`
    )
    await part.ready
    part.start()
    await part.built
  })

  it('muerto a mitad de camino es un error, nunca un build terminado', async () => {
    const part = worker(`process.send('ready', () => process.exit(137))`)
    await part.ready
    await expect(part.built).rejects.toThrow('server: salió con 137 antes de «built»')
  })
})
