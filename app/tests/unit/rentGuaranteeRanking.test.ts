import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MAX_PAGE_TITLE, contentPageIssues, linkPath } from '../../utils/contentPage'
import { entityPageSlugs, rentGuaranteePagePath } from '../../utils/entityPageSlugs'
import { pageTitle } from '../../utils/pageSeo'
import { GUARANTEE_COPY } from '../../utils/rentGuaranteeCopy'
import { DEFAULT_RANKING, guaranteePage, yearlyText } from '../../utils/rentGuaranteeRanking'
import {
  GUARANTEE_ADS,
  GUARANTEE_PRIORITIES,
  RENT_GUARANTEES,
  guaranteeById,
  guaranteeFit,
  incomeNeeded,
  rankGuarantees,
  yearlyCost,
  type GuaranteeId,
  type TenantProfile,
} from '../../utils/rentGuarantees'
import { pageExists } from './helpers/pageExists'

const get = (id: GuaranteeId) => guaranteeById(id)!
const person: TenantProfile = {
  rent: 25_000,
  income: 100_000,
  situation: 'privado',
  months: 24,
  inClearing: false,
}

describe('lo que cuesta cada garantía', () => {
  // Read in each provider's simulator on 29/12/2026.
  it.each<[GuaranteeId, number, number]>([
    ['porto', 15_000, 11_137],
    ['porto', 25_000, 18_010],
    ['porto', 30_000, 21_612],
    ['porto', 40_000, 28_816],
    ['sbi', 25_000, 12_500],
    ['sbi', 40_000, 20_000],
    ['bse', 40_000, 25_500],
    ['sancor', 20_000, 13_000],
  ])('%s: un alquiler de %i cuesta %i al año, como en su página', (id, rent, cost) => {
    expect(yearlyCost(get(id), rent)).toBe(cost)
  })

  it('ANDA suma la cuota de socio: cara en un alquiler bajo, barata en uno alto', () => {
    expect(yearlyCost(get('anda'), 25_000)).toBe(12 * (750 + 831))
    expect(yearlyCost(get('anda'), 15_000)!).toBeGreaterThan(yearlyCost(get('porto'), 15_000)!)
    expect(yearlyCost(get('anda'), 40_000)!).toBeLessThan(yearlyCost(get('porto'), 40_000)!)
  })

  it('el precio que informan los corredores nunca se escribe como propio', () => {
    for (const item of RENT_GUARANTEES)
      expect(/corredores/.test(yearlyText(item)), item.id).toBe(item.price.basis === 'corredores')
    expect(guaranteePage('sura')!.meta.description).toMatch(/según corredores/)
    expect(yearlyText(get('fga'))).toMatch(/depósito/)
  })

  it('no inventa el precio que nadie publica', () => {
    expect(yearlyCost(get('fideciu'), 25_000)).toBeNull()
    expect(yearlyCost(get('sbi'), 0)).toBeNull()
  })

  it.each<[GuaranteeId, number]>([
    ['porto', 133_334],
    ['bse', 120_000],
    ['anda', 100_000],
    ['cgn', 80_000],
  ])('%s: el sueldo que pide para un alquiler de 40.000 es %i', (id, needed) => {
    expect(incomeNeeded(get(id), 40_000)).toBe(needed)
  })
})

describe('¿me la darían?', () => {
  it('dice cuánto falta, en el sueldo que mira cada una', () => {
    const short = { ...person, income: 60_000 }
    expect(guaranteeFit(get('porto'), short)).toEqual({
      status: 'no',
      reason: 'Te faltan $ 23.334 de sueldo líquido',
    })
    // 60.000 in hand is at least 75.000 before deductions, over the 62.500 ANDA asks.
    expect(guaranteeFit(get('anda'), short).status).toBe('si')
  })

  it('el clearing: Porto rechaza, ANDA estudia, las demás hay que preguntar', () => {
    const marked = { ...person, inClearing: true }
    expect(guaranteeFit(get('porto'), marked).status).toBe('no')
    expect(guaranteeFit(get('anda'), marked).status).toBe('consultar')
    expect(guaranteeFit(get('sbi'), marked).status).toBe('consultar')
  })

  it('Contaduría es para quien puede pedirla', () => {
    expect(guaranteeFit(get('cgn'), { ...person, situation: 'publico' }).status).toBe('si')
    expect(guaranteeFit(get('cgn'), person).status).toBe('consultar')
    expect(guaranteeFit(get('cgn'), { ...person, situation: 'independiente' }).status).toBe('no')
  })

  it('el Fondo no cubre un alquiler arriba de su tope, y sin la UR del día no lo afirma', () => {
    expect(guaranteeFit(get('fga'), { ...person, rent: 60_000 }, 1_900).status).toBe('no')
    expect(guaranteeFit(get('fga'), { ...person, rent: 60_000 }, null).status).toBe('consultar')
    // 20 UR: over the usual cap, under the one of promoted homes and young people.
    expect(guaranteeFit(get('fga'), { ...person, rent: 38_000 }, 1_900).reason).toMatch(/promovida/)
    expect(guaranteeFit(get('fga'), { ...person, income: 250_000 }, 1_900)).toEqual({
      status: 'no',
      reason: 'Es para hogares que ganan hasta 100 UR',
    })
    // The young people's programme has no minimum pay: never a flat no.
    expect(
      guaranteeFit(get('fga'), { ...person, rent: 10_000, income: 26_000 }, 1_900)
    ).toMatchObject({ status: 'consultar', reason: expect.stringMatching(/18 y 29/) })
  })

  it('un sueldo alto deja más en IRPF: quien gana justo lo que pide no recibe un «no»', () => {
    // Take-home of a nominal of 150.000 and 200.000, from the site's payroll calculator.
    expect(guaranteeFit(get('anda'), { ...person, rent: 60_000, income: 102_295 }).status).toBe(
      'consultar'
    )
    expect(guaranteeFit(get('anda'), { ...person, rent: 80_000, income: 130_498 }).status).toBe(
      'consultar'
    )
  })

  it('una jubilación no se infla como un sueldo, y FIDECIU le toma el 30 %', () => {
    const pensioner = { ...person, situation: 'jubilado' as const, income: 52_000 }
    expect(incomeNeeded(get('fideciu'), 25_000, true)).toBe(83_334)
    expect(guaranteeFit(get('fideciu'), pensioner).status).toBe('no')
    expect(guaranteeFit(get('anda'), pensioner).status).toBe('no')
    expect(guaranteeFit(get('anda'), { ...pensioner, income: 60_000 }).reason).toBe(
      'Estás cerca: tu recibo tiene que decir $ 62.500 de nominal'
    )
    expect(guaranteeFit(get('anda'), { ...pensioner, income: 63_000 }).status).toBe('si')
  })

  it('a un independiente, ANDA y FIDECIU le piden algo más que ingresos', () => {
    const own = { ...person, situation: 'independiente' as const }
    expect(guaranteeFit(get('anda'), own).reason).toBe('Pide además garante o depósito')
    expect(guaranteeFit(get('fideciu'), own).reason).toBe('Pide además un depósito como aval')
    expect(guaranteeFit(get('porto'), { ...own, months: 8 }).status).toBe('consultar')
    expect(guaranteeFit(get('porto'), { ...own, months: 5 }).status).toBe('no')
  })

  it('sin sueldo no contesta que alcanza, y SURA no publica cuánto pide', () => {
    const silent = { ...person, income: null }
    for (const item of RENT_GUARANTEES) expect(guaranteeFit(item, silent).status).not.toBe('si')
    expect(incomeNeeded(get('sura'), 25_000)).toBeNull()
    expect(guaranteeFit(get('sura'), person).status).toBe('consultar')
    expect(guaranteeFit(get('sura'), { ...person, inClearing: true }).reason).toMatch(/No publica/)
  })

  it('la antigüedad', () => {
    expect(guaranteeFit(get('anda'), { ...person, months: 3 }).reason).toBe(
      'Pide 4 meses de antigüedad'
    )
    expect(
      guaranteeFit(get('anda'), { ...person, situation: 'jubilado', months: null }).status
    ).toBe('si')
  })
})

describe('el ranking', () => {
  it.each(GUARANTEE_PRIORITIES)('«$label» puntúa las trece de 0 a 100', ({ weights }) => {
    const ranking = rankGuarantees(25_000, weights)
    expect(ranking).toHaveLength(RENT_GUARANTEES.length)
    for (const item of ranking) {
      expect(item.score).toBeGreaterThanOrEqual(0)
      expect(item.score).toBeLessThanOrEqual(100)
    }
    expect(ranking.map(item => item.score)).toEqual(
      ranking.map(item => item.score).sort((a, b) => b - a)
    )
  })

  it('cada prioridad pone arriba a la que la cumple', () => {
    const top = (id: string, kind?: string) =>
      rankGuarantees(25_000, GUARANTEE_PRIORITIES.find(p => p.id === id)!.weights).find(
        item => !kind || item.kind === kind
      )!.id
    expect(top('precio', 'aseguradora')).toBe('sbi')
    expect(top('aceptacion')).toBe('porto')
    expect(top('acceso')).toBe('anda')
    expect(top('salida')).toBe('cgn')
    expect(get(top('dueno')).cover.ownerPct).toBe(0)
  })

  it('una garantía que cobra más baja en precio', () => {
    const dear = { ...get('sbi'), price: { ...get('sbi').price, yearlyPct: 90 } }
    const [before] = rankGuarantees(25_000, { precio: 100 }, [get('sbi')])
    const [after] = rankGuarantees(25_000, { precio: 100 }, [dear])
    expect(after!.score).toBeLessThan(before!.score)
  })

  it('los avisos medidos son una parte del total', () => {
    for (const item of RENT_GUARANTEES) {
      expect(item.adShare).toBeGreaterThanOrEqual(0)
      expect(item.adShare).toBeLessThan(100)
    }
    expect(GUARANTEE_ADS.total).toBeGreaterThan(20_000)
  })
})

describe('las fichas', () => {
  it('hay una por garantía, y un slug desconocido no tiene', () => {
    expect(entityPageSlugs('garantias-de-alquiler')).toHaveLength(RENT_GUARANTEES.length)
    expect(guaranteePage('no-existe')).toBeNull()
  })

  it.each(entityPageSlugs('garantias-de-alquiler'))('%s: su objeto no tiene errores', slug => {
    const page = guaranteePage(slug)!
    expect(contentPageIssues(page.meta)).toEqual([])
    expect(page.meta.path).toBe(rentGuaranteePagePath(page.guarantee.id))
    expect(page.siblings).toHaveLength(4)
    const links = [
      ...(page.meta.related ?? []),
      ...(page.meta.parents ?? []).map(p => ({ to: p.path })),
    ]
    expect(links.map(link => linkPath(link.to)).filter(path => !pageExists(path))).toEqual([])
    for (const faq of page.meta.faqs ?? [])
      for (const line of faq.answer.split('\n')) expect(line.length, line).toBeLessThanOrEqual(300)
  })

  it('ningún título ni descripción se repite', () => {
    const metas = entityPageSlugs('garantias-de-alquiler').map(slug => guaranteePage(slug)!.meta)
    expect(new Set(metas.map(meta => meta.title)).size).toBe(metas.length)
    expect(new Set(metas.map(meta => meta.description)).size).toBe(metas.length)
    for (const meta of metas)
      expect(pageTitle(meta.title).length).toBeLessThanOrEqual(MAX_PAGE_TITLE)
  })

  it('lo que cuenta la gente lleva su hilo y su fecha', () => {
    for (const { id } of RENT_GUARANTEES)
      for (const item of GUARANTEE_COPY[id].says) {
        expect(item.thread).toMatch(/^https:\/\/www\.reddit\.com\/r\/uruguay\/comments\/\w+\/$/)
        expect(item.date).toMatch(/^20\d\d-\d\d-\d\d$/)
      }
  })

  it('los cuatro grabados de «La respuesta corta» existen', () => {
    for (const art of ['estado', 'barata', 'aceptada', 'clearing'])
      expect(existsSync(join(__dirname, `../../public/img/grabados/garantias/${art}.webp`))).toBe(
        true
      )
  })

  it('el orden de la página es el del ranking', () => {
    expect(DEFAULT_RANKING[0]!.id).toBe('cgn')
  })
})
