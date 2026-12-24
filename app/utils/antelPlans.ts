// Content of `/planes-antel-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// Antel's store sells one plan per page and says neither how they compare nor which one is enough.
// This page puts every plan in two tables and works out the cheapest one for a given use.
//
// Every price was read in the online store on the day below, taxes included. Antel changes its
// prices every January 1st: from `ANTEL_PRICES_UNTIL` on the page says by itself that the tables
// hold last year's prices, until someone reads the store again and moves both dates.
// Promotions carry the end date Antel gives them and stop showing on their own.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

/** Day every figure below was read from its source. */
export const ANTEL_PLANS_VERIFIED_AT = '2026-12-24'

/** Last day the prices of the tables are in force. */
export const ANTEL_PRICES_UNTIL = '2026-12-31'

const STORE = 'https://tienda.antel.com.uy'

export interface AntelMobilePlan {
  readonly id: string
  readonly name: string
  /** UYU a month, taxes included. */
  readonly price: number
  readonly gb: number
  /** Minutes to Antel numbers a month. */
  readonly antelMinutes: number
  /** Minutes to other companies included in the price. */
  readonly otherMinutes: number
  /** The same plan at the same price is also sold without a credit limit. */
  readonly alsoOpen?: boolean
  /** What it brings besides gigabytes and calls. */
  readonly extras?: string
  readonly url: string
}

export const ANTEL_MOBILE_PLANS: readonly AntelMobilePlan[] = [
  {
    id: 'm40',
    name: '40 Gigas',
    price: 635,
    gb: 40,
    antelMinutes: 156,
    otherMinutes: 0,
    url: `${STORE}/plan/8589/40-gigas-con-limite`,
  },
  {
    id: 'm50',
    name: '50 Gigas',
    price: 790,
    gb: 50,
    antelMinutes: 10_000,
    otherMinutes: 0,
    url: `${STORE}/plan/12662/50-gigas-con-limite`,
  },
  {
    id: 'm70',
    name: '70 Gigas',
    price: 910,
    gb: 70,
    antelMinutes: 10_000,
    otherMinutes: 0,
    url: `${STORE}/plan/8588/70-gigas-con-limite`,
  },
  {
    id: 'm90',
    name: '90 Gigas',
    price: 1110,
    gb: 90,
    antelMinutes: 10_000,
    otherMinutes: 50,
    url: `${STORE}/plan/8592/90-gigas-con-limite`,
  },
  {
    id: 'm130',
    name: '130 Gigas',
    price: 1435,
    gb: 130,
    antelMinutes: 10_000,
    otherMinutes: 100,
    alsoOpen: true,
    url: `${STORE}/plan/8577/130-gigas-con-limite`,
  },
  {
    id: 'm160',
    name: '160 Gigas',
    price: 1695,
    gb: 160,
    antelMinutes: 10_000,
    otherMinutes: 150,
    extras: 'Antel TV Premium',
    url: `${STORE}/plan/8578/160-gigas-con-limite`,
  },
  {
    id: 'm180',
    name: '180 Gigas',
    price: 1890,
    gb: 180,
    antelMinutes: 10_000,
    otherMinutes: 250,
    extras: 'Disney+ Estándar',
    url: `${STORE}/plan/11223/180-gigas-con-limite`,
  },
  {
    id: 'm210',
    name: '210 Gigas',
    price: 2290,
    gb: 210,
    antelMinutes: 10_000,
    otherMinutes: 300,
    alsoOpen: true,
    extras: 'Disney+ Premium',
    url: `${STORE}/plan/8580/210-gigas-con-limite`,
  },
  {
    id: 'mDisney',
    name: 'Entretenimiento Disney',
    price: 2599,
    gb: 250,
    antelMinutes: 10_000,
    otherMinutes: 500,
    extras: 'Disney+ Premium',
    url: `${STORE}/plan/7123/entretenimiento-disney`,
  },
  {
    id: 'mNetflix',
    name: 'Entretenimiento Netflix',
    price: 2799,
    gb: 250,
    antelMinutes: 10_000,
    otherMinutes: 500,
    extras: 'Netflix Estándar',
    url: `${STORE}/plan/11665/entretenimiento-netflix`,
  },
  {
    id: 'mPlus',
    name: 'Entretenimiento Plus',
    price: 3420,
    gb: 300,
    antelMinutes: 10_000,
    otherMinutes: 500,
    extras: 'Netflix Estándar y Disney+ Premium',
    url: `${STORE}/plan/11666/entretenimiento-plus`,
  },
]

/** The most an open plan can bill over its monthly price, in UYU. */
export const ANTEL_OPEN_PLAN_CAP = 10_000
/** What each extra GB costs in the open 130 GB plan ($ 0,0108 per MB). */
export const ANTEL_OPEN_PLAN_GB = 0.0108 * 1024

export type AntelHomeTech = 'fibra' | 'inalambrico'

export interface AntelHomePlan {
  readonly id: string
  readonly name: string
  readonly tech: AntelHomeTech
  readonly price: number
  readonly gb: number
  /** Download / upload in Mbps. Antel states none for the wireless plans. */
  readonly speed?: string
  /** Speed after the gigabytes run out. Without it, the service stops until a top-up. */
  readonly slowsTo?: string
  /** Fee of the landline the plan requires and does not include. */
  readonly landlineFee?: number
  readonly extras?: string
  readonly url: string
}

/** Basic landline, required by the plans with no monthly price. */
export const ANTEL_LANDLINE_FEE = 236

export const ANTEL_HOME_PLANS: readonly AntelHomePlan[] = [
  {
    id: 'universal',
    name: 'Universal Hogares',
    tech: 'fibra',
    price: 0,
    gb: 10,
    speed: '150/30',
    landlineFee: ANTEL_LANDLINE_FEE,
    url: `${STORE}/plan/1319/universal-hogares`,
  },
  {
    id: 'limite1',
    name: 'Fibra con límite 1',
    tech: 'fibra',
    price: 665,
    gb: 250,
    speed: '400/30',
    url: `${STORE}/plan/7404/fibra-con-limite-1`,
  },
  {
    id: 'limite2',
    name: 'Fibra con límite 2',
    tech: 'fibra',
    price: 1196,
    gb: 450,
    speed: '400/30',
    url: `${STORE}/plan/7406/fibra-con-limite-2`,
  },
  {
    id: 'basico',
    name: 'Fibra Básico',
    tech: 'fibra',
    price: 1650,
    gb: 500,
    speed: '400/30',
    slowsTo: '3/0,5',
    url: `${STORE}/plan/38/basico`,
  },
  {
    id: 'plus',
    name: 'Fibra Plus',
    tech: 'fibra',
    price: 2138,
    gb: 650,
    speed: '550/40',
    slowsTo: '6/1',
    extras: 'Llamadas ilimitadas a fijos',
    url: `${STORE}/plan/39/plus`,
  },
  {
    id: 'estandar',
    name: 'Entretenimiento Estándar',
    tech: 'fibra',
    price: 2370,
    gb: 650,
    speed: '550/40',
    slowsTo: '6/1',
    extras: 'Disney+ Estándar y llamadas ilimitadas a fijos',
    url: `${STORE}/plan/11346/entretenimiento-estandar`,
  },
  {
    id: 'premium',
    name: 'Entretenimiento Premium',
    tech: 'fibra',
    price: 2599,
    gb: 800,
    speed: '650/40',
    slowsTo: '12/1',
    extras: 'Disney+ Premium y llamadas ilimitadas a fijos',
    url: `${STORE}/plan/7120/entretenimiento-premium`,
  },
  {
    id: 'netflix',
    name: 'Entretenimiento Netflix',
    tech: 'fibra',
    price: 2799,
    gb: 800,
    speed: '650/40',
    slowsTo: '12/1',
    extras: 'Netflix Estándar y llamadas ilimitadas a fijos',
    url: `${STORE}/plan/12194/entretenimiento-netflix`,
  },
  {
    id: 'super',
    name: 'Super Entretenimiento',
    tech: 'fibra',
    price: 3420,
    gb: 1500,
    speed: '900/200',
    slowsTo: '12/1',
    extras: 'Netflix Estándar, Disney+ Premium y llamadas ilimitadas a fijos',
    url: `${STORE}/plan/12197/super-entretenimiento`,
  },
  {
    id: 'ultra',
    name: 'Ultra Gamer',
    tech: 'fibra',
    price: 4342,
    gb: 2500,
    speed: '1000/500',
    slowsTo: '250/125',
    url: `${STORE}/plan/4257/ultra-gamer`,
  },
  {
    id: 'universalInalambrico',
    name: 'Universal Hogares Inalámbrico',
    tech: 'inalambrico',
    price: 0,
    gb: 10,
    landlineFee: ANTEL_LANDLINE_FEE,
    url: `${STORE}/plan/1320/universal-hogares-inalambrico`,
  },
  {
    id: 'inalambrico1',
    name: 'Inalámbrico con límite 1',
    tech: 'inalambrico',
    price: 665,
    gb: 150,
    url: `${STORE}/plan/7408/inalambrico-con-limite-1`,
  },
  {
    id: 'inalambrico2',
    name: 'Inalámbrico con límite 2',
    tech: 'inalambrico',
    price: 1196,
    gb: 250,
    url: `${STORE}/plan/7407/inalambrico-con-limite-2`,
  },
  {
    id: 'inalambrico3',
    name: 'Inalámbrico con límite 3',
    tech: 'inalambrico',
    price: 1749,
    gb: 350,
    url: `${STORE}/plan/7409/inalambrico-con-limite-3`,
  },
  {
    id: 'inalambrico4',
    name: 'Inalámbrico con límite 4',
    tech: 'inalambrico',
    price: 2162,
    gb: 450,
    url: `${STORE}/plan/10341/inalambrico-con-limite-4`,
  },
  {
    id: 'inalambricoNetflix',
    name: 'Inalámbrico con Netflix',
    tech: 'inalambrico',
    price: 2799,
    gb: 500,
    extras: 'Netflix Estándar',
    url: `${STORE}/plan/12472/inalambrico-con-netflix`,
  },
]

/** The permanent top-up of the plans that stop: 20 GB for $ 100, 30 days. */
export const ANTEL_HOME_TOPUP = { price: 100, gb: 20, onlineGb: 25 } as const

/** Minimum top-up that keeps a prepaid line's free WhatsApp and free numbers for 30 days. */
export const ANTEL_PREPAID_TOPUP = 220
/** Data below which the prepaid line is enough: what $ 200 of balance buys. */
const PREPAID_MAX_GB = 0.9

export interface AntelPromo {
  readonly validUntil: string
  /** Share of the price taken off. */
  readonly off: number
  readonly months: number
}
export const ANTEL_MOBILE_PROMO: AntelPromo = { validUntil: '2026-12-31', off: 0.3, months: 6 }
/** Bought online, from Fibra Básico up. In a shop or by phone it lasts three months. */
export const ANTEL_HOME_PROMO: AntelPromo = { validUntil: '2026-12-31', off: 0.5, months: 4 }
export const ANTEL_CONTRACT_MONTHS = 24

/** What a plan costs a month over the whole contract, discount included. */
export function contractMonthlyAverage(price: number, promo: AntelPromo): number {
  return (price * (ANTEL_CONTRACT_MONTHS - promo.off * promo.months)) / ANTEL_CONTRACT_MONTHS
}

/** GB per hour of video on one screen, as Netflix publishes them (each is «hasta»). */
export const VIDEO_QUALITIES = [
  { id: 'sd', label: 'Común', gbPerHour: 1 },
  { id: 'hd', label: 'HD', gbPerHour: 3 },
  { id: 'uhd', label: '4K', gbPerHour: 7 },
] as const
export type VideoQuality = (typeof VIDEO_QUALITIES)[number]['id']

const amount = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0

/** GB a month of a home, from its hours of video a day and everything else it does. */
export function estimateHomeUse(
  hoursPerDay: number | null,
  quality: VideoQuality,
  otherGb: number | null
): number {
  const { gbPerHour } = VIDEO_QUALITIES.find(option => option.id === quality)!
  return Math.round(Math.min(amount(hoursPerDay), 240) * 30 * gbPerHour + amount(otherGb))
}

export interface AntelHomeOption {
  readonly plan: AntelHomePlan
  /** Price, plus the landline it requires, plus the top-ups the use needs. */
  readonly monthly: number
  readonly topUps: number
  /** The use goes over its gigabytes and the connection slows down. */
  readonly slows: boolean
}

/**
 * What every plan of a technology would cost with a use, cheapest first. A plan that stops is
 * priced with the top-ups it needs; one that slows down only counts while the use fits, and when
 * nothing fits the largest one is offered saying it slows.
 */
export function homeOptions(useGb: number, tech: AntelHomeTech): AntelHomeOption[] {
  const use = amount(useGb)
  const plans = ANTEL_HOME_PLANS.filter(plan => plan.tech === tech)
  const largest = Math.max(...plans.map(plan => plan.gb))
  return plans
    .filter(plan => !plan.slowsTo || plan.gb >= use || plan.gb === largest)
    .map(plan => {
      const over = Math.max(0, use - plan.gb)
      const topUps = plan.slowsTo ? 0 : Math.ceil(over / ANTEL_HOME_TOPUP.gb)
      return {
        plan,
        topUps,
        monthly: plan.price + (plan.landlineFee ?? 0) + topUps * ANTEL_HOME_TOPUP.price,
        slows: Boolean(plan.slowsTo) && over > 0,
      }
    })
    .sort((a, b) => a.monthly - b.monthly || b.plan.gb - a.plan.gb)
}

export const CALL_NEEDS = [
  { id: 'few', label: 'Pocas: me arreglo con WhatsApp' },
  { id: 'antel', label: 'Muchas, a números de Antel' },
  { id: 'others', label: 'También a Claro o Tigo' },
] as const
export type CallNeed = (typeof CALL_NEEDS)[number]['id']

export interface AntelMobileChoice {
  /** A prepaid line is enough: no contract. */
  readonly prepaid: boolean
  /** The cheapest contract that covers the use. `null` when none has that many gigabytes. */
  readonly plan: AntelMobilePlan | null
  /** The next one up, to see what the step costs. */
  readonly next: AntelMobilePlan | null
}

export function mobileChoice(useGb: number | null, calls: CallNeed): AntelMobileChoice {
  const use = amount(useGb)
  const enough = ANTEL_MOBILE_PLANS.filter(
    plan =>
      plan.gb >= use &&
      (calls === 'few' || plan.antelMinutes > 1000) &&
      (calls !== 'others' || plan.otherMinutes > 0)
  )
  return {
    prepaid: use <= PREPAID_MAX_GB && calls === 'few',
    plan: enough[0] ?? null,
    next: enough[1] ?? null,
  }
}

/** The only 2027 prices published so far. The rest rises 4,2 % on average, with no list yet. */
export const ANTEL_2027_CHANGES = [
  { id: 'movil40', item: 'Celular, 40 Gigas', before: 635, after: 667 },
  { id: 'basico', item: 'Fibra Básico', before: 1650, after: 1729 },
  { id: 'disney', item: 'Disney+ Premium, como adicional', before: 770, after: 810 },
  { id: 'prepago', item: 'Recarga mínima del prepago', before: 220, after: 230 },
] as const

/** Adding Disney+ to a plan against buying the plan that already brings it. */
export const ANTEL_DISNEY_ADDON = { standard: 435, premium: 770 } as const

export const ANTEL_PLANS_SOURCES: readonly PageSource[] = [
  {
    label: 'Planes de celular con límite de crédito',
    url: `${STORE}/categoria/movil/con-limite`,
    publisher: 'Antel, tienda en línea',
  },
  {
    label: 'Planes de celular sin límite de crédito',
    url: `${STORE}/categoria/movil/sin-limite`,
    publisher: 'Antel, tienda en línea',
  },
  {
    label: 'Prepago: beneficios y condiciones',
    url: `${STORE}/categoria/movil/prepagos`,
    publisher: 'Antel, tienda en línea',
  },
  {
    label: 'Internet en el hogar: planes planos',
    url: `${STORE}/categoria/internet/hogar/planos`,
    publisher: 'Antel, tienda en línea',
  },
  {
    label: 'Internet en el hogar: planes por tráfico',
    url: `${STORE}/categoria/internet/hogar/por-trafico`,
    publisher: 'Antel, tienda en línea',
  },
  {
    label: 'Recargas de internet en el hogar',
    url: `${STORE}/recargas/internet`,
    publisher: 'Antel, tienda en línea',
  },
  {
    label: 'Precios generales Datos 2026: velocidades y otros cargos (PDF)',
    url: 'https://antel.com.uy/documents/37544/151022/precios-generales-datos-2026-v2.pdf',
    publisher: 'Antel',
  },
  {
    label: 'Antel actualiza sus tarifas a partir del 1.º de enero de 2027',
    url: 'https://antel.com.uy/institucional/sala-de-prensa/comunicados/antel-actualiza-sus-tarifas-a-partir-del-1-de-enero-de-2027',
    publisher: 'Antel, comunicado',
  },
  {
    label: 'Antel ajustará sus tarifas un 4,2 % promedio el 1 de enero de 2027',
    url: 'https://www.elobservador.com.uy/economia-y-empresas/antel-ajustara-sus-tarifas-un-42-promedio-el-1-enero-2027-n6067919',
    publisher: 'El Observador',
  },
  {
    label: 'Las nuevas velocidades de la fibra de Antel',
    url: 'https://www.elobservador.com.uy/ciencia-y-tecnologia/asi-seran-las-nuevas-velocidades-fibra-optica-antel-como-impactan-tu-vida-digital-n6068009',
    publisher: 'El Observador',
  },
  {
    label: 'Cuántos datos usa Netflix por hora',
    url: 'https://help.netflix.com/es/node/87',
    publisher: 'Netflix',
  },
]

export const ANTEL_PLANS_FAQS: readonly FaqItem[] = [
  {
    id: 'mas-barato',
    question: '¿Cuál es el plan de celular más barato de Antel?',
    answer:
      'Con contrato, el de 40 Gigas: $\u00A0635 por mes en los precios de 2026. Si casi no usás datos fuera de casa, el prepago sale menos: no tiene cuota y con una recarga de $\u00A0220 cada 30 días mantenés WhatsApp gratis y los tres destinos de Antel sin cargo.',
  },
  {
    id: 'con-o-sin-limite',
    question: '¿Conviene el plan con límite o sin límite?',
    answer:
      'Con límite, salvo que no puedas quedarte sin datos en ningún momento. Los dos cuestan lo mismo. Con límite, cuando se acaba el saldo recargás o esperás al mes siguiente; sin límite seguís navegando y el excedente llega en la factura, con un tope de $\u00A010.000 por mes.',
  },
  {
    id: 'limite-1-velocidad',
    question: '¿Fibra con límite 1 es más lenta que Fibra Básico?',
    answer:
      'No en la bajada: las dos llegan hasta 400 Mbps. Cambian los gigas (250 contra 500) y lo que pasa cuando se terminan: en la de límite hay que recargar y en la Básico seguís conectado a unos 3 Mbps. Desde 2027 la Básico sube más rápido, a 100 Mbps. La de límite queda en 30 según el cuadro que publicó El Observador, aunque el comunicado de Antel habla de una mejora en todos los planes de fibra.',
  },
  {
    id: 'internet-gratis',
    question: '¿Antel tiene internet gratis para el hogar?',
    answer:
      'Universal Hogares no tiene cuota mensual y trae 10 GB por mes, pero exige tener teléfono fijo y pagar su cuota básica, que es de $\u00A0236. Cuando se terminan los 10 GB seguís con recargas de $\u00A0100 por 20 GB.',
  },
  {
    id: 'whatsapp',
    question: '¿WhatsApp gasta los gigas del plan?',
    answer:
      'No: todos los planes de celular incluyen WhatsApp gratis. En el prepago hace falta una recarga de $\u00A0220 o más cada 30 días para mantenerlo.',
  },
  {
    id: 'esim',
    question: '¿Antel tiene eSIM?',
    answer:
      'Sí. Al comprar un prepago en la tienda en línea se elige entre chip físico y eSIM. Antes de comprarla, fijate que tu celular la admita.',
  },
  {
    id: 'contrato',
    question: '¿Cuánto dura el contrato con Antel y cuánto cuesta irse antes?',
    answer:
      'Dos años en casi todos los planes de celular y de internet; uno en Fibra Temporada. Si te vas antes pagás las mensualidades que falten. Cuando vence, el servicio sigue igual y podés darlo de baja sin esa multa.',
  },
]

export const ANTEL_PLANS_PAGE: ContentPageMeta = {
  path: '/planes-antel-uruguay',
  title: 'Planes de Antel: precios y cuál conviene',
  description:
    'Celular desde $ 635 por 40 GB y fibra desde $ 665 por 250 GB: todos los planes de Antel, qué trae cada uno y cuál alcanza según lo que usás.',
  h1: 'Planes de Antel: precios, gigas y cuál te conviene',
  crumb: 'Planes de Antel',
  parents: [
    { label: 'Finanzas personales', path: '/temas/finanzas-personales-y-jubilacion-uruguay' },
  ],
  eyebrow: 'CELULAR E INTERNET',
  icon: 'mdi-cellphone-wireless',
  verifiedAt: ANTEL_PLANS_VERIFIED_AT,
  card: {
    title: 'Planes de Antel: cuál te conviene',
    subtitle: 'Celular y fibra, con el precio de cada uno y para cuánto alcanza',
    tag: 'TARIFAS',
  },
  keywords: [
    'planes antel',
    'planes antel movil',
    'planes internet antel',
    'wifi antel precio',
    'contrato antel',
    'antel internet hogar',
    'planes fibra antel',
    'antel prepago',
    'antel con limite o sin limite',
    'universal hogares',
  ],
  sources: ANTEL_PLANS_SOURCES,
  sourcesNote:
    'Los precios son los de la tienda en línea, con impuestos incluidos. Este sitio no vende planes ni cobra por recomendarlos.',
  faqs: ANTEL_PLANS_FAQS,
  related: [
    {
      to: '/que-pasa-si-no-pago-antel',
      label: 'Qué pasa si no pagás Antel',
      note: 'Cuándo corta, cómo se reconecta y cuánto cuesta rescindir.',
    },
    {
      to: '/factura-de-ute-uruguay',
      label: 'Factura de UTE',
      note: 'Qué tarifa conviene y cuánto pesa la potencia.',
    },
    {
      to: '/factura-de-ose-uruguay',
      label: 'Factura de OSE',
      note: 'Los escalones del agua y el saneamiento.',
    },
    {
      to: '/conviene-comprar-en-cuotas',
      label: '¿Conviene comprar en cuotas?',
      note: 'Con el caso del celular que viene atado a un plan.',
    },
    {
      to: '/celulares-uruguay',
      label: 'Precios de celulares',
      note: 'Cada modelo, nuevo y usado, para comparar con el del contrato.',
    },
    {
      to: '/herramientas/costo-de-vida',
      label: 'Costo de vida',
      note: 'Cuánto suman por mes los gastos fijos de un hogar.',
    },
  ],
}
