import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { casaFrozenNotice, frozenForCode } from '../../utils/frozenQuotes'

// El aviso de pizarra quieta en la página de una casa (`StaleRateNotice`, 11/12/2026): quien llega a
// la página de la casa ve sus precios sin ninguna otra al lado, así que el chip de la portada no le
// alcanza. Lo que se prueba es qué cotización elige y dónde se dibuja.

const e = (days: number, capped = false) => ({ days, capped, extreme: null })
const entries = {
  'baluma_cambio|USD|': e(120, true),
  'baluma_cambio|EUR|': e(130, true),
  'cambio_obelisco|BRL|': e(40),
  'cambio_obelisco|EUR|': e(90),
  'brou|USD|ebrou': e(9),
}

describe('frozenForCode', () => {
  it('prefiere el tipo pedido, después el mostrador, después cualquiera', () => {
    expect(frozenForCode(entries, 'brou', 'USD', 'ebrou')).toEqual(e(9))
    expect(frozenForCode(entries, 'brou', 'USD')).toEqual(e(9))
    expect(frozenForCode(entries, 'baluma_cambio', 'USD', 'ebrou')).toEqual(e(120, true))
  })
  it('null si esa moneda se mueve o no hay informe', () => {
    expect(frozenForCode(entries, 'brou', 'EUR')).toBeNull()
    expect(frozenForCode(null, 'brou', 'USD')).toBeNull()
    expect(frozenForCode(entries, 'brou_x', 'USD')).toBeNull()
  })
})

describe('casaFrozenNotice', () => {
  it('el dólar manda aunque otra moneda esté quieta hace más', () => {
    expect(casaFrozenNotice(entries, 'baluma_cambio')).toEqual(e(120, true))
  })
  it('sin dólar quieto, la moneda quieta hace más tiempo', () => {
    expect(casaFrozenNotice(entries, 'cambio_obelisco')).toEqual(e(90))
  })
  it('una casa que se mueve no lleva aviso (y el prefijo no cruza orígenes)', () => {
    expect(casaFrozenNotice(entries, 'cambio')).toBeNull()
    expect(casaFrozenNotice({}, 'baluma_cambio')).toBeNull()
  })
})

describe('dónde se dibuja', () => {
  const read = (p: string) => readFileSync(resolve(__dirname, '../..', p), 'utf8')
  it('el aviso usa VAlert y el mismo texto que el tooltip del chip', () => {
    const src = read('components/StaleRateNotice.vue')
    expect(src).toContain('<VAlert')
    expect(src).toContain("'staleRate.tooltipAtLeast'")
    expect(src).toContain("'staleRate.tooltip'")
  })
  it('la página de la casa y la de comprar/vender dólares lo muestran', () => {
    expect(read('pages/casa/[origin]/index.vue')).toContain('<StaleRateNotice :entry="casaFrozen"')
    expect(read('pages/casa/[origin]/[intent].vue')).toContain(
      '<StaleRateNotice :entry="usdFrozen"'
    )
  })
})
