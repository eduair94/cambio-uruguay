import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { scrollMotion } from '../../utils/motionPresets'

/**
 * Un desplazamiento que arranca el sitio respeta «reducir movimiento». Un `behavior: 'smooth'`
 * escrito a mano lo ignora (la regla CSS `scroll-behavior` no alcanza a un comportamiento pedido
 * desde JS): había doce en once archivos, uno en /descuentos-con-tarjeta-uruguay (21/12/2026).
 */
const APP = resolve(__dirname, '../..')
const DIRS = ['pages', 'components', 'composables', 'layouts', 'plugins']

function sources(dir: string): string[] {
  let out: string[] = []
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) out = out.concat(sources(path))
    else if (/\.(?:vue|ts)$/.test(name)) out.push(path)
  }
  return out
}

describe('scrollMotion', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('suave por defecto, instantáneo con «reducir movimiento»', () => {
    const media = (matches: boolean) => ({ matchMedia: () => ({ matches }) })
    vi.stubGlobal('window', media(false))
    expect(scrollMotion()).toBe('smooth')
    vi.stubGlobal('window', media(true))
    expect(scrollMotion()).toBe('auto')
  })

  it('nadie escribe `behavior: smooth` a mano', () => {
    const offenders = DIRS.flatMap(dir => sources(resolve(APP, dir))).filter(file =>
      /behavior:\s*['"]smooth['"]/.test(readFileSync(file, 'utf8'))
    )
    expect(offenders.map(f => f.slice(APP.length + 1))).toEqual([])
  })
})
