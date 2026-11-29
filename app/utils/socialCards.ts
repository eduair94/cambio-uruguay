// La imagen que acompaña cada post que sale por IFTTT (`/feeds/x.xml`, `/feeds/linkedin.xml`):
// una tarjeta con un grabado dibujado por el modelo de imágenes de OpenAI y, encima, el título y las
// cifras exactas puestas en tipografía. Guía: `docs/app/SOCIAL_CARDS.md`.
//
// Este archivo dice QUÉ lleva cada tarjeta. La dibuja la API (`GET /social-card/<payload>.<firma>.png`,
// `classes/socialcards/` en la raíz) y la firma el servidor del app (`server/utils/socialCardUrl.ts`).
// La tarjeta viaja entera en la URL, así que las cifras de la imagen son las mismas del texto del
// tuit con el que sale: nunca se recalculan con un dato más nuevo que podría no coincidir.
//
// El formato es el mismo que el de `classes/socialcards/card.ts`: los dos tests fijan el mismo vector
// de codificación y firma.
//
// PURO (sin Vue/Nuxt ni APIs de Node): lo usan las rutas de los feeds y los tests.

/** Una fila de datos: qué es, la cifra y, si hace falta, dónde (una casa, el BROU). */
export type CardRow = [label: string, value: string, where?: string]

export interface SocialCard {
  v: 1
  /** Clave del grabado en `socialbackgrounds` (ver `utils/socialBackgrounds.ts`). */
  bg?: string
  /** Línea chica arriba del título. */
  k?: string
  /** Título. Sin él, el titular guardado con el grabado y después `f`. */
  t?: string
  /** Título de respaldo: la primera oración del post, hasta que el grabado tenga titular. */
  f?: string
  r?: CardRow[]
}

/** Variantes de grabado por tipo de dato: el dólar no sale todos los días con el mismo dibujo. */
export const DATA_VARIANTS = 6

/** Los tipos de post con cifras, cada uno con sus `DATA_VARIANTS` grabados. */
export const DATA_KINDS = ['dolar', 'cierre', 'semana', 'real'] as const
export type DataKind = (typeof DATA_KINDS)[number]

export const dataBackground = (kind: DataKind, n: number): string =>
  `dato:${kind}:${((n % DATA_VARIANTS) + DATA_VARIANTS) % DATA_VARIANTS}`

/** JSON → base64url, sin depender de `Buffer` (corre igual en Node y en el navegador). */
export function encodeCard(card: SocialCard): string {
  const bytes = new TextEncoder().encode(JSON.stringify(card))
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * La primera oración del post, para el título de respaldo: hasta el primer punto, dos puntos o
 * signo de pregunta, y si no entra, cortada en una palabra.
 */
export function firstSentence(text: string, max = 110): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  const m = /^(.+?[.:?])(?:\s|$)/.exec(flat)
  let s = (m ? m[1]! : flat).replace(/[.:]$/, '').trim()
  if (s.length > max) {
    const cut = s.slice(0, max)
    s = `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 40)).replace(/[,;]$/, '')}…`
  }
  return s
}

/** "Cambio Gales", "Gales y Varlix" o "Gales y 2 más": la fila tiene un renglón. */
export function cardNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  if (names.length === 2 && names.join(' y ').length <= 34) return names.join(' y ')
  const first = names[0]!.length > 26 ? `${names[0]!.slice(0, 25)}…` : names[0]!
  return `${first} y ${names.length - 1} más`
}

// ---- las tarjetas ------------------------------------------------------------------------------

/** Una guía o un post de LinkedIn: el grabado de ese post y el titular que se escribió para él. */
export function contentCard(bg: string, text: string, kicker?: string): SocialCard {
  return { v: 1, bg, ...(kicker ? { k: kicker } : {}), f: firstSentence(text) }
}

export interface UsdCardInput {
  sell: string
  where: readonly string[]
  buy: string
  buyWhere: readonly string[]
  brou: string | null
}

/** El dólar del día (el tuit de las 10 y el post de los lunes). Cifras ya formateadas. */
export function usdCard(u: UsdCardInput, kicker: string, variant: number): SocialCard {
  const rows: CardRow[] = [
    ['Más barato para comprar', `$ ${u.sell}`, cardNames(u.where)],
    ['Lo que mejor paga si vendés', `$ ${u.buy}`, cardNames(u.buyWhere)],
  ]
  if (u.brou) rows.push(['BROU', `$ ${u.brou}`])
  return {
    v: 1,
    bg: dataBackground('dolar', variant),
    k: kicker,
    t: 'El dólar en las casas de cambio',
    r: rows,
  }
}

export function videoCard(slug: string | null, channel: string, title: string): SocialCard {
  return {
    v: 1,
    bg: `video:${slug ?? 'economia'}`,
    k: `Video · ${channel}`.slice(0, 60),
    t: title.slice(0, 140),
  }
}
