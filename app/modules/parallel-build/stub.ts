/** The one module a delegated Vite build compiles in this process. */
export const STUB_ID = '\0parallel-build-stub'

export type BuildPart = 'client' | 'server'

interface BuildOptions {
  write?: boolean
  emptyOutDir?: boolean
  manifest?: boolean | string
  rollupOptions?: { input?: unknown }
}

/** The part of a Vite config this file touches. */
export interface DelegatedConfig {
  build?: BuildOptions
  plugins?: unknown[]
}

/**
 * Turns one of Nuxt's two Vite builds into an empty one that writes nothing and waits for `done`.
 * Nuxt still runs every hook around it (`vite:compiled`, `build:manifest`), with the files the other
 * process left in the same folder.
 */
export function delegateBuild(config: DelegatedConfig, done?: () => Promise<unknown>): void {
  config.build = {
    ...config.build,
    write: false,
    emptyOutDir: false,
    manifest: false,
    // Nuxt's own plugins look the entry up by these two names.
    rollupOptions: { ...config.build?.rollupOptions, input: { entry: STUB_ID, server: STUB_ID } },
  }
  config.plugins = [
    {
      name: 'parallel-build:stub',
      enforce: 'pre',
      async buildStart() {
        await done?.()
      },
      resolveId: (id: string) => (id === STUB_ID ? id : undefined),
      load: (id: string) => (id === STUB_ID ? 'export default {}' : undefined),
    },
    ...(config.plugins ?? []),
  ]
}

/**
 * Calls `finished` when every file of a real build is on disk and every other plugin is done.
 * `closeBundle` alone is not enough: Rollup also calls it when the build failed.
 */
export function announceBuild(config: DelegatedConfig, finished: () => void): void {
  let written = false
  config.plugins = [
    ...(config.plugins ?? []),
    {
      name: 'parallel-build:announce',
      enforce: 'post',
      writeBundle: {
        order: 'post',
        sequential: true,
        handler() {
          written = true
        },
      },
      closeBundle: {
        order: 'post',
        sequential: true,
        handler() {
          if (written) finished()
        },
      },
    },
  ]
}
