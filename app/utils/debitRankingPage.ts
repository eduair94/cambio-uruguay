// What /tarjetas-de-debito-uruguay says around its cards: the head, the questions and the filters.
// The page is the ranking and nothing else. What a purchase abroad costs, with its calculator, is
// `utils/usdPurchasePage.ts`; the balance that pays is /cuenta-remunerada-uruguay.
//
// PURE module (no Vue/Nuxt runtime, relative imports only).

import type { ContentPageMeta } from './contentPage'
import {
  DEBIT_CARDS_LAST_REVIEWED,
  DEBIT_RUBRIC,
  rankedCards,
  type CardKind,
  type RankedCard,
} from './debitCards'
import { dateLabel } from './entityPages'
import { debitCardPagePath } from './entityPageSlugs'
import type { FaqItem } from './faqAnswers'
import { INCIDENT_SCORE_CAP, activeIncident } from './issuerIncidents'
import { ISSUER_REPUTATION } from './issuerReputation'
import { pageUrl } from './pageSeo'
import { USD_PURCHASE_PATH } from './usdPurchasePage'

export const DEBIT_RANKING_PATH = '/tarjetas-de-debito-uruguay'

export const DEBIT_RANKING: readonly RankedCard[] = Object.freeze(rankedCards())

/** The cards of an issuer in trouble today, in the order of the ranking. */
export const DEBIT_INCIDENT_IDS: readonly string[] = DEBIT_RANKING.flatMap(card =>
  activeIncident(card.id) ? [card.id] : []
)

// ── Filters ──────────────────────────────────────────────────────────────────

export type DebitFeature = 'dolares' | 'rinde'
export interface DebitFilters {
  /** Any of these kinds; empty = all. */
  kinds: readonly CardKind[]
  /** All of these features. */
  features: readonly DebitFeature[]
}

export const DEBIT_KIND_OPTIONS: readonly { id: CardKind; label: string; icon: string }[] = [
  { id: 'prepaga', label: 'Prepagas', icon: 'mdi-credit-card-plus-outline' },
  { id: 'fintech', label: 'Billeteras', icon: 'mdi-wallet-outline' },
  { id: 'banco', label: 'De un banco', icon: 'mdi-bank-outline' },
]
export const DEBIT_FEATURE_OPTIONS: readonly { id: DebitFeature; label: string; icon: string }[] = [
  { id: 'dolares', label: 'Con saldo en dólares', icon: 'mdi-currency-usd' },
  { id: 'rinde', label: 'El saldo rinde', icon: 'mdi-chart-line' },
]

const HAS_FEATURE: Record<DebitFeature, (card: RankedCard) => boolean> = {
  dolares: card => card.fundeaEnUsd,
  rinde: card => card.yieldOnBalance.available,
}

export function filterDebitCards(
  cards: readonly RankedCard[],
  { kinds, features }: DebitFilters
): RankedCard[] {
  return cards.filter(
    card =>
      (!kinds.length || kinds.includes(card.kind)) &&
      features.every(feature => HAS_FEATURE[feature](card))
  )
}

// ── Questions ────────────────────────────────────────────────────────────────

const [first, second, third] = DEBIT_RANKING as [RankedCard, RankedCard, RankedCard]
const weight = (id: string) => DEBIT_RUBRIC.find(dim => dim.id === id)?.weight ?? 0
const mercadoPago = DEBIT_RANKING.find(card => card.id === 'mercado-pago')

/** One question per issuer with an open incident: why it is at the bottom. */
const incidentFaqs: FaqItem[] = DEBIT_INCIDENT_IDS.flatMap(id => {
  const incident = activeIncident(id)
  const card = DEBIT_RANKING.find(entry => entry.id === id)
  if (!incident || !card) return []
  return [
    {
      id: `por-que-${id}-ultima`,
      question: `¿Por qué ${incident.issuerName} está última?`,
      answer: `${incident.summary}\nMientras dure, su tarjeta va al final y no pasa de ${INCIDENT_SCORE_CAP} puntos: por costos y servicios sumaría ${card.rubricScore}. Cuando el servicio vuelva, recupera ese puntaje.`,
    },
  ]
})

export const DEBIT_RANKING_FAQS: readonly FaqItem[] = [
  {
    id: 'mejor-tarjeta',
    question: '¿Cuál es la mejor tarjeta de débito o prepaga de Uruguay?',
    answer: `Con esta rúbrica, ${first.name}, con ${first.overall} puntos sobre 100. Segunda queda ${second.name} (${second.overall}) y tercera, ${third.name} (${third.overall}). La diferencia es chica: si ya tenés cuenta en uno de esos emisores, cambiarte por un par de puntos no se justifica.`,
  },
  {
    id: 'prepaga-o-banco',
    question: '¿Me conviene una prepaga o el débito de un banco?',
    answer:
      'La prepaga y la billetera se piden sin abrir una cuenta bancaria y sirven para separar lo que gastás en internet. El débito del banco conviene si ya cobrás ahí o si tenés una caja de ahorro en dólares, porque la compra sale directo de esos dólares.',
  },
  {
    id: 'sin-cuenta-bancaria',
    question: '¿Cuáles puedo pedir sin tener cuenta en un banco?',
    answer: `${DEBIT_RANKING.filter(card => card.kind !== 'banco' && !activeIncident(card.id))
      .map(card => card.name)
      .join(
        ', '
      )}. Se piden con la cédula. En la guía de cada una están los pasos y lo que te van a pedir.`,
  },
  ...incidentFaqs,
  ...(mercadoPago
    ? [
        {
          id: 'mercado-pago',
          question: '¿Por qué Mercado Pago no está más arriba si no cobra comisión?',
          answer:
            'Porque en Uruguay no tiene saldo en dólares: cada compra afuera convierte tus pesos a su propio tipo de cambio, y ese margen no figura como comisión. Para pagar en pesos dentro del país ese costo no existe.',
        },
      ]
    : []),
  {
    id: 'cuando-cambia',
    question: '¿Cada cuánto cambia el puntaje?',
    answer: `Las comisiones y los costos se leen de cada emisor; la última revisión completa fue el ${dateLabel(DEBIT_CARDS_LAST_REVIEWED)}. La reputación, que pesa ${weight('reputacion')} de los 100 puntos, sale de las opiniones de Reddit y de las notas de las apps y se vuelve a calcular cuando se mueven. Un ciberataque o una caída larga manda al emisor al final ese mismo día.`,
  },
]

export const DEBIT_RANKING_PAGE: ContentPageMeta = {
  path: DEBIT_RANKING_PATH,
  title: 'Tarjetas de débito en Uruguay: la tier list',
  description: `${DEBIT_RANKING.length} tarjetas de débito y prepagas ordenadas de mejor a peor: qué cobran afuera, si tienen saldo en dólares y qué opina la gente de cada una.`,
  crumb: 'Tarjetas de débito',
  h1: 'Tarjetas de débito y prepagas: la tier list de Uruguay',
  eyebrow: 'RANKING',
  icon: 'mdi-credit-card-outline',
  type: 'website',
  verifiedAt: DEBIT_CARDS_LAST_REVIEWED,
  parents: [{ label: 'Mejores bancos', path: '/mejores-bancos-uruguay' }],
  keywords: [
    'tarjetas de debito uruguay',
    'mejor tarjeta de debito uruguay',
    'tier list tarjetas uruguay',
    'tarjeta prepaga uruguay',
    'prex',
    'midinero',
    'oca blue',
    'mercado pago uruguay',
  ],
  card: {
    title: 'Tarjetas de débito y prepagas',
    subtitle: 'La tier list de Uruguay',
    tag: 'RANKING',
  },
  sources: [
    ...new Map(
      DEBIT_RANKING.flatMap(card => card.sources).map(source => [source.url, source])
    ).values(),
  ],
  sourcesNote: `Las opiniones de Reddit y las notas de las apps son del ${dateLabel(ISSUER_REPUTATION.asOf)}. Las comisiones cambian: confirmalas con tu emisor antes de una compra grande.`,
  faqs: DEBIT_RANKING_FAQS,
  related: [
    {
      to: USD_PURCHASE_PATH,
      label: 'Comprar en dólares con tarjeta',
      note: 'Calculadora y costo de una compra afuera con cada una',
    },
    {
      to: '/como-sacar-tarjeta',
      label: 'Cómo sacar cada tarjeta',
      note: 'Los pasos y lo que te piden',
    },
    {
      to: '/tarjetas-sin-recibo-de-sueldo-uruguay',
      label: 'Tarjetas sin recibo de sueldo',
      note: 'Las que se piden sólo con la cédula',
    },
    {
      to: '/cuenta-remunerada-uruguay',
      label: 'La plata que rinde sola',
      note: 'Qué cuentas pagan por el saldo y cuánto',
    },
    {
      to: '/tarjetas-de-credito-uruguay',
      label: 'Ranking de tarjetas de crédito',
      note: 'Puntos, millas y beneficios',
    },
    {
      to: '/descuentos-con-tarjeta-uruguay',
      label: 'Descuentos con tu tarjeta',
      note: 'En qué comercios y qué días',
    },
  ],
  graph: [
    {
      '@type': 'ItemList',
      name: 'Tarjetas de débito y prepagas de Uruguay, de mejor a peor',
      itemListElement: DEBIT_RANKING.map(card => {
        const path = debitCardPagePath(card.id)
        return {
          '@type': 'ListItem',
          position: card.rank,
          name: card.name,
          ...(path ? { url: pageUrl(path) } : {}),
        }
      }),
    },
  ],
}
