// Content of `/timbre-profesional-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// La Caja publica los valores y los puntos de venta en dos PDF separados; acá están juntos.
// `stampAmount` es el único lugar con el importe: las demás páginas del sitio lo leen de acá.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

/** Day every figure below was read from its source. */
export const PROFESSIONAL_STAMP_VERIFIED_AT = '2026-12-26'

const LAW_URL = 'https://www.impo.com.uy/bases/leyes/17738-2004/71'
const DECREE_URL = 'https://www.impo.com.uy/bases/decretos/67-2005'
const FUND_URL = 'https://www.cjppu.org.uy/timbres.php'
export const STAMP_VALUES_URL = 'https://www.cjppu.org.uy/download.php?m=timgrs&i=102'
export const STAMP_AGENTS_URL = 'https://www.cjppu.org.uy/download.php?m=timgrs&i=100'
export const STAMP_RULES_URL = `${FUND_URL}?t=timgr&i=2&is=8`
export const STAMP_DIGITAL_URL = `${FUND_URL}?t=timgr&i=9&is=29`
export const STAMP_LAW_URL = LAW_URL
export const STAMP_DECREE_URL = DECREE_URL

export const PROFESSIONAL_STAMP_SOURCES: readonly PageSource[] = [
  {
    label: 'Valores de los timbres 2027, comparados con los de 2026 (diciembre de 2026)',
    url: STAMP_VALUES_URL,
    publisher: 'Caja de Profesionales Universitarios',
  },
  {
    label: 'Agentes de venta de valores por departamento (20/7/2026)',
    url: STAMP_AGENTS_URL,
    publisher: 'Caja de Profesionales Universitarios',
  },
  {
    label: 'Timbre en declaraciones juradas: quién lo paga y qué declaraciones están exentas',
    url: `${FUND_URL}?t=timgr&i=6&is=22`,
    publisher: 'Caja de Profesionales Universitarios',
  },
  {
    label: 'Reglamento de agentes de venta de valores, artículo 6',
    url: STAMP_RULES_URL,
    publisher: 'Caja de Profesionales Universitarios',
  },
  {
    label: 'Timbre digital: organismos adheridos (30/9/2026)',
    url: STAMP_DIGITAL_URL,
    publisher: 'Caja de Profesionales Universitarios',
  },
  {
    label: 'Ley 17.738, artículo 71: los actos que llevan timbre',
    url: LAW_URL,
    publisher: 'IMPO',
  },
  {
    label: 'Decreto 67/005, artículos 1 a 3: quién paga y quién responde si falta',
    url: DECREE_URL,
    publisher: 'IMPO',
  },
  {
    label: 'Ley 20.410, artículo 18: un solo ajuste por año, en enero',
    url: 'https://www.impo.com.uy/bases/leyes/20410-2025/18',
    publisher: 'IMPO',
  },
  {
    label: 'Valor de los timbres (2026)',
    url: 'https://www.gub.uy/direccion-general-impositiva/datos-y-estadisticas/datos/valor-timbres',
    publisher: 'DGI',
  },
]

export type StampYear = 2026 | 2027

interface StampValue {
  readonly id: string
  readonly paper: string
  /** `true` para lo que le toca a cualquiera; el resto lo presentan empresas y profesionales. */
  readonly everyday: boolean
  readonly amounts: Readonly<Record<StampYear, number>>
}

const value = (
  id: string,
  paper: string,
  before: number,
  now: number,
  everyday = false
): StampValue => ({ id, paper, everyday, amounts: { 2026: before, 2027: now } })

/** El comparativo 2026–2027 de la Caja, fila por fila. */
export const STAMP_VALUES: readonly StampValue[] = [
  value('declaration', 'Declaración jurada ante una oficina pública o un banco', 270, 290, true),
  value('document', 'Escrito, informe u otro documento firmado por un profesional', 270, 290, true),
  value('medical', 'Certificado médico u odontológico', 170, 180, true),
  value('psychology', 'Certificado de psicólogo u otro profesional de la salud', 170, 180, true),
  value('analysis', 'Resultado de análisis clínicos', 170, 180, true),
  value(
    'imaging',
    'Resultado de radiografía, tomografía, electro, resonancia u otro estudio',
    170,
    180,
    true
  ),
  value('prescription', 'Receta de medicamentos', 44, 47, true),
  value(
    'certifier',
    'Certificado de un médico u odontólogo cuya función específica es certificar',
    44,
    47,
    true
  ),
  value('tax', 'Balance, estado de responsabilidad o pedido de certificado de tributos', 270, 290),
  value('court', 'Escrito judicial con el valor reducido, incluido el juicio de alimentos', 44, 47),
  value('livestock', 'Declaración jurada de guía de propiedad y tránsito de ganado', 44, 47),
  value(
    'engineer',
    'Documento de ingeniero agrónomo, químico o industrial, o de veterinario, sin valor propio',
    650,
    690
  ),
  value('birth', 'Parto en sanatorio o mutualista, si no lo cubre el BPS', 650, 690),
  value('books', 'Certificación de libros de comercio o presentación de registros', 1690, 1790),
  value('audit', 'Auditoría, estudio actuarial o proyecto de inversión', 3690, 3920),
  value('minor-surgery', 'Cirugía menor particular', 3690, 3920),
  value('pharmacy-book', 'Libro recetario de una farmacia, por mes', 4320, 4590),
  value('major-surgery', 'Cirugía mayor particular', 6540, 6940),
]

/** Importe en pesos del timbre `id` en `year`. */
export function stampAmount(id: string, year: StampYear): number {
  const found = STAMP_VALUES.find(row => row.id === id)
  if (!found) throw new Error(`unknown stamp: ${id}`)
  return found.amounts[year]
}

const pesos = (amount: number) => `$\u00A0${String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`

export const stampPesos = (id: string, year: StampYear) => pesos(stampAmount(id, year))

const toRow = (row: StampValue) => ({
  paper: row.paper,
  next: pesos(row.amounts[2027]),
  before: pesos(row.amounts[2026]),
})

export const EVERYDAY_ROWS = STAMP_VALUES.filter(row => row.everyday).map(toRow)
export const BUSINESS_ROWS = STAMP_VALUES.filter(row => !row.everyday).map(toRow)

export const PROFESSIONAL_STAMP_FAQS: readonly FaqItem[] = [
  {
    id: 'cuanto-sale',
    question: '¿Cuánto sale un timbre profesional?',
    answer: `Depende del papel. Desde el 1.º de enero de 2027, ${stampPesos('declaration', 2027)} para una declaración jurada o un documento profesional, ${stampPesos('medical', 2027)} para un certificado médico o un estudio y ${stampPesos('prescription', 2027)} para una receta. Hasta el 31 de diciembre de 2026 rigen los valores anteriores: ${stampPesos('declaration', 2026)}, ${stampPesos('medical', 2026)} y ${stampPesos('prescription', 2026)}.`,
  },
  {
    id: 'certificado-medico',
    question: '¿Qué timbre lleva un certificado médico?',
    answer: `El de ${stampPesos('medical', 2027)} en 2027. La excepción es el certificado que hace un médico cuya función específica es certificar: ese lleva el de ${stampPesos('certifier', 2027)}. Si no sabés en qué caso está el tuyo, preguntale a quien lo firma.`,
  },
  {
    id: 'abitab-redpagos',
    question: '¿Venden timbres profesionales en Abitab o Redpagos?',
    answer:
      'En algunos locales, no en todos. Los que venden figuran en la lista de agentes de la Caja: escribí «Abitab» o «Redpagos» en el buscador de la tabla de esta página.',
  },
  {
    id: 'recargo',
    question: '¿Me pueden cobrar más de lo que dice el timbre?',
    answer:
      'No. El reglamento de la Caja prohíbe a los agentes cobrar más que el valor impreso. Venderlo más caro es motivo para que les quiten la autorización.',
  },
  {
    id: 'digital',
    question: '¿Hay timbre profesional digital?',
    answer:
      'Sí, pero casi no sirve afuera. Se compra en la app de la Caja, para profesionales, y al 30 de setiembre de 2026 el único organismo adherido era la propia Caja. Otra cosa son los trámites en línea que cobran el timbre junto con el trámite: ahí no comprás nada aparte.',
  },
  {
    id: 'irpf',
    question: '¿La declaración jurada de IRPF lleva timbre?',
    answer:
      'No. Las declaraciones juradas de IRPF y de IASS están exentas. Tampoco lo llevan las que presentan los jubilados y pensionistas ante la seguridad social.',
  },
  {
    id: 'quien-paga',
    question: '¿Lo paga el médico o el paciente?',
    answer:
      'El Decreto 67/005 dice que el timbre está a cargo del usuario del servicio. Se paga cuando se otorga el documento.',
  },
  {
    id: 'cuando-aumenta',
    question: '¿Cuándo vuelve a aumentar?',
    answer:
      'En enero de 2028. Desde la Ley 20.410 el valor se ajusta una sola vez por año, en enero, según el Índice Medio de Salarios Nominales. Antes cambiaba cada semestre.',
  },
]

export const PROFESSIONAL_STAMP_PAGE: ContentPageMeta = {
  path: '/timbre-profesional-uruguay',
  title: 'Timbre profesional: cuánto sale en 2027',
  description:
    'En 2027 sale $ 290 para declaraciones juradas, $ 180 para un certificado médico y $ 47 para una receta. Los puntos de venta, por barrio y localidad.',
  h1: 'Timbre profesional en Uruguay: cuánto sale en 2027, cuál lleva cada papel y dónde comprarlo',
  eyebrow: 'TRÁMITES',
  icon: 'mdi-postage-stamp',
  verifiedAt: PROFESSIONAL_STAMP_VERIFIED_AT,
  sources: PROFESSIONAL_STAMP_SOURCES,
  faqs: PROFESSIONAL_STAMP_FAQS,
  related: [
    {
      to: '/certificado-unico-dgi-uruguay',
      label: 'Certificado único de la DGI: quién lo precisa y cómo se pide',
    },
    {
      to: '/guias/certificado-unico-departamental-uruguay',
      label: 'Certificado Único Departamental (CUD)',
    },
    {
      to: '/certificados-bps-uruguay',
      label: 'Certificados del BPS: cuál te piden y cómo sacarlo',
    },
    {
      to: '/guias/me-certifique-subsidio-por-enfermedad-uruguay',
      label: 'Me certifiqué: cuánto se cobra y desde qué día',
    },
  ],
}
