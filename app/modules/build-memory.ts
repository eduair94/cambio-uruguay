import { createRequire } from 'node:module'
import { defineNuxtModule } from '@nuxt/kit'
import { trimCompilerCaches } from './build-memory/compilerCaches'

/** See build-memory/compilerCaches.ts. */
export default defineNuxtModule({
  meta: { name: 'build-memory' },
  setup(_options, nuxt) {
    // `nuxt dev` compares the previous syntax tree on every hot reload.
    if (nuxt.options.dev) return
    // The CommonJS copy is the one @vitejs/plugin-vue loads and calls through.
    const release = trimCompilerCaches(createRequire(import.meta.url)('vue/compiler-sfc'))
    // Both Vite builds, client and server, are over here; Nitro has not started.
    nuxt.hook('nitro:build:before', () => {
      console.log(`build-memory: ${release()} componentes compilados liberados antes de Nitro`)
    })
  },
})
