// La página de un directorio paginado: qué se lee de la URL y adónde va cuando no existe.
//
// Medido el 21/12/2026 en producción: `/autos-usados-uruguay?page=600` servía la página 1 (878
// páginas reales), `/venta-viviendas-uruguay?page=600` la 500 con «Página 500 de 940», y
// `/alquileres-uruguay?page=99999` «No encontramos alquileres con estos filtros» sin filtros.

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import {
  DIRECTORY_MAX_PAGE,
  directoryPage,
  directoryPageCount,
  pageWithinResults,
} from '~/utils/pageWithinResults'
import { normalizeCarOpportunityQuery, normalizeCarsQuery } from '~/utils/cars'
import { normalizeCarRiskQuery } from '~/utils/carsRisk'
import { carPartsNormalizeQuery } from '~/utils/carPartsDirectory'
import { computerDealNormalizeQuery, computerNormalizeQuery } from '~/utils/computadoras'
import { contenedorNormalize } from '~/utils/contenedores'
import { depositoNormalize } from '~/utils/depositos'
import { cortacespedNormalizeQuery } from '~/utils/cortacesped'
import { solarEquipmentNormalize } from '~/utils/solarEquipment'
import { tecnologiaNormalizeQuery } from '~/utils/tecnologia'
import { equiparProductosNormalize } from '~/utils/equiparProductos'
import { motoNormalizeQuery } from '~/utils/motos'
import { normalizePropertySalesQuery } from '~/utils/propertySales'

describe('directoryPage', () => {
  it('lee la página escrita y la recorta sólo al tope de cordura', () => {
    expect(directoryPage('600')).toBe(600)
    expect(directoryPage(940)).toBe(940)
    expect(directoryPage('99999')).toBe(DIRECTORY_MAX_PAGE)
    expect(directoryPage(['7', '8'])).toBe(7)
  })

  it('lo que no es una página es la primera', () => {
    for (const value of [undefined, null, '', 'abc', '0', '-3', 'NaN', {}, '3.5', '1e3'])
      expect(directoryPage(value)).toBe(1)
    expect(directoryPage('123456789012345')).toBe(DIRECTORY_MAX_PAGE)
  })
})

describe('pageWithinResults', () => {
  it('una página que existe se queda', () => {
    expect(pageWithinResults(600, 21_060, 24)).toBe(600)
    expect(pageWithinResults(1, 0, 24)).toBe(1)
  })

  it('pasado el final va a la última página real, no a la primera', () => {
    expect(directoryPageCount(21_060, 24)).toBe(878)
    expect(pageWithinResults(10_000, 21_060, 24)).toBe(878)
    expect(pageWithinResults(3121, 74_871, 24)).toBe(3120)
  })

  it('una búsqueda vacía tiene una sola página: la primera', () => {
    expect(pageWithinResults(5, 0, 24)).toBe(1)
    expect(directoryPageCount(0, 24)).toBe(1)
  })
})

describe('los directorios leen la página igual', () => {
  // Hasta el 21/12/2026 autos y motos convertían todo lo mayor a 500 en la página 1, y ventas lo
  // recortaba a 500: con 878 y 940 páginas reales, el final del catálogo no se podía recorrer.
  it.each([
    ['autos', (page: string) => normalizeCarsQuery({ page }).page],
    ['motos', (page: string) => motoNormalizeQuery({ page }).page],
    ['ventas', (page: string) => normalizePropertySalesQuery({ page }).page],
    ['autos con riesgo', (page: string) => normalizeCarRiskQuery({ page }).page],
    ['oportunidades de autos', (page: string) => normalizeCarOpportunityQuery({ page }).page],
    ['computadoras', (pagina: string) => computerNormalizeQuery({ pagina }).pagina],
    [
      'oportunidades de computadoras',
      (pagina: string) => computerDealNormalizeQuery({ pagina }).pagina,
    ],
    ['cortadoras', (pagina: string) => cortacespedNormalizeQuery({ pagina }).pagina],
    ['contenedores', (pagina: string) => contenedorNormalize({ pagina }).pagina],
    ['tecnologia', (pagina: string) => tecnologiaNormalizeQuery({ pagina }, 'consola').pagina],
    ['depositos', (pagina: string) => depositoNormalize({ pagina }).pagina],
    ['equipos solares', (pagina: string) => solarEquipmentNormalize({ pagina }).pagina],
    ['repuestos', (pagina: string) => carPartsNormalizeQuery({ pagina }).pagina],
    ['equipar', (page: string) => equiparProductosNormalize({ page }).page],
  ])('%s: la página 600 es la 600', (_name, read) => {
    expect(read('600')).toBe(600)
    expect(read('99999')).toBe(DIRECTORY_MAX_PAGE)
    expect(read('x')).toBe(1)
  })

  it('ninguna página de directorio vuelve a recortar su cantidad de páginas a mano', () => {
    const appDir = fileURLToPath(new URL('../../', import.meta.url))
    for (const file of [
      'components/cars/Directory.vue',
      'components/motos/Directory.vue',
      'components/rentals/Directory.vue',
      'pages/autos-chocados-y-con-deuda-uruguay.vue',
      'pages/oportunidades-autos-usados-uruguay.vue',
      'components/computadoras/Results.vue',
      'pages/oportunidades-computadoras-usadas-uruguay.vue',
      'pages/componentes-pc-uruguay/index.vue',
      'components/cortacesped/Directory.vue',
      'components/contenedores/Directory.vue',
      'components/tecnologia/Directory.vue',
      'components/depositos/Directory.vue',
      'pages/paneles-solares-uruguay/equipos.vue',
      'components/repuestos/Directory.vue',
      'components/equipar/Directorio.vue',
      'components/residenciales/Directory.vue',
      'components/negocios/Directory.vue',
    ]) {
      const source = readFileSync(appDir + file, 'utf8')
      expect(source, file).toContain('directoryPageCount(')
      expect(source, file).toContain('usePageWithinResults(')
      expect(source, file).not.toMatch(/Math\.min\(\s*(200|500)\s*,\s*Math\.ceil/)
      expect(source, file).not.toMatch(/Math\.ceil\([^)]*total[^)]*perPage\)/)
    }
    expect(readFileSync(appDir + 'components/property-sales/Directory.vue', 'utf8')).toContain(
      'usePageWithinResults('
    )
  })
})
