/**
 * El puntaje de dueños de cada modelo (classes/carreviews, pm2 `currency-car-reviews`): de 1 a 5, a
 * partir de lo que cuentan en foros públicos quienes tienen o tuvieron el auto y de los votos de este
 * sitio. Acá vive todo lo que el app necesita para filtrar, ordenar, pintar y recibir ese dato.
 * Ver docs/app/AUTOS.md, «Puntaje de dueños».
 */
import type {
  PublicCarReviewCountry,
  PublicCarReviewGrade,
  PublicCarReviewReport,
  PublicCarReviewTheme,
  PublicCarReviewThemeCount,
  PublicCarReviewThread,
} from './carsPublic'

/** Se traducen sueltos: «Manejo» salía «gestión» y «Terminación», el fin de algo. */
export const CAR_REVIEW_THEME_LABELS: Record<PublicCarReviewTheme, string> = {
  consumo: 'Consumo',
  confiabilidad: 'Confiabilidad',
  mantenimiento: 'Costo de mantenerlo',
  repuestos: 'Repuestos',
  motor: 'Motor',
  caja: 'Caja de cambios',
  manejo: 'Al volante',
  confort: 'Comodidad',
  espacio: 'Espacio interior',
  seguridad: 'Seguridad',
  terminacion: 'Calidad de los materiales',
  tecnologia: 'Equipamiento',
  precio: 'Precio y reventa',
  autonomia: 'Autonomía',
}
export const CAR_REVIEW_THEMES = Object.keys(CAR_REVIEW_THEME_LABELS) as PublicCarReviewTheme[]

/** Los tramos del filtro. En una muestra de siete modelos los puntajes iban de 3,5 a 4,0. */
export const CAR_REVIEW_BANDS = ['alto', 'medio', 'bajo'] as const
export type CarReviewBand = (typeof CAR_REVIEW_BANDS)[number]
export const CAR_REVIEW_BAND_LABELS: Record<CarReviewBand, string> = {
  alto: '4 o más',
  medio: 'De 3,5 a 3,9',
  bajo: 'Menos de 3,5',
}

export const carReviewBand = (score: number): CarReviewBand =>
  score >= 4 ? 'alto' : score >= 3.5 ? 'medio' : 'bajo'

/** Todos los puntajes posibles: un decimal, de 1,0 a 5,0. */
const SCORES = Array.from({ length: 41 }, (_, index) => (index + 10) / 10)

/** Los puntajes de unos tramos, para un solo `$in`: así no compite con otro `$or` de la consulta. */
export const carReviewScoresIn = (bands: readonly CarReviewBand[]): number[] =>
  SCORES.filter(score => bands.includes(carReviewBand(score)))

/** «3,8»: siempre con su decimal, para que 4,0 y 3,9 se lean en la misma escala. */
export const carReviewScoreText = (score: number): string => score.toFixed(1).replace('.', ',')

const COUNTRY_LABELS: Record<PublicCarReviewCountry, string> = {
  uy: 'Uruguay',
  ar: 'Argentina',
  br: 'Brasil',
  cl: 'Chile',
}
const COUNTRIES = Object.keys(COUNTRY_LABELS) as PublicCarReviewCountry[]

/** «Argentina (24), Uruguay (12) y Brasil (5)»: de más a menos. Null sin ningún foro. */
export function carReviewCountriesText(
  countries: PublicCarReviewReport['countries']
): string | null {
  const parts = COUNTRIES.filter(country => countries[country])
    .sort((a, b) => countries[b]! - countries[a]!)
    .map(country => `${COUNTRY_LABELS[country]} (${countries[country]})`)
  if (!parts.length) return null
  return parts.length === 1 ? parts[0]! : `${parts.slice(0, -1).join(', ')} y ${parts.at(-1)}`
}

/** Cuántas pusieron 4 o 5. */
export const carReviewHappy = (histogram: readonly number[]): number =>
  (histogram[3] ?? 0) + (histogram[4] ?? 0)

const count = (value: unknown): number => {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : 0
}
const scoreOf = (value: unknown): number | null =>
  typeof value === 'number' && value >= 1 && value <= 5 ? value : null

/** El campo `review` de una fila del catálogo, validado: sin puntaje, null. */
export function carReviewRow(value: unknown): PublicCarReviewGrade | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const score = scoreOf(row.score)
  const people = count(row.people)
  return score && people ? { score, people } : null
}

function themesOf(value: unknown): PublicCarReviewThemeCount[] {
  return (Array.isArray(value) ? value : []).flatMap(item => {
    const theme = CAR_REVIEW_THEMES.find(key => key === item?.theme)
    const people = count(item?.people)
    return theme && people ? [{ theme, people }] : []
  })
}

const REDDIT_THREAD = /^https:\/\/www\.reddit\.com\/r\/\w+\/comments\/\w+/

function threadsOf(value: unknown): PublicCarReviewThread[] {
  return (Array.isArray(value) ? value : []).flatMap(item => {
    const title = typeof item?.title === 'string' ? item.title.trim() : ''
    const url = typeof item?.url === 'string' && REDDIT_THREAD.test(item.url) ? item.url : ''
    return title && url
      ? [{ title, sub: String(item.sub ?? ''), url, people: count(item.people) }]
      : []
  })
}

/** Un documento de `carreviewreports`, campo por campo: lo que sale por la API. */
export function publicCarReviewReport(doc: unknown): PublicCarReviewReport | null {
  if (!doc || typeof doc !== 'object') return null
  const row = doc as Record<string, unknown>
  const people = count(row.people)
  if (typeof row.marketSlug !== 'string' || !people) return null
  const countries = (row.countries ?? {}) as Record<string, unknown>
  return {
    marketSlug: row.marketSlug,
    brand: String(row.brand ?? ''),
    model: String(row.model ?? ''),
    score: scoreOf(row.score),
    people,
    histogram: Array.from({ length: 5 }, (_, index) =>
      count(Array.isArray(row.histogram) ? row.histogram[index] : 0)
    ),
    likes: themesOf(row.likes),
    dislikes: themesOf(row.dislikes),
    countries: Object.fromEntries(
      COUNTRIES.filter(key => count(countries[key])).map(key => [key, count(countries[key])])
    ),
    site: count(row.site),
    threads: threadsOf(row.threads),
    updatedAt: String(row.updatedAt ?? ''),
  }
}

export const carReviewsApiPath = (marketSlug: string): string => `/api/cars/opiniones/${marketSlug}`

/** Lo que manda «Calificalo»: estrellas y temas de la lista. Nunca texto libre. */
export interface CarReviewVote {
  rating: number
  likes: PublicCarReviewTheme[]
  dislikes: PublicCarReviewTheme[]
}

/** El voto validado; null si no trae de 1 a 5 estrellas. Un tema elogiado no puede ser también una queja. */
export function carReviewVoteOf(body: unknown): CarReviewVote | null {
  if (!body || typeof body !== 'object') return null
  const input = body as Record<string, unknown>
  const rating = Number(input.rating)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return null
  const picked = (value: unknown) =>
    CAR_REVIEW_THEMES.filter(theme => Array.isArray(value) && value.includes(theme))
  const likes = picked(input.likes)
  return { rating, likes, dislikes: picked(input.dislikes).filter(theme => !likes.includes(theme)) }
}
