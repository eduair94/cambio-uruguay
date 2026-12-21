import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  CLUSTER_TASK_WORKERS,
  PER_WORKER_TASKS,
  keepScheduledTasksFor,
  workerInstanceIndex,
  workerRunsTask,
  workerStaggerMs,
} from '../../server/utils/workerInstance'

// 2026-12-21: el app pasó de dos a cuatro workers porque dos no alcanzaban para el rastreo (ver
// server/utils/workerInstance.ts). Tres cosas lo hacen seguro y las tres se pierden fácil:
//   1. Las tareas del sitio (correo, avisos, Telegram) siguen corriendo en los mismos dos workers
//      de antes; los nuevos sólo calientan su memoria. `telegram:summary` no tiene guarda propia.
//   2. Los trabajos pesados que todos repiten (rearmar el catálogo del ranking) se escalonan por
//      worker, no por `% 2`: con cuatro, el 0 y el 2 rearmaban juntos.
//   3. `pm2 startOrReload` no cambia la cantidad de instancias: deploy.sh la aplica con `pm2 scale`.
const root = resolve(__dirname, '../..')

function scheduledNames(): string[] {
  const config = readFileSync(resolve(root, 'nuxt.config.ts'), 'utf8')
  const start = config.indexOf('scheduledTasks: {')
  const block = config.slice(start, config.indexOf('\n    },', start))
  return [...block.matchAll(/'[^']+':\s*\[([^\]]*)\]/g)].flatMap(match =>
    [...match[1]!.matchAll(/'([^']+)'/g)].map(task => task[1]!)
  )
}

describe('workerInstanceIndex', () => {
  it('reads pm2 NODE_APP_INSTANCE and falls back to 0', () => {
    expect(workerInstanceIndex({ NODE_APP_INSTANCE: '3' })).toBe(3)
    expect(workerInstanceIndex({})).toBe(0)
    expect(workerInstanceIndex({ NODE_APP_INSTANCE: '-1' })).toBe(0)
    expect(workerInstanceIndex({ NODE_APP_INSTANCE: 'x' })).toBe(0)
    expect(workerInstanceIndex({ NODE_APP_INSTANCE: '1.5' })).toBe(0)
  })
})

describe('scheduled tasks per worker', () => {
  const schedule = () => [
    { cron: '*/10 * * * *', tasks: ['alerts:check'] },
    { cron: '51,56 * * * *', tasks: ['rentals:directory-warm'] },
    { cron: '0 11 * * *', tasks: ['telegram:summary', 'rentals:fit-warm'] },
  ]

  it('the first workers keep every task, exactly as with two workers', () => {
    for (let instance = 0; instance < CLUSTER_TASK_WORKERS; instance++) {
      const list = schedule()
      expect(keepScheduledTasksFor(list, instance)).toEqual([])
      expect(list).toEqual(schedule())
    }
  })

  it('the others keep only the in-memory warms, in place', () => {
    const list = schedule()
    expect(keepScheduledTasksFor(list, CLUSTER_TASK_WORKERS).sort()).toEqual([
      'alerts:check',
      'telegram:summary',
    ])
    expect(list.map(entry => entry.tasks)).toEqual([
      [],
      ['rentals:directory-warm'],
      ['rentals:fit-warm'],
    ])
  })

  it('every per-worker task is a real scheduled task, and nothing else runs everywhere', () => {
    const scheduled = new Set(scheduledNames())
    expect(scheduled.size).toBeGreaterThan(10)
    for (const name of PER_WORKER_TASKS) expect(scheduled.has(name), name).toBe(true)
    const everywhere = [...scheduled].filter(name => workerRunsTask(name, 99))
    expect(everywhere.sort()).toEqual([...PER_WORKER_TASKS].sort())
  })
})

describe('workerStaggerMs', () => {
  it('gives each of four workers its own slot inside the window', () => {
    const slots = [0, 1, 2, 3].map(instance => workerStaggerMs(instance, 75_000, 300_000))
    expect(slots).toEqual([0, 75_000, 150_000, 225_000])
  })
})

describe('the cluster size reaches the runtime', () => {
  it('declares more workers than those that run the site tasks', () => {
    const { apps } = createRequire(import.meta.url)('../../ecosystem.config.cjs')
    const worker = apps.find((app: { name: string }) => app.name === 'cambio-uruguay')
    expect(Number(worker.instances)).toBeGreaterThanOrEqual(CLUSTER_TASK_WORKERS)
  })

  it('deploy.sh scales to the declared count after startOrReload and before the health check', () => {
    const source = readFileSync(resolve(root, 'scripts/deploy.sh'), 'utf8')
    const reload = source.search(/^pm2 startOrReload /m)
    const scale = source.search(/^scale_to_declared$/m)
    const health = source.search(/^\s*if ! wait_healthy; then/m)
    expect(reload).toBeGreaterThan(-1)
    expect(scale).toBeGreaterThan(reload)
    expect(health).toBeGreaterThan(scale)
    expect(source).toMatch(/pm2 scale "\$PM2_NAME" "\$want"/)
  })
})
