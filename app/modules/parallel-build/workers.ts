import { fork, type ChildProcess } from 'node:child_process'
import type { BuildPart } from './stub'

export interface PartWorker {
  /** The worker loaded Nuxt and waits for `start`. Rejects if it dies first. */
  ready: Promise<void>
  /** Its half of the build is on disk. Rejects if it dies first. */
  built: Promise<void>
  start: () => void
}

export function startWorker(
  script: string,
  part: BuildPart,
  options: { cwd: string; env: NodeJS.ProcessEnv; execArgv: string[] }
): PartWorker {
  const child: ChildProcess = fork(script, [part], options)
  const wait = (message: string): Promise<void> =>
    new Promise((resolve, reject) => {
      child.on('message', got => {
        if (got === message) resolve()
      })
      child.once('error', reject)
      child.once('exit', (code, signal) =>
        reject(
          new Error(`[parallel-build] ${part}: salió con ${signal ?? code} antes de «${message}»`)
        )
      )
    })
  const ready = wait('ready')
  const built = wait('built')
  // Both are awaited later; a worker that dies meanwhile must not be an unhandled rejection.
  ready.catch(() => {})
  built.catch(() => {})
  return { ready, built, start: () => child.send('start') }
}
