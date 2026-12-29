// What `/mejores-garantias-de-alquiler-uruguay` and its fichas say around the ranking: the heads, the
// questions and the sources. The facts and the score are `rentGuarantees.ts`; the copy of each ficha,
// `rentGuaranteeCopy.ts`. Every figure in a question is computed, so it cannot contradict the board.
//
// Not `entityPages.ts`, on purpose: it imports the card and courier catalogues (300 KB) for its
// comparisons, and this page has nothing to do with them.
//
// PURE module: no Vue or Nuxt, relative imports only.

import { MAX_PAGE_DESCRIPTION, MAX_PAGE_TITLE, type ContentPageMeta } from './contentPage'
import { entityIdForSlug, rentGuaranteePagePath } from './entityPageSlugs'
import type { FaqItem } from './faqAnswers'
import { pageTitle, pageUrl, type PageSource } from './pageSeo'
import { GUARANTEE_COPY, type GuaranteeCopy } from './rentGuaranteeCopy'
import {
  DEFAULT_RENT,
  GUARANTEE_ADS,
  GUARANTEE_KIND_LABELS,
  GUARANTEE_REDDIT,
  RENT_GUARANTEES,
  RENT_GUARANTEES_VERIFIED_AT,
  guaranteeById,
  incomeNeeded,
  rankGuarantees,
  yearlyCost,
  type GuaranteeId,
  type RankedGuarantee,
  type RentGuarantee,
} from './rentGuarantees'

export const RENT_GUARANTEE_RANKING_PATH = '/mejores-garantias-de-alquiler-uruguay'

/** `24.943`, `33,4`. */
export const figure = (value: number) => value.toLocaleString('es-UY', { maximumFractionDigits: 2 })
/** `$ 18.010`, never broken in two lines. */
export const pesos = (value: number) => `$\u00A0${figure(Math.round(value))}`
/** `33,4 %`. */
export const percent = (value: number) => `${figure(value)}\u00A0%`

/** A year's cost as it can be affirmed: what brokers report is never written as the provider's price. */
export function yearlyText(item: RentGuarantee, rent = DEFAULT_RENT): string {
  const yearly = yearlyCost(item, rent)
  if (yearly === null) return 'no publica el precio'
  if (item.price.basis === 'corredores') return `unos ${pesos(yearly)} al año, según corredores`
  return `${pesos(yearly)} al año${item.price.upfront ? `, ${item.price.upfront.toLowerCase()}` : ''}`
}

/** The ranking for the example rent: what the page shows before the reader types. */
export const DEFAULT_RANKING: readonly RankedGuarantee[] = Object.freeze(rankGuarantees())

const cost = (id: GuaranteeId, rent = DEFAULT_RENT) => pesos(yearlyCost(guaranteeById(id)!, rent)!)
const [first, second] = DEFAULT_RANKING as [RankedGuarantee, RankedGuarantee]
const insurers = RENT_GUARANTEES.filter(item => item.kind === 'aseguradora')
const cheapestInsurer = insurers
  .filter(item => item.price.basis === 'oficial')
  .sort((a, b) => yearlyCost(a, DEFAULT_RENT)! - yearlyCost(b, DEFAULT_RENT)!)[0]!
const mostAskedInsurer = [...insurers].sort((a, b) => b.adShare - a.adShare)[0]!

export const RENT_GUARANTEE_RANKING_FAQS: readonly FaqItem[] = [
  {
    id: 'mejor',
    question: '¿Cuál es la mejor garantía de alquiler en Uruguay?',
    answer:
      `${first.name}, si podés pedirla: es para funcionarios públicos, jubilados y empleados de empresas inscriptas.\n` +
      `- Si no entrás ahí: ${second.name}, que pide menos sueldo.\n` +
      `- Si querés la aseguradora más aceptada: ${mostAskedInsurer.name}.\n` +
      `- Si querés la aseguradora más barata: ${cheapestInsurer.name}.`,
  },
  {
    id: 'porto-o-anda',
    question: '¿Porto o ANDA?',
    answer:
      'Depende de tu alquiler y de tu sueldo.\n' +
      `- Alquiler de ${pesos(15_000)}: Porto cuesta ${cost('porto', 15_000)} al año y ANDA, ${cost('anda', 15_000)}.\n` +
      `- Alquiler de ${pesos(40_000)}: Porto cuesta ${cost('porto', 40_000)} y ANDA, ${cost('anda', 40_000)}.\n` +
      '- Sueldo: ANDA mira el nominal y pide menos.\n' +
      '- Clearing: Porto te rechaza; ANDA lo estudia.',
  },
  {
    id: 'todos-los-anos',
    question: '¿La garantía se paga todos los años?',
    answer:
      'La de una aseguradora, sí: la póliza es anual y se renueva aunque tu contrato sea de dos años. ANDA y Contaduría cobran todos los meses mientras dura el alquiler.',
  },
  {
    id: 'devuelven',
    question: '¿Me devuelven la plata cuando me voy?',
    answer:
      'No es un depósito: es el precio de un seguro. Si te vas antes de que termine el año pagado, preguntá por la parte que no usaste. En Reddit hay quien la cobró de Porto.\nLo que sí se devuelve es el depósito en el BHU, que es otra forma de garantía.',
  },
  {
    id: 'quien-elige',
    question: '¿La garantía la elijo yo o el dueño?',
    answer:
      'La paga el inquilino, pero la acepta el dueño. Preguntá cuáles toma antes de tramitar: si el aviso dice «aseguradoras», proponele la que te salga mejor.',
  },
  {
    id: 'no-me-alcanza',
    question: '¿Qué hago si el sueldo no me alcanza?',
    answer:
      '- Sumá ingresos: varias aseguradoras aceptan hasta 5 personas. Todas firman y todas responden.\n' +
      '- Probá una que mire el sueldo nominal: ANDA, Contaduría, FIDECIU o Surco.\n' +
      '- Ofrecé un depósito en el BHU: hasta 5 meses de alquiler.',
  },
  {
    id: 'humedad',
    question: 'La casa se llenó de humedad: ¿la garantía me ayuda?',
    answer:
      'La aseguradora le responde al dueño, no a vos. Con Contaduría podés pedir una inspección y su informe sirve para rescindir.\nCon cualquier garantía: avisale al dueño por escrito, sacá fotos y pedí una inspección a la Intendencia.',
  },
  {
    id: 'reclamo',
    question: '¿Dónde reclamo contra una aseguradora?',
    answer:
      'Primero, un reclamo por escrito a la empresa: tiene 15 días corridos para contestar. Si no contesta o no estás de acuerdo, se denuncia en el Banco Central, por su página o en Diagonal Fabini 777.',
  },
]

const COMMON_SOURCES: readonly PageSource[] = [
  {
    label: 'Seguros: consultas y denuncias',
    url: 'https://usuariofinanciero.bcu.gub.uy/seguros/consultas-y-denuncias/',
    publisher: 'Banco Central del Uruguay',
  },
  {
    label: 'Precios que informa un corredor (SURA, Mapfre, Surco)',
    url: 'https://garantiauy.com/',
    publisher: 'GarantIA',
  },
  {
    label: 'Precios que informó una inmobiliaria en 2025 (Zurich Santander, San Cristóbal)',
    url: 'https://inmobiliaria.plus/garantias-de-alquiler/',
    publisher: 'Inmobiliaria Plus',
  },
]

export const RENT_GUARANTEE_RANKING_PAGE: ContentPageMeta = {
  path: RENT_GUARANTEE_RANKING_PATH,
  title: 'Mejores garantías de alquiler: tier list',
  description:
    'Porto, SURA, Mapfre, ANDA, Contaduría y ocho más, puntuadas: cuánto cuestan para tu alquiler, cuánto sueldo piden y cuáles te aceptan.',
  h1: 'Garantías de alquiler en Uruguay: cuál conviene',
  eyebrow: 'ALQUILERES',
  icon: 'mdi-shield-home-outline',
  verifiedAt: RENT_GUARANTEES_VERIFIED_AT,
  sources: [...RENT_GUARANTEES.map(item => GUARANTEE_COPY[item.id].sources[0]!), ...COMMON_SOURCES],
  sourcesNote:
    'No tenemos relación con ninguna garantía y nadie paga por aparecer ni por subir. Los precios cambian: confirmalos antes de firmar.',
  faqs: RENT_GUARANTEE_RANKING_FAQS,
  related: [
    { to: '/alquileres-uruguay', label: 'Alquileres publicados hoy, con filtro por garantía' },
    { to: '/garantia-de-alquiler-uruguay', label: 'La garantía del Estado: topes en pesos de hoy' },
    { to: '/alquilar-estando-en-clearing', label: 'Alquilar estando en el clearing' },
    { to: '/alquilar-sin-recibo-de-sueldo', label: 'Alquilar sin recibo de sueldo' },
    { to: '/contrato-de-alquiler-uruguay', label: 'Qué mirar antes de firmar el contrato' },
    { to: '/primer-alquiler-uruguay', label: 'Primer alquiler: cuánta plata hace falta' },
  ],
  graph: [
    {
      '@type': 'ItemList',
      name: 'Garantías de alquiler en Uruguay',
      itemListElement: DEFAULT_RANKING.map(item => ({
        '@type': 'ListItem',
        position: item.rank,
        name: item.name,
        url: pageUrl(rentGuaranteePagePath(item.id)!),
      })),
    },
  ],
}

// ── One page per guarantee ───────────────────────────────────────────────────

export interface GuaranteePage {
  guarantee: RankedGuarantee
  copy: GuaranteeCopy
  kindLabel: string
  meta: ContentPageMeta
  /** People who judge it in Reddit, owners left out. */
  opinions: number
  siblings: readonly RankedGuarantee[]
}

const CLEARING_ANSWERS: Readonly<Record<RankedGuarantee['clearing'], (name: string) => string>> = {
  acepta: name =>
    name === 'ANDA'
      ? 'Sí, puede: ANDA dice por escrito que las personas registradas en el clearing pueden acceder. Cada caso lo aprueba ANDA.'
      : 'Sí. La Ley 20.212 le prohíbe negártela sólo por figurar en el clearing. Tu sueldo tiene que alcanzar igual.',
  'caso-a-caso': () =>
    'Puede ser: no te deja afuera de entrada y estudia cada caso. Llevá los comprobantes de lo que ya pagaste o refinanciaste.',
  estudio: name =>
    `No publica que acepte. ${name} hace un estudio de crédito antes de aprobar y puede rechazarte. Si estás en el clearing, preguntá primero en ANDA.`,
  'no-publica': name =>
    `No lo publica: su página no dice qué hace si estás en el clearing. Preguntale a ${name} antes de tramitar, o pedila en ANDA, que sí dice que acepta.`,
  rechaza: name =>
    `No. ${name} rechaza la solicitud si cualquiera de los que firman está en el clearing. Después de pagar la deuda pide esperar 6 meses.`,
}

function guaranteeFaqs(item: RankedGuarantee, rival: RankedGuarantee): FaqItem[] {
  const insurer = item.kind === 'aseguradora'
  const named = item.adShare
    ? `La nombra el ${percent(item.adShare)} de los avisos que dicen qué garantía toman.`
    : 'Casi ningún aviso la nombra.'
  const line = (option: RankedGuarantee) => {
    const needed = incomeNeeded(option, DEFAULT_RENT)
    const pay =
      needed === null
        ? option.homeIncomeUr
          ? option.income.note.split('.')[0]
          : 'No publica cuánto sueldo pide'
        : `Pide ${pesos(needed)} de sueldo ${option.income.base === 'nominal' ? 'nominal' : 'líquido'}`
    return `- ${option.name}: ${yearlyText(option)}. ${pay}.`
  }
  return [
    {
      id: 'clearing',
      question: `¿${item.name} acepta si estoy en el clearing?`,
      answer: CLEARING_ANSWERS[item.clearing](item.name),
    },
    {
      id: 'aceptan',
      question: `¿Los dueños aceptan la garantía de ${item.name}?`,
      answer: insurer
        ? `${named} Otro ${percent(GUARANTEE_ADS.anyInsurerPct)} dice «aseguradoras» sin nombrar ninguna: ahí podés proponerla.`
        : named,
    },
    {
      id: 'comparada',
      question: `¿${item.name} o ${rival.name}?`,
      answer: `Para un alquiler de ${pesos(DEFAULT_RENT)}:\n${line(item)}\n${line(rival)}`,
    },
  ]
}

/** The richest wording that fits what Google shows; the last one when none does. */
const firstThatFits = (fits: (text: string) => boolean, options: readonly string[]) =>
  options.find(fits) ?? options.at(-1)!

/** Everything `/mejores-garantias-de-alquiler-uruguay/<slug>` draws, or `null` for an unknown slug. */
export function guaranteePage(slug: string): GuaranteePage | null {
  const guarantee = DEFAULT_RANKING.find(
    item => item.id === entityIdForSlug('garantias-de-alquiler', slug)
  )
  if (!guarantee) return null
  const copy = GUARANTEE_COPY[guarantee.id]
  const others = DEFAULT_RANKING.filter(item => item.id !== guarantee.id)
  // Next to compare: the ones closest in the ranking, the same kind first.
  const siblings = [...others]
    .sort(
      (a, b) =>
        Number(b.kind === guarantee.kind) - Number(a.kind === guarantee.kind) ||
        Math.abs(a.rank - guarantee.rank) - Math.abs(b.rank - guarantee.rank)
    )
    .slice(0, 4)
  // «¿X o Y?»: against the one people compare it with, Porto, and Porto against ANDA.
  const rival = others.find(item => item.id === (guarantee.id === 'porto' ? 'anda' : 'porto'))!
  const { reddit } = guarantee

  return {
    guarantee,
    copy,
    kindLabel: GUARANTEE_KIND_LABELS[guarantee.kind],
    opinions: reddit.positive + reddit.negative + reddit.mixed,
    siblings,
    meta: {
      path: rentGuaranteePagePath(guarantee.id)!,
      title: firstThatFits(
        title => pageTitle(title).length <= MAX_PAGE_TITLE,
        [
          `Garantía de alquiler ${copy.search}: precio y requisitos`,
          `Garantía de alquiler ${copy.search}: precio`,
          `Garantía de alquiler ${copy.search}`,
          `${copy.search}: precio y requisitos`,
        ]
      ),
      description: firstThatFits(
        text => text.length <= MAX_PAGE_DESCRIPTION,
        [
          `Alquiler de ${pesos(DEFAULT_RENT)}: ${yearlyText(guarantee)}. Cuánto sueldo pide, qué cubre, cómo se da de baja y qué cuenta la gente. Puesto ${guarantee.rank} de ${RENT_GUARANTEES.length}.`,
          `Alquiler de ${pesos(DEFAULT_RENT)}: ${yearlyText(guarantee)}. Cuánto sueldo pide, qué cubre, cómo se da de baja y qué cuenta la gente.`,
          `Alquiler de ${pesos(DEFAULT_RENT)}: ${yearlyText(guarantee)}. Cuánto sueldo pide, qué cubre y cómo se da de baja.`,
        ]
      ),
      crumb: guarantee.name,
      parents: [{ label: 'Mejores garantías de alquiler', path: RENT_GUARANTEE_RANKING_PATH }],
      h1: `Garantía de alquiler ${guarantee.id === 'cgn' ? 'de Contaduría' : guarantee.id === 'fga' ? 'del Fondo de Garantía (FGA)' : guarantee.name}`,
      eyebrow: GUARANTEE_KIND_LABELS[guarantee.kind].toUpperCase(),
      icon: 'mdi-shield-home-outline',
      lead: copy.verdict,
      verifiedAt: RENT_GUARANTEES_VERIFIED_AT,
      sources: copy.sources,
      sourcesNote: `Lo que cuenta la gente sale de ${figure(GUARANTEE_REDDIT.threads)} hilos de Reddit: son opiniones, no hechos comprobados. No tenemos relación con ninguna garantía.`,
      faqs: guaranteeFaqs(guarantee, rival),
      related: [
        {
          to: RENT_GUARANTEE_RANKING_PATH,
          label: 'Las trece garantías, comparadas para tu alquiler',
        },
        { to: '/alquileres-uruguay', label: 'Alquileres publicados hoy, con filtro por garantía' },
        { to: '/contrato-de-alquiler-uruguay', label: 'Qué mirar antes de firmar el contrato' },
        { to: '/alquilar-estando-en-clearing', label: 'Alquilar estando en el clearing' },
      ],
      card: { tag: 'GARANTÍA DE ALQUILER' },
    },
  }
}
