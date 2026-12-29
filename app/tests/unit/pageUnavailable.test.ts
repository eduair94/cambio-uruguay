import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import ts from 'typescript'
import { describe, expect, it, vi } from 'vitest'

// Vitest fija `import.meta.server` en false para todo el proyecto, así que la rama del servidor se
// compila acá con el valor cambiado, igual que en historicoHttpRuntime.test.ts.
const source = readFileSync(resolve(__dirname, '../../composables/usePageUnavailable.ts'), 'utf8')
const { outputText } = ts.transpileModule(source.replaceAll('import.meta.server', 'true'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
})

function run(...args: unknown[]) {
  // Lo que routeRules ya puso en `/casa/**` y `/sucursal/**`.
  const header = { value: 'public, max-age=0, must-revalidate, s-maxage=3600' }
  const setResponseStatus = vi.fn()
  const exports: Record<string, (...values: unknown[]) => void> = {}
  new Function('exports', 'useRequestEvent', 'setResponseStatus', 'useResponseHeader', outputText)(
    exports,
    () => ({}),
    setResponseStatus,
    () => header
  )
  exports.usePageUnavailable!(...args)
  return { cache: header.value, statuses: setResponseStatus.mock.calls.map(call => call[1]) }
}

// El manejador de errores de Nitro sólo cambia el `cache-control` en un 404: sin esto el borde
// guardaba el 503 una hora.
describe('usePageUnavailable', () => {
  it('una lectura que falló sale con 503 y sin guardarse', () => {
    expect(run(true)).toEqual({ cache: 'no-store, max-age=0', statuses: [503] })
  })

  it('con keepStatus la página sigue en 200, pero tampoco se guarda', () => {
    expect(run(true, { keepStatus: true })).toEqual({ cache: 'no-store, max-age=0', statuses: [] })
  })

  it('una lectura buena no toca nada', () => {
    expect(run(false)).toEqual({
      cache: 'public, max-age=0, must-revalidate, s-maxage=3600',
      statuses: [],
    })
  })
})
