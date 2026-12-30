import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createResolver, defineNuxtModule } from '@nuxt/kit'
import { announceBuild, delegateBuild, type BuildPart } from './parallel-build/stub'
import { startWorker } from './parallel-build/workers'

/**
 * `nuxt build` in three processes: the browser bundle, the server bundle and Nitro.
 *
 * Nuxt runs them one after the other in one process. Measured on 2026-12-29 on the runner that
 * deploys: 490 s, about 200 of them spent by V8 collecting garbage, because each stage works with the
 * memory of the previous ones still alive (docs/app/BUILD_MEMORY.md). Here two workers
 * (scripts/build-part.mjs) load the same Nuxt project and each runs one Vite build, at the same time;
 * this process waits for both and then runs Nitro with a heap of its own.
 *
 * Only with NUXT_PARALLEL_BUILD=1 (CI). Without it, `nuxt build` is Nuxt's own.
 */
export default defineNuxtModule({
  meta: { name: 'parallel-build' },
  setup(_options, nuxt) {
    if (nuxt.options.dev || nuxt.options._prepare) return
    const part = process.env.NUXT_BUILD_PART as BuildPart | undefined
    if (!part && process.env.NUXT_PARALLEL_BUILD !== '1') return
    const { resolve } = createResolver(import.meta.url)

    // Registered last, so the config is final: other modules add their plugins in the same hook.
    if (part) {
      nuxt.hook('modules:done', () => {
        nuxt.hook('vite:configResolved', (config, { isClient }) => {
          if (isClient !== (part === 'client')) delegateBuild(config as never)
          else announceBuild(config as never, () => process.send?.('built', () => process.exit(0)))
        })
      })
      return
    }

    const heapMb = process.env.NUXT_BUILD_PART_HEAP_MB || '7168'
    const { NODE_OPTIONS: _heapOfThisProcess, ...env } = process.env
    const worker = (name: BuildPart) =>
      startWorker(resolve('../scripts/build-part.mjs'), name, {
        cwd: nuxt.options.rootDir,
        // The id is random per process, and both bundles carry it.
        env: { ...env, NUXT_BUILD_PART: name, NUXT_BUILD_ID: nuxt.options.buildId },
        execArgv: [`--max-old-space-size=${heapMb}`, '--max-semi-space-size=128'],
      })
    const workers = { client: worker('client'), server: worker('server') }
    const outputs = { client: 'dist/client/manifest.json', server: 'dist/server/server.mjs' }
    const wait = async (name: BuildPart) => {
      const start = Date.now()
      // Either one failing ends the build at once, not after the other finishes.
      await Promise.race([
        workers[name].built,
        Promise.all([workers.client.built, workers.server.built]),
      ])
      const output = join(nuxt.options.buildDir, outputs[name])
      if (!existsSync(output)) throw new Error(`[parallel-build] ${name}: falta ${output}`)
      console.log(`[parallel-build] ${name} listo (${Math.round((Date.now() - start) / 1000)} s)`)
    }

    // Here `.nuxt` is complete and no module writes any more: only now do the workers read it.
    nuxt.hook('build:before', async () => {
      await Promise.all([workers.client.ready, workers.server.ready])
      workers.client.start()
      workers.server.start()
    })
    nuxt.hook('modules:done', () => {
      nuxt.hook('vite:configResolved', (config, { isClient }) =>
        delegateBuild(config as never, () => wait(isClient ? 'client' : 'server'))
      )
    })
  },
})
