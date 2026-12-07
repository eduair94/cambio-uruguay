import { describe, expect, it } from 'vitest'
import type { ExchangeRate } from '~/types/api'
import { pickTransferQuote } from '~/composables/useTransferQuotes'

const row = (origin: string, type: string, buy: unknown): ExchangeRate =>
  ({ origin, code: 'USD', type, buy, sell: 42 }) as unknown as ExchangeRate

describe('pickTransferQuote', () => {
  it('prefiere el dólar de cuenta al de mostrador', () => {
    const q = pickTransferQuote([row('itau', '', 39.5), row('itau', 'TRANSFERENCIA', 39.9)], 'itau')
    expect(q).toEqual({ buy: 39.9, sell: 42, type: 'TRANSFERENCIA' })
  })

  it('sin dólar de cuenta devuelve el de mostrador', () => {
    expect(pickTransferQuote([row('prex', '', 40.99)], 'prex')).toEqual({
      buy: 40.99,
      sell: 42,
      type: '',
    })
  })

  it('un origen que no está devuelve null', () => {
    expect(pickTransferQuote([row('prex', '', 40.99)], 'itau')).toBeNull()
  })

  it('una compra no numérica queda en null, sin inventar un número', () => {
    expect(pickTransferQuote([row('itau', '', '39,9')], 'itau')).toEqual({
      buy: null,
      sell: 42,
      type: '',
    })
  })

  it('trae la venta de la misma fila, o null si no es número', () => {
    const rows = [
      { origin: 'prex', code: 'USD', type: '', buy: 40.79, sell: 41.61 },
      { origin: 'itau', code: 'USD', type: '', buy: 39.9, sell: null },
    ] as unknown as ExchangeRate[]
    expect(pickTransferQuote(rows, 'prex')).toEqual({ buy: 40.79, sell: 41.61, type: '' })
    expect(pickTransferQuote(rows, 'itau')?.sell).toBeNull()
  })

  it('ignora otras monedas del mismo origen', () => {
    const eur = { ...row('itau', '', 45), code: 'EUR' } as ExchangeRate
    expect(pickTransferQuote([eur], 'itau')).toBeNull()
  })
})
