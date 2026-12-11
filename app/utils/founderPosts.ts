// app/utils/founderPosts.ts
//
// The «socio fundador» announcement on the two IFTTT feeds (owner, 2026-12-11): the launch and the
// reminders as the close nears, each on a fixed date. Each one wins its slot (X: its own item;
// LinkedIn: the post of its day) and goes out only while the offer still takes founders, with the
// spot count the server counts from real payments (server/utils/adFreeFounders.ts). No reminder
// for an offer that already closed, and no count invented: below FOUNDER_COUNT_SHOWN the posts say
// the limit («los primeros 100»), never «quedan 97».
//
// Written by hand under the same rules as the other posts (tests/unit/helpers/socialCopy.ts): no
// exclamation marks, dashes, hashtags or emoji. Prices are fixed by AD_FREE_FOUNDER, so they do not
// age like a live figure would.
import {
  AD_FREE_FOUNDER,
  AD_FREE_MONTHLY_PRICE,
  formatAdFreeAmount,
  type FounderOfferState,
} from './adFree'
import { FOUNDER_COUNT_SHOWN } from './adFreeFunnel'
import { contentCard, type SocialCard } from './socialCards'
import type { LinkedinPost } from './linkedinPosts'
import { xLink, xMessage, type XFeedItem, type XPost } from './xPosts'

export const FOUNDER_POST_PATH = '/cuenta/sin-publicidad'
/** The engraving behind every founder card (drawn by `currency-social-images`). */
export const FOUNDER_BACKGROUND = 'socio-fundador'
/** The scene for that engraving, written by hand: nothing written in it (WRITTEN_THINGS). */
export const FOUNDER_SCENE =
  'A wooden reading table by a tall window in an old Montevideo apartment, a cup of coffee and a pair of reading glasses resting on it, the Rambla and the wide river outside in soft morning light.'

export type FounderStage = 'launch' | 'reminder' | 'closing' | 'last-day'

/** LinkedIn publishes one post a day at 9 (Montevideo): these days the founder post is that post. */
export const FOUNDER_LINKEDIN_DAYS: Readonly<Record<string, FounderStage>> = Object.freeze({
  '2026-12-15': 'launch',
  '2027-01-26': 'closing',
})

/** X: when each tweet goes out (UTC; Montevideo is UTC−3). */
export const FOUNDER_X_SCHEDULE: readonly { at: string; stage: FounderStage }[] = Object.freeze([
  { at: '2026-12-11T21:00:00.000Z', stage: 'launch' }, // viernes 11/12, 18:00
  { at: '2027-01-15T16:00:00.000Z', stage: 'reminder' }, // viernes 15/1, 13:00
  { at: '2027-01-29T16:00:00.000Z', stage: 'closing' }, // viernes 29/1, 13:00
  { at: '2027-01-31T14:00:00.000Z', stage: 'last-day' }, // domingo 31/1, 11:00
])

/** A founder tweet stays in the feed this long (IFTTT tweets each guid once). */
export const FOUNDER_X_HOURS = 36

const price = formatAdFreeAmount(AD_FREE_FOUNDER.price.UYU, 'UYU')
const normal = formatAdFreeAmount(AD_FREE_MONTHLY_PRICE.lector.UYU, 'UYU')

/** «Quedan 37 de los 100 lugares» once enough joined; the limit before that. */
export function founderSpotsLine(offer: Pick<FounderOfferState, 'taken' | 'left' | 'spots'>) {
  if (offer.taken < FOUNDER_COUNT_SHOWN) return `Es para los primeros ${offer.spots}`
  return offer.left === 1
    ? `Queda 1 lugar de los ${offer.spots}`
    : `Quedan ${offer.left} de los ${offer.spots} lugares`
}

function card(text: string): SocialCard {
  return contentCard(FOUNDER_BACKGROUND, text, 'Socio fundador')
}

export function founderLinkedinText(stage: FounderStage, offer: FounderOfferState): string {
  if (stage === 'launch') {
    return [
      'Cambio Uruguay es gratis y se sostiene con los anuncios. Desde hace unos días también se puede leer sin ellos.',
      `Es un aporte mensual que se cancela con un botón. Los primeros ${offer.spots} que se sumen pagan ${price} por mes en vez de ${normal}, y ese precio les queda mientras sigan. La oferta cierra el 31 de enero.`,
      'Si el sitio te sirvió para comparar el dólar, buscar alquiler o mirar un auto, es una forma de bancarlo:',
    ].join('\n\n')
  }
  return [
    `La oferta de socio fundador de Cambio Uruguay cierra el domingo 31 de enero. ${founderSpotsLine(offer)}.`,
    `Es el aporte mensual que saca la publicidad del sitio: ${price} por mes en vez de ${normal}, con el precio congelado mientras sigas, y se cancela con un botón desde la cuenta.`,
    'Después del domingo queda el precio normal:',
  ].join('\n\n')
}

export function founderXText(stage: FounderStage, offer: FounderOfferState): string {
  const offerLine = `sin anuncios por ${price} al mes en vez de ${normal}, con el precio congelado mientras sigas`
  switch (stage) {
    case 'launch':
      return `Cambio Uruguay ahora se puede leer sin anuncios, con un aporte mensual que se cancela con un botón.\n\nPara los primeros ${offer.spots} socios fundadores: ${price} por mes en vez de ${normal}, y ese precio queda mientras sigas. Cierra el 31/1.`
    case 'reminder':
      return `Faltan dos semanas para que cierre la oferta de socio fundador de Cambio Uruguay: ${offerLine}.\n\n${founderSpotsLine(offer)}.`
    case 'closing':
      return `La oferta de socio fundador de Cambio Uruguay cierra el domingo: ${offerLine}.\n\n${founderSpotsLine(offer)}.`
    case 'last-day':
      return `Último día de la oferta de socio fundador de Cambio Uruguay: ${offerLine}. Cierra esta noche a las 24.`
  }
}

/** The LinkedIn post of `date` when it is a founder day and the offer is open; null otherwise. */
export function founderLinkedinPost(
  date: string,
  offer: FounderOfferState | null
): LinkedinPost | null {
  const stage = FOUNDER_LINKEDIN_DAYS[date]
  if (!stage || !offer?.open) return null
  const text = founderLinkedinText(stage, offer)
  return { id: `socio-fundador-${stage}`, path: FOUNDER_POST_PATH, text, card: card(text) }
}

/** Whether any founder tweet is in its window at `now` (the route reads the count only then). */
export function founderXDue(now: Date): boolean {
  return FOUNDER_X_SCHEDULE.some(s => inWindow(s.at, now))
}

function inWindow(at: string, now: Date): boolean {
  const t = Date.parse(at)
  return now.getTime() >= t && now.getTime() - t < FOUNDER_X_HOURS * 3_600_000
}

/** The founder tweets in their window at `now`, while the offer is open. */
export function founderXItems(now: Date, offer: FounderOfferState | null): XFeedItem[] {
  if (!offer?.open) return []
  return FOUNDER_X_SCHEDULE.filter(s => inWindow(s.at, now)).map(s => {
    const text = founderXText(s.stage, offer)
    const post: XPost = { id: `socio-fundador-${s.stage}`, path: FOUNDER_POST_PATH, text }
    return {
      guid: `cambio-uruguay-fundador-${s.stage}`,
      title: text.split('\n')[0]!.slice(0, 140),
      link: xLink(post.path),
      at: new Date(s.at),
      message: xMessage(post),
      card: card(text),
    }
  })
}

/** The next founder tweet after `now`, for the feed's cache to end there. */
export function nextFounderXAt(now: Date): Date | null {
  const next = FOUNDER_X_SCHEDULE.map(s => Date.parse(s.at)).find(t => t > now.getTime())
  return next === undefined ? null : new Date(next)
}
