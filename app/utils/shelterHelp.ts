// Content of `/ayuda-si-te-quedas-sin-techo-uruguay`: where to sleep, eat and talk to someone today, and
// what to ask for while there is still a roof. PURE module: no Vue or Nuxt, relative imports only.
//
// Every phone here was read on an official page the day of `SHELTER_VERIFIED_AT`. A wrong number on this
// page costs somebody a night outside: change one only with the official page open, and never add a
// WhatsApp for the crisis lines, because no official page gives one. The page carries no ads (`NO_ADS`).

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

export const SHELTER_VERIFIED_AT = '2026-12-23'

export interface HelpLine {
  readonly id: string
  /** What the reader needs, in their words. */
  readonly need: string
  readonly icon: string
  readonly phone: string
  /** Only digits: what the `tel:` link dials. */
  readonly dial: string
  readonly whatsapp?: { readonly shown: string; readonly number: string }
  readonly when: string
  readonly note: string
}

export const SHELTER_LINES: readonly HelpLine[] = [
  {
    id: 'dormir',
    need: 'Dónde dormir hoy',
    icon: 'mdi-home-roof',
    phone: '0800 365 0',
    dial: '08003650',
    whatsapp: { shown: '091 365 000', number: '59891365000' },
    when: 'Gratis, las 24 horas, todo el año',
    note: 'Es el equipo de calle del MIDES en Montevideo. En el interior, llamá al 911.',
  },
  {
    id: 'hablar',
    need: 'Hablar con alguien ahora',
    icon: 'mdi-hand-heart-outline',
    phone: '0800 0767',
    dial: '08000767',
    when: 'Gratis, confidencial, las 24 horas',
    note: 'Línea Vida, si pensás en hacerte daño o no das más. Desde el celular también es *0767.',
  },
  {
    id: 'tramites',
    need: 'Comida, tarjeta y trámites',
    icon: 'mdi-card-account-details-outline',
    phone: '0800 7263',
    dial: '08007263',
    when: 'Gratis, de lunes a viernes en horario de oficina',
    note: 'Atención del MIDES: comedores, Tarjeta Uruguay Social y la oficina que te queda cerca.',
  },
]

const outside = (href: string) => ({ href, target: '_blank', rel: 'noopener noreferrer' })

export const SHELTER_LINKS = {
  entrances: outside(
    'https://www.gub.uy/ministerio-desarrollo-social/comunicacion/comunicados/puertas-entrada-del-programa-calle'
  ),
  bus: outside(
    'https://www.gub.uy/ministerio-desarrollo-social/comunicacion/comunicados/servicio-traslado-centros-nocturnos'
  ),
  earlyCentres: outside(
    'https://www.gub.uy/ministerio-desarrollo-social/tramites-y-servicios/servicios/centros-comunitarios-puertas-abiertas'
  ),
  offices: outside('https://www.gub.uy/ministerio-desarrollo-social/territorio'),
  soupKitchens: outside(
    'https://ckan.montevideo.gub.uy/dataset/ollas-y-merenderos-apoyadas-por-el-plan-abc'
  ),
  canteens: outside('https://www.gub.uy/tramites/solicitud-acceso-programa-inda'),
  socialCard: outside(
    'https://www.gub.uy/ministerio-desarrollo-social/politicas-y-gestion/programas/tarjeta-uruguay-social'
  ),
  idCard: outside('https://www.gub.uy/tramites/exoneracion-costo-tramite-cedula-identidad'),
  health: outside('https://www.gub.uy/tramites/afiliacion-asse'),
  dayCentres: outside(
    'https://montevideo.gub.uy/tipo/area-tematica/inclusion-social/programa-calle'
  ),
  lodgingLaw: outside('https://www.impo.com.uy/bases/leyes/18283-2008'),
} as const

/** Law 18.283, art. on unpaid lodging: how many days owed allow the owner to end it. */
export const LODGING_ARREARS = [
  { id: 'dia', pays: 'Por día', days: '5 días' },
  { id: 'semana', pays: 'Por semana', days: '12 días' },
  { id: 'quincena', pays: 'Por quincena', days: '20 días' },
] as const

export const SHELTER_SOURCES: readonly PageSource[] = [
  {
    label: 'Funcionamiento del Programa Calle en Montevideo',
    url: 'https://www.gub.uy/ministerio-desarrollo-social/politicas-y-gestion/funcionamiento-del-programa-calle-montevideo',
    publisher: 'MIDES',
  },
  {
    label: 'Nuevos teléfonos por personas en situación de calle',
    url: 'https://www.gub.uy/ministerio-desarrollo-social/comunicacion/comunicados/ministerio-desarrollo-social-renueva-telefonos-para-recibir-informacion',
    publisher: 'MIDES',
  },
  { label: 'Puertas de Entrada', url: SHELTER_LINKS.entrances.href, publisher: 'MIDES' },
  { label: 'Traslado a centros nocturnos', url: SHELTER_LINKS.bus.href, publisher: 'MIDES' },
  { label: 'Tarjeta Uruguay Social', url: SHELTER_LINKS.socialCard.href, publisher: 'MIDES' },
  {
    label: 'Líneas de prevención del suicidio y apoyo emocional',
    url: 'https://www.gub.uy/ministerio-salud-publica/comunicacion/publicaciones/normativa-sobre-prevencion-del-suicidio',
    publisher: 'Ministerio de Salud Pública',
  },
  {
    label: 'Líneas gratuitas en la portada',
    url: 'https://www.asse.com.uy/home',
    publisher: 'ASSE',
  },
  { label: 'Ley 18.283, de pensiones', url: SHELTER_LINKS.lodgingLaw.href, publisher: 'IMPO' },
]

export const SHELTER_FAQS: readonly FaqItem[] = [
  {
    id: 'entrar-solo',
    question: '¿Puedo ir a un refugio por mi cuenta?',
    answer:
      'Sí. En Montevideo te presentás en cualquier Puerta de Entrada del MIDES, desde las 18 horas, sin que nadie te derive. Si ahí no hay lugar, te asignan otro centro y te dan boletos para llegar. Es para mayores de 18 años.',
  },
  {
    id: 'sin-cedula',
    question: '¿Necesito la cédula para entrar?',
    answer:
      'La página del MIDES que explica cómo entrar no pide ningún documento. Si no la tenés, andá igual. La cédula nueva te puede salir gratis: el trámite se inicia en una oficina del MIDES.',
  },
  {
    id: 'reservar',
    question: 'Todavía tengo techo, ¿puedo pedir lugar antes?',
    answer:
      'No encontramos ninguna página oficial que diga que se puede reservar. Lo que conviene hacer ahora es ir a la oficina del MIDES de tu zona, contar para cuándo te quedás sin lugar y pedir la tarjeta, que demora.',
  },
  {
    id: 'plata',
    question: '¿Hay una ayuda en plata para un adulto sin hijos?',
    answer:
      'No encontramos una mensualidad que alcance para vivir. La Tarjeta Uruguay Social sí se puede pedir sin hijos: en 2026 son $ 1.935 por mes, sólo para comida e higiene. Si trabajaste en planilla en el último año, fijate en el seguro de paro.',
  },
  {
    id: 'trabajo',
    question: '¿Puedo buscar trabajo viviendo en un refugio?',
    answer:
      'Sí. En el currículum no pongas dirección: alcanza con el departamento, un teléfono y un correo. Los avisos no necesitan saber dónde dormís. En los centros diurnos hay baño, ducha y ropa para ir a una entrevista.',
  },
]

export const SHELTER_PAGE: ContentPageMeta = {
  path: '/ayuda-si-te-quedas-sin-techo-uruguay',
  title: 'Me quedo sin techo: a dónde ir hoy',
  description:
    'Teléfonos gratis para conseguir dónde dormir esta noche en Uruguay, comida, trámites sin costo y con quién hablar. Leídos en las páginas oficiales.',
  h1: 'Si te quedás sin techo: a quién llamar y a dónde ir',
  eyebrow: 'AYUDA HOY',
  icon: 'mdi-lifebuoy',
  lead: 'Primero los teléfonos. Son gratis y no hace falta estar ya en la calle para llamar.',
  verifiedAt: SHELTER_VERIFIED_AT,
  sources: SHELTER_SOURCES,
  sourcesNote:
    'El gobierno anunció el 21 de diciembre de 2026 que va a cambiar cómo funcionan los refugios. Si algo de acá no coincide, vale lo que te digan por teléfono.',
  faqs: SHELTER_FAQS,
  related: [
    { to: '/conseguir-trabajo-uruguay', label: 'Conseguir trabajo: por dónde empezar' },
    { to: '/hacer-curriculum-uruguay', label: 'Hacer el currículum' },
    { to: '/seguro-de-paro-uruguay', label: 'Seguro de paro' },
    { to: '/vivir-con-25000-pesos-uruguay', label: 'Vivir con 25.000 pesos por mes' },
  ],
}
