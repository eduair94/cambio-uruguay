// Qué opina la gente de cada emisor: las opiniones de Reddit que el sitio lee todos los días y las
// calificaciones de su app en las dos tiendas. Entra en el puntaje de /tarjetas-de-debito-uruguay como
// la dimensión «Reputación».
//
// Las cifras viven en `issuerReputation.json`, versionadas y con fecha. No se leen al dibujar la
// página: el mismo puntaje lo usan las fichas, las comparativas, los datos estructurados y las
// preguntas frecuentes, y un ranking que cambia entre dos páginas no es un ranking. Las actualiza
// `npm run reputation:refresh` (tarea diaria), que escribe sólo cuando algo se movió de verdad.
//
// Módulo PURO: sin Vue ni Nuxt, sólo imports relativos.

import snapshot from './issuerReputation.json'

export interface RedditOpinion {
  /** Saldo de las opiniones, de −100 a +100. */
  net: number
  opinions: number
}

export interface StoreRating {
  /** De 1 a 5. */
  rating: number
  count: number
}

export interface IssuerReputation {
  reddit: RedditOpinion | null
  android: StoreRating | null
  ios: StoreRating | null
}

export interface ReputationSnapshot {
  /** Día en que se leyeron las dos fuentes, AAAA-MM-DD. */
  asOf: string
  issuers: Readonly<Record<string, IssuerReputation>>
}

export const ISSUER_REPUTATION: ReputationSnapshot = snapshot

/**
 * Con cuántas opiniones Reddit pesa la mitad de lo que dice. Un emisor con cinco opiniones, todas
 * malas, no puede quedar en cero: con pocas el puntaje se queda cerca del medio.
 */
const REDDIT_PRIOR = 30

/** El saldo de Reddit llevado a 0–100, encogido hacia 50 cuando las opiniones son pocas. */
export function redditScore({ net, opinions }: RedditOpinion): number {
  return 50 + (net / 2) * (opinions / (opinions + REDDIT_PRIOR))
}

/** La nota de una app en las tiendas: el promedio de las dos, sin que una tape a la otra. */
export function storeRating(reputation: IssuerReputation): number | null {
  const ratings = [reputation.android, reputation.ios].flatMap(store =>
    store ? [store.rating] : []
  )
  return ratings.length ? ratings.reduce((sum, value) => sum + value, 0) / ratings.length : null
}

/** De 1–5 estrellas a 0–100. */
const starsToScore = (stars: number): number => ((stars - 1) / 4) * 100

/**
 * 0–100: la mitad Reddit y la mitad las tiendas. Reddit se queja más de lo que elogia y las tiendas
 * hacen lo contrario; juntas se corrigen. Con una sola fuente vale esa, y sin ninguna, 50.
 */
export function reputationScore(reputation: IssuerReputation | undefined): number {
  if (!reputation) return 50
  const stars = storeRating(reputation)
  const parts = [
    ...(reputation.reddit ? [redditScore(reputation.reddit)] : []),
    ...(stars === null ? [] : [starsToScore(stars)]),
  ]
  if (!parts.length) return 50
  return Math.round(parts.reduce((sum, value) => sum + value, 0) / parts.length)
}

export function issuerReputation(
  id: string,
  source: ReputationSnapshot = ISSUER_REPUTATION
): IssuerReputation | undefined {
  return source.issuers[id]
}

/** Cuánto se tiene que mover un emisor para que valga la pena publicar otra foto. */
export const MATERIAL_POINTS = 3

/** Los emisores cuyo puntaje se movió lo suficiente entre dos fotos. */
export function materialChanges(before: ReputationSnapshot, after: ReputationSnapshot): string[] {
  return Object.keys(after.issuers).filter(
    id =>
      Math.abs(reputationScore(after.issuers[id]) - reputationScore(before.issuers[id])) >=
      MATERIAL_POINTS
  )
}
