// Content of `/tributos-domiciliarios-montevideo`. PURE module: no Vue or Nuxt, relative imports only.
//
// The city explains this charge in two paragraphs and its rules live in the Texto Ordenado. The page
// joins them with what a tenant asks: is it mine, is there an old debt, what does a late day cost.
//
// No calculator of the charge itself: the articles give the rate and the zones, but the minimums and
// maximums they print are from 2002 and nobody publishes the ones in force.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

/** Day every figure below was read from its source. */
export const HOUSEHOLD_TAX_VERIFIED_AT = '2026-12-30'

const PORTAL = 'https://tramites.montevideo.gub.uy/tramites-y-tributos'
const RULES = 'https://normativa.montevideo.gub.uy'
const CITY = 'Intendencia de Montevideo'

export const HOUSEHOLD_TAX_INVOICES_URL = 'https://mi.montevideo.gub.uy/app/migf/'
export const HOUSEHOLD_TAX_DEBT_URL = `${PORTAL}/consulta/informacion-web-de-deudas`
export const HOUSEHOLD_TAX_HOLDER_URL = `${PORTAL}/solicitud/modificacion-de-titular-de-envio-de-factura-de-tributos-y-precios`
export const HOUSEHOLD_TAX_PLAN_URL = `${PORTAL}/solicitud/convenios-de-financiacion-y-refinanciacion-de-adeudos-por-tributos-y-precios`
export const HOUSEHOLD_TAX_PLAN_84_URL = `${PORTAL}/solicitud/convenio-de-pago-de-deudas-hasta-en-84-cuotas`
export const HOUSEHOLD_TAX_RULE_URL = `${RULES}/armado/60412`
export const HOUSEHOLD_TAX_OWNER_URL = `${RULES}/content/a531`
export const HOUSEHOLD_TAX_LATE_URL = `${RULES}/content/a53`
export const SEWER_FEE_URL =
  'https://montevideo.gub.uy/tipo/area-tematica/ambiente/agua-y-saneamiento/tarifa-de-saneamiento'

/** Art. A.53, literal A: 0.5 % a day, linear, for 30 days; from then on, 15 %. */
export const LATE_FINE = Object.freeze({ daily: 0.005, days: 30, fixed: 0.15 })

/** The fine alone, in pesos: the daily surcharge and the inflation update go on top. */
export function householdTaxLateFine(amount: number, daysLate: number): number | null {
  if (!Number.isFinite(amount) || !Number.isFinite(daysLate) || amount <= 0 || daysLate < 1)
    return null
  const days = Math.floor(daysLate)
  const rate = days >= LATE_FINE.days ? LATE_FINE.fixed : days * LATE_FINE.daily
  return Math.round(amount * rate * 100) / 100
}

/** The last prices the city publishes. `fixed` is per home and month. */
export const SEWER_FEE = Object.freeze({
  period: 'junio a setiembre de 2025',
  fixed: 80.76,
  perCubicMetre: 45.3,
})

export const HOUSEHOLD_TAX_SOURCES: readonly PageSource[] = [
  {
    label: 'Tributo domiciliario: quién lo paga, cómo y en qué meses',
    url: `${PORTAL}/tributo-domiciliario`,
    publisher: CITY,
  },
  {
    label: 'Texto Ordenado de Tributos, sección Tasa General (artículos 524 a 543)',
    url: HOUSEHOLD_TAX_RULE_URL,
    publisher: CITY,
  },
  {
    label: 'Artículo 526: base de cálculo y quién la paga',
    url: `${RULES}/content/a526`,
    publisher: CITY,
  },
  {
    label: 'Artículo 531: cuándo responde el dueño (Decreto 29.434)',
    url: HOUSEHOLD_TAX_OWNER_URL,
    publisher: CITY,
  },
  {
    label: 'Artículo 53: multa y recargo por pagar tarde (Decreto 38.513)',
    url: HOUSEHOLD_TAX_LATE_URL,
    publisher: CITY,
  },
  {
    label: 'Tarifa de saneamiento: precios y descuento social',
    url: SEWER_FEE_URL,
    publisher: CITY,
  },
  { label: 'Información de deudas', url: HOUSEHOLD_TAX_DEBT_URL, publisher: CITY },
  { label: 'Cambiar el titular de la factura', url: HOUSEHOLD_TAX_HOLDER_URL, publisher: CITY },
  {
    label: 'Convenios de adeudos de tributos y precios (7/10/2026)',
    url: HOUSEHOLD_TAX_PLAN_URL,
    publisher: CITY,
  },
  {
    label: 'Convenio de pago de deudas hasta en 84 cuotas',
    url: HOUSEHOLD_TAX_PLAN_84_URL,
    publisher: CITY,
  },
  {
    label: 'La factura digital de 2027 (1/10/2026)',
    url: 'https://montevideo.gub.uy/noticias/del-1-de-octubre-al-15-de-diciembre-se-podra-adherir-al-pago-de-la-contribucion',
    publisher: CITY,
  },
]

export const HOUSEHOLD_TAX_FAQS: readonly FaqItem[] = [
  {
    id: 'inquilino-anterior',
    question: '¿Tengo que pagar la deuda del inquilino anterior?',
    answer:
      'La norma nombra a dos responsables: quien ocupaba la vivienda y, si no pagó, el dueño. Del inquilino que entra después no dice nada.\nAntes de firmar, pedí la cuenta sin deuda y guardá la constancia con la fecha.',
  },
  {
    id: 'no-llego',
    question: 'No me llegó la factura. ¿Dónde la consigo?',
    answer:
      'En «Mi gestión de facturas», con tu usuario gub.uy, el padrón y el número de cuenta corriente. La Intendencia avisó que durante 2027 esta factura también pasa a ser digital. Todavía no dio la fecha.',
  },
  {
    id: 'transferencia',
    question: '¿Se puede pagar por transferencia?',
    answer:
      'No, la Intendencia no la acepta para este tributo. Se paga en línea, por débito automático o en un local de cobranza.',
  },
  {
    id: 'piezas',
    question: 'Alquilo una pieza. ¿Me corresponde pagarlos?',
    answer:
      'No. En las casas que se alquilan por piezas separadas la tasa la paga el propietario, según el artículo 526.',
  },
  {
    id: 'baldio',
    question: '¿Quién los paga en un terreno baldío?',
    answer: 'El propietario del terreno, según el mismo artículo 526.',
  },
  {
    id: 'monoparental',
    question: '¿Hay descuento para hogares monoparentales?',
    answer:
      'Hubo uno de 50 %. La norma publicada lo da hasta el 31 de diciembre de 2025 y no encontramos una prórroga. Para confirmarlo, escribí «Exoneraciones» al WhatsApp de la Intendencia, 099 019 500.',
  },
]

export const HOUSEHOLD_TAX_PAGE: ContentPageMeta = {
  path: '/tributos-domiciliarios-montevideo',
  title: 'Tributos domiciliarios Montevideo: deuda',
  description:
    'Los paga quien vive en la casa, también si alquila, y vencen cada dos meses. Cómo ver la deuda, poner la factura a tu nombre y qué cuesta pagar tarde.',
  h1: 'Tributos domiciliarios de Montevideo: qué son y quién los paga',
  eyebrow: 'VIVIENDA',
  icon: 'mdi-home-import-outline',
  verifiedAt: HOUSEHOLD_TAX_VERIFIED_AT,
  sources: HOUSEHOLD_TAX_SOURCES,
  faqs: HOUSEHOLD_TAX_FAQS,
  related: [
    {
      to: '/contribucion-inmobiliaria-uruguay/montevideo',
      label: 'Contribución inmobiliaria de Montevideo: cuotas y pago',
    },
    { to: '/primer-alquiler-uruguay', label: 'Tu primer alquiler: lo que se paga por mes' },
    { to: '/contrato-de-alquiler-uruguay', label: 'Qué mirar en el contrato de alquiler' },
    {
      to: '/prescripcion-de-deudas-con-el-estado-uruguay',
      label: 'Cuándo prescribe una deuda con el Estado',
    },
  ],
}
