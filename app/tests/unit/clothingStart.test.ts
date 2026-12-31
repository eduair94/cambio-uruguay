import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  ARGENTINA_WAYS,
  BPS_SOLE_OWNER_FIRST_YEAR,
  COMPANY_OPTIONS,
  DISABILITY_INCOME_LIMIT,
  SHIRT_PRICES,
  START_ROUTES,
  START_WORRIES,
  USED_LOT_PRICE,
  WHOLESALERS,
  rankRoutes,
} from '../../utils/clothingStart'
import { FIGURES } from '../../utils/companyTypes'
import { LOCAL_LOTS } from '../../utils/ropaPorKilo'

// The object of the page (title, links, sources…) is already checked by contentPages.test.ts. Here
// goes what only this topic knows: the order of the ways to start and the figures it compares.
describe('/emprendimiento-de-ropa-uruguay', () => {
  it('ordena siempre las cuatro formas y recomienda una sola', () => {
    for (const hasMoney of [true, false])
      for (const { value } of START_WORRIES) {
        const routes = rankRoutes(hasMoney, value)
        expect(new Set(routes.map(route => route.key)).size).toBe(4)
        expect(routes.filter(route => route.badge === 'Empezá por acá')).toEqual([routes[0]])
      }
  })

  it('sin plata nunca recomienda una forma que pide comprar ropa antes', () => {
    for (const { value } of START_WORRIES) {
      const routes = rankRoutes(false, value)
      expect(routes.map(route => route.needsMoney)).toEqual([false, false, true, true])
      expect(routes.slice(2).map(route => route.badge)).toEqual([
        'Necesita plata',
        'Necesita plata',
      ])
    }
  })

  it('a quien le preocupa perder plata no le pone primero comprar', () => {
    expect(rankRoutes(true, 'perder')[0]!.key).toBe('comision')
    expect(rankRoutes(true, 'salir')[0]!.key).toBe('mayorista')
  })

  it('el lote de ropa usada es el que publica /ropa-por-kilo-uruguay', () => {
    expect(LOCAL_LOTS.find(lot => lot.id === 'ml-10-jeans')?.priceUyu).toBe(USED_LOT_PRICE)
  })

  it('el título de las barras es verdad: con el 60 % la remera de Flores cuesta casi igual', () => {
    const [origin, taxed, local] = SHIRT_PRICES.map(row => row.value)
    expect(origin!).toBeLessThan(local!)
    expect(Math.abs(taxed! - local!) / local!).toBeLessThan(0.05)
  })

  it('las cuotas salen de los valores de 2026 y el tope es de tres pensiones', () => {
    const digits = COMPANY_OPTIONS.map(option => option.first.replace(/\D/g, ''))
    expect(digits).toEqual(['659', '1071', '9167'])
    expect(BPS_SOLE_OWNER_FIRST_YEAR).toBe(FIGURES.bpsUnipersonalAnio1.value)
    expect(DISABILITY_INCOME_LIMIT).toBe(55_725)
  })

  it('cada dibujo existe y cada mayorista tiene su página', () => {
    for (const { photo } of [...Object.values(START_ROUTES), ...ARGENTINA_WAYS])
      expect(existsSync(join(__dirname, '../../public', photo!)), photo!).toBe(true)
    for (const { url } of WHOLESALERS) expect(url).toMatch(/^https:/)
  })
})
