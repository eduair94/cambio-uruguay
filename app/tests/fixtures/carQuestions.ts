import { readFileSync } from 'node:fs'
import type {
  CarQuestionCompareResponse,
  CarQuestionSearchResponse,
} from '../../utils/carQuestions'
import { EMPTY_CAR_QUESTION } from '../../utils/carQuestions'

/** «Automático desde 2020 por menos de US$ 10.000», with figures of the size production has. */
export const searchQuestion = (
  over: Partial<CarQuestionSearchResponse> = {}
): CarQuestionSearchResponse => ({
  kind: 'search',
  slug: 'autos-automaticos-hasta-10000-dolares-desde-2020',
  criteria: {
    ...EMPTY_CAR_QUESTION,
    transmission: 'automatica',
    yearMin: 2020,
    priceMax: 10_000,
  },
  modelName: null,
  asks: 2,
  analyzedAt: '2026-12-22T10:47:00.000Z',
  indexable: true,
  summary: {
    total: 27,
    dealers: 9,
    privates: 18,
    medianUsd: 9_500,
    models: [
      {
        marketSlug: 'renault-kwid',
        brand: 'Renault',
        model: 'Kwid',
        adverts: 6,
        medianUsd: 9_300,
        yearFrom: 2020,
        yearTo: 2022,
        medianKm: 61_000,
        hasPage: true,
        litersPer100Km: 5.6,
        partsIndex: 0.84,
      },
      {
        marketSlug: 'mercedes-benz-clase-a',
        brand: 'Mercedes-Benz',
        model: 'Clase A Sedán',
        adverts: 3,
        medianUsd: 9_900,
        yearFrom: 2020,
        yearTo: 2020,
        medianKm: null,
        hasPage: false,
        litersPer100Km: null,
        partsIndex: null,
      },
    ],
    years: [],
    sellers: [{ name: 'Automotora Ejemplo', adverts: 3 }],
    relaxations: [
      { key: 'yearMin', to: 2017, total: 214 },
      { key: 'transmission', to: null, total: 131 },
      { key: 'priceMax', to: 12_000, total: 88 },
    ],
  },
  listings: [],
  related: [{ slug: 'autos-hibridos', label: 'Autos híbridos usados', total: 512 }],
  ...over,
})

/** Two real models as `/api/cars/compare` served them on 2026-12-22. */
export const compareQuestion = (): CarQuestionCompareResponse => ({
  kind: 'compare',
  slug: 'chevrolet-onix-o-hyundai-hb20',
  asks: 3,
  analyzedAt: '2026-12-22T10:47:00.000Z',
  indexable: true,
  comparison: JSON.parse(
    readFileSync(new URL('./car-question-compare.json', import.meta.url), 'utf8')
  ),
  related: [{ slug: 'autos-automaticos', label: 'Autos automáticos usados', total: 6200 }],
})
