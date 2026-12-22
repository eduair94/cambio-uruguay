import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { modelProductLd, withProductImage } from '../../utils/productLd'

// Search Console, 22/12/2026: 469 fichas de motos con `Product` sin oferta y 28 listados de equipar
// con un `Offer` sin foto. Los dos se rechazan enteros, así que sin el dato no se publica `Product`.

const base = {
  name: 'Yamaha Carrot usada',
  brand: 'Yamaha',
  url: 'https://cambio-uruguay.com/motos-usadas-uruguay/yamaha-carrot',
  currency: 'USD' as const,
}

describe('modelProductLd', () => {
  it('no publica Product sin banda de precio', () => {
    expect(modelProductLd({ ...base, range: null })).toBeNull()
    expect(modelProductLd({ ...base, range: { low: 0, high: 900, count: 3 } })).toBeNull()
    expect(modelProductLd({ ...base, range: { low: 900, high: 800, count: 3 } })).toBeNull()
    expect(modelProductLd({ ...base, range: { low: 800, high: 900, count: 0 } })).toBeNull()
  })

  it('con banda publica la oferta agregada, sin calificaciones', () => {
    const ld = modelProductLd({ ...base, range: { low: 1200.4, high: 1800.6, count: 7 } })
    expect(ld?.offers).toEqual({
      '@type': 'AggregateOffer',
      priceCurrency: 'USD',
      lowPrice: 1200,
      highPrice: 1801,
      offerCount: 7,
      url: base.url,
    })
    expect(ld).not.toHaveProperty('aggregateRating')
    expect(ld).not.toHaveProperty('category')
  })
})

describe('withProductImage', () => {
  it('deja afuera los avisos sin foto y conserva el orden', () => {
    const rows = [
      { id: 1, image: 'a.jpg' },
      { id: 2, image: null },
      { id: 3, image: '' },
      { id: 4 },
    ]
    expect(withProductImage(rows).map(row => row.id)).toEqual([1])
  })
})

describe('las páginas', () => {
  const PAGES = join(__dirname, '..', '..', 'pages')
  // Lo que sigue a cada `'@type': 'Product'` de cada página, leído una sola vez.
  const products = readdirSync(PAGES, { recursive: true, encoding: 'utf8' })
    .filter(file => file.endsWith('.vue'))
    .flatMap(file =>
      readFileSync(join(PAGES, file), 'utf8')
        .split("'@type': 'Product'")
        .slice(1)
        .map(rest => ({ file, block: rest.slice(0, 1200) }))
    )

  it('el barrido encuentra las páginas que declaran Product', () => {
    expect(products.length).toBeGreaterThan(5)
  })

  // Dentro de un `Product`, `offers: {…}` va siempre; el que puede faltar es el `Product` entero.
  it('ninguna declara un Product con la oferta condicional', () => {
    expect(products.filter(p => p.block.search(/\?\s*\{\s*offers:/) >= 0).map(p => p.file)).toEqual(
      []
    )
  })

  it('ninguna declara un Offer suelto con la foto opcional', () => {
    const offenders = products.filter(
      p => p.block.includes("'@type': 'Offer'") && /image\s*\?\s*\{ image/.test(p.block)
    )
    expect(offenders.map(p => p.file)).toEqual([])
  })
})
