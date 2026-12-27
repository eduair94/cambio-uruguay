// /comprar-en-dolares-con-tarjeta-uruguay: what a purchase in dollars costs with each debit and
// prepaid card, with its calculator. Until 2026-12-27 it lived inside /tarjetas-de-debito-uruguay,
// where the reader who came for the ranking had to scroll past it. The figures stay in
// `utils/debitCards.ts`: here is the head, the advice and the questions.
//
// PURE module (no Vue/Nuxt runtime, relative imports only).

import type { ContentPageMeta } from './contentPage'
import { DEBIT_CARDS_LAST_REVIEWED, DEBIT_SOURCES } from './debitCards'
import type { FaqItem } from './faqAnswers'

export const USD_PURCHASE_PATH = '/comprar-en-dolares-con-tarjeta-uruguay'

export const USD_PURCHASE_TIPS: readonly { icon: string; title: string; body: string }[] = [
  {
    icon: 'mdi-cash-multiple',
    title: 'Pagá desde un saldo en dólares',
    body: 'Si la tarjeta lo permite y la cargás en dólares, te salteás la conversión y su margen. La comisión, si la hay, se paga igual.',
  },
  {
    icon: 'mdi-numeric-5-box-outline',
    title: 'Juntá las compras chicas',
    body: 'Un cargo fijo de US$ 0,50 es el 1 % de una compra de US$ 50 y el 10 % de una de US$ 5.',
  },
  {
    icon: 'mdi-storefront-outline',
    title: 'Mirá en qué moneda te cobra la tienda',
    body: 'Si te ofrece pagar en pesos, ya convirtió con su propio cambio. Compará ese precio con el que te da tu tarjeta antes de aceptar.',
  },
  {
    icon: 'mdi-shield-check-outline',
    title: 'Probá antes con un monto chico',
    body: 'Algunas prepagas fallan en compras del exterior o piden una verificación extra. Mejor enterarse con US$ 2.',
  },
  {
    icon: 'mdi-eye-outline',
    title: 'Mirá el tipo de cambio, no sólo la comisión',
    body: 'La comisión aparece en un renglón; el margen de cambio no. Compará lo que te cobraron por dólar con la cotización de ese día.',
  },
]

const FAQS: readonly FaqItem[] = [
  {
    id: 'prex-siete-por-ciento',
    question: '¿Por qué Prex me cobró casi 7 % en una compra de US$ 49,99?',
    answer:
      'Son dos costos. La comisión por compra en el exterior es 2,5 % más US$ 0,50 más IVA: unos US$ 2,13, el 4,3 %. El resto es el margen de cambio, porque pagaste desde pesos. Con saldo en dólares en Prex, esa segunda parte no se paga.',
  },
  {
    id: 'pesos-a-dolares',
    question: '¿Me cobran por pasar de pesos a dólares?',
    answer:
      'Sí, aunque no lo veas en un renglón aparte. El emisor convierte a su precio de venta, que está por encima del dólar mayorista, y la diferencia es suya. Si la tarjeta se puede cargar en dólares, evitás ese tramo.',
  },
  {
    id: 'impuesto',
    question: '¿Hay un impuesto al dólar tarjeta como en Argentina?',
    answer:
      'No. En Uruguay pagás la comisión del emisor, el IVA sobre esa comisión y el margen de cambio. No hay un recargo del Estado por pagar en dólares con tarjeta.',
  },
  {
    id: 'debito-bancario',
    question: '¿El débito de un banco sirve para comprar en dólares?',
    answer:
      'Sí, y puede ser de lo más barato: Itaú y BBVA no cobran recargo con débito, y con una caja de ahorro en dólares la compra sale de ahí. BROU, Santander y Scotiabank cobran 3 % por la compra en el exterior.',
  },
  {
    id: 'saldo-que-rinde',
    question: '¿Que el saldo rinda abarata la compra en dólares?',
    answer:
      'No. Lo que rinde en Prex y en Mercado Pago es el saldo en pesos: no baja la comisión ni el margen de cambio.',
  },
  {
    id: 'mercado-pago',
    question: '¿La prepaga de Mercado Pago sirve para compras afuera?',
    answer:
      'Sirve y no cobra comisión, pero se carga en pesos. Como en Uruguay no tiene saldo en dólares, toda compra afuera pasa por su tipo de cambio, y ahí está el costo.',
  },
]

export const USD_PURCHASE_PAGE: ContentPageMeta = {
  path: USD_PURCHASE_PATH,
  title: 'Comprar en dólares con tarjeta: qué cobran',
  description:
    'Un ítem de US$ 49,99 te sale 6–7 % más: 2,5 % + US$ 0,50 + IVA de comisión, más el margen al pasar pesos a dólares. Calculadora con Prex, OCA y bancos.',
  crumb: 'Comprar en dólares con tarjeta',
  h1: 'Comprar en dólares con tarjeta: cuánto te cobran de más',
  eyebrow: 'COMPRAS AFUERA',
  icon: 'mdi-calculator-variant-outline',
  verifiedAt: DEBIT_CARDS_LAST_REVIEWED,
  parents: [{ label: 'Tarjetas de débito', path: '/tarjetas-de-debito-uruguay' }],
  keywords: [
    'comprar en dolares uruguay',
    'comision compra internacional',
    'prex comision',
    'comprar en steam uruguay',
    'pagar en dolares con tarjeta',
  ],
  card: {
    title: 'Comprar en dólares con tarjeta',
    subtitle: 'Cuánto te cobran de más con cada una',
    tag: 'CALCULADORA',
  },
  sources: DEBIT_SOURCES,
  sourcesNote:
    'Las comisiones y los tipos de cambio cambian: confirmalos con tu emisor antes de una compra grande.',
  faqs: FAQS,
  related: [
    {
      to: '/tarjetas-de-debito-uruguay',
      label: 'Tier list de tarjetas de débito',
      note: 'Las tarjetas ordenadas de mejor a peor',
    },
    {
      to: '/importar',
      label: 'Traer una compra a Uruguay',
      note: 'Franquicia, impuestos y courier',
    },
    {
      to: '/herramientas/calculadora-spread',
      label: 'Calculadora de spread',
      note: 'Cuánto pierde tu plata al ir y volver de moneda',
    },
    {
      to: '/casas-de-cambio',
      label: 'Casas de cambio',
      note: 'Dónde comprar los dólares para cargar la tarjeta',
    },
    {
      to: '/cuenta-remunerada-uruguay',
      label: 'La plata que rinde sola',
      note: 'Qué cuentas pagan por el saldo en pesos',
    },
  ],
}
