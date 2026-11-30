import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { BankStats } from '../../utils/bankosAnalysis'
import { getCardProgram } from '../../utils/cardRewards'
import {
  ADDITIONAL_CARD_POINTS,
  DEBIT_NO_PAYSLIP_ACCESS,
  LAW_19210_POINTS,
  NO_PAYSLIP_BANK_ACCOUNTS,
  NO_PAYSLIP_CARDS_REVIEWED,
  NO_PAYSLIP_CREDITS,
  NO_PAYSLIP_PREPAIDS,
  NO_PAYSLIP_PROFILES,
  bestDebitIssuer,
  buildNoPayslipCardsFaq,
  debitDiscountRows,
  debitTop,
} from '../../utils/cardsNoPayslip'
import { DEBIT_CARDS, getDebitCard, rankedCards } from '../../utils/debitCards'
import { cardProgramPagePath, debitCardPagePath } from '../../utils/entityPageSlugs'

const APP = join(__dirname, '..', '..')
const PAGE = readFileSync(join(APP, 'pages', 'tarjetas-sin-recibo-de-sueldo-uruguay.vue'), 'utf8')
const DEBIT_PAGE = readFileSync(
  join(APP, 'pages', 'tarjetas-de-debito-uruguay', 'index.vue'),
  'utf8'
)

const pageExists = (route: string): boolean => {
  const base = join(APP, 'pages', ...route.split('/').filter(Boolean))
  return existsSync(`${base}.vue`) || existsSync(join(base, 'index.vue'))
}

const stat = (bankId: string, brands: number, debit: number): BankStats => ({
  bankId,
  name: bankId.toUpperCase(),
  color: '#000',
  brands,
  locations: brands,
  credit: brands,
  debit,
  debitShare: brands ? debit / brands : 0,
  exclusive: 0,
  coverage: 0,
  topCategories: [],
})

describe('fuentes y fechas', () => {
  it('la fecha de lectura es una fecha ISO', () => {
    expect(NO_PAYSLIP_CARDS_REVIEWED).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('cada fila cita una página https del emisor, de la ley o de la DGI', () => {
    const urls = [
      ...NO_PAYSLIP_PREPAIDS.map(p => p.sourceUrl),
      ...NO_PAYSLIP_BANK_ACCOUNTS.map(b => b.sourceUrl),
      ...NO_PAYSLIP_CREDITS.map(c => c.sourceUrl),
      ...LAW_19210_POINTS.map(l => l.sourceUrl),
      ...ADDITIONAL_CARD_POINTS.map(a => a.sourceUrl),
    ]
    for (const url of urls) expect(url, url).toMatch(/^https:\/\//)
  })

  it('la ley se cita de IMPO o de la DGI, nunca de un blog', () => {
    for (const l of LAW_19210_POINTS)
      expect(l.sourceUrl, l.id).toMatch(/^https:\/\/www\.(impo\.com\.uy|gub\.uy)\//)
  })
})

describe('los cruces con los rankings existen', () => {
  it('cada prepaga y cada banco apuntan a una tarjeta del ranking de débito con página propia', () => {
    const ids = [
      ...NO_PAYSLIP_PREPAIDS.map(p => p.debitCardId).filter((id): id is string => Boolean(id)),
      ...NO_PAYSLIP_BANK_ACCOUNTS.map(b => b.debitCardId),
    ]
    for (const id of ids) {
      expect(getDebitCard(id), id).toBeTruthy()
      expect(debitCardPagePath(id), id).toBeTruthy()
    }
  })

  it('cada tarjeta de crédito con programa apunta a una ficha del ranking de crédito', () => {
    for (const c of NO_PAYSLIP_CREDITS) {
      if (!c.programId) continue
      expect(getCardProgram(c.programId), c.id).toBeTruthy()
      expect(cardProgramPagePath(c.programId), c.id).toBeTruthy()
    }
  })

  it('toda tarjeta del ranking de débito dice qué pide sin sueldo', () => {
    for (const card of DEBIT_CARDS) expect(DEBIT_NO_PAYSLIP_ACCESS[card.id], card.id).toBeTruthy()
  })

  it('el top sale del mismo ranking que pinta /tarjetas-de-debito-uruguay', () => {
    const top = debitTop(5)
    expect(top).toHaveLength(5)
    expect(top.map(c => c.id)).toEqual(
      rankedCards()
        .slice(0, 5)
        .map(c => c.id)
    )
    for (const c of top) expect(c.access).not.toBe('Consultá al emisor')
  })
})

describe('los perfiles llevan a algo que existe', () => {
  it('cada ancla de un paso existe en la página y cada ruta es una página', () => {
    for (const p of NO_PAYSLIP_PROFILES)
      for (const s of p.steps) {
        if (!s.to) continue
        if (s.to.startsWith('#'))
          expect(PAGE, `${p.id} → ${s.to}`).toContain(`id="${s.to.slice(1)}"`)
        else expect(pageExists(s.to), `${p.id} → ${s.to}`).toBe(true)
      }
  })

  it('los perfiles no se repiten', () => {
    const ids = NO_PAYSLIP_PROFILES.map(p => p.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})

describe('debitDiscountRows', () => {
  it('ordena por marcas con débito, descarta emisores vacíos y conserva los sólo-crédito', () => {
    const rows = debitDiscountRows({
      banks: [
        stat('itau', 225, 16),
        stat('santander', 235, 233),
        stat('anda', 317, 0),
        stat('prex', 0, 0),
        stat('oca', 585, 578),
      ],
    })
    expect(rows.map(r => r.bankId)).toEqual(['oca', 'santander', 'itau', 'anda'])
    expect(rows.find(r => r.bankId === 'anda')?.access).toBe('Sólo crédito')
    expect(rows[0]!.share).toBeCloseTo(578 / 585)
    expect(bestDebitIssuer(rows)?.bankId).toBe('oca')
  })

  it('nunca muestra más marcas con débito que marcas', () => {
    const [row] = debitDiscountRows({ banks: [stat('bbva', 10, 50)] })
    expect(row!.debit).toBe(10)
    expect(row!.share).toBe(1)
  })

  it('sin catálogo devuelve vacío y no inventa un emisor', () => {
    expect(debitDiscountRows(null)).toEqual([])
    expect(bestDebitIssuer([])).toBeNull()
  })
})

describe('el FAQ sale de los datos', () => {
  it('con el catálogo cita el conteo vivo; sin él, no inventa un número', () => {
    const [best] = debitDiscountRows({ banks: [stat('santander', 235, 233)] })
    const withData = buildNoPayslipCardsFaq({ bestDebit: best!, topDebitName: 'OCA Blue' })
    const debit = withData.find(f => f.id === 'descuentos-debito')!
    expect(debit.answer).toContain('233')
    expect(debit.answer).toContain('235')

    const without = buildNoPayslipCardsFaq({ bestDebit: null, topDebitName: 'OCA Blue' })
    expect(without.find(f => f.id === 'descuentos-debito')!.answer).not.toMatch(/\d{2,}/)
  })

  it('los enlaces del FAQ son anclas de la página o páginas que existen', () => {
    for (const f of buildNoPayslipCardsFaq({ bestDebit: null, topDebitName: 'X' })) {
      if (!f.link) continue
      if (f.link.to.startsWith('#')) expect(PAGE, f.id).toContain(`id="${f.link.to.slice(1)}"`)
      else expect(pageExists(f.link.to), f.id).toBe(true)
    }
  })
})

describe('lo que la página no puede volver a decir', () => {
  it('Pronto+ no figura como tarjeta "sólo con cédula": eso es de sus préstamos', () => {
    const pronto = NO_PAYSLIP_CREDITS.find(c => c.id === 'pronto')!
    expect(pronto.route).toBe('no-publicado')
    expect(getCardProgram('pronto-visa')!.pros.join(' ')).not.toMatch(/sin recibo de sueldo/i)
  })

  it('OCA Blue suma Metros a 1 cada $ 120, la tasa de la cartilla vigente', () => {
    const blue = NO_PAYSLIP_PREPAIDS.find(p => p.id === 'oca-blue')!
    expect(blue.puntos).toContain('$ 120')
  })
})

describe('el enlace con el ranking de débito va en las dos direcciones', () => {
  it('la página enlaza al ranking de débito y el ranking enlaza de vuelta', () => {
    expect(PAGE).toContain("localePath('/tarjetas-de-debito-uruguay')")
    expect(DEBIT_PAGE).toContain("localePath('/tarjetas-sin-recibo-de-sueldo-uruguay')")
  })
})
