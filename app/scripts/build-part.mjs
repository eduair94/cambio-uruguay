// One of the two Vite builds of `nuxt build`, in its own process. modules/parallel-build.ts starts
// it; it is not a command to run by hand.
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import process from 'node:process'

process.env.NODE_ENV = 'production'

// Nuxt writes its templates to `.nuxt` on every start. The parent has already written the same
// files, and the other worker may be reading them: a file that would not change is left alone.
const write = fs.writeFileSync
fs.writeFileSync = (path, data, options) => {
  if (typeof path === 'string' && typeof data === 'string') {
    try {
      if (fs.readFileSync(path, 'utf8') === data) return
    } catch {
      // It does not exist yet.
    }
  }
  write(path, data, options)
}
syncBuiltinESMExports()

// Without the parent nobody would read the result.
process.on('disconnect', () => process.exit(1))

const { build, loadNuxt } = await import('nuxt')
const cwd = process.cwd()
const nuxt = await loadNuxt({
  cwd,
  dotenv: { cwd },
  overrides: { buildId: process.env.NUXT_BUILD_ID },
})
const started = new Promise(resolve => {
  process.once('message', resolve)
})
process.send('ready')
await started
// Ends in process.exit(0) as soon as this part's files are on disk; reaching the next line is an error.
await build(nuxt)
console.error(`[build-part] ${process.env.NUXT_BUILD_PART}: el build terminó sin avisar`)
process.exit(1)
