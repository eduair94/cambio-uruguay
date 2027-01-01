// Content of `/emprendimiento-de-ropa-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// Somebody with little money who cannot go out to work asks how people get the clothes they sell
// (r/uruguay, 30/12/2026). The site had used clothes by the kilo and the import regimes, but not where
// to buy six new garments today, what each one leaves, or what happens with a health benefit.

import { PENSION_VEJEZ_INVALIDEZ_2026 } from './bpsFigures2026'
import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import { formatUYU } from './format'
import { IVA_MINIMO_2026, MONO_APORTES_2026 } from './monotributoInvoicing'
import type { PageSource } from './pageSeo'
import type { PhotoTile } from './photoTile'
import { CONSIGNMENT_COMMISSION_PCT } from './ropaPorKilo'

/** Day every figure below was read from its source, unless its row says another one. */
export const CLOTHING_START_VERIFIED_AT = '2026-12-30'

const pesos = (value: number): string => formatUYU(value, 0)
const engraving = (name: string): string => `/img/grabados/ropa/${name}.webp`

// --- How to start -------------------------------------------------------------------------------

export type RouteId = 'mayorista' | 'comision' | 'encargo' | 'usada'

/** Natasha Mayorista: from six assorted garments, with garments at this price. */
export const WHOLESALE_GARMENTS = 6
export const WHOLESALE_PRICE = 290
/** The lot of used jeans seen on Mercado Libre on 2/10/2026 (`LOCAL_LOTS` of ropaPorKilo). */
export const USED_LOT_PRICE = 1_750

export interface StartRoute extends PhotoTile {
  readonly key: RouteId
  readonly photo: string
  /** What it takes to begin. */
  readonly value: string
  readonly note: string
  /** The stock has to be paid before selling anything. */
  readonly needsMoney: boolean
  readonly steps: readonly { readonly title: string; readonly text: string }[]
}

export const START_ROUTES: Readonly<Record<RouteId, StartRoute>> = {
  mayorista: {
    key: 'mayorista',
    title: 'Comprar pocas prendas a un mayorista',
    photo: engraving('mayorista'),
    alt: 'Grabado de una caja con remeras dobladas',
    value: `Desde ${pesos(WHOLESALE_GARMENTS * WHOLESALE_PRICE)}`,
    note: 'Elegís cada prenda. Si no se vende, la perdés vos.',
    needsMoney: true,
    steps: [
      {
        title: 'Elegí un solo tipo de ropa',
        text: 'Por ejemplo, remeras lisas en tres talles. Así ves rápido qué se vende.',
      },
      {
        title: 'Hacé el pedido mínimo',
        text: 'Pedí por WhatsApp o por la web. Pedí la boleta y el costo del envío.',
      },
      {
        title: 'Vendé antes de volver a comprar',
        text: 'Repetí sólo el modelo y el talle que se vendieron.',
      },
    ],
  },
  comision: {
    key: 'comision',
    title: 'Vender ropa de otros a comisión',
    photo: engraving('comision'),
    alt: 'Grabado de un teléfono que saca una foto a un vestido colgado',
    value: 'Sin comprar ropa',
    note: 'Lo que no se vende vuelve a su dueño.',
    needsMoney: false,
    steps: [
      {
        title: 'Conseguí la ropa',
        text: 'Preguntá a conocidos, vecinos y marcas chicas si quieren que vendas por ellos.',
      },
      {
        title: 'Escribí el acuerdo',
        text: 'Anotá cada prenda, el precio, tu parte y el día en que devolvés lo que no se vendió.',
      },
      {
        title: 'Vendé y pagá',
        text: `Como referencia, la tienda Era Mío se queda con ${CONSIGNMENT_COMMISSION_PCT} % más IVA de cada venta.`,
      },
    ],
  },
  encargo: {
    key: 'encargo',
    title: 'Vender por encargo con fotos',
    photo: engraving('encargo'),
    alt: 'Grabado de un buzo, un cuaderno y monedas',
    value: 'Sin comprar antes',
    note: 'Comprás cuando ya te pagaron una seña.',
    needsMoney: false,
    steps: [
      {
        title: 'Acordá con el mayorista',
        text: 'Preguntá si podés usar sus fotos, qué talles tiene y cuánto demora.',
      },
      {
        title: 'Mostrá las fotos y tomá pedidos',
        text: 'Cobrá una seña que cubra el costo. Decí la fecha de entrega por escrito.',
      },
      {
        title: 'Juntá el mínimo y comprá',
        text: 'Si el mayorista no entrega, devolvés la seña. No gastes esa plata en otra cosa.',
      },
    ],
  },
  usada: {
    key: 'usada',
    title: 'Vender ropa usada',
    photo: engraving('usada'),
    alt: 'Grabado de un perchero con ropa usada y una bolsa llena',
    value: `Desde ${pesos(USED_LOT_PRICE)}`,
    note: 'Un lote de 10 jeans, visto el 2/10/2026. No elegís qué viene.',
    needsMoney: true,
    steps: [
      {
        title: 'Empezá por tu ropero',
        text: 'Vendé primero lo que ya no usás. Aprendés sin gastar.',
      },
      {
        title: 'Pedí fotos antes de comprar un lote',
        text: 'Preguntá los talles y las fallas. Contá con que una parte no se vende.',
      },
      {
        title: 'Lavá, revisá y mostrá las fallas',
        text: 'Una mancha que se ve en la foto evita una devolución.',
      },
    ],
  },
}

export const START_MONEY = [
  { value: false, label: 'Todavía no' },
  { value: true, label: 'Desde $\u00A02.000' },
] as const

export const START_WORRIES = [
  { value: 'perder', label: 'Perder plata' },
  { value: 'gustar', label: 'Que la ropa no guste' },
  { value: 'salir', label: 'Tener que salir' },
] as const
export type StartWorry = (typeof START_WORRIES)[number]['value']

const ROUTE_ORDER: Readonly<Record<StartWorry, readonly RouteId[]>> = {
  perder: ['comision', 'encargo', 'mayorista', 'usada'],
  gustar: ['mayorista', 'encargo', 'comision', 'usada'],
  // Whoever sells for others has to receive and give back their clothes.
  salir: ['mayorista', 'encargo', 'usada', 'comision'],
}

/** The four routes, the best first. Without money, the ones that need it go last and say so. */
export function rankRoutes(hasMoney: boolean, worry: StartWorry): StartRoute[] {
  const routes = ROUTE_ORDER[worry].map(id => START_ROUTES[id])
  const outOfReach = (route: StartRoute) => route.needsMoney && !hasMoney
  return [...routes.filter(r => !outOfReach(r)), ...routes.filter(outOfReach)].map(
    (route, index) => {
      const badge = index === 0 ? 'Empezá por acá' : outOfReach(route) ? 'Necesita plata' : ''
      return badge ? { ...route, badge } : route
    }
  )
}

// --- Where to buy -------------------------------------------------------------------------------

export interface Wholesaler {
  readonly name: string
  readonly url: string
  readonly where: string
  readonly minimum: string
  readonly example: string
  readonly delivery: string
}

export const WHOLESALERS: readonly Wholesaler[] = [
  {
    name: 'Megashop',
    url: 'https://megashop.uy',
    where: 'Justicia 2410 bis',
    minimum: '4 prendas surtidas',
    example: 'Remeras de $\u00A0250 a $\u00A0340',
    delivery: 'Envía desde $\u00A01.500 de compra',
  },
  {
    name: 'Natasha Mayorista',
    url: 'https://natashamayorista.com.uy',
    where: 'Porongos 2459',
    minimum: '6 prendas surtidas',
    example: 'Prendas a $\u00A0290',
    delivery: 'Envía o retirás',
  },
  {
    name: 'Zaff Jeans',
    url: 'https://zaffjeansuy.com/preguntas-frecuentes',
    where: 'Venta por WhatsApp',
    minimum: '8 prendas surtidas',
    example: 'No publica el precio por mayor',
    delivery: 'Envía a todo el país, lo pagás vos',
  },
  {
    name: 'Monique',
    url: 'https://www.monique.com.uy/como-comprar',
    where: 'Arenal Grande 2380',
    minimum: '$\u00A02.500 de compra',
    example: 'Pide registrarse para ver precios',
    delivery: 'Preguntá el envío',
  },
  {
    name: 'Morocha Jeans',
    url: 'https://www.instagram.com/morocha_jeans/',
    where: 'Justicia 2380',
    minimum: 'Packs de 6',
    example: 'Jeans a $\u00A0590, dice que son de industria argentina',
    delivery: 'Preguntá el envío',
  },
]

// --- Bringing from Argentina --------------------------------------------------------------------

export const ARGENTINA_WAYS: readonly PhotoTile[] = [
  {
    key: 'valija',
    title: 'En la valija',
    badge: 'No sirve',
    photo: engraving('valija'),
    alt: 'Grabado de una valija llena de camisas',
    note: 'La franquicia de viajero es para uso personal.',
  },
  {
    key: 'familia',
    title: 'Con franquicias de otros',
    badge: 'No sirve',
    photo: engraving('familia'),
    alt: 'Grabado de cinco cédulas y varios paquetes',
    note: 'También son para uso personal. La Aduana detectó un caso con más de 60 cédulas.',
  },
  {
    key: 'paquete',
    title: 'Por correo, con el 60 %',
    badge: 'Con dudas',
    photo: engraving('paquete'),
    alt: 'Grabado de un avión, un sobre y una remera',
    note: 'Se puede revender. Sin licencia textil, el envío puede quedar afuera.',
  },
  {
    key: 'despachante',
    title: 'Con despachante',
    badge: 'Sí, más caro',
    photo: engraving('contenedor'),
    alt: 'Grabado de un funcionario que sella papeles en el puerto',
    note: 'Pagás despachante, arancel, IVA y licencia.',
  },
]

/** Celavie (Flores, Buenos Aires), T-shirt «Jade», wholesale. */
const FLORES_SHIRT_ARS = 7_000
/** Official dollar in Argentina, 29/12/2026 (Página 12). */
const ARS_PER_USD = 1_655
/** The best selling price among the exchange houses of this site, 30/12/2026. */
const UYU_PER_USD = 41.81
/** Single tax on postal parcels (Decreto 50/026). */
export const POSTAL_TAX = 0.6
const LOCAL_SHIRT_UYU = 280

const floresShirtUyu = (FLORES_SHIRT_ARS / ARS_PER_USD) * UYU_PER_USD

/** Wholesale price of one T-shirt, three ways. Two different garments: it orders, it does not average. */
export const SHIRT_PRICES = [
  { label: 'Remera en Flores', value: floresShirtUyu, note: 'Celavie, Buenos Aires' },
  {
    label: 'La misma, con el 60 %',
    value: floresShirtUyu * (1 + POSTAL_TAX),
    note: 'Falta sumar el envío a Uruguay',
  },
  { label: 'Remera en Montevideo', value: LOCAL_SHIRT_UYU, note: 'Megashop' },
].map(row => ({ ...row, text: pesos(row.value) }))

// --- Selling from home --------------------------------------------------------------------------

export const HOME_STEPS = [
  {
    title: 'Recibí la ropa en tu casa',
    text: 'Pedí el costo del envío antes de pagar. Sumalo al costo de cada prenda.',
  },
  {
    title: 'Medí y sacá las fotos',
    text: 'Usá luz de ventana y una pared lisa. Medí el ancho y el largo: el talle solo no alcanza.',
  },
  {
    title: 'Publicá con el precio final',
    text: 'Probá Instagram, Marketplace y los estados de WhatsApp. Escribí talle, medidas, precio con impuestos y costo del envío.',
  },
  {
    title: 'Cobrá antes de enviar',
    text: 'Usá transferencia o un enlace de pago. Mirá la plata en tu cuenta, no en una captura.',
  },
  {
    title: 'Pedí que retiren el paquete',
    text: 'Hay cadeterías y empresas de envío que pasan por tu casa. Preguntá el precio del retiro: no encontramos una tarifa oficial.',
  },
] as const

// --- The company --------------------------------------------------------------------------------

const [midesFirst, , , midesFull] = MONO_APORTES_2026.mides.sinFonasa
const mono = MONO_APORTES_2026.ley19942
/** BPS of a sole owner in the first year, with FONASA, no spouse or children (Ley 19.889). */
export const BPS_SOLE_OWNER_FIRST_YEAR = 7_689

export const COMPANY_OPTIONS = [
  {
    name: 'Monotributo Social MIDES',
    first: pesos(midesFirst),
    full: pesos(midesFull),
    who: 'Hogares que cumplen el requisito del MIDES. Permite sólo revender.',
  },
  {
    name: 'Monotributo',
    first: pesos(mono.primerAnio.sinFonasa),
    full: pesos(mono.pleno.sinFonasa),
    who: 'Quien vende sólo a consumidores finales. Preguntá si acepta venta por internet desde casa.',
  },
  {
    name: 'IVA mínimo (Literal E)',
    first: pesos(IVA_MINIMO_2026.cuotaNuevaEmpresaAnio1 + BPS_SOLE_OWNER_FIRST_YEAR),
    full: 'Sube cada año',
    who: 'Quien también vende a empresas. La cuota incluye FONASA.',
  },
] as const

// --- Health benefits ----------------------------------------------------------------------------

export type BenefitVerdict = 'no' | 'depende' | 'sin-tope'

/** Three disability pensions: from there on, work income is deducted. */
export const DISABILITY_INCOME_LIMIT = 3 * PENSION_VEJEZ_INVALIDEZ_2026

export const BENEFITS: readonly {
  readonly name: string
  readonly verdict: BenefitVerdict
  readonly rule: string
}[] = [
  {
    name: 'Jubilación por incapacidad total',
    verdict: 'no',
    rule: 'El BPS dice que es incompatible con cualquier actividad.',
  },
  {
    name: 'Subsidio por enfermedad',
    verdict: 'no',
    rule: 'No podés hacer trabajo pago mientras lo cobrás.',
  },
  {
    name: 'Subsidio transitorio por incapacidad parcial',
    verdict: 'depende',
    rule: 'Sólo podés trabajar en una actividad distinta de la que hacías.',
  },
  {
    name: 'Pensión por invalidez común',
    verdict: 'depende',
    rule: `Podés trabajar. Si ganás más de ${pesos(DISABILITY_INCOME_LIMIT)} por mes, te descuentan 33 % de lo que pasa de ahí. También cuentan los ingresos de tu familia, y el pago se puede suspender.`,
  },
  {
    name: 'Pensión por invalidez severa',
    verdict: 'sin-tope',
    rule: 'El BPS no mira tus ingresos ni los de tu familia. Confirmá antes que trabajar no cambia el pago.',
  },
]

// --- Around the body ----------------------------------------------------------------------------

export const CLOTHING_START_SOURCES: readonly PageSource[] = [
  {
    label: 'Prestación única del 60 % en envíos postales',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/28222/1/innova.front/',
    publisher: 'Dirección Nacional de Aduanas',
  },
  {
    label: 'Decreto 50/026 (envíos postales)',
    url: 'https://www.impo.com.uy/bases/decretos/50-2026',
    publisher: 'IMPO',
  },
  {
    label: 'Franquicias postales usadas con más de 60 cédulas',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/27814/1/innova.front/violaban-regimen-de-franquicias-postales:-usaron-mas-de-60-cedulas-y-tramitaron-mas-de-250-envios.html',
    publisher: 'Dirección Nacional de Aduanas',
  },
  {
    label: 'Licencia de importación de textiles',
    url: 'https://www.gub.uy/tramites/licencia-importacion-textiles',
    publisher: 'gub.uy',
  },
  {
    label: 'Equipaje de viajeros',
    url: 'https://www.gub.uy/tramites/equipaje-viajeros-gestion-franquicia-equipaje',
    publisher: 'gub.uy',
  },
  {
    label: 'Código Aduanero, artículo 212 (contrabando)',
    url: 'https://www.impo.com.uy/bases/codigo-aduanero/19276-2014/212',
    publisher: 'IMPO',
  },
  {
    label: 'Ley 17.011, artículo 83 (venta de marcas falsificadas)',
    url: 'https://www.impo.com.uy/bases/leyes/17011-1998/83',
    publisher: 'IMPO',
  },
  {
    label: 'Decreto 59/999 (etiqueta de la ropa)',
    url: 'https://www.impo.com.uy/bases/decretos/59-1999',
    publisher: 'IMPO',
  },
  {
    label: 'Ley 20.531, artículo 108 (arrepentimiento en compras a distancia)',
    url: 'https://www.impo.com.uy/bases/leyes/20531-2026/108',
    publisher: 'IMPO',
  },
  {
    label: 'Monotributo Social MIDES: preguntas frecuentes',
    url: 'https://www.gub.uy/ministerio-desarrollo-social/comunicacion/publicaciones/informacion-general-preguntas-frecuentes',
    publisher: 'MIDES',
  },
  {
    label: 'Monotributo Social MIDES: cuotas de 2026',
    url: 'https://www.bps.gub.uy/6667/monotributo-social-mides-ley-18874.html',
    publisher: 'BPS',
  },
  {
    label: 'Monotributo: cuotas de 2026',
    url: 'https://www.bps.gub.uy/18051/monotributo-ley-19942.html',
    publisher: 'BPS',
  },
  {
    label: 'Aportación gradual de empresas nuevas',
    url: 'https://www.bps.gub.uy/17829/regimen-de-aportacion-gradual-vigente-desde-1_2021-ley-19889.html',
    publisher: 'BPS',
  },
  {
    label: 'Jubilación por incapacidad total',
    url: 'https://www.bps.gub.uy/3501/jubilacion-por-incapacidad-total.html',
    publisher: 'BPS',
  },
  {
    label: 'Pensión por invalidez',
    url: 'https://www.bps.gub.uy/20545/pension-por-invalidez.html',
    publisher: 'BPS',
  },
  {
    label: 'Montos de pasividades de 2026',
    url: 'https://www.bps.gub.uy/6182/montos-y-aumentos-de-pasividades.html',
    publisher: 'BPS',
  },
  {
    label: 'Decreto 125/996, artículo 18 (incapacidad parcial)',
    url: 'https://www.impo.com.uy/bases/decretos/125-1996/18',
    publisher: 'IMPO',
  },
  {
    label: 'Decreto-Ley 14.407 (subsidio por enfermedad)',
    url: 'https://www.impo.com.uy/bases/decretos-ley/14407-1975',
    publisher: 'IMPO',
  },
  {
    label: 'Programa Emprendimientos Productivos',
    url: 'https://www.gub.uy/ministerio-desarrollo-social/politicas-y-gestion/programa-emprendimientos-productivos',
    publisher: 'MIDES',
  },
  {
    label: 'Precio por mayor de una remera en Flores',
    url: 'https://celavie.com.ar',
    publisher: 'Celavie',
  },
  {
    label: 'Dólar oficial en Argentina, 29/12/2026',
    url: 'https://www.pagina12.com.ar/2026/12/29/dolar-blue-dolar-hoy-a-cuanto-cotizan-el-martes-29-de-diciembre-de-2026/',
    publisher: 'Página 12',
  },
  {
    label: 'Precios de la ropa en América Latina, según Fundar',
    url: 'https://www.infobae.com/economia/2026/12/15/la-argentina-esta-cara-o-barata-que-lugar-ocupa-el-pais-en-un-ranking-de-precios-de-america-latina/',
    publisher: 'Infobae',
  },
  {
    label: 'Cómo vender a consignación',
    url: 'https://eramio.com.uy/como-vender',
    publisher: 'Era Mío',
  },
]

export const CLOTHING_START_FAQS: readonly FaqItem[] = [
  {
    id: 'a-quien-se-compra',
    question: '¿Se compra a un fabricante, a un distribuidor o a un mayorista?',
    answer:
      'Con poca plata, a un mayorista: hay varios que venden pocas prendas surtidas. Algunos también fabrican su ropa. Preguntales, porque ahí podés pedir cambios.',
  },
  {
    id: 'que-se-vende',
    question: '¿Qué ropa se vende más?',
    answer:
      'No encontramos una medición. En r/uruguay recomiendan empezar por:\n- medias y ropa interior\n- ropa de niños\n- talles grandes, que cuesta encontrar\nSon opiniones: probá con pocas prendas.',
  },
  {
    id: 'argentina-mas-barata',
    question: '¿La ropa es más barata en Argentina?',
    answer:
      'En las tiendas, no. Está 35 % más cara que el promedio de América Latina, según Fundar (diciembre de 2026). Por mayor sí hay prendas más baratas en Flores, antes del envío y los impuestos.',
  },
  {
    id: 'replicas',
    question: '¿Puedo vender réplicas de marcas?',
    answer:
      'No. La Ley 17.011 castiga a quien vende a sabiendas ropa con una marca falsificada. La pena va de tres meses de prisión a seis años de penitenciaría.',
  },
  {
    id: 'devoluciones',
    question: '¿Tengo que aceptar devoluciones?',
    answer:
      'Si vendés a distancia, sí. Hasta el 31 de diciembre de 2026 el comprador tiene 5 días hábiles para arrepentirse. Desde el 1 de enero de 2027 tiene 10 días corridos, con la prenda sin uso. Informá este derecho por escrito: si no, el comprador puede arrepentirse en cualquier momento.\nSi vendés por internet, desde esa fecha tu sitio tiene que mostrar un enlace llamado «Botón de arrepentimiento», visible y en el primer acceso.',
  },
  {
    id: 'etiqueta',
    question: '¿Quién pone la etiqueta de la ropa?',
    answer:
      'El fabricante o el importador, en español. Si comprás acá, la ropa tiene que venir etiquetada. Si importás vos, la etiqueta la ponés vos.',
  },
  {
    id: 'ayuda',
    question: '¿Hay ayuda del Estado para empezar?',
    answer:
      'El MIDES tiene el programa Emprendimientos Productivos, para mayores de 18 años en situación vulnerable. Se entra por inscripción o derivación. Preguntá en tu oficina del MIDES si hay lugar.',
  },
]

export const CLOTHING_START_PAGE: ContentPageMeta = {
  path: '/emprendimiento-de-ropa-uruguay',
  title: 'Cómo empezar a vender ropa en Uruguay',
  description:
    'Mayoristas que venden desde 4 o 6 prendas y cuáles las envían. Cuánto te queda y qué se puede traer de Argentina para revender.',
  h1: '¿Cómo empezar a vender ropa en Uruguay con poca plata?',
  eyebrow: 'EMPRENDER',
  icon: 'mdi-hanger',
  verifiedAt: CLOTHING_START_VERIFIED_AT,
  sources: CLOTHING_START_SOURCES,
  faqs: CLOTHING_START_FAQS,
  related: [
    { to: '/ropa-por-kilo-uruguay', label: 'Ropa usada por kilo y fardos' },
    { to: '/importar-para-revender-uruguay', label: 'Importar para revender' },
    { to: '/que-empresa-abrir-uruguay', label: 'Qué empresa abrir' },
    { to: '/facturar-en-monotributo-uruguay', label: 'Facturar en monotributo' },
    { to: '/emprendimientos-de-instagram-uruguay', label: 'Emprendimientos de Instagram' },
    { to: '/jubilacion-por-incapacidad-uruguay', label: 'Jubilación por incapacidad' },
  ],
}
