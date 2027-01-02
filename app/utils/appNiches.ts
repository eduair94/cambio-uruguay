// Content of `/nichos-de-apps-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// The directory says which apps exist; nothing on the site said which problems have none. This page
// answers that for somebody who can build one: what is full, what has room, how much each is searched.
// The searches are the monthly average on Google in Uruguay (DataForSEO, read on 1/1/2027). Nobody was
// asked whether they would pay, and the page says so: a gap is not a customer.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import type { PhotoTile } from './photoTile'

/** Day every figure below was read from its source. */
export const APP_NICHES_VERIFIED_AT = '2027-01-01'

/** Problems looked at, one by one, before keeping the eight of `OPEN_NICHES`. */
export const NICHES_REVIEWED = 39

export interface OpenNiche {
  readonly id: string
  readonly title: string
  /** What the phrase below is searched per month; null when Google gives no figure. */
  readonly searches: number | null
  readonly phrase: string
  /** The gap in a few words, for the card. */
  readonly gap: string
  readonly missing: string
  readonly exists: string
  readonly payer: string
  readonly risk: string
  readonly source?: { readonly label: string; readonly url: string }
  readonly link?: { readonly label: string; readonly to: string }
}

export const OPEN_NICHES: readonly OpenNiche[] = [
  {
    id: 'alimentos',
    title: 'Fichas del Runaev para técnicos',
    searches: 6600,
    phrase: 'runaev',
    gap: 'Cada producto con sus vencimientos',
    missing:
      'Una carpeta por producto para el técnico que lleva varios clientes: papeles, observaciones y vencimientos.',
    exists:
      'El sistema oficial, con sus costos y requisitos, y gestores que hacen el trámite y avisan antes de cada vencimiento.',
    payer: 'El técnico que firma para varios clientes.',
    risk: 'La queja principal es la demora de las intendencias. Una app no la acorta.',
    source: {
      label: 'Congreso de Intendentes: dos años del Runaev',
      url: 'https://www.gub.uy/congreso-intendentes/comunicacion/noticias/runaev-gestiono-38-mil-tramites-dos-anos',
    },
  },
  {
    id: 'contratista',
    title: 'Papeles al día del contratista',
    searches: 2900,
    phrase: 'certificado bse',
    gap: 'Una carpeta para quien trabaja para otros',
    missing:
      'Una carpeta con los certificados de BPS, DGI y BSE que avise antes de que venzan y se comparta con cada cliente.',
    exists: 'Programas para la empresa que contrata. Para el contratado no encontramos ninguno.',
    payer: 'Empresas chicas de limpieza, seguridad y obra.',
    risk: 'No encontramos quejas en Reddit. Puede que alcance con una planilla.',
    source: {
      label: 'Ley 18.251, de tercerizaciones',
      url: 'https://www.impo.com.uy/bases/leyes/18251-2008',
    },
  },
  {
    id: 'estudiantes',
    title: 'Alojamiento para estudiantes',
    searches: 1300,
    phrase: 'residencia estudiantil montevideo',
    gap: 'Hogares, becas y residencias juntos',
    missing: 'Una lista con precio, cupos y fechas de hogares públicos, becas y residencias.',
    exists: 'Cada intendencia y cada residencia publica lo suyo.',
    payer: 'Las residencias privadas, por un aviso destacado.',
    risk: 'Es un tema de temporada: los llamados que vimos abren entre noviembre y enero.',
    link: {
      label: 'Lo que ya juntamos sobre pensiones y hogares',
      to: '/pensiones-estudiantiles-uruguay',
    },
  },
  {
    id: 'antilavado',
    title: 'Antilavado para estudios chicos',
    searches: 880,
    phrase: 'senaclaft',
    gap: 'Un precio público por operación',
    missing:
      'Una herramienta simple para el escribano o la inmobiliaria que hace pocas operaciones por mes.',
    exists: 'HADA y Cumplo360. Ninguna publica su precio.',
    payer: 'Escribanos, contadores e inmobiliarias.',
    risk: 'El cliente compra confianza. Hace falta un profesional que respalde el contenido.',
    source: {
      label: 'RSM: las sanciones de la Senaclaft desde 2026',
      url: 'https://www.rsm.global/uruguay/es/news/senaclaft-actualiza-el-regimen-sancionatorio-para-sujetos-obligados-del-sector-no-financiero',
    },
  },
  {
    id: 'gastos',
    title: 'Comparar los gastos comunes',
    searches: 170,
    phrase: 'gastos comunes',
    gap: 'Saber si pagás de más',
    missing: 'Un lugar para comparar lo que paga tu edificio con otros parecidos.',
    exists: 'Notas con rangos de precios. Ningún comparador.',
    payer: 'Administradoras y empresas que quieran cotizarle al edificio.',
    risk: 'Cada liquidación es un papel privado: hay que pedirlas una por una.',
    source: {
      label: 'El Observador: gastos comunes en la región (2021)',
      url: 'https://www.elobservador.com.uy/nota/que-tan-caros-son-los-gastos-comunes-en-uruguay-respecto-a-la-region-y-la-queja-de-los-argentinos--2021121317122',
    },
  },
  {
    id: 'inventario',
    title: 'Inventario de alquiler con fotos',
    searches: 10,
    phrase: 'inventario de alquiler',
    gap: 'El formato que pide cada garantía',
    missing: 'Un acta con fotos y firmas que salga como la piden Porto, ANDA y BSE.',
    exists:
      'Modelos en papel, apps de afuera sin esos formatos y Evaluaprop, que lo hace con un arquitecto.',
    payer: 'Inmobiliarias, por inventario.',
    risk: 'Casi nadie lo busca. Antes hay que confirmar que la garantía acepte un PDF.',
    source: {
      label: 'Porto Seguro: garantía de alquiler',
      url: 'https://www.portoseguro.com.uy/garantia-de-alquiler',
    },
  },
  {
    id: 'acompanante',
    title: 'Comparar servicios de acompañantes',
    searches: null,
    phrase: 'servicio de acompañantes',
    gap: 'Precios y letra chica, lado a lado',
    missing: 'Un comparador de cuota, horas por día y días cubiertos por año.',
    exists: 'La web de cada empresa. No encontramos un comparador independiente.',
    payer: 'Las empresas, por contacto. Ahí es difícil seguir siendo neutral.',
    risk: 'Los precios no están publicados y hay que pedirlos a mano.',
  },
  {
    id: 'ternero',
    title: 'El plazo para registrar terneros',
    searches: null,
    phrase: 'registro de terneros snig',
    gap: 'Un aviso antes de que venza',
    missing: 'Un aviso por lote de nacimiento, antes de que el SNIG bloquee el registro.',
    exists: 'El portal del SNIG, Agrodeo e Identigan.',
    payer: 'Productores ganaderos y quienes les llevan los papeles.',
    risk: 'Los programas que ya están en el campo pueden sumarlo rápido.',
    source: {
      label: 'Tardáguila: las reglas nuevas del SNIG',
      url: 'https://tardaguila.uy/ganaderia/snig-cambia-sus-reglas-de-registro-de-animales-y-solicitud-de-caravanas',
    },
  },
]

const number = (value: number) => value.toLocaleString('es-UY')

export const NICHE_TILES: readonly PhotoTile[] = OPEN_NICHES.map(niche => ({
  key: niche.id,
  title: niche.title,
  photo: `/img/grabados/nichos/${niche.id}.webp`,
  note: niche.gap,
}))

/** The same list `FaqPanels` opens: the gap, the rivals, who would pay and what can stop it. */
export const NICHE_DETAILS = OPEN_NICHES.map(niche => ({
  id: niche.id,
  question: niche.title,
  answer: [
    `- Qué falta: ${niche.missing}`,
    `- Qué hay hoy: ${niche.exists}`,
    `- Quién podría pagar: ${niche.payer}`,
    `- Qué lo puede frenar: ${niche.risk}`,
  ].join('\n'),
  source: niche.source,
  link: niche.link,
}))

export const SEARCH_ROWS = OPEN_NICHES.flatMap(niche =>
  niche.searches === null
    ? []
    : [
        {
          label: niche.title,
          note: `«${niche.phrase}»`,
          value: niche.searches,
          text: number(niche.searches),
        },
      ]
)
export const SEARCH_MAX = Math.max(...SEARCH_ROWS.map(row => row.value))

/** Topics with three apps or more, and every one we counted. */
export const FULL_TOPICS: readonly { readonly topic: string; readonly apps: readonly string[] }[] =
  [
    {
      topic: 'Administrar edificios',
      apps: [
        'Estaria',
        'Habitia',
        'Edifix',
        'Contrôle',
        'Unitify',
        'ComunidadFeliz',
        'TuAppto',
        'Prosis',
        'Adminia',
        'IDATA',
      ],
    },
    {
      topic: 'Ómnibus: dónde viene y cómo llegar',
      apps: ['AhiVoy', 'Garita', 'Vamoo', 'Tandem', 'MapRab', 'Cómo ir'],
    },
    {
      topic: 'Gastos y cuentas compartidas',
      apps: ['FinzApp', 'EquitIA', 'Tally', 'Spliteo', 'DiviCuenta'],
    },
    {
      topic: 'Gestión de residenciales',
      apps: ['Senioria', 'ZenSei', 'Serenity', 'GeriPlatt', 'Resisoft'],
    },
    {
      topic: 'Facturas e impuestos de la unipersonal',
      apps: ['Bigu', 'Host Factura', 'X Unipersonal', 'Klevertax'],
    },
    {
      topic: 'Descuentos con tarjeta',
      apps: ['Tengui', 'Spotheon', 'Cambio Uruguay'],
    },
    {
      topic: 'Llamados del Estado',
      apps: ['CMD Licita', 'Compras Públicas UY', 'ProveedoUY'],
    },
  ]

export const FULL_ROWS = FULL_TOPICS.map(({ topic, apps }) => ({
  label: topic,
  note: apps.join(', '),
  value: apps.length,
  text: String(apps.length),
}))
export const FULL_MAX = Math.max(...FULL_ROWS.map(row => row.value))

export const FALSE_NICHE_HEADERS = [
  { key: 'idea', title: 'La idea' },
  { key: 'why', title: 'Por qué tienta', prose: true },
  { key: 'but', title: 'Por qué no', prose: true },
]

export const FALSE_NICHES = [
  {
    idea: 'Avisar cuando hay turno en Migración',
    why: 'En noviembre de 2026, el primer turno libre en Montevideo era para mayo, según una consultora.',
    but: 'La agenda se abre con tu usuario y recién cuando te aceptan la solicitud. Una app no puede leerla.',
  },
  {
    idea: 'Avisar cuando te ponen una multa',
    why: '«sucive» se busca 301.000 veces por mes.',
    but: 'SUCIVE ya ofrece avisos de infracciones y vencimientos.',
  },
  {
    idea: 'Avisar que vence la habilitación de Bomberos',
    why: 'La habilitación vence y hay que renovarla.',
    but: 'Ya hay gestores que hacen el trámite y avisan por WhatsApp.',
  },
]

export const NICHE_METHOD = [
  'Partimos de las 71 apps independientes de nuestro directorio y de 118 apps de empresas y organismos.',
  'Leímos pedidos y quejas en 1.007 hilos de comunidades uruguayas de Reddit.',
  'Medimos 295 frases de búsqueda. La cifra es el promedio por mes en Google, en Uruguay.',
  'Contamos las apps que encontramos. Puede haber otras, y no probamos cada una por dentro.',
]

export const APP_NICHES_SOURCES: readonly PageSource[] = [
  ...OPEN_NICHES.flatMap(({ source }) =>
    source ? [{ ...source, publisher: new URL(source.url).hostname.replace('www.', '') }] : []
  ),
  {
    label: 'Residencia legal permanente: cómo se pide y cuándo se agenda',
    url: 'https://www.gub.uy/tramites/residencia-legal-permanente',
    publisher: 'gub.uy',
  },
  {
    label: 'Turnos de residencia, al 26 de noviembre de 2026',
    url: 'https://www.immigration.uy/es/blog/uruguay-3/residencia-uruguay-citas-desde-abril-de-2027-26-11-2026-159',
    publisher: 'immigration.uy',
  },
  {
    label: 'Avisos de infracciones y vencimientos',
    url: 'https://www.sucive.gub.uy/',
    publisher: 'SUCIVE',
  },
  {
    label: 'Habilitación de Bomberos con aviso de vencimiento',
    url: 'https://habilitate.com.uy/',
    publisher: 'Habilitate',
  },
]

export const APP_NICHES_FAQS: readonly FaqItem[] = [
  {
    id: 'mejor',
    question: '¿Cuál es el mejor nicho?',
    answer:
      'No hay uno probado. Los que tienen una ley detrás son antilavado y los papeles del contratista. Ahí es más fácil que una empresa pague.',
  },
  {
    id: 'busquedas',
    question: '¿Muchas búsquedas quiere decir que hay negocio?',
    answer:
      'No. Mucha gente busca «runaev» o «certificado bse» para entrar al sitio oficial. Y un problema poco buscado puede existir igual: la gente lo escribe de otra forma.',
  },
  {
    id: 'probar',
    question: '¿Cómo sé si alguien me va a pagar?',
    answer:
      'Hablá con posibles clientes antes de programar y preguntales cómo lo resuelven hoy. Después pediles que paguen por adelantado. Un «qué buena idea» no alcanza.',
  },
  {
    id: 'falta-una',
    question: 'Mi app no está en la lista, ¿la suman?',
    answer: 'Sí, es gratis. Mandanos el enlace y la revisamos.',
    link: { label: 'Publicá tu app uruguaya', to: '/publicar-app-uruguaya' },
  },
]

export const APP_NICHES_PAGE: ContentPageMeta = {
  path: '/nichos-de-apps-uruguay',
  title: 'Nichos de apps en Uruguay: llenos y libres',
  description:
    'Revisamos 39 problemas uruguayos: qué temas ya tienen varias apps, ocho donde todavía hay lugar y cuánto se busca cada uno en Google.',
  h1: '¿Qué app falta en Uruguay?',
  crumb: 'Nichos de apps',
  eyebrow: 'APPS',
  icon: 'mdi-lightbulb-on-outline',
  lead: 'Ómnibus, gastos compartidos y edificios ya están llenos. Encontramos ocho problemas con lugar para una app nueva. Nadie nos confirmó que pagaría: eso te toca probarlo.',
  verifiedAt: APP_NICHES_VERIFIED_AT,
  card: {
    title: '¿Qué app falta en Uruguay?',
    subtitle: 'Ocho problemas con lugar y siete temas llenos',
    tag: 'APPS',
  },
  keywords: [
    'nichos de apps uruguay',
    'ideas de apps uruguay',
    'que app falta en uruguay',
    'ideas para una app',
  ],
  sources: APP_NICHES_SOURCES,
  faqs: APP_NICHES_FAQS,
  related: [
    {
      to: '/publicar-app-uruguaya',
      label: 'Publicá tu app uruguaya',
      note: 'Gratis, con su ficha y su enlace.',
    },
    {
      to: '/apps-hechas-en-uruguay',
      label: 'Apps hechas en Uruguay',
      note: 'Lo que ya existe, revisado una por una.',
    },
    {
      to: '/ideas-de-negocio-para-retomar-uruguay',
      label: 'Ideas de negocio para retomar',
      note: 'Proyectos que alguien empezó y dejó.',
    },
  ],
}
