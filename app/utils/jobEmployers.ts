// `/donde-dejar-el-curriculum-uruguay`: the page, the terms of its directory and the filters. The
// employers themselves are in `jobEmployersData.ts`. PURE module: no Vue or Nuxt, relative imports only.
//
// The site does not copy the adverts of the job portals (they are theirs and they expire in days). It
// points to where each employer takes applications, which is the part people cannot find in one place.

import type { ContentPageMeta } from './contentPage'
import { countedOptions, textMatcher, type Term } from './countedOptions'
import type { FaqItem } from './faqAnswers'
import { multiFilterList } from './multiFilter'
import type { PageSource } from './pageSeo'

/** The day every address was opened. */
export const EMPLOYERS_VERIFIED_AT = '2026-12-23'

export const JOB_SECTORS = [
  { id: 'supermercados', label: 'Supermercados' },
  { id: 'comida', label: 'Comida y cafeterías' },
  { id: 'tiendas', label: 'Tiendas' },
  { id: 'limpieza', label: 'Limpieza' },
  { id: 'farmacias', label: 'Farmacias' },
  { id: 'logistica', label: 'Reparto y depósito' },
  { id: 'cobranzas', label: 'Cobranzas y créditos' },
  { id: 'call-center', label: 'Atención telefónica' },
  { id: 'hoteles', label: 'Hoteles y temporada' },
  { id: 'seguridad', label: 'Seguridad y portería' },
  { id: 'salud', label: 'Salud y cuidados' },
  { id: 'transporte', label: 'Ómnibus' },
  { id: 'industria', label: 'Fábricas' },
  { id: 'construccion', label: 'Construcción' },
  { id: 'shoppings', label: 'Shoppings' },
  { id: 'empresas-publicas', label: 'Empresas públicas' },
  { id: 'apps', label: 'Aplicaciones' },
  { id: 'consultoras', label: 'Consultoras' },
  { id: 'portales', label: 'Portales de empleo' },
] as const satisfies readonly Term[]
export type JobSector = (typeof JOB_SECTORS)[number]['id']

export const JOB_ZONES = [
  { id: 'montevideo', label: 'Montevideo' },
  { id: 'canelones', label: 'Canelones' },
  { id: 'maldonado', label: 'Maldonado' },
  { id: 'interior', label: 'Resto del interior' },
] as const satisfies readonly Term[]
export type JobZone = (typeof JOB_ZONES)[number]['id']

export const EMPLOYER_TRAITS = [
  { id: 'sin-experiencia', label: 'No pide experiencia' },
  { id: 'sin-aviso', label: 'Recibe el currículum sin aviso' },
  { id: 'part-time', label: 'Tiene medio horario' },
  { id: 'zafra', label: 'Toma para la zafra' },
] as const satisfies readonly Term[]
export type EmployerTrait = (typeof EMPLOYER_TRAITS)[number]['id']

/** What waits at the other side of the button, so nobody opens a page without knowing what it asks. */
export const EMPLOYER_CHANNELS = {
  cv: {
    icon: 'mdi-file-send-outline',
    text: 'Formulario para dejar el currículum',
    action: 'Ir al formulario',
  },
  avisos: {
    icon: 'mdi-format-list-bulleted',
    text: 'Lista de puestos abiertos',
    action: 'Ver los puestos',
  },
  correo: { icon: 'mdi-email-outline', text: 'Lo recibe por correo', action: 'Ver su página' },
  tramite: { icon: 'mdi-clipboard-text-outline', text: 'Trámite previo', action: 'Ver cómo es' },
} as const
export type EmployerChannel = keyof typeof EMPLOYER_CHANNELS

export interface JobEmployer {
  readonly id: string
  readonly name: string
  readonly sector: JobSector
  readonly zones: readonly JobZone[]
  readonly roles: string
  readonly kind: EmployerChannel
  readonly url: string
  /** Only an address the employer publishes to receive applications. */
  readonly email?: string
  readonly traits: readonly EmployerTrait[]
  readonly note: string
}

export const sectorLabel = (id: JobSector): string =>
  JOB_SECTORS.find(sector => sector.id === id)!.label

/** «Todo el país», «Montevideo y Canelones». */
export function zonesText(zones: readonly JobZone[]): string {
  if (zones.length === JOB_ZONES.length) return 'Todo el país'
  const labels = JOB_ZONES.filter(zone => zones.includes(zone.id)).map(zone =>
    zone.id === 'interior' && zones.length > 1 ? 'otros departamentos' : zone.label
  )
  return labels.length > 1 ? `${labels.slice(0, -1).join(', ')} y ${labels.at(-1)}` : labels[0]!
}

export interface EmployerFilters {
  search: string
  sector: string
  zone: string
  trait: string
}
export const NO_EMPLOYER_FILTERS: Readonly<EmployerFilters> = {
  search: '',
  sector: '',
  zone: '',
  trait: '',
}

/** Sectors and zones add options up; the traits must all hold. */
export function filterEmployers(
  employers: readonly JobEmployer[],
  filters: Readonly<EmployerFilters>
): JobEmployer[] {
  const hasText = textMatcher(filters.search)
  const sectors = multiFilterList(filters.sector)
  const zones = multiFilterList(filters.zone)
  const traits = multiFilterList(filters.trait)
  return employers.filter(
    employer =>
      (!sectors.length || sectors.includes(employer.sector)) &&
      (!zones.length || employer.zones.some(zone => zones.includes(zone))) &&
      traits.every(trait => (employer.traits as readonly string[]).includes(trait)) &&
      hasText(`${employer.name} ${sectorLabel(employer.sector)} ${employer.roles} ${employer.note}`)
  )
}

export const employerFilterOptions = (employers: readonly JobEmployer[]) => ({
  sector: countedOptions(JOB_SECTORS, employers, (employer, id) => employer.sector === id),
  zone: countedOptions(JOB_ZONES, employers, (employer, id) =>
    (employer.zones as readonly string[]).includes(id)
  ),
  trait: countedOptions(EMPLOYER_TRAITS, employers, (employer, id) =>
    (employer.traits as readonly string[]).includes(id)
  ),
})

export const SEND_TEN_STEPS = [
  {
    title: 'Tené el archivo listo',
    text: 'Un PDF de una página, con tu nombre en el nombre del archivo: «Ana Pérez currículum.pdf». Si es para la caja y otro para depósito, son dos archivos.',
  },
  {
    title: 'Dejá los datos a mano',
    text: 'Cédula, dirección, teléfono, correo, hasta qué año estudiaste y las fechas de tus trabajos. Copialos de una nota del celular en vez de escribirlos cada vez.',
  },
  {
    title: 'Elegí sucursal y horario con cabeza',
    text: 'Marcá las que te quedan a un ómnibus. Si podés trabajar fines de semana o de noche, decilo: muchos puestos lo piden.',
  },
  {
    title: 'Si hay lugar para un mensaje, usalo',
    text: 'Dos líneas alcanzan: para qué puesto, qué sabés hacer y desde cuándo podés empezar.',
  },
] as const

export const EMPLOYERS_SOURCES: readonly PageSource[] = [
  {
    label: 'Centros Públicos de Empleo',
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/centros-publicos-empleo',
    publisher: 'Ministerio de Trabajo',
  },
  {
    label: 'Vía Trabajo, la plataforma pública de empleo',
    url: 'https://viatrabajo.mtss.gub.uy',
    publisher: 'Ministerio de Trabajo',
  },
]

export const EMPLOYERS_FAQS: readonly FaqItem[] = [
  {
    id: 'sin-experiencia',
    question: '¿Dónde toman gente sin experiencia?',
    answer:
      'Disco, Devoto y Géant dicen en su formulario que no hace falta experiencia porque capacitan, y McDonald’s aclara que no le importa si no tenés. Farmashop publica avisos de «Primer Empleo». Limpieza, reparto y depósito también suelen tomar para empezar.',
  },
  {
    id: 'en-mano',
    question: '¿Sirve llevar el currículum en mano?',
    answer:
      'Sirve en comercios chicos, donde te atiende quien decide. En las cadenas casi siempre te mandan al formulario de la web, porque el local no contrata. Si ya caminaste shoppings sin respuesta, cargá los formularios: llegan a la oficina de personal.',
  },
  {
    id: 'no-llaman',
    question: 'Mando y no me llaman de ningún lado, ¿qué hago?',
    answer:
      'Que no contesten es lo común, y no quiere decir que hagas algo mal. Lo que podés cambiar: un currículum distinto para cada tipo de puesto, los formularios propios de cada empresa además de los portales, y avisarle a cada conocido qué trabajo buscás. A los diez días, un mensaje corto.',
  },
  {
    id: 'papeles',
    question: '¿Qué papeles me van a pedir?',
    answer:
      'Cédula vigente y carné de salud casi siempre. En seguridad, reparto y cuidados también el certificado de antecedentes, y a veces la libreta de conducir. Llevá los originales cuando firmes; antes de la entrevista nadie necesita una foto de tu cédula.',
  },
  {
    id: 'falta-una',
    question: '¿Por qué no está tal empresa?',
    answer:
      'Porque no encontramos en su web una forma oficial de postularse, o la que había no andaba. Preferimos no poner un correo sacado de otro lado. Si sos de la empresa o conocés su página de empleo, escribinos desde el buzón de sugerencias.',
  },
]

export const EMPLOYERS_PAGE: ContentPageMeta = {
  path: '/donde-dejar-el-curriculum-uruguay',
  title: 'Dónde dejar el currículum en Uruguay',
  description:
    'Más de cien empresas de Uruguay con su página oficial para postularse: supermercados, tiendas, limpieza, reparto y más. Filtrá por zona y experiencia.',
  h1: 'Dónde dejar el currículum: la página de empleo de cada empresa',
  eyebrow: 'TRABAJO',
  icon: 'mdi-store-search-outline',
  lead: 'Las cadenas casi no toman currículums en el local: los piden en un formulario propio que cuesta encontrar. Acá están todos juntos, para mandar diez en una tarde.',
  verifiedAt: EMPLOYERS_VERIFIED_AT,
  sources: EMPLOYERS_SOURCES,
  sourcesNote:
    'Abrimos la página de cada empresa ese día. No tenemos trato con ninguna y nadie paga por aparecer.',
  faqs: EMPLOYERS_FAQS,
  related: [
    { to: '/conseguir-trabajo-uruguay', label: 'Conseguir trabajo: por dónde empezar' },
    { to: '/hacer-curriculum-uruguay', label: 'Hacer el currículum' },
    { to: '/llamados-publicos-uruguay', label: 'Llamados públicos abiertos' },
    { to: '/trabajo-zafral-uruguay', label: 'Trabajo zafral: qué te corresponde' },
  ],
}
