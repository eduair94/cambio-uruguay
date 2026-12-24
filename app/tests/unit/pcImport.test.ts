// «Traer de EE.UU.»: un paquete mal armado promete un ahorro que la Aduana o el flete se comen.
import { describe, expect, it } from 'vitest'
import { PC_FIXTURE_GRID, PC_FIXTURE_OFFERS, PC_FIXTURE_US } from '../fixtures/pcParts'
import {
  pcAllowUsedAbroad,
  pcBuilderAnswer,
  pcBuilderParams,
  pcBuilderQuery,
  pcChoose,
  pcOwn,
  pcPickAbroad,
  type PcSlots,
  type PcUsPrice,
} from '../../utils/pcBuilder'
import {
  pcFullTotals,
  pcImportPlan,
  pcNearCapUsd,
  pcImportRows,
  pcPurchasePlan,
  pcShipment,
  type PcImportItem,
} from '../../utils/pcImport'

const TODAY = new Date('2026-12-23T12:00:00Z')
const rules = { today: TODAY }
const slotsOf = (raw: Record<string, string>, abroad: PcUsPrice[] = PC_FIXTURE_US): PcSlots =>
  pcBuilderAnswer(PC_FIXTURE_OFFERS, PC_FIXTURE_GRID, pcBuilderQuery(raw), abroad).slots!
const item = (
  role: 'cpu' | 'gpu' | 'ram' | 'storage',
  usd: number,
  localUsd: number
): PcImportItem => ({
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

const roles = (items: readonly PcImportItem[]) => items.map(({ role }) => role)

describe('en cuántas compras', () => {
  const cpu = item('cpu', 150, 260)
  const ram = item('ram', 120, 230)
  const disk = item('storage', 90, 200)
  const gpu = item('gpu', 330, 640)

  it('dos piezas que juntas pagan IVA van en dos compras, y separadas no pagan nada', () => {
    const plan = pcPurchasePlan([cpu, ram], rules)!
    expect(plan.shipments.map(it => roles(it.items))).toEqual([['ram'], ['cpu']])
    expect(plan.taxUsd).toBe(0)
    expect(plan.franchises).toBe(2)
    // Juntas son US$ 288,90 de factura: 22 % de IVA.
    expect(plan.togetherUsd! - plan.totalUsd).toBeGreaterThan(40)
  })

  it('las que juntas no pasan el tope van en una sola', () => {
    const plan = pcPurchasePlan([item('cpu', 90, 150), disk], rules)!
    expect(plan.shipments).toHaveLength(1)
    expect(plan.shipments[0]).toMatchObject({ taxFree: true, franchise: true })
    expect(plan.togetherUsd).toBeNull()
  })

  it('la cara va sola y paga el IVA; las chicas aparte, sin impuestos', () => {
    const plan = pcPurchasePlan([gpu, cpu, ram], rules)!
    expect(plan.shipments.map(it => roles(it.items))).toEqual([['ram'], ['cpu'], ['gpu']])
    expect(plan.taxUsd).toBeCloseTo(330 * 1.07 * 0.22, 1)
    expect(plan.franchises).toBe(3)
  })

  it('nunca usa más de tres franquicias ni pasa los US$ 800 del año', () => {
    const all = pcPurchasePlan([gpu, cpu, ram, disk], rules)!
    expect(all.franchises).toBeLessThanOrEqual(3)
    expect(all.franchiseUsd).toBeLessThanOrEqual(800)
    const dear = pcPurchasePlan([item('gpu', 600, 1200), item('cpu', 250, 600)], rules)!
    expect(dear.franchiseUsd).toBeLessThanOrEqual(800)
    expect(dear.shipments.some(it => !it.franchise)).toBe(true)
  })

  it('con las tres franquicias gastadas paga el 60 %', () => {
    const plan = pcPurchasePlan([cpu], { ...rules, used: { envios: 3, gastado: 0 } })!
    expect(plan.shipments[0]).toMatchObject({ franchise: false, taxFree: false })
    expect(plan.taxUsd).toBeCloseTo(150 * 1.07 * 0.6, 1)
    expect(plan.franchises).toBe(0)
  })

  it('con poco cupo, la franquicia queda para la compra que todavía entra', () => {
    const plan = pcPurchasePlan([gpu, cpu], { ...rules, used: { envios: 0, gastado: 600 } })!
    const small = plan.shipments.find(it => roles(it.items).includes('cpu'))!
    expect(small).toMatchObject({ franchise: true, taxFree: true })
    expect(plan.shipments.find(it => roles(it.items).includes('gpu'))!.franchise).toBe(false)
  })

  it('una pieza de más de US$ 800 no entra en ningún reparto', () => {
    expect(pcPurchasePlan([item('gpu', 900, 1500), cpu], rules)).toBeNull()
    expect(pcPurchasePlan([], rules)).toBeNull()
  })
})

describe('lo que pasa el tope por poco', () => {
  it('dice por cuántos dólares, contando el impuesto de venta', () => {
    // US$ 189 más 7 % son 202,23.
    expect(pcNearCapUsd(189)).toBe(3)
    expect(pcNearCapUsd(186)).toBe(0)
    expect(pcNearCapUsd(224)).toBe(0)
  })
})

describe('qué conviene traer', () => {
  it('también lo que paga IVA, si después de pagarlo sale menos', () => {
    const plan = pcImportPlan(slotsOf({}), rules)!
    expect(roles(plan.items)).toEqual(expect.arrayContaining(['cpu', 'storage']))
    expect(plan.savingUsd).toBeGreaterThan(0)
    const dearLocal = [item('gpu', 330, 640)]
    expect(pcPurchasePlan(dearLocal, rules)!.savingUsd).toBeGreaterThan(150)
  })

  it('por una diferencia chica no recomienda nada', () => {
    const dear = PC_FIXTURE_US.map(row => ({ ...row, usd: row.usd * 1.6 }))
    expect(pcImportPlan(slotsOf({}, dear), rules)).toBeNull()
  })

  it('no recomienda cambiar una nueva de acá por una usada de allá que cuesta casi lo mismo', () => {
    const slots = slotsOf({})
    const used = { ...PC_FIXTURE_US[0]!, slug: slots.storage!.offer.slug, role: 'storage' as const }
    const near: PcSlots = {
      storage: { offer: slots.storage!.offer, owned: false, us: { ...used, usd: 125 } },
    }
    expect(pcImportPlan(near, rules)).toBeNull()
  })
})

describe('usados de allá', () => {
  it('una usada sólo desplaza a la nueva si cuesta bastante menos', () => {
    const slots = slotsOf({})
    // 95 usada contra 100 nueva; 240 reacondicionada contra 300 nueva.
    expect(slots.cpu!.us).toMatchObject({ store: 'amazon', condition: 'new', usd: 100 })
    expect(slots.gpu!.us).toMatchObject({ store: 'other', condition: 'used', usd: 240 })
    expect(slots.cpu!.usOptions!.map(({ store }) => store)).toEqual(['ebay', 'amazon'])
  })

  it('el lector las apaga, y con «Todo nuevo» arrancan apagadas', () => {
    expect(slotsOf({ usadas: 'no' }).gpu!.us).toMatchObject({ store: 'amazon', usd: 300 })
    const allNew = { modo: 'nuevo', presupuesto: '1200' }
    expect(slotsOf(allNew).gpu!.us).toMatchObject({ condition: 'new' })
    expect(slotsOf({ ...allNew, usadas: 'si' }).gpu!.us).toMatchObject({ condition: 'used' })
    // Aunque estén apagadas se sabe que existen: el panel ofrece prenderlas.
    expect(slotsOf(allNew).gpu!.usOptions).toHaveLength(2)
  })

  it('elegir una tienda de allá la trae, y viaja en la dirección', () => {
    const slots = slotsOf({})
    const query = pcPickAbroad(pcBuilderQuery({}), slots.cpu!.usOptions![0]!)
    expect(pcBuilderParams(query)).toEqual({ traer: 'cpu', tiendas: 'cpu:ebay-used' })
    expect(slotsOf(pcBuilderParams(query)).cpu).toMatchObject({
      brought: true,
      us: { store: 'ebay', usd: 95 },
    })
    // Apagar los usados saca esa elección: vuelve a la nueva.
    const off = pcAllowUsedAbroad(query, false)
    expect(slotsOf(pcBuilderParams(off)).cpu!.us).toMatchObject({ store: 'amazon' })
    expect(pcChoose(query, slots, slots.cpu!.offer).tiendas).toEqual([])
  })

  it('la dirección sólo lleva lo que se aparta de lo de siempre', () => {
    const query = pcBuilderQuery({ usadas: 'no', envios: '7', gastado: '-3' })
    expect(pcBuilderParams(query)).toEqual({ usadas: 'no', envios: '3' })
    expect(pcAllowUsedAbroad(query, true).usadas).toBeNull()
    expect(pcAllowUsedAbroad(pcBuilderQuery({ modo: 'nuevo' }), true).usadas).toBe(true)
  })
})

describe('el total con lo traído', () => {
  it('lo marcado suma por el paquete y no por la oferta de acá', () => {
    const here = pcFullTotals(slotsOf({}), rules)
    const slots = slotsOf({ traer: 'cpu,storage' })
    const mixed = pcFullTotals(slots, rules)
    expect(here).toMatchObject({ usd: 970, toBuy: 7, plan: null })
    expect(mixed.toBuy).toBe(7)
    expect(mixed.usd).toBe(Math.round(970 - mixed.plan!.savingUsd))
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
    expect(rows.map(row => row.slug).toSorted()).toEqual([
      'cpu:ryzen-5-5600',
      'gpu:rtx-4060',
      'storage:nvme:1000',
    ])
    const of = (slug: string) => rows.find(row => row.slug === slug)!
    expect(of('storage:nvme:1000')).toMatchObject({ usUsd: 80, localUsd: 130, taxFree: true })
    // Las usadas de allá no tienen con qué compararse: acá no hay ninguna usada.
    expect(of('cpu:ryzen-5-5600')).toMatchObject({ condition: 'new', usUsd: 100 })
    expect(of('gpu:rtx-4060')).toMatchObject({ condition: 'new', taxFree: false })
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
