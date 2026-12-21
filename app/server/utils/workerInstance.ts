/**
 * Qué worker del cluster de pm2 es este proceso, y qué le toca hacer además de atender pedidos.
 *
 * El app corre en modo cluster (`app/ecosystem.config.cjs`, `instances`). Hasta el 2026-12-21 eran
 * dos workers, y todo lo que dependía del número de worker lo partía en dos (`% 2`). Ese día se
 * midió el sitio saturado: 664 pedidos en 60 s (11 por segundo, casi todos rastreadores recorriendo
 * fichas de locales en 38 idiomas y sus imágenes OG) contra 160 s de CPU de los dos workers, unos
 * 240 ms por pedido. Dos hilos principales no pasan de ~8-9 pedidos por segundo: la cola crecía sin
 * techo y hasta `/robots.txt` tardaba 20-75 s. Se pasó a cuatro.
 *
 * Las tareas programadas de Nitro corren en TODOS los workers (`startScheduleRunner`), y no todas se
 * coordinan entre procesos: `telegram:summary` no tiene ninguna guarda. Para que sumar workers no
 * multiplique avisos ni escrituras, los dos primeros siguen corriendo todo como antes y los demás
 * sólo calientan su propia memoria ({@link PER_WORKER_TASKS}).
 */

/** Cuántos workers corren las tareas de todo el sitio (correo, avisos, blog…): los de siempre. */
export const CLUSTER_TASK_WORKERS = 2

/**
 * Tareas que llenan una caché EN MEMORIA del proceso: cada worker tiene que correr la suya, porque
 * la de otro worker no le sirve. Todo lo demás es trabajo del sitio y lo hacen sólo los primeros
 * {@link CLUSTER_TASK_WORKERS}.
 */
export const PER_WORKER_TASKS: ReadonlySet<string> = new Set([
  'rentals:directory-warm',
  'rentals:fit-warm',
])

/** El índice de este worker (0, 1, 2…), o 0 fuera de pm2 o con un valor que no es un entero. */
export function workerInstanceIndex(
  env: Readonly<Record<string, string | undefined>> = process.env
): number {
  const instance = Number(env.NODE_APP_INSTANCE ?? 0)
  return Number.isInteger(instance) && instance > 0 ? instance : 0
}

/** Si este worker corre la tarea programada `name`. */
export function workerRunsTask(name: string, instance: number): boolean {
  return instance < CLUSTER_TASK_WORKERS || PER_WORKER_TASKS.has(name)
}

export interface ScheduledTaskEntry {
  cron: string
  tasks: string[]
}

/**
 * Deja en la lista de tareas programadas sólo las que le tocan a este worker, EN EL LUGAR: la
 * lista es la del módulo virtual de Nitro, que `startScheduleRunner()` lee después sin argumentos.
 * Devuelve los nombres que sacó, para el log.
 */
export function keepScheduledTasksFor(schedules: ScheduledTaskEntry[], instance: number): string[] {
  const dropped: string[] = []
  for (const schedule of schedules) {
    const kept = schedule.tasks.filter(name => workerRunsTask(name, instance))
    dropped.push(...schedule.tasks.filter(name => !kept.includes(name)))
    schedule.tasks = kept
  }
  return [...new Set(dropped)]
}

/**
 * Cuánto espera este worker antes de un trabajo pesado que todos repiten a la vez (rearmar un
 * catálogo leyendo cientos de MB de Mongo): `stepMs` por worker, dentro de `windowMs`. Con `% 2`
 * los workers 0 y 2 rearmaban juntos, que es lo que tiró a los dos el 2026-10-10.
 */
export function workerStaggerMs(instance: number, stepMs: number, windowMs: number): number {
  return (instance * stepMs) % windowMs
}
