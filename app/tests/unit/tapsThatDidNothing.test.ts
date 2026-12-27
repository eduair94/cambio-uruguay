import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Lo que las grabaciones del 24 al 27/12/2026 mostraron tocado sin respuesta, o esperado de más. */
const source = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')

describe('toques sin respuesta', () => {
  it.each(['monopatines-electricos-uruguay', 'bicicletas-electricas-uruguay'])(
    'en la ficha de un modelo de %s, la fila entera abre el aviso y la foto se agranda',
    page => {
      const file = source(`pages/${page}/[modelo].vue`)
      expect(file).toMatch(/class="offer-row__title cu-stretched-link"/)
      // Sin fila posicionada, el enlace estirado cubriría la página entera.
      expect(file).toMatch(/\.offer-row \{\s*position: relative;/)
      expect(file).toMatch(/\.offer-row__meta a \{\s*position: relative;\s*z-index: 1;/)
      expect(file).toContain('<MovilidadModelPhoto')
    }
  )
  it('los descuentos de un emisor ofrecen buscar un comercio desde arriba', () => {
    const file = source('pages/descuentos-con-tarjeta-uruguay/[banco].vue')
    const header = file.slice(0, file.indexOf('</header>'))
    expect(header).toMatch(/<VBtn[^>]*href="#marcas-por-rubro"/)
    expect(file).toContain('id="marcas-por-rubro"')
  })
  it('una tabla filtrada no muestra arriba el total sin filtrar', () => {
    expect(source('components/DataTableTools.vue')).toMatch(
      /v-if="!filtering"\s+class="cu-data-tools__total/
    )
  })
  it('la lista de alquileres espera antes de reintentar un 503', () => {
    expect(source('composables/useRentalsDirectory.ts')).toMatch(/retryDelay: 1500/)
  })
})
