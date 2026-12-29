import { createHash } from 'node:crypto'
import type { RentalAlertDoc } from '../models/RentalAlert'
import { RentalAlertModel } from '../models/RentalAlert'
import { PushRegistrationModel } from '../models/PushRegistration'
import {
  rentalAlertSearchUrl,
  type RentalAlertCandidate,
  type RentalAlertKind,
} from '../../utils/rentalAlerts'
import { isListingAlertKind, listingAlertPath } from '../../utils/listingAlerts'
import { FACEBOOK_STATE_LABELS } from '../../utils/facebookItem'
import { rentalSurveyUrl } from '../../utils/rentalFeedback'
import { rentalValidKey } from '../../utils/rentals'
import { renderEmail } from '../../utils/emailTemplate'
import { adminAuth } from './firebaseAdmin'
import { connectDb } from './db'
import { isMailerConfigured, sendMail } from './mailer'
import { sendPushNotification } from './push'
import { unregisterPushToken } from './pushRegistrations'

export interface RentalAlertDeliveryResult {
  status: 'sent' | 'unavailable' | 'failed' | 'uncertain'
  reason?: string
}

const ORIGIN = 'https://cambio-uruguay.com'
const COPY = {
  es: {
    subject: 'Nuevos alquileres para tu búsqueda',
    opportunity: 'Nuevas posibles oportunidades de alquiler',
    intro: 'Encontramos avisos nuevos que coinciden con tu alerta.',
    expenses: 'Gastos comunes',
    unknown: 'sin dato publicado',
    browse: 'Ver la búsqueda completa',
    detail: 'Ver ficha',
    cancel: 'Cancelar estos correos',
    reason: 'Recibís este correo porque creaste una alerta de búsqueda en cambio-uruguay.com.',
    note: 'Los precios y la disponibilidad pueden cambiar. Confirmá las condiciones en el aviso original.',
    comparison:
      'Las oportunidades comparan precios solicitados de otros avisos. Revisá la muestra y sus diferencias antes de decidir; el descuento indicado no garantiza ahorro ni equivale a una tasación.',
  },
  en: {
    subject: 'New rentals for your search',
    opportunity: 'New possible rental opportunities',
    intro: 'We found new listings that match your alert.',
    expenses: 'Monthly building fees',
    unknown: 'not reported',
    browse: 'View the full search',
    detail: 'View listing',
    cancel: 'Unsubscribe from these emails',
    reason: 'You receive this because you created a search alert at cambio-uruguay.com.',
    note: 'Prices and availability may change. Confirm the conditions in the original listing.',
    comparison:
      'Opportunities compare asking prices in other listings. Review the sample and its differences before deciding; the indicated discount is not guaranteed savings or a valuation.',
  },
  pt: {
    subject: 'Novos aluguéis para sua busca',
    opportunity: 'Novas possíveis oportunidades de aluguel',
    intro: 'Encontramos novos anúncios que correspondem ao seu alerta.',
    expenses: 'Condomínio mensal',
    unknown: 'não informado',
    browse: 'Ver a busca completa',
    detail: 'Ver anúncio',
    cancel: 'Cancelar estes e-mails',
    reason: 'Você recebe este e-mail porque criou um alerta de busca em cambio-uruguay.com.',
    note: 'Os preços e a disponibilidade podem mudar. Confirme as condições no anúncio original.',
    comparison:
      'As oportunidades comparam preços pedidos em outros anúncios. Confira a amostra e suas diferenças antes de decidir; o desconto indicado não garante economia nem equivale a uma avaliação.',
  },
}

function plain(value: unknown, max = 300): string {
  return (
    String(value ?? '')
      // eslint-disable-next-line no-control-regex -- strip untrusted control characters from outgoing text
      .replace(/[\u0000-\u001F\u007F]/g, ' ')
      .slice(0, max)
  )
}

type Locale = keyof typeof COPY
type Money = RentalAlertCandidate['price']
type SearchKind = Exclude<RentalAlertKind, 'listing-watch'>

/** The lead desks' saved search (utils/leadAlerts.ts): full numbers, so a word on how to use them. */
const LEAD_COPY: Record<
  'es' | 'en' | 'pt',
  {
    intro: string
    note: string
    reason: string
    browse: string
    detail: string
    whatsapp: string
    count: (n: number) => string
  }
> = {
  es: {
    intro:
      'Estos contactos aparecieron desde el último correo en tu búsqueda de la mesa de contactos.',
    note: 'Son los teléfonos que cada anunciante publicó en su aviso. Contactá con respeto y una sola vez: a quien te pida que no lo contactes, no lo contactes más.',
    reason:
      'Recibís este correo porque guardaste una búsqueda en una mesa de contactos de cambio-uruguay.com.',
    browse: 'Ver todos en la mesa',
    detail: 'Ver el aviso',
    whatsapp: 'tiene WhatsApp',
    count: n => (n === 1 ? '1 contacto nuevo' : `${n} contactos nuevos`),
  },
  en: {
    intro: 'These contacts appeared since the last email for your saved contacts search.',
    note: 'These are the numbers each advertiser published in their listing. Reach out respectfully and once: if someone asks not to be contacted, stop.',
    reason:
      'You get this email because you saved a search in a contacts table on cambio-uruguay.com.',
    browse: 'See them all in the table',
    detail: 'See the listing',
    whatsapp: 'has WhatsApp',
    count: n => (n === 1 ? '1 new contact' : `${n} new contacts`),
  },
  pt: {
    intro: 'Estes contatos apareceram desde o último e-mail na sua busca salva de contatos.',
    note: 'São os telefones que cada anunciante publicou no anúncio. Entre em contato com respeito e uma só vez: se alguém pedir para não ser contatado, pare.',
    reason:
      'Você recebe este e-mail porque salvou uma busca em uma tabela de contatos de cambio-uruguay.com.',
    browse: 'Ver todos na tabela',
    detail: 'Ver o anúncio',
    whatsapp: 'tem WhatsApp',
    count: n => (n === 1 ? '1 contato novo' : `${n} contatos novos`),
  },
}
const HTTPS_ADVERT = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/[^\s"'<>]*$/i
/** An advert that asks to be contacted for the price: only car parts reach an alert that way. */
const NO_PRICE: Record<Locale, string> = {
  es: 'Precio a consultar',
  en: 'Price on request',
  pt: 'Preço sob consulta',
}
const KIND_COPY: Record<SearchKind, Record<Locale, { fresh: string; updates: string }>> = {
  'rental-search': {
    es: { fresh: COPY.es.subject, updates: 'Novedades en tu búsqueda de alquileres' },
    en: { fresh: COPY.en.subject, updates: 'Updates for your rental search' },
    pt: { fresh: COPY.pt.subject, updates: 'Novidades na sua busca de aluguéis' },
  },
  'rental-opportunity': {
    es: { fresh: COPY.es.opportunity, updates: COPY.es.opportunity },
    en: { fresh: COPY.en.opportunity, updates: COPY.en.opportunity },
    pt: { fresh: COPY.pt.opportunity, updates: COPY.pt.opportunity },
  },
  'car-search': {
    es: {
      fresh: 'Nuevos autos usados para tu búsqueda',
      updates: 'Novedades en tu búsqueda de autos usados',
    },
    en: { fresh: 'New used cars for your search', updates: 'Updates for your used car search' },
    pt: {
      fresh: 'Novos carros usados para sua busca',
      updates: 'Novidades na sua busca de carros usados',
    },
  },
  'moto-search': {
    es: {
      fresh: 'Nuevas motos usadas para tu búsqueda',
      updates: 'Novedades en tu búsqueda de motos usadas',
    },
    en: {
      fresh: 'New used motorcycles for your search',
      updates: 'Updates for your used motorcycle search',
    },
    pt: {
      fresh: 'Novas motos usadas para sua busca',
      updates: 'Novidades na sua busca de motos usadas',
    },
  },
  'part-search': {
    es: {
      fresh: 'Aparecieron repuestos para tu búsqueda',
      updates: 'Novedades en tu búsqueda de repuestos',
    },
    en: {
      fresh: 'Car parts turned up for your search',
      updates: 'Updates for your car parts search',
    },
    pt: {
      fresh: 'Apareceram peças para sua busca',
      updates: 'Novidades na sua busca de peças',
    },
  },
  'computer-search': {
    es: {
      fresh: 'Nuevas computadoras usadas para tu búsqueda',
      updates: 'Novedades en tu búsqueda de computadoras usadas',
    },
    en: {
      fresh: 'New used computers for your search',
      updates: 'Updates for your used computer search',
    },
    pt: {
      fresh: 'Novos computadores usados para sua busca',
      updates: 'Novidades na sua busca de computadores usados',
    },
  },
  'pcpart-search': {
    es: {
      fresh: 'Nuevos componentes de PC para tu búsqueda',
      updates: 'Novedades en tu búsqueda de componentes de PC',
    },
    en: {
      fresh: 'New PC components for your search',
      updates: 'Updates for your PC component search',
    },
    pt: {
      fresh: 'Novos componentes de PC para sua busca',
      updates: 'Novidades na sua busca de componentes de PC',
    },
  },
  'home-search': {
    es: {
      fresh: 'Nuevos productos para la casa en tu búsqueda',
      updates: 'Novedades en tu búsqueda de productos para la casa',
    },
    en: {
      fresh: 'New home products for your search',
      updates: 'Updates for your home product search',
    },
    pt: {
      fresh: 'Novos produtos para a casa na sua busca',
      updates: 'Novidades na sua busca de produtos para a casa',
    },
  },
  'mobility-search': {
    es: {
      fresh: 'Nuevos vehículos eléctricos para tu búsqueda',
      updates: 'Novedades en tu búsqueda de monopatines o bicicletas eléctricas',
    },
    en: {
      fresh: 'New electric vehicles for your search',
      updates: 'Updates for your electric scooter or bike search',
    },
    pt: {
      fresh: 'Novos veículos elétricos para sua busca',
      updates: 'Novidades na sua busca de patinetes ou bicicletas elétricas',
    },
  },
  'mower-search': {
    es: {
      fresh: 'Nuevas cortadoras de césped para tu búsqueda',
      updates: 'Novedades en tu búsqueda de cortadoras de césped',
    },
    en: { fresh: 'New lawn mowers for your search', updates: 'Updates for your lawn mower search' },
    pt: {
      fresh: 'Novos cortadores de grama para sua busca',
      updates: 'Novidades na sua busca de cortadores de grama',
    },
  },
  'solar-search': {
    es: {
      fresh: 'Nuevos equipos solares para tu búsqueda',
      updates: 'Novedades en tu búsqueda de equipos solares',
    },
    en: {
      fresh: 'New solar equipment for your search',
      updates: 'Updates for your solar equipment search',
    },
    pt: {
      fresh: 'Novos equipamentos solares para sua busca',
      updates: 'Novidades na sua busca de equipamentos solares',
    },
  },
  'tech-search': {
    es: {
      fresh: 'Nuevos avisos de tecnología para tu búsqueda',
      updates: 'Novedades en tu búsqueda de tecnología',
    },
    en: {
      fresh: 'New electronics listings for your search',
      updates: 'Updates for your electronics search',
    },
    pt: {
      fresh: 'Novos anúncios de tecnologia para sua busca',
      updates: 'Novidades na sua busca de tecnologia',
    },
  },
  'container-search': {
    es: {
      fresh: 'Nuevos avisos de contenedores para tu búsqueda',
      updates: 'Novedades en tu búsqueda de contenedores',
    },
    en: {
      fresh: 'New container listings for your search',
      updates: 'Updates for your container search',
    },
    pt: {
      fresh: 'Novos anúncios de contêineres para sua busca',
      updates: 'Novidades na sua busca de contêineres',
    },
  },
  'lead-search': {
    es: {
      fresh: 'Contactos nuevos para tu búsqueda',
      updates: 'Contactos nuevos para tu búsqueda',
    },
    en: { fresh: 'New contacts for your search', updates: 'New contacts for your search' },
    pt: { fresh: 'Novos contatos para sua busca', updates: 'Novos contatos para sua busca' },
  },
  'sale-search': {
    es: {
      fresh: 'Nuevas viviendas en venta para tu búsqueda',
      updates: 'Novedades en tu búsqueda de viviendas en venta',
    },
    en: {
      fresh: 'New homes for sale for your search',
      updates: 'Updates for your homes for sale search',
    },
    pt: {
      fresh: 'Novos imóveis à venda para sua busca',
      updates: 'Novidades na sua busca de imóveis à venda',
    },
  },
}
const COUNTS: Record<Locale, { fresh: (n: number) => string; drops: (n: number) => string }> = {
  es: {
    fresh: n => (n === 1 ? '1 aviso nuevo' : `${n} avisos nuevos`),
    drops: n => (n === 1 ? '1 bajó de precio' : `${n} bajaron de precio`),
  },
  en: {
    fresh: n => (n === 1 ? '1 new listing' : `${n} new listings`),
    drops: n => (n === 1 ? '1 price drop' : `${n} price drops`),
  },
  pt: {
    fresh: n => (n === 1 ? '1 novo anúncio' : `${n} novos anúncios`),
    drops: n => (n === 1 ? '1 baixou de preço' : `${n} baixaram de preço`),
  },
}
/** «Avisarme si se vende»: one followed Facebook advert sold or was reserved. */
const WATCH_COPY: Record<
  Locale,
  {
    sold: string
    reserved: string
    soldCount: (n: number) => string
    reservedCount: (n: number) => string
    /** The push names the advert: «Se vendió: <título>». */
    soldPrefix: string
    reservedPrefix: string
    more: (n: number) => string
    intro: string
    soldNote: string
    reservedNote: string
    price: string
    browse: string
    reason: string
  }
> = {
  es: {
    sold: 'Se vendió un aviso que seguías',
    reserved: 'Reservaron un aviso que seguías',
    soldCount: n => (n === 1 ? '1 aviso se vendió' : `${n} avisos se vendieron`),
    reservedCount: n => (n === 1 ? '1 aviso reservado' : `${n} avisos reservados`),
    soldPrefix: 'Se vendió',
    reservedPrefix: 'Lo reservaron',
    more: n => `y ${n} más`,
    intro: 'Un aviso de Facebook Marketplace que seguías cambió de estado.',
    soldNote: 'Como se vendió, dejamos de seguirlo: no vas a recibir más avisos sobre él.',
    reservedNote: 'Una reserva puede caerse: si después se vende, te avisamos.',
    price: 'Precio cuando empezaste a seguirlo',
    browse: 'Ver avisos parecidos',
    reason:
      'Recibís este correo porque pediste en cambio-uruguay.com que te avisáramos si este aviso se vendía.',
  },
  en: {
    sold: 'A listing you were following sold',
    reserved: 'A listing you were following was reserved',
    soldCount: n => (n === 1 ? '1 listing sold' : `${n} listings sold`),
    reservedCount: n => (n === 1 ? '1 listing reserved' : `${n} listings reserved`),
    soldPrefix: 'Sold',
    reservedPrefix: 'Reserved',
    more: n => `and ${n} more`,
    intro: 'A Facebook Marketplace listing you were following changed status.',
    soldNote: 'Since it sold, we stopped following it: you will not get more notices about it.',
    reservedNote: 'A reservation can fall through: if it sells later, we will tell you.',
    price: 'Price when you started following it',
    browse: 'See similar listings',
    reason:
      'You receive this because you asked cambio-uruguay.com to tell you if this listing sold.',
  },
  pt: {
    sold: 'Um anúncio que você seguia foi vendido',
    reserved: 'Um anúncio que você seguia foi reservado',
    soldCount: n => (n === 1 ? '1 anúncio vendido' : `${n} anúncios vendidos`),
    reservedCount: n => (n === 1 ? '1 anúncio reservado' : `${n} anúncios reservados`),
    soldPrefix: 'Vendido',
    reservedPrefix: 'Reservado',
    more: n => `e mais ${n}`,
    intro: 'Um anúncio do Facebook Marketplace que você seguia mudou de status.',
    soldNote: 'Como foi vendido, deixamos de segui-lo: você não receberá mais avisos sobre ele.',
    reservedNote: 'Uma reserva pode não se concretizar: se for vendido depois, avisaremos.',
    price: 'Preço quando você começou a seguir',
    browse: 'Ver anúncios parecidos',
    reason:
      'Você recebe este e-mail porque pediu ao cambio-uruguay.com para avisar se este anúncio fosse vendido.',
  },
}
const BEFORE: Record<Locale, string> = { es: 'Antes', en: 'Was', pt: 'Antes' }
const INTRO_UPDATES: Record<Locale, string> = {
  es: 'Encontramos avisos nuevos o que bajaron de precio y coinciden con tu alerta.',
  en: 'We found new or cheaper listings that match your alert.',
  pt: 'Encontramos anúncios novos ou mais baratos que correspondem ao seu alerta.',
}

const localeOf = (alert: Pick<RentalAlertDoc, 'locale'>): Locale =>
  alert.locale in COPY ? alert.locale : 'es'

/** "3 avisos nuevos · 1 bajó de precio": counts only, nothing about any advert. */
export function rentalAlertCountLine(locale: Locale, candidates: RentalAlertCandidate[]): string {
  if (candidates.some(item => item.watchState)) {
    const sold = candidates.filter(item => item.watchState === 'sold').length
    const reserved = candidates.filter(item => item.watchState === 'reserved').length
    return [
      sold ? WATCH_COPY[locale].soldCount(sold) : '',
      reserved ? WATCH_COPY[locale].reservedCount(reserved) : '',
    ]
      .filter(Boolean)
      .join(' · ')
  }
  const drops = candidates.filter(item => item.previousPrice).length
  const fresh = candidates.length - drops
  return [fresh ? COUNTS[locale].fresh(fresh) : '', drops ? COUNTS[locale].drops(drops) : '']
    .filter(Boolean)
    .join(' · ')
}

/**
 * The push body of a followed advert: «Se vendió: <título>». A person can follow 60 adverts and the
 * push opens the directory, not the advert, so the notice itself has to say which one. The sold one
 * leads when there is one (it is what the title announces); more events add «y N más». A candidate
 * without a title falls back to the count line.
 */
export function listingWatchPushLine(locale: Locale, candidates: RentalAlertCandidate[]): string {
  const lead =
    candidates.find(item => item.watchState === 'sold') ?? candidates.find(item => item.watchState)
  // By code point, so an emoji at the limit is never cut in half.
  const title = Array.from(plain(lead?.title, 400).replace(/\s+/g, ' ').trim())
    .slice(0, 120)
    .join('')
  if (!lead?.watchState || !title) return rentalAlertCountLine(locale, candidates)
  const copy = WATCH_COPY[locale]
  const head = `${lead.watchState === 'sold' ? copy.soldPrefix : copy.reservedPrefix}: ${title}`
  return candidates.length > 1 ? `${head} ${copy.more(candidates.length - 1)}` : head
}

export function rentalAlertTitle(
  alert: Pick<RentalAlertDoc, 'kind' | 'locale'>,
  candidates: RentalAlertCandidate[]
): string {
  if (alert.kind === 'listing-watch') {
    const copy = WATCH_COPY[localeOf(alert)]
    return candidates.some(item => item.watchState === 'sold') ? copy.sold : copy.reserved
  }
  const titles = (KIND_COPY[alert.kind] ?? KIND_COPY['rental-search'])[localeOf(alert)]
  return candidates.some(item => item.previousPrice) ? titles.updates : titles.fresh
}

/** An advert that was there before and only now is known to match («con RTX», «oportunidad»). */
const LATE_NOTE: Record<Locale, string> = {
  es: 'Algún aviso puede tener unos días: recién ahora supimos que cumple tu búsqueda.',
  en: 'Some listings may be a few days old: we only now learned that they match your search.',
  pt: 'Algum anúncio pode ter alguns dias: só agora soubemos que ele corresponde à sua busca.',
}

/** A moto advert only leaves the site for Mercado Libre Uruguay, over https. */
const EXTERNAL_ADVERT = /^https:\/\/(?:[a-z0-9-]+\.)*mercadolibre\.com\.uy\/[^\s"'<>]*$/i
const INTERNAL_PATH = /^\/[\w\-/%.]+$/

function candidateLink(
  alert: RentalAlertDoc,
  item: RentalAlertCandidate,
  searchUrl: string
): string {
  if (!isListingAlertKind(alert.kind))
    // El texto del mail va en el idioma del suscriptor; la ficha, no: /alquileres/<key> existe
    // sólo en español (`defineI18nRoute` en la página, como el blog y las sucursales). Enlazar
    // /en/alquileres/... mandaba a un 404. El catálogo (`searchUrl`) sí conserva su espejo.
    return rentalValidKey(item.propertyKey) ? `${ORIGIN}/alquileres/${item.propertyKey}` : searchUrl
  // Parts, home products, mowers… have no page of their own on the site: the advert is the shop's
  // or the seller's.
  const external = alert.kind === 'moto-search' ? EXTERNAL_ADVERT : HTTPS_ADVERT
  if (item.link && external.test(item.link)) return item.link
  // Cars, sales and computers have a page per advert (Spanish path, always present).
  if (INTERNAL_PATH.test(item.url) && item.url !== listingAlertPath(alert.kind, alert.filters))
    return `${ORIGIN}${item.url}`
  return searchUrl
}

export function rentalAlertEmail(
  alert: RentalAlertDoc,
  candidates: RentalAlertCandidate[],
  deliveryId: string
) {
  const locale = localeOf(alert)
  const c = COPY[locale]
  const searchUrl = ORIGIN + rentalAlertSearchUrl(alert)
  if (!/^[a-f\d]{64}$/i.test(alert.unsubscribeToken)) throw new Error('Invalid unsubscribe token')
  const unsubscribeUrl = `${ORIGIN}/api/rental-alerts/unsubscribe?token=${encodeURIComponent(alert.unsubscribeToken)}`
  const money = (price: Money | null | undefined) =>
    price &&
    Number.isFinite(price.amount) &&
    price.amount >= 0 &&
    ['UYU', 'USD'].includes(price.currency)
      ? new Intl.NumberFormat(locale === 'es' ? 'es-UY' : locale === 'pt' ? 'pt-BR' : 'en-US', {
          style: 'currency',
          currency: price.currency,
          maximumFractionDigits: 0,
        }).format(price.amount)
      : c.unknown
  const dropLine = (item: RentalAlertCandidate) => {
    const before = item.previousPrice
    if (!before || before.currency !== item.price.currency || !(before.amount > item.price.amount))
      return ''
    const pct = Math.round((1 - item.price.amount / before.amount) * 100)
    return `${BEFORE[locale]} ${money(before)} (−${pct} %)`
  }
  const listing = isListingAlertKind(alert.kind)
  const watch = alert.kind === 'listing-watch'
  const w = WATCH_COPY[locale]
  const subject = rentalAlertTitle(alert, candidates)
  const hasDrops = candidates.some(item => item.previousPrice)
  // A followed advert has no page of its own on the site: the card says what happened and the
  // price it had, and the button leads to the directory it came from.
  const watchCard = (item: RentalAlertCandidate) => ({
    title: plain(item.title),
    lines: [
      item.watchState ? FACEBOOK_STATE_LABELS[locale][item.watchState] : '',
      `${w.price}: ${item.price.amount > 0 && ['UYU', 'USD'].includes(item.price.currency) ? money(item.price) : '—'}`,
    ].filter(Boolean),
  })
  const lead = alert.kind === 'lead-search'
  const l = LEAD_COPY[locale]
  // A contact: the full number first (it is the point), who publishes, then the advert.
  const leadCard = (item: RentalAlertCandidate) => ({
    title: plain(item.title),
    lines: [
      [
        plain(item.lead?.phone, 40),
        plain(item.lead?.advertiser, 100),
        item.lead?.whatsapp ? l.whatsapp : '',
      ]
        .filter(Boolean)
        .join(' · '),
      (item.facts ?? []).map(fact => plain(fact, 100)).join(' · '),
      item.price.amount > 0 ? money(item.price) : '',
    ].filter(Boolean),
    link: {
      href: item.link && HTTPS_ADVERT.test(item.link) ? item.link : searchUrl,
      label: l.detail,
    },
  })
  const cards = candidates.slice(0, 10).map(item => {
    if (watch) return watchCard(item)
    if (lead) return leadCard(item)
    const place = listing
      ? (item.facts ?? []).map(fact => plain(fact, 100)).join(' · ')
      : [plain(item.neighborhood, 100), plain(item.department, 100)].filter(Boolean).join(', ')
    const costs = [
      listing
        ? item.price.amount > 0
          ? money(item.price)
          : NO_PRICE[locale]
        : `${money(item.price)} · ${c.expenses}: ${money(item.expenses)}`,
      dropLine(item),
    ]
      .filter(Boolean)
      .join(' · ')
    return {
      title: plain(item.title),
      lines: [place, costs].filter(Boolean),
      link: { href: candidateLink(alert, item, searchUrl), label: c.detail },
    }
  })
  const note = watch
    ? [
        ...(candidates.some(item => item.watchState === 'sold') ? [w.soldNote] : []),
        ...(candidates.some(item => item.watchState === 'reserved') ? [w.reservedNote] : []),
      ].join(' ')
    : lead
      ? l.note
      : [
          ...(candidates.some(item => item.late) ? [LATE_NOTE[locale]] : []),
          c.note,
          ...(alert.kind === 'rental-opportunity' ? [c.comparison] : []),
        ].join(' ')
  const intro = watch ? w.intro : lead ? l.intro : hasDrops ? INTRO_UPDATES[locale] : c.intro
  const count = lead ? l.count(candidates.length) : rentalAlertCountLine(locale, candidates)
  // The survey of the people who get these alerts (/opinion-alquileres, in Spanish): the alert's id
  // lets the answer keep the alert's zone, and grants nothing else — the cancel link keeps its token.
  const surveyUrl =
    locale === 'es' && !listing && !watch && !lead
      ? rentalSurveyUrl(ORIGIN, 'alerta', String(alert._id))
      : ''
  const { html, text } = renderEmail({
    lang: locale,
    preheader: count || intro,
    title: subject,
    intro,
    blocks: [
      { type: 'paragraph', content: { text: count, strong: true } },
      { type: 'cards', items: cards },
      { type: 'button', href: searchUrl, label: watch ? w.browse : lead ? l.browse : c.browse },
      { type: 'paragraph', tone: 'muted', content: note },
      ...(surveyUrl
        ? [
            {
              type: 'paragraph' as const,
              content: [
                { text: '¿Te están sirviendo estas alertas?', strong: true },
                ' ',
                { text: 'Contanos en un minuto', href: surveyUrl },
                ': con lo que nos digas decidimos qué mejorar.',
              ],
            },
          ]
        : []),
    ],
    footer: {
      reason: watch ? w.reason : lead ? l.reason : c.reason,
      unsubscribe: { href: unsubscribeUrl, label: c.cancel },
    },
  })
  return {
    subject,
    html,
    text,
    listUnsubscribeUrl: unsubscribeUrl,
    messageId: `<rental-${createHash('sha256').update(deliveryId).digest('hex')}@cambio-uruguay.com>`,
  }
}

export function smtpFailureStatus(error: unknown): 'failed' | 'uncertain' {
  const e = error as { code?: string; command?: string; responseCode?: number }
  // Explicit SMTP rejection or failure before a connection is established is retryable.
  if (
    (e.responseCode && e.responseCode >= 400 && e.responseCode <= 599) ||
    e.code === 'EAUTH' ||
    e.code === 'EENVELOPE' ||
    e.command === 'CONN' ||
    ['EDNS', 'ECONNREFUSED'].includes(e.code || '')
  )
    return 'failed'
  // A timeout after DATA may have happened after acceptance. A stable Message-ID
  // helps diagnose it, but does not provide SMTP exactly-once delivery.
  return 'uncertain'
}

export async function deliverRentalAlertChannel(input: {
  channel: 'email' | 'push'
  alert: RentalAlertDoc
  candidates: RentalAlertCandidate[]
  deliveryId: string
}): Promise<RentalAlertDeliveryResult> {
  const { channel, alert, candidates, deliveryId } = input
  let pushAccepted = false
  let pushAttempted = false
  if (!candidates.length) return { status: 'unavailable', reason: 'empty_digest' }
  try {
    await connectDb()
    // Opt-out, edit and pause win over an already queued digest.
    const stillActive = await RentalAlertModel.exists({
      _id: alert._id,
      uid: alert.uid,
      active: true,
      revision: alert.revision,
      [`channels.${channel}`]: true,
    })
    if (!stillActive) return { status: 'unavailable', reason: 'subscription_changed' }
    const account = await adminAuth().getUser(alert.uid)
    // Subscription writes already require a non-anonymous authenticated session.
    // Firebase custom-token accounts may legitimately have no providerData (Telegram/Discord).
    if (account.disabled) return { status: 'unavailable', reason: 'account_ineligible' }
    if (channel === 'email') {
      if (!isMailerConfigured()) return { status: 'unavailable', reason: 'email_unconfigured' }
      if (
        !account.emailVerified ||
        !account.email ||
        !alert.emailAddress ||
        account.email.trim().toLowerCase() !== alert.emailAddress.trim().toLowerCase()
      )
        return { status: 'unavailable', reason: 'email_unverified_or_changed' }
      const content = rentalAlertEmail(alert, candidates, deliveryId)
      try {
        await sendMail({ to: account.email, ...content })
        return { status: 'sent' }
      } catch (error) {
        return { status: smtpFailureStatus(error), reason: 'smtp_delivery' }
      }
    }
    const registrations = await PushRegistrationModel.find({ uid: alert.uid })
      .sort({ updatedAt: -1 })
      .limit(8)
      .lean()
    if (!registrations.length) return { status: 'unavailable', reason: 'no_push_device' }
    const title = rentalAlertTitle(alert, candidates)
    const body =
      alert.kind === 'listing-watch'
        ? listingWatchPushLine(localeOf(alert), candidates)
        : rentalAlertCountLine(localeOf(alert), candidates)
    const tag = `rental-${createHash('sha256').update(deliveryId).digest('hex').slice(0, 32)}`
    const outcomes: Array<'sent' | 'invalid' | 'failed' | 'uncertain'> = []
    for (const device of registrations) {
      // Account switches or device revocation after reading the batch must not retain ownership.
      if (!(await PushRegistrationModel.exists({ _id: device._id, uid: alert.uid }))) continue
      pushAttempted = true
      const result = await sendPushNotification(device.token, title, body, {
        url: rentalAlertSearchUrl(alert),
        tag,
        dataOnly: true,
      })
      if (result.status === 'sent') pushAccepted = true
      outcomes.push(result.status)
      if (result.status === 'invalid') await unregisterPushToken(alert.uid, device.token)
    }
    if (outcomes.includes('sent'))
      return {
        status: 'sent',
        ...(outcomes.some(s => s !== 'sent') ? { reason: 'partial_push' } : {}),
      }
    if (outcomes.includes('uncertain')) return { status: 'uncertain', reason: 'push_delivery' }
    if (outcomes.includes('failed')) return { status: 'failed', reason: 'push_delivery' }
    return { status: 'unavailable', reason: 'no_push_device' }
  } catch {
    if (pushAccepted) return { status: 'sent', reason: 'partial_push' }
    if (pushAttempted) return { status: 'uncertain', reason: 'push_delivery' }
    return { status: 'failed', reason: 'delivery_preflight' }
  }
}
