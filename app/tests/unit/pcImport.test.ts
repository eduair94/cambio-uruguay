// «Traer de EE.UU.»: un paquete mal armado promete un ahorro que la Aduana o el flete se comen.
import { describe, expect, it } from 'vitest'
import { PC_FIXTURE_GRID, PC_FIXTURE_OFFERS, PC_FIXTURE_US } from '../fixtures/pcParts'
import {
  pcBuilderAnswer,
  pcBuilderParams,
  pcBuilderQuery,
  pcChoose,
  pcOwn,
  type PcSlots,
  type PcUsPrice,
} from '../../utils/pcBuilder'
import {
  pcFullTotals,
  pcImportItems,
  pcImportPlan,
  pcImportRows,
  pcShipment,
  type PcImportItem,
} from '../../utils/pcImport'

const TODAY = new Date('2026-12-23T12:00:00Z')
const rules = { today: TODAY }
const slotsOf = (raw: Record<string, string>, abroad: PcUsPrice[] = PC_FIXTURE_US): PcSlots =>
  pcBuilderAnswer(PC_FIXTURE_OFFERS, PC_FIXTURE_GRID, pcBuilderQuery(raw), abroad).slots!
const item = (role: 'cpu' | 'gpu' | 'ram', usd: number, localUsd: number): PcImportItem => ({
  role,
  localUsd,
  us: { ...PC_FIXTURE_US[0]!, role, usd },
})

describe('el paquete', () => {
  it('suma impuesto de venta y flete, y hasta US$ 200 de factura no paga nada más', () => {
    const it = pcShipment([item('cpu', 100, 187)], rules)!
    expect(it).toMatchObject({ goodsUsd: 100, salesTaxUsd: 7, invoiceUsd: 107, taxUsd: 0 })
    expect(it.taxFree).toBe(true)
    expect(it.freightUsd).toBeGreaterThan(0)
    expect(it.totalUsd).toBeCloseTo(107 + it.freightUsd, 2)
    expect(it.savingUsd).toBeCloseTo(187 - it.totalUsd, 2)
  })

  it('el tope mira la factura, no el precio: US$ 190 más el impuesto de venta ya paga IVA', () => {
    const it = pcShipment([item('gpu', 190, 400)], rules)!
    expect(it.invoiceUsd).toBe(203.3)
    expect(it.taxFree).toBe(false)
    expect(it.taxUsd).toBeCloseTo(203.3 * 0.22, 1)
  })

  it('desde que rige el registro de vendedores, cuenta el IVA', () => {
    const it = pcShipment([item('cpu', 100, 187)], { today: new Date('2027-02-01T12:00:00Z') })!
    expect(it.taxFree).toBe(false)
    expect(it.taxUsd).toBeGreaterThan(0)
  })

  it('lo que pasa los US$ 800 no se calcula', () => {
    expect(pcShipment([item('gpu', 900, 1500)], rules)).toBeNull()
    expect(pcShipment([], rules)).toBeNull()
  })
})

describe('qué conviene traer', () => {
  it('la combinación que más ahorra sin pasarse del tope', () => {
    const slots = slotsOf({})
    expect(pcImportItems(slots).map(({ role }) => role)).toEqual(['cpu', 'gpu', 'storage'])
    const plan = pcImportPlan(slots, rules)!
    // Procesador (95) y disco (80) entran juntos; la placa (300) sola ya se pasa.
    expect(plan.items.map(({ role }) => role)).toEqual(['cpu', 'storage'])
    expect(plan.invoiceUsd).toBeLessThanOrEqual(200)
    expect(plan.taxFree).toBe(true)
  })

  it('por una diferencia chica no recomienda nada', () => {
    const dear = PC_FIXTURE_US.map(row => ({ ...row, usd: row.usd * 1.6 }))
    expect(pcImportPlan(slotsOf({}, dear), rules)).toBeNull()
  })

  it('con «Todo nuevo» no ofrece lo usado de eBay', () => {
    expect(slotsOf({ modo: 'nuevo', presupuesto: '1200' }).cpu!.us).toBeUndefined()
    expect(slotsOf({ presupuesto: '1200' }).cpu!.us).toMatchObject({ store: 'ebay' })
  })
})

describe('el total con lo traído', () => {
  it('lo marcado suma por el paquete y no por la oferta de acá', () => {
    const here = pcFullTotals(slotsOf({}), rules)
    const slots = slotsOf({ traer: 'cpu,storage' })
    const mixed = pcFullTotals(slots, rules)
    expect(here).toMatchObject({ usd: 970, toBuy: 7, shipment: null })
    expect(mixed.toBuy).toBe(7)
    expect(mixed.usd).toBe(Math.round(970 - mixed.shipment!.savingUsd))
    expect(mixed.uyu).toBeCloseTo(mixed.usd * 42, -2)
  })

  it('un paquete que no entra en el régimen se cuenta al precio de acá', () => {
    const dear = PC_FIXTURE_US.map(row => (row.role === 'gpu' ? { ...row, usd: 900 } : row))
    expect(pcFullTotals(slotsOf({ traer: 'gpu' }, dear), rules)).toMatchObject({
      usd: 970,
      tooBig: true,
    })
  })

  it('la marca viaja en la dirección, y elegir otra pieza la saca', () => {
    const query = pcBuilderQuery({ traer: 'cpu,storage,nada' })
    expect(query.traer).toEqual(['cpu', 'storage'])
    expect(pcBuilderParams(query)).toEqual({ traer: 'cpu,storage' })
    const slots = slotsOf({ traer: 'cpu,storage' })
    expect(pcChoose(query, slots, slots.cpu!.offer).traer).toEqual(['storage'])
    expect(pcOwn(query, slots, 'storage', 'storage:nvme:1000').traer).toEqual(['cpu'])
  })
})

describe('el cuadro del análisis', () => {
  it('compara nuevo con nuevo y usado con usado, y ordena por lo que se ahorra', () => {
    const rows = pcImportRows(PC_FIXTURE_US, PC_FIXTURE_OFFERS, rules)
    // El procesador sólo está usado allá y nuevo acá: no hay con qué compararlo.
    expect(rows.map(row => row.slug)).toEqual(['storage:nvme:1000', 'gpu:rtx-4060'])
    expect(rows[0]).toMatchObject({ usUsd: 80, localUsd: 130, taxFree: true })
    expect(rows[1]!.taxFree).toBe(false)
  })

  it('una pieza vieja que acá se pide «nueva» a varias veces su usado no es un ahorro', () => {
    const us = { ...PC_FIXTURE_US[0]!, slug: 'gpu:gtx-1050-ti', role: 'gpu' as const, usd: 208 }
    const local = (condition: 'new' | 'used', priceUsd: number) => ({
      slug: us.slug,
      condition,
      priceUsd,
      credible: true,
      currencyInferred: false,
    })
    const row = { ...us, condition: 'new' as const }
    expect(pcImportRows([row], [local('new', 774), local('used', 71)], rules)).toEqual([])
    expect(pcImportRows([row], [local('new', 774), local('used', 400)], rules)).toHaveLength(1)
  })
})
