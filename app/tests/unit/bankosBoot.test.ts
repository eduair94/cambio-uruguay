/**
 * El arranque de /descuentos-con-tarjeta-uruguay (utils/bankosBoot.ts): el script pre-pintado marca
 * <html> cuando el navegador ya tiene tarjetas, y la página usa la marca para pintar desde el
 * primer cuadro lo que va a quedar (esqueleto del mapa en vez de la guía, selector plegado en un
 * teléfono). Medido en producción el 21/12/2026, sin esto: 0,13 de CLS en escritorio y 0,20 en un
 * teléfono para quien vuelve con tarjetas guardadas.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import { BANKOS_CARDS_STORAGE_KEY } from '../../utils/bankos'
import { BANKOS_BOOT_ATTR, BANKOS_BOOT_SCRIPT } from '../../utils/bankosBoot'

const PAGE = readFileSync(
  join(__dirname, '..', '..', 'pages', 'descuentos-con-tarjeta-uruguay', 'index.vue'),
  'utf8'
)

interface Scene {
  stored?: string | null
  search?: string
  readyState?: string
  /** El almacenamiento tira al leer (modo privado estricto, cookies bloqueadas). */
  blocked?: boolean
}

function run({ stored = null, search = '', readyState = 'loading', blocked = false }: Scene) {
  const attrs: Record<string, string> = {}
  const window = {
    localStorage: {
      getItem(name: string) {
        if (blocked) throw new Error('blocked')
        return name === BANKOS_CARDS_STORAGE_KEY ? stored : null
      },
    },
    location: { search },
  }
  const document = {
    readyState,
    documentElement: {
      setAttribute(name: string, value: string) {
        attrs[name] = value
      },
    },
  }
  runInNewContext(BANKOS_BOOT_SCRIPT, { window, document })
  return BANKOS_BOOT_ATTR in attrs
}

describe('BANKOS_BOOT_SCRIPT', () => {
  it('marca a quien ya tiene tarjetas guardadas', () => {
    expect(run({ stored: '["itau_credit","brou_debit"]' })).toBe(true)
  })

  it('no marca a quien llega sin tarjetas', () => {
    expect(run({})).toBe(false)
    expect(run({ stored: '[]' })).toBe(false)
    expect(run({ stored: '{"itau_credit":true}' })).toBe(false)
  })

  it('marca un enlace que trae tarjetas o un banco, aunque no haya nada guardado', () => {
    expect(run({ search: '?tarjetas=itau_credit' })).toBe(true)
    expect(run({ search: '?utm_source=x&banco=itau' })).toBe(true)
    expect(run({ search: '?banco=' })).toBe(false)
    expect(run({ search: '?q=banco' })).toBe(false)
  })

  it('no rompe ni marca con el almacenamiento bloqueado o corrupto', () => {
    expect(run({ blocked: true })).toBe(false)
    expect(run({ stored: '{not json' })).toBe(false)
  })

  it('sólo marca durante la carga del documento', () => {
    // En una navegación interna el script se inserta después del montaje: la marca quedaría puesta
    // para siempre y, en un teléfono, el selector no se podría abrir.
    expect(run({ stored: '["itau_credit"]', readyState: 'complete' })).toBe(false)
    expect(run({ stored: '["itau_credit"]', readyState: 'interactive' })).toBe(false)
  })

  it('es chico y no trae nada que cierre la etiqueta', () => {
    expect(BANKOS_BOOT_SCRIPT.length).toBeLessThan(500)
    expect(BANKOS_BOOT_SCRIPT).not.toContain('</')
  })
})

describe('la página usa la marca y la saca al montar', () => {
  it('pone el script en el <head>', () => {
    expect(PAGE).toMatch(/innerHTML: BANKOS_BOOT_SCRIPT, tagPosition: 'head'/)
  })

  it('el CSS esconde la guía, muestra el esqueleto y pliega el selector en un teléfono', () => {
    expect(PAGE).toContain(`html[${BANKOS_BOOT_ATTR}] .results-boot {`)
    expect(PAGE).toContain(`html[${BANKOS_BOOT_ATTR}] .results-empty {`)
    expect(PAGE).toMatch(
      new RegExp(
        `@media \\(max-width: 959\\.98px\\) \\{\\s*html\\[${BANKOS_BOOT_ATTR}\\] \\.cards-panel :deep\\(\\.v-expansion-panel-text\\)`
      )
    )
    // Sin la marca el esqueleto no ocupa lugar: quien llega por primera vez ve la guía.
    expect(PAGE).toMatch(/\.results-boot \{\s*display: none;/)
  })

  it('el esqueleto y la guía existen en la plantilla con esas clases', () => {
    expect(PAGE).toMatch(/<div v-if="!booted" class="results-boot[^"]*" aria-hidden="true">/)
    expect(PAGE).toMatch(/<v-card v-if="!selectedBankIds\.length" class="guide results-empty/)
  })

  it('al montar apaga el esqueleto y saca la marca', () => {
    expect(PAGE).toContain('booted.value = true')
    expect(PAGE).toContain('document.documentElement.removeAttribute(BANKOS_BOOT_ATTR)')
  })
})
