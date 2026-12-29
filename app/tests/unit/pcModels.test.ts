// Las piezas de PC por modelo: `/componentes-pc-uruguay/<pieza>` y `…/<modelo>`.
import { describe, expect, it } from 'vitest'
import { PC_FIXTURE_OFFERS } from '../fixtures/pcParts'
import { titleFits } from '../../utils/liveRateSeo'
import type { PcRole, PcStoredOffer } from '../../utils/pcBuilder'
import {
  PC_PIECES,
  pcFilterModels,
  pcModelDescription,
  pcModelFacets,
  pcModelIndexable,
  pcModelKey,
  pcModelPath,
  pcModelMatches,
  pcModelRow,
  pcModelRows,
  pcModelsFiltered,
  pcModelSortsOf,
  pcModelsParams,
  pcModelsQuery,
  pcModelTitle,
  pcPieceDescription,
  pcPieceFaq,
  pcPieceOfRole,
  pcPieceOfSlug,
  pcPieceTiles,
  pcPieceTitle,
  pcSimilarModels,
  pcUsdUyu,
  pcVariants,
} from '../../utils/pcModels'

const BASE = PC_FIXTURE_OFFERS.find(offer => offer.role === 'gpu')!
let serial = 0
const gpu = (slug: string, label: string, priceUsd: number, over: Partial<PcStoredOffer> = {}) => ({
  ...BASE,
  id: `t-${++serial}`,
  slug: `gpu:${slug}`,
  slugs: [`gpu:${slug}`],
  label,
  priceUsd,
  price: priceUsd,
  priceUyu: priceUsd * 40,
  currency: 'USD' as const,
  condition: 'new' as const,
  credible: true,
  currencyInferred: false,
  medianUsd: priceUsd,
  facts: { brand: 'nvidia', year: 2021 },
  score: 40,
  image: null,
  ...over,
})
const used = { condition: 'used' as const }
const OFFERS = [
  gpu('rtx-3060-12gb', 'NVIDIA RTX 3060 12 GB', 300),
  gpu('rtx-3060-8gb', 'NVIDIA RTX 3060 8 GB', 260),
  gpu('rtx-3060', 'NVIDIA RTX 3060', 200, used),
  gpu('rtx-3060', 'NVIDIA RTX 3060', 20, { ...used, credible: false }),
  gpu('rtx-3060', 'NVIDIA RTX 3060', 90, { ...used, currencyInferred: true }),
  gpu('rx-6600', 'AMD RX 6600', 250, { score: 45, facts: { brand: 'amd', year: 2021 } }),
]
const piece = pcPieceOfRole('gpu')!

describe('los modelos de una pieza', () => {
  it('juntan las variantes de memoria y cuentan nuevas y usadas aparte', () => {
    const [first, second] = pcModelRows(OFFERS, 'gpu')
    expect(first).toMatchObject({
      key: 'gpu:rtx-3060',
      segment: 'rtx-3060',
      name: 'RTX 3060',
      brand: 'NVIDIA',
      total: 5,
      new: { count: 2, fromUsd: 260 },
      // Ni el precio imposible ni el de moneda deducida son un «desde».
      used: { count: 3, fromUsd: 200 },
      fromUsd: 200,
    })
    expect(second).toMatchObject({ name: 'RX 6600', total: 1 })
  })

  it('sin un precio creíble no hay «desde»', () => {
    const [row] = pcModelRows([gpu('gt-710', 'NVIDIA GT 710', 5, { credible: false })], 'gpu')
    expect(row).toMatchObject({ total: 1, fromUsd: null })
    expect(pcModelDescription(piece, row!)).not.toContain('desde')
    expect(pcModelIndexable({ ...row!, total: 50 })).toBe(false)
  })

  it('cada variante lleva su cuenta y su precio', () => {
    expect(pcVariants(OFFERS.slice(0, 5))).toEqual([
      { slug: 'gpu:rtx-3060-8gb', gb: 8, count: 1, fromUsd: 260 },
      { slug: 'gpu:rtx-3060-12gb', gb: 12, count: 1, fromUsd: 300 },
      { slug: 'gpu:rtx-3060', gb: null, count: 3, fromUsd: 200 },
    ])
    expect(pcVariants(OFFERS.slice(5))).toEqual([])
  })

  it('la dirección de cada modelo es legible y ninguna se repite', () => {
    expect(pcModelPath('gpu:rtx-3060')).toBe('/componentes-pc-uruguay/placas-de-video/rtx-3060')
    expect(pcModelPath('storage:nvme:1000')).toBe('/componentes-pc-uruguay/discos/nvme-1tb')
    expect(pcModelPath('ram:ddr4:16')).toBe('/componentes-pc-uruguay/memorias-ram/ddr4-16gb')
    expect(pcModelPath('psu:750')).toBe('/componentes-pc-uruguay/fuentes/750w')
    expect(pcModelPath('case:mid')).toBeNull()
    for (const { role } of PC_PIECES) {
      const rows = pcModelRows(PC_FIXTURE_OFFERS, role)
      expect(rows.length, role).toBeGreaterThan(0)
      expect(new Set(rows.map(row => row.segment)).size).toBe(rows.length)
      for (const row of rows) expect(row.segment).toMatch(/^[a-z0-9.-]+$/)
    }
  })

  it('no juntan una RTX 4060 con una 4060 Ti', () => {
    const keys = ['rtx-4060', 'rtx-4060-ti', 'rtx-4060-ti-16gb', 'rtx-4060-8gb'].map(slug =>
      pcModelKey({ role: 'gpu', slug: `gpu:${slug}` })
    )
    expect(new Set(keys)).toEqual(new Set(['gpu:rtx-4060', 'gpu:rtx-4060-ti']))
    // Sólo la placa tiene variantes: los GB de una memoria SON su modelo.
    expect(pcModelKey({ role: 'ram', slug: 'ram:ddr4-16gb' })).toBe('ram:ddr4-16gb')
  })
})

describe('buscar, filtrar y ordenar', () => {
  const rows = pcModelRows(OFFERS, 'gpu')
  const names = (raw: Record<string, unknown>) =>
    pcFilterModels(rows, pcModelsQuery(raw)).map(row => row.name)

  it('encuentra el modelo como se lo escriba', () => {
    for (const q of ['rtx3060', 'RTX 3060', '3060 rtx', 'nvidia', '  3060 '])
      expect(names({ q }), q).toEqual(['RTX 3060'])
    expect(names({ q: '***' })).toHaveLength(2)
    expect(names({ q: '4090' })).toEqual([])
  })

  it('cada filtro acepta varios valores y lo inventado no filtra', () => {
    expect(names({ marca: 'amd,nvidia' })).toHaveLength(2)
    expect(names({ marca: 'amd' })).toEqual(['RX 6600'])
    expect(names({ estado: 'usado' })).toEqual(['RTX 3060'])
    expect(names({ marca: 'constructor', estado: '<b>' })).toHaveLength(2)
  })

  it('ordena por lo que se pide, y el orden de rendimiento es sólo de placas y procesadores', () => {
    expect(names({ orden: 'rendimiento' })[0]).toBe('RX 6600')
    expect(names({ orden: 'precio' })[0]).toBe('RTX 3060')
    expect(names({ orden: 'precio', estado: 'nuevo' })[0]).toBe('RX 6600')
    expect(pcModelSortsOf('psu').map(sort => sort.value)).toEqual(['avisos', 'precio'])
  })

  it('la dirección va y vuelve; ordenar no es filtrar', () => {
    const query = pcModelsQuery({ q: 'rtx', marca: 'nvidia', estado: 'usado', orden: 'precio' })
    expect(pcModelsQuery(pcModelsParams(query))).toEqual(query)
    expect(pcModelsFiltered(query)).toBe(true)
    expect(pcModelsFiltered(pcModelsQuery({ orden: 'precio' }))).toBe(false)
    expect(pcModelsParams(pcModelsQuery({}))).toEqual({})
  })

  it('una lista de una sola opción no se ofrece como filtro', () => {
    expect(pcModelFacets(rows).map(facet => facet.key)).toEqual(['estado', 'marca'])
    expect(pcModelFacets(rows.slice(1))).toEqual([])
  })
})

describe('lo demás de la página', () => {
  it('parecidos: los de rendimiento más cercano con tres avisos o más, nunca él mismo', () => {
    const rows = [
      [10, 'gt-1030'],
      [38, 'rtx-2060'],
      [44, 'rx-6600'],
      [40, 'rtx-3060'],
    ].flatMap(([score, slug]) =>
      [1, 2, 3].map(price =>
        gpu(String(slug), `NVIDIA ${slug}`, 100 + price, { score: Number(score) })
      )
    )
    const models = pcModelRows(rows, 'gpu')
    const own = models.find(row => row.segment === 'rtx-3060')!
    expect(pcSimilarModels(models, own).map(row => row.segment)).toEqual([
      'rtx-2060',
      'rx-6600',
      'gt-1030',
    ])
  })

  it('las ocho piezas con sus avisos; el gabinete abre el directorio', () => {
    const tiles = pcPieceTiles([
      { value: 'gpu', count: 12 },
      { value: 'case', count: 3 },
      { value: 'psu', count: 0 },
    ])
    expect(tiles).toEqual([
      { role: 'gpu', count: 12, path: '/componentes-pc-uruguay/placas-de-video', photo: null },
      { role: 'case', count: 3, path: '/componentes-pc-uruguay?pieza=case', photo: null },
    ])
    expect(pcPieceTiles([{ value: 'gpu', count: 1 }], { gpu: 'https://a/g.jpg' })[0]!.photo).toBe(
      'https://a/g.jpg'
    )
  })

  it('un modelo que sólo está en Marketplace tiene de respaldo una foto de producto', () => {
    const own = { ...OFFERS.find(offer => offer.role === 'gpu')!, source: 'facebook' as const }
    const stock = { [own.slug]: 'https://ml/p.jpg' }
    const row = (image: string | null) => pcModelRow('gpu:x', [{ ...own, image }], stock)
    expect(row('https://fb/1.jpg')).toMatchObject({
      photo: 'https://fb/1.jpg',
      backup: stock[own.slug],
    })
    expect(row(null)).toMatchObject({ photo: stock[own.slug], backup: null })
    // La de una tienda va primero, y no se repite como respaldo.
    const shop = { ...own, source: 'store' as const, image: 'https://s/1.jpg' }
    expect(pcModelRow('gpu:x', [{ ...own, image: 'https://fb/1.jpg' }, shop])).toMatchObject({
      photo: 'https://s/1.jpg',
      backup: null,
    })
  })

  it('la cotización sale de las ofertas', () => {
    expect(pcUsdUyu(OFFERS)).toBe(40)
    expect(pcUsdUyu([])).toBeNull()
  })

  it('títulos, descripciones y preguntas entran en su lugar', () => {
    expect(pcPieceOfSlug('no-existe')).toBeNull()
    for (const { role, slug } of PC_PIECES) {
      const row = pcPieceOfSlug(slug)!
      const models = pcModelRows(PC_FIXTURE_OFFERS, role as Exclude<PcRole, 'case'>)
      const view = {
        status: 'ok' as const,
        generatedAt: '',
        usdUyu: 40,
        total: 1234,
        models,
        example: null,
      }
      // Con el nombre del sitio detrás tiene que entrar, y sin perder que hay precios.
      expect(titleFits(pcPieceTitle(row)), pcPieceTitle(row)).toBe(true)
      expect(pcPieceTitle(row)).toContain('precios')
      for (const text of [pcPieceDescription(row, null), pcPieceDescription(row, view)]) {
        expect(text.length, text).toBeLessThanOrEqual(160)
        expect(text.length, text).toBeGreaterThan(70)
      }
      for (const model of models) {
        expect(pcModelTitle(row, model).length).toBeLessThanOrEqual(60)
        expect(pcModelDescription(row, model).length).toBeLessThanOrEqual(160)
      }
      for (const item of pcPieceFaq(row)) expect(item.answer.length).toBeLessThanOrEqual(330)
    }
  })
})

describe('la búsqueda de un modelo', () => {
  it.each([
    ['NVIDIA RTX 3060', 'geforce rtx 3060'],
    ['NVIDIA RTX 3060', 'placa de video RTX3060 12 GB'],
    ['AMD RX 580', 'radeon rx-580 8gb'],
    ['AMD Ryzen 5 5600X', 'r5 5600x'],
    ['AMD Ryzen 5 5600X', 'ryzen5600x'],
    ['AMD R9 380', 'r9 380'],
    ['Intel Core i5-12400F', 'procesador intel i5 12400'],
    ['16 GB DDR4', 'memoria ram 16gb ddr4'],
    ['SSD 480–512 GB', 'ssd 480gb'],
    ['SSD NVMe 1 TB', 'nvme 1 tb'],
    ['Fuente 650 W', 'fuente 650 watts'],
    ['NVIDIA RTX 3060', '3060-12gb'],
    ['16 GB DDR4', 'ddr4-16gb'],
    ['Intel Core i5-12400F', 'i5-12400f'],
  ])('«%s» se encuentra con «%s»', (label, search) => {
    expect(pcModelMatches(label, search)).toBe(true)
  })
  it.each([
    ['NVIDIA RTX 3060', 'rtx 4060'],
    ['NVIDIA RTX 4060', '3060-12gb'],
    ['NVIDIA RTX 3060', 'rx 3060 xt'],
    ['16 GB DDR4', '8gb ddr4'],
    ['SSD NVMe 1 TB', 'ssd 512gb'],
    ['AMD Ryzen 5 5600X', 'r7 5600x'],
  ])('«%s» no aparece con «%s»', (label, search) => {
    expect(pcModelMatches(label, search)).toBe(false)
  })
})
