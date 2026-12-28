import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { analyzeSearch, matches, type CatalogRow } from '../../../classes/carquestions/analyze'
import {
  BUDGET_PAGES,
  KM_STEPS,
  PRICE_STEPS,
  QUESTION_BODIES,
  QUESTION_FUELS,
  compareSlug,
  searchSlug,
} from '../../../classes/carquestions/criteria'
import { SEED_COMPARES, SEED_SEARCHES } from '../../../classes/carquestions/seeds'
import { CAR_BUDGETS } from '../../utils/carBudget'
import {
  CAR_QUESTIONS_HUB,
  EMPTY_CAR_QUESTION,
  carCompareQuestionAnswer,
  carCompareQuestionDescription,
  carCompareQuestionHeading,
  carCompareQuestionTitle,
  carQuestionAnswer,
  carQuestionCompareResult,
  carQuestionDescription,
  carQuestionDirectoryQuery,
  carQuestionFaq,
  carQuestionHeading,
  carQuestionParts,
  carQuestionPath,
  carQuestionRelaxLabel,
  carQuestionReply,
  carQuestionSlugOf,
  carQuestionSlugValid,
  carQuestionTitle,
  spreadByModel,
  type CarQuestionCriteria,
} from '../../utils/carQuestions'
import { carsMatch, normalizeCarsQuery } from '../../utils/cars'
import { pageTitle } from '../../utils/pageSeo'
import { compareQuestion, searchQuestion } from '../fixtures/carQuestions'

const NBSP = /\u00A0/g
const plain = (text: string) => text.replace(NBSP, ' ')
const ask = (over: Partial<CarQuestionCriteria>): CarQuestionCriteria => ({
  ...EMPTY_CAR_QUESTION,
  ...over,
})

/** Every combination a thread can produce, with the longest price, mileage and year. */
const everyQuestion = [null, ...QUESTION_BODIES].flatMap(body =>
  [null, ...QUESTION_FUELS].flatMap(fuel =>
    ([null, 'manual', 'automatica'] as const).flatMap(transmission =>
      [null, PRICE_STEPS.at(-1)!].flatMap(priceMax =>
        [null, KM_STEPS.at(-1)!].flatMap(kmMax =>
          [null, 2020].map(yearMin => ask({ body, fuel, transmission, priceMax, kmMax, yearMin }))
        )
      )
    )
  )
)

describe('car questions: the words', () => {
  it('says the requirements in Spanish, with agreement', () => {
    const say = (over: Partial<CarQuestionCriteria>, name: string | null = null) =>
      plain(carQuestionHeading(ask(over), name))
    expect(say({ transmission: 'automatica', priceMax: 10_000, yearMin: 2020 })).toBe(
      'Autos automáticos usados hasta US$ 10.000, desde 2020'
    )
    expect(say({ body: 'suv', fuel: 'hibrido' })).toBe('Camionetas SUV híbridas usadas')
    expect(say({ model: 'suzuki-swift', transmission: 'automatica' }, 'Suzuki Swift')).toBe(
      'Suzuki Swift automático usado'
    )
  })

  it('keeps every title in the 60 characters Google shows', () => {
    const long = everyQuestion
      .map(criteria => pageTitle(carQuestionTitle(criteria)))
      .filter(title => title.length > 60)
    expect(long).toEqual([])
    expect(pageTitle(CAR_QUESTIONS_HUB.title).length).toBeLessThanOrEqual(60)
    expect(CAR_QUESTIONS_HUB.description.length).toBeLessThanOrEqual(155)
  })

  it('writes a description with the figures, in 155 characters', () => {
    const text = carQuestionDescription(searchQuestion())
    expect(plain(text)).toContain('27 avisos')
    expect(plain(text)).toContain('US$ 9.500')
    expect(text.length).toBeLessThanOrEqual(155)
  })

  it('answers first, and says what to loosen when nothing meets it all', () => {
    expect(plain(carQuestionAnswer(searchQuestion()))).toContain(
      'Hoy hay 27 avisos que cumplen todo, con un precio del medio de US$ 9.500.'
    )
    const { summary } = searchQuestion()
    const none = searchQuestion({
      summary: { ...summary, total: 0, medianUsd: null, models: [], sellers: [] },
    })
    expect(plain(carQuestionAnswer(none))).toBe(
      'Hoy no hay ningún aviso que cumpla todo. Si aceptás desde 2017 aparecen 214.'
    )
    expect(carQuestionFaq(none)).toEqual([])
  })

  it('words each loosened requirement', () => {
    const { criteria, summary } = searchQuestion()
    expect(
      summary.relaxations.map(option => plain(carQuestionRelaxLabel(option, criteria)))
    ).toEqual([
      'Si aceptás desde 2017',
      'Si aceptás también caja manual',
      'Si subís el tope a US$ 12.000',
    ])
  })

  it('asks the price with the limits the figure has', () => {
    expect(plain(carQuestionFaq(searchQuestion())[0]!.question)).toBe(
      '¿Cuánto salen los autos automáticos usados hasta US$ 10.000, desde 2020?'
    )
  })

  it('grades parts against the typical model', () => {
    expect(carQuestionParts(0.84)).toBe('16 % más baratos')
    expect(carQuestionParts(1)).toBe('Típicos')
    expect(carQuestionParts(1.3)).toBe('30 % más caros')
    expect(carQuestionParts(null)).toBeNull()
  })

  it('writes the reply to paste, with the link and never a thread', () => {
    const url = `https://cambio-uruguay.com${carQuestionPath(searchQuestion().slug)}`
    const text = plain(carQuestionReply(searchQuestion(), url))
    expect(text).toContain('* Renault Kwid: 6 avisos, del 2020 al 2022')
    expect(text.endsWith(url)).toBe(true)
    expect(text).not.toMatch(/reddit|u\//i)
    expect(carQuestionReply(compareQuestion(), url)).toContain('A favor del HB20')
  })
})

describe('car questions: comparisons', () => {
  const { comparison } = compareQuestion()
  const names = ['Chevrolet Onix', 'Hyundai HB20']

  it('asks it the way people do', () => {
    expect(carCompareQuestionHeading(names)).toBe(
      '¿Chevrolet Onix o Hyundai HB20? Cuál conviene usado'
    )
    expect(pageTitle(carCompareQuestionTitle(comparison.columns)).length).toBeLessThanOrEqual(60)
    expect(carCompareQuestionDescription(names).length).toBeLessThanOrEqual(155)
    const three = [...names, 'Volkswagen Gol Trend']
    expect(carCompareQuestionDescription(three).length).toBeLessThanOrEqual(155)
  })

  it('opens with the prices at the same year and what each one wins', () => {
    const text = plain(carCompareQuestionAnswer(comparison))
    expect(text).toMatch(
      /^Al mismo año, 20\d\d, se piden US\$ [\d.]+ por un Onix y US\$ [\d.]+ por un HB20\./
    )
    expect(text).toContain('A favor del HB20: más barato al mismo año')
  })

  it('feeds the comparator with what the page receives', () => {
    const result = carQuestionCompareResult(comparison)
    expect(result.names).toHaveLength(2)
    expect(result.year).toBeGreaterThan(2000)
    expect(result.groups.length).toBeGreaterThan(0)
  })
})

describe('car questions: paths', () => {
  it('accepts every slug the job writes', () => {
    for (const criteria of [...everyQuestion, ...SEED_SEARCHES]) {
      const slug = searchSlug(criteria as Parameters<typeof searchSlug>[0])
      expect(carQuestionSlugValid(slug), slug).toBe(true)
      expect(carQuestionSlugOf(carQuestionPath(slug))).toBe(slug)
    }
    for (const models of SEED_COMPARES) expect(carQuestionSlugValid(compareSlug(models))).toBe(true)
    expect(carQuestionSlugOf('/autos-usados-uruguay')).toBeNull()
    expect(carQuestionSlugOf('/autos-usados-uruguay/preguntas/../x')).toBeNull()
  })
})

describe('car questions: parity with the backend', () => {
  it('leaves to the budget pages the budgets they have', () => {
    expect([...BUDGET_PAGES]).toEqual([...CAR_BUDGETS])
  })

  // The page counts with `matches` and its button opens the directory, which filters with
  // `carsMatch`: a cut that differs would announce 27 adverts and open a list of 40.
  it('counts what the directory lists', () => {
    const criteria = ask({
      model: 'suzuki-swift',
      body: 'hatchback',
      fuel: 'nafta',
      transmission: 'automatica',
      yearMin: 2018,
      kmMax: 100_000,
      priceMax: 15_000,
    })
    const filter = carsMatch(
      normalizeCarsQuery(carQuestionDirectoryQuery(criteria)),
      new Date('2026-12-22T12:00:00Z'),
      4
    )
    expect(filter).toMatchObject({
      marketSlug: 'suzuki-swift',
      'body.type': 'hatchback',
      fuel: 'nafta',
      transmission: 'automatica',
      year: { $gte: 2018 },
      km: { $lte: 100_000 },
      priceUsd: { $lte: 15_000 },
    })
    const row: CatalogRow = {
      marketSlug: 'suzuki-swift',
      brand: 'Suzuki',
      model: 'Swift',
      year: 2018,
      km: 100_000,
      priceUsd: 15_000,
      transmission: 'automatica',
      fuel: 'nafta',
      body: 'hatchback',
      sellerType: 'dealer',
      dealerName: null,
    }
    const wanted = criteria as Parameters<typeof matches>[1]
    expect(matches(row, wanted)).toBe(true)
    for (const off of [{ year: 2017 }, { km: null }, { km: 100_001 }, { priceUsd: 15_001 }])
      expect(matches({ ...row, ...off }, wanted)).toBe(false)
    expect(analyzeSearch([row], wanted).total).toBe(1)
  })
})

describe('the models table', () => {
  // Clarity, 28/12/2026: four taps on «Changan E-STAR», a model with no page of its own.
  it('never prints a model as loose text: without a page it opens its adverts', () => {
    const source = readFileSync(
      resolve(__dirname, '../../components/cars/questions/SearchAnswer.vue'),
      'utf8'
    )
    const cell = source.slice(source.indexOf('#item.model='), source.indexOf('#item.adverts='))
    expect(cell).toMatch(/<NuxtLink/)
    expect(cell).not.toMatch(/v-else|<span/)
    expect(cell).toContain('directory({ ...page.criteria, model: item.marketSlug })')
  })
})

describe('spreadByModel', () => {
  const rows = ['a', 'a', 'a', 'b', 'c'].map((marketSlug, id) => ({ marketSlug, id }))

  it('goes round the models, the ones with most supply first', () => {
    expect(spreadByModel(rows, 4).map(row => row.id)).toEqual([0, 3, 4, 1])
    expect(spreadByModel(rows, 4, ['c', 'x']).map(row => row.id)).toEqual([4, 0, 3, 1])
    expect(spreadByModel(rows, 12)).toHaveLength(5)
    expect(spreadByModel([], 12, ['a'])).toEqual([])
  })
})
