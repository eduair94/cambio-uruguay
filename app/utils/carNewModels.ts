// La tabla de modelos de /autos-0km-uruguay: cuánto sale cada uno 0 km y cuánto piden por uno usado
// del mismo año (la arma classes/autos/newCars.ts#buildNewCarCatalog).
import { carPercent, formatCarUsd } from './cars'
import type { PublicCarNewModel } from './carsPublic'

export interface CarNewModelsResponse {
  generatedAt: string | null
  lastReadAt: string | null
  listings: number
  models: PublicCarNewModel[]
}

export interface CarNewModelRow {
  slug: string
  brandSlug: string
  name: string
  listings: number
  fromUsd: number
  /** El usado del mismo año que ese 0 km; sin muestra, la fila dice sólo el 0 km. */
  usedYear: number | null
  usedUsd: number | null
  usedCount: number | null
  /** Cuánto menos piden por el usado, sobre el precio 0 km. */
  gap: number | null
}

/** Sólo los modelos con un «desde» que alguien respalda: sin precio no hay nada que comparar. */
export const carNewModelRows = (models: readonly PublicCarNewModel[]): CarNewModelRow[] =>
  models.flatMap(item => {
    if (item.fromUsd === null) return []
    const used = item.used?.year === item.fromYear ? item.used : null
    return [
      {
        slug: item.slug,
        brandSlug: item.brandSlug,
        name: `${item.brand} ${item.model}`,
        listings: item.listings,
        fromUsd: item.fromUsd,
        usedYear: used?.year ?? null,
        usedUsd: used?.medianUsd ?? null,
        usedCount: used?.n ?? null,
        gap: used?.gap ?? null,
      },
    ]
  })

const median = (values: readonly number[]): number | null => {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}

/** Con menos modelos comparados, una mediana no describe al mercado. */
const MIN_COMPARED = 8

/** Las cifras con que abre la página, o null si todavía no hay con qué. */
export function carNewModelsSummary(rows: readonly CarNewModelRow[]) {
  const cheapest = rows.reduce<CarNewModelRow | null>(
    (best, row) => (!best || row.fromUsd < best.fromUsd ? row : best),
    null
  )
  if (!cheapest) return null
  const compared = rows.filter(row => row.gap !== null)
  const gap = compared.length < MIN_COMPARED ? null : median(compared.map(row => row.gap!))
  return { cheapest, compared: compared.length, gap }
}

/** Las preguntas de la página, sólo con cifras medidas hoy. */
export function carNewFaq(rows: readonly CarNewModelRow[]): { question: string; answer: string }[] {
  const summary = carNewModelsSummary(rows)
  if (!summary) return []
  const cheap = [...rows].sort((a, b) => a.fromUsd - b.fromUsd).slice(0, 5)
  const out = [
    {
      question: '¿Cuál es el auto 0 km más barato de Uruguay?',
      answer: `Entre los avisos de hoy, los que menos piden son ${cheap
        .map(row => `${row.name} (${formatCarUsd(row.fromUsd)})`)
        .join(', ')}. Son precios publicados: confirmá la versión y qué incluye antes de señar.`,
    },
  ]
  if (summary.gap !== null)
    out.push({
      question: '¿Cuánto más barato es un usado que uno 0 km del mismo año?',
      answer: `En los ${summary.compared} modelos con avisos de los dos lados, en la mitad el usado pide al menos ${carPercent(summary.gap)} menos que el 0 km más barato del mismo modelo y año. La tabla de esta página lo dice modelo por modelo.`,
    })
  out.push({
    question: '¿El precio publicado de un 0 km incluye el empadronamiento?',
    answer:
      'Depende del aviso: algunos lo incluyen y otros lo suman aparte, igual que la patente y la gestoría. Preguntá por el precio final con el auto a tu nombre antes de comparar dos ofertas.',
  })
  return out
}
