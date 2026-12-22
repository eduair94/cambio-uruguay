import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import {
  AD_FREE_HINT_KEY,
  AD_FREE_PREPAINT_ATTR,
  decideFromHint,
  parseHint,
} from '../../utils/adFree'
import { prepaintScript } from './helpers/prepaintScript'

// El borde guarda UN HTML por URL, con las cajas reservadas de los anuncios, la columna del riel
// de escritorio y las entradas «Quitar anuncios» para todos. `viewer` pasa a `free` recién después
// de hidratar, así que a quien aportó la página entera se le reacomodaba en cada carga (reporte
// del dueño, 2026-12-21: CLS 0,34 en /descuentos-con-tarjeta-uruguay; el riel solo, 0,13). Un
// script del <head> marca <html data-cu-adfree> antes de pintar y el CSS no pinta nada de eso.

const SCRIPT = prepaintScript('PREPAINT_ADFREE_SCRIPT')
const APP = join(__dirname, '..', '..')
const read = (path: string): string => readFileSync(join(APP, path), 'utf8')

/** Corre el script contra un documento falso y dice si dejó la marca. */
function marks(stored: string | null, storageThrows = false): boolean {
  const attrs: Record<string, string> = {}
  runInNewContext(SCRIPT, {
    JSON,
    Date,
    window: {
      localStorage: {
        getItem: (key: string) => {
          if (storageThrows) throw new Error('SecurityError')
          return key === AD_FREE_HINT_KEY ? stored : null
        },
      },
    },
    document: {
      documentElement: {
        setAttribute: (name: string, value: string) => (attrs[name] = value),
      },
    },
  })
  return AD_FREE_PREPAINT_ATTR in attrs
}

const now = new Date()
const inDays = (days: number) => new Date(now.getTime() + days * 86_400_000).toISOString()
const hint = (value: unknown) => JSON.stringify(value)

describe('la marca «sin anuncios» antes de pintar', () => {
  const cases: Array<[string, string | null]> = [
    ['sin marcador', null],
    ['donante con período vigente', hint({ uid: 'u1', until: inDays(30), checkedAt: inDays(-1) })],
    [
      'cuenta del sitio (sin fin)',
      hint({ uid: 'u1', until: '2999-01-01T00:00:00.000Z', checkedAt: inDays(0) }),
    ],
    ['período vencido ayer', hint({ uid: 'u1', until: inDays(-1), checkedAt: inDays(0) })],
    ['cuenta sin aporte', hint({ uid: 'u1', until: null, checkedAt: inDays(0) })],
    ['sin uid', hint({ uid: '', until: inDays(30), checkedAt: inDays(0) })],
    ['sin checkedAt', hint({ uid: 'u1', until: inDays(30) })],
    ['fecha rota', hint({ uid: 'u1', until: 'mañana', checkedAt: inDays(0) })],
    ['until con otro tipo', hint({ uid: 'u1', until: 4102444800000, checkedAt: inDays(0) })],
    ['JSON roto', '{uid:'],
    ['otra cosa guardada', '"free"'],
  ]

  it.each(cases)('%s: marca sólo si la regla del plugin dice «free»', (_name, stored) => {
    // La misma decisión que toma plugins/ad-free.client.ts al estar lista la app. Un marcador que
    // parseHint rechaza por un campo que el script no mira (checkedAt) puede marcar de más sólo
    // si igual tiene uid y un período vigente: ahí el plugin lo corrige al hidratar.
    const parsed = parseHint(stored)
    const free = decideFromHint(parsed, new Date()).status === 'free'
    if (parsed) expect(marks(stored)).toBe(free)
    else if (marks(stored)) expect(JSON.parse(stored!)).toMatchObject({ uid: 'u1' })
  })

  it('marca al donante y a nadie más', () => {
    expect(marks(cases[1]![1])).toBe(true)
    expect(marks(cases[2]![1])).toBe(true)
    for (const index of [0, 3, 4, 5, 7, 8, 9, 10]) expect(marks(cases[index]![1])).toBe(false)
  })

  it('con el almacenamiento bloqueado no marca ni rompe', () => {
    expect(marks(null, true)).toBe(false)
  })

  it('lee la clave y escribe la marca que usa el resto del sitio', () => {
    expect(SCRIPT).toContain(`"${AD_FREE_HINT_KEY}"`)
    expect(SCRIPT).toContain(`"${AD_FREE_PREPAINT_ATTR}"`)
    expect(read('nuxt.config.ts')).toMatch(
      /\{ innerHTML: PREPAINT_ADFREE_SCRIPT, tagPosition: 'head' \}/
    )
  })
})

describe('lo que la marca deja sin pintar', () => {
  const critical = read('assets/css/critical.css')
  const layout = read('layouts/default.vue')

  it('las cajas de anuncio y lo que sólo ve quien recibe anuncios, en el CSS crítico', () => {
    const rule = critical.match(
      /html\[data-cu-adfree\] \.cu-ad,\s*html\[data-cu-adfree\] \.cu-ads-only \{([^}]*)\}/
    )
    expect(rule?.[1]).toMatch(/display:\s*none\s*!important/)
    expect(read('components/AdSlot.vue')).toMatch(/class="cu-ad"/)
  })

  it.each([
    'components/AdFreeHeaderButton.vue',
    'components/AdFreeLink.vue',
    'components/AntojoPromo.vue',
    'components/SponsoredCasaRow.vue',
    'pages/index.vue',
  ])('%s marca su pieza con cu-ads-only', path => {
    // Todo lo que tiene `v-if` sobre viewerShowsAds se va al hidratar: si no lleva la clase,
    // vuelve el salto para quien aportó.
    expect(read(path)).toMatch(/class="[^"]*\bcu-ads-only\b/)
  })

  it('la columna del riel no se parte, y el ancho de la página no depende del riel', () => {
    expect(layout).toMatch(
      /html\[data-cu-adfree\] \.container_custom--rail \{\s*display: block;\s*\}/
    )
    // Hasta el 21/12/2026 la columna centrada se ensanchaba sólo al lado del riel, y acá se
    // deshacía para quien no lo tiene. Ahora toma todo el ancho siempre: si una regla volviera a
    // atarla al riel, la página saltaría de ancho al hidratar.
    expect(layout).not.toMatch(
      /\.container_custom--rail\s*>\s*(?::not\([^)]*\)\s*>\s*)?\.v-container/
    )
  })

  it('el plugin la mantiene al día con el veredicto del servidor', () => {
    const plugin = read('plugins/ad-free.client.ts')
    expect(plugin).toMatch(/toggleAttribute\(AD_FREE_PREPAINT_ATTR, status === 'free'\)/)
    // `unknown` no la toca: es lo que decidió el script antes de pintar.
    expect(plugin).toMatch(/if \(status === 'unknown'\) return/)
  })
})
