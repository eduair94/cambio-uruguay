/**
 * La vista rápida del directorio de equipar la casa, monopatines y bicicletas
 * (components/equipar/Directorio.vue): sin ficha propia, el botón principal es el aviso original,
 * y la ficha técnica declarada entra en los datos.
 */
import { describe, expect, it } from 'vitest'
import type { EquiparProductoPublic } from '~/utils/equiparProductos'
import {
  equiparCategoryIcon,
  equiparListingMark,
  equiparQuickView,
  equiparSourceLine,
} from '~/utils/equiparQuickView'
import { movilidadSpecChips, type MonopatinSpecsPublic } from '~/utils/monopatinFicha'

const producto = (over: Partial<EquiparProductoPublic> = {}) =>
  ({
    listingId: 'ml-MLU7',
    category: 'bicicleta-electrica',
    categoryLabel: 'Bicicleta eléctrica',
    variant: 'urbana',
    variantLabel: 'Urbana',
    tier: 'A',
    rank: 1,
    condition: 'new',
    source: 'mercadolibre',
    sellerKey: 'ml:tienda',
    sellerName: 'Tienda Bici',
    brand: 'Xiaomi',
    title: 'Bicicleta Eléctrica Xiaomi R20',
    url: 'https://articulo.mercadolibre.com.uy/MLU-7',
    image: 'https://http2.mlstatic.com/D_7.jpg',
    price: 900,
    currency: 'USD',
    priceUyu: 36_000,
    listPrice: 1_000,
    location: 'Montevideo',
    freeShipping: true,
    lastSeen: '2026-12-04',
    ...over,
  }) as EquiparProductoPublic

const specs = (over: Partial<MonopatinSpecsPublic> = {}): MonopatinSpecsPublic => ({
  rangeKm: 40,
  maxSpeedKmh: 25,
  motorW: 250,
  motorPeakW: null,
  batteryV: null,
  batteryAh: null,
  batteryWh: null,
  chargeHours: null,
  maxLoadKg: null,
  weightKg: 22,
  wheelInches: 20,
  minAge: null,
  foldable: null,
  suspension: null,
  discBrake: null,
  bluetooth: null,
  brakes: null,
  ipRating: null,
  gears: null,
  removableBattery: null,
  throttle: null,
  centralMotor: null,
  fromFicha: true,
  ...over,
})

const factOf = (facts: readonly { label: string; value: string }[], label: string) =>
  facts.find(fact => fact.label === label)?.value

describe('equiparQuickView', () => {
  it('sin ficha propia: el botón principal es el aviso original', () => {
    const view = equiparQuickView(producto())
    expect(view.detailTo).toBeNull()
    expect(view.externalHref).toBe('https://articulo.mercadolibre.com.uy/MLU-7')
    expect(view.externalLabel).toBe('Ver en Mercado Libre')
    expect(view.downloadable).toBe(false)
  })

  it('en dólares dice el equivalente en pesos y el precio de antes', () => {
    const view = equiparQuickView(producto())
    expect(view.price).toBe('US$ 900')
    expect(view.priceNote).toContain('36.000')
    expect(view.priceNote).toContain('Antes US$ 1.000')
  })

  it('una moneda deducida del monto lo dice junto al precio, y sólo entonces', () => {
    expect(equiparQuickView(producto()).priceNote).not.toContain('Facebook')
    const view = equiparQuickView(producto({ currencyInferred: true }))
    expect(view.priceNote).toContain('Facebook lo publica en pesos; por el monto, son dólares')
  })

  it('la ficha de una bici entra en los datos, con el rodado primero', () => {
    const view = equiparQuickView(producto({ specs: specs() }))
    const labels = view.facts.map(fact => fact.label)
    expect(labels.indexOf('Rodado')).toBeGreaterThan(-1)
    expect(labels.indexOf('Rodado')).toBeLessThan(labels.indexOf('Autonomía declarada'))
    expect(factOf(view.facts, 'Autonomía declarada')).toBe('40 km')
    expect(factOf(view.facts, 'Peso de la bici')).toBe('22 kg')
  })

  it('un dato que el aviso no trae no aparece', () => {
    const view = equiparQuickView(producto({ freeShipping: null, location: null }))
    expect(factOf(view.facts, 'Envío')).toBeUndefined()
    expect(factOf(view.facts, 'Dónde')).toBeUndefined()
  })

  it('sin foto, el ícono de su categoría', () => {
    expect(equiparQuickView(producto({ image: null })).noPhotoIcon).toBe('mdi-bicycle-electric')
    expect(equiparCategoryIcon('heladera')).toBe('mdi-silverware-fork-knife')
    expect(equiparCategoryIcon('sillon')).toBe('mdi-sofa-outline')
  })

  it('Facebook no repite su nombre como vendedor y fuente', () => {
    const fb = producto({ source: 'facebook', sellerName: 'Facebook Marketplace' })
    expect(equiparSourceLine(fb)).toBe('Facebook Marketplace')
    expect(equiparSourceLine(producto())).toBe('Tienda Bici · Mercado Libre')
  })

  it('la marca lleva al aviso original, porque no hay ficha', () => {
    const mark = equiparListingMark(producto())
    expect(mark.key).toBe('ml-MLU7')
    expect(mark.href).toBe('https://articulo.mercadolibre.com.uy/MLU-7')
    expect(mark.meta).toBe('Urbana · Xiaomi')
  })
})

describe('movilidadSpecChips', () => {
  it('el monopatín no lleva rodado y su peso es del monopatín', () => {
    const chips = movilidadSpecChips(specs(), 'monopatin-electrico')
    expect(chips.map(chip => chip.title)).toEqual([
      'Autonomía declarada',
      'Velocidad máxima',
      'Potencia del motor',
      'Peso del monopatín',
    ])
  })

  it('sin potencia nominal, la máxima', () => {
    const chips = movilidadSpecChips(specs({ motorW: null, motorPeakW: 500 }), null)
    expect(chips.find(chip => chip.icon === 'mdi-flash')?.label).toBe('500 W máx.')
  })
})
