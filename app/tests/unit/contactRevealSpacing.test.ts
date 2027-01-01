import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// La tarjeta «Contactar al vendedor» traía `margin-top: 24px`, y las fichas de autos y computadoras
// ya separan sus bloques con `gap: 24px`: en una grilla los márgenes no se colapsan, así que
// quedaban 48 px arriba y 24 abajo (2026-12-31). El aire de afuera lo pone quien usa la tarjeta.
const read = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')

describe('el aire de la tarjeta de contacto', () => {
  it('no trae margen exterior propio', () => {
    const rule = /^\.contact-reveal \{([^}]*)\}/m.exec(read('components/ContactReveal.vue'))?.[1]
    expect(rule).toContain('padding')
    expect(rule).not.toMatch(/margin/)
  })

  it('en un contenedor sin `gap`, el margen lo pone la página', () => {
    const uses: [string, RegExp][] = [
      ['pages/motos-usadas-uruguay/aviso/[key].vue', /<DirectoryAdvertPhone[^>]*class="mt-6"/],
      ['pages/venta-viviendas-uruguay/[key].vue', /<PropertyPhoneReveal[^>]*class="mt-6"/],
      ['components/property-sales/MapDetail.vue', /<PropertyPhoneReveal[^>]*class="my-6"/],
      ['components/rentals/MapPropertyDetail.vue', /<PropertyPhoneReveal[^>]*class="my-6"/],
      ['pages/alquileres/[key].vue', /\.rental-page__phone \{\s*margin-block: 20px;/],
    ]
    for (const [path, pattern] of uses) expect(read(path), path).toMatch(pattern)
  })
})
