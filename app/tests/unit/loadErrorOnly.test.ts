import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'

// During the API outage of 2026-12-23 `/sucursales/brou` told its readers
// `[GET] "https://api.cambio-uruguay.com/…": <no response>` and offered nothing to press.
const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')

describe('a failed load', () => {
  it('never prints the error object to the reader', () => {
    const files = glob.sync('{pages,components,layouts}/**/*.vue', { cwd: appRoot, absolute: true })
    const offenders = files.flatMap(file => {
      const source = readFileSync(file, 'utf8')
      const markup = source.slice(source.indexOf('<template'), source.lastIndexOf('</template>'))
      return [...markup.matchAll(/\{\{[^}]*\berror\??\.(?:message|statusMessage)\b[^}]*\}\}/g)].map(
        match => `${relative(appRoot, file).replaceAll('\\', '/')}: ${match[0]}`
      )
    })
    expect(offenders, 'use <LoadError @retry="refresh()" />').toEqual([])
  })
})
