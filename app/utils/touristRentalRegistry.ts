// Content of `/registro-alquiler-turistico-uruguay`: who has to sign up in the Ministry of Tourism's
// registry to rent through Airbnb, Booking or an Instagram account, by when, and what it costs not to.
//
// WHY IT EXISTS. Decreto 338/026 came out in the Diario Oficial on 2026-12-23, in the middle of the
// season. The press notes of that week tell the registry and the 180 days; none of the ones read gave
// the number of the decree nor the day those 180 days end, and the ministry's own announcement of
// November 2025 promised duties for the platforms that the signed text does not have. This page reads
// the 17 articles and answers the owner's question: does it apply to ME, and until when.
//
// THE SPLIT WITH `/alquiler-de-temporada-uruguay`: that page is the CONTRACT (120 days, eviction in 15,
// dollars); this one is the HOST's registry. The figures both need live in `seasonalRental.ts` and are
// imported here, never retyped.
//
// WHAT IT DOES NOT SAY: which tax rate applies when services are given (no official source was reached
// that says it for this case) and what the notary charges (there is no single official fee).
//
// PURE module: no Vue or Nuxt, relative imports only.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import {
  SEASONAL_GUEST_DATA_YEARS,
  SEASONAL_GUEST_REPORT_HOURS,
  SEASONAL_MAX_DAYS,
  SEASONAL_REGISTRATION_YEARS,
  SEASONAL_SERVICES_IN,
  SEASONAL_SERVICES_OUT,
  SEASONAL_TRANSITION_DAYS,
  SEASONAL_TRANSITION_ENDS_AT,
} from './seasonalRental'
import { formatIsoDay } from './format'

/** Day every figure below was read from its source. */
export const TOURIST_RENTAL_REGISTRY_VERIFIED_AT = '2026-12-23'

export const TOURIST_RENTAL_REGISTRY_SOURCES: readonly PageSource[] = [
  {
    label: 'Decreto 338/026, Diario Oficial N.º 32.068 del 23 de diciembre de 2026, págs. 6 y 7',
    url: 'https://www.impo.com.uy/diariooficial/2026/12/23/documentos.pdf',
    publisher: 'IMPO',
  },
  {
    label: 'Decreto que reglamenta la Ley 20.352, texto firmado el 16 de diciembre de 2026',
    url: 'https://medios.presidencia.gub.uy/legal/2026/decretos/12/mintur_31_20.pdf',
    publisher: 'Presidencia',
  },
  {
    label: 'Ley 20.352, alojamiento turístico en inmuebles',
    url: 'https://www.impo.com.uy/bases/leyes/20352-2024',
    publisher: 'IMPO',
  },
  {
    label: 'Ley 19.253, art. 37: las sanciones',
    url: 'https://www.impo.com.uy/bases/leyes/19253-2014/37',
    publisher: 'IMPO',
  },
  {
    label: 'Resolución DGI 1518/026: las plataformas informan los alquileres',
    url: 'https://www.impo.com.uy/bases/resoluciones-dgi/1518-2026',
    publisher: 'IMPO',
  },
  {
    label: 'Inscripción Prestador Turístico, categoría Alojamientos',
    url: 'https://www.gub.uy/tramites/inscripcion-prestador-turistico-alojamientos',
    publisher: 'gub.uy',
  },
]

const DEADLINE = formatIsoDay(SEASONAL_TRANSITION_ENDS_AT)

export const TOURIST_RENTAL_REGISTRY_FAQS: readonly FaqItem[] = [
  {
    id: 'llaves',
    question: '¿Si sólo entrego las llaves y limpio al final, tengo que registrarme?',
    answer:
      'Según el decreto, no por eso: su art. 3, lit. c dice que la limpieza previa y posterior a la estadía y la mera entrega de llaves, o cualquier otro mecanismo de acceso, no son servicios adicionales. Lo que te hace entrar es dar alguno de los otros, por ejemplo ropa de cama o limpieza mientras el huésped está.',
  },
  {
    id: 'habitacion',
    question: '¿Si alquilo sólo una habitación de mi casa también entra?',
    answer: `Puede entrar. El decreto habla de «todo inmueble o parte de él», así que una habitación cuenta igual que la casa entera si cobrás, la estadía no pasa de ${SEASONAL_MAX_DAYS} días y das al menos un servicio adicional.`,
  },
  {
    id: 'empiezo-ahora',
    question: `¿Los ${SEASONAL_TRANSITION_DAYS} días valen si empiezo a alquilar ahora?`,
    answer: `No. El art. 12 se los da a quienes ya prestaban el servicio cuando el decreto entró en vigencia, el 23 de diciembre de 2026, y para ellos vencen el ${DEADLINE}. Quien empieza después tiene que inscribirse antes de recibir al primer huésped (art. 4).`,
  },
  {
    id: 'edificio',
    question: '¿El edificio puede impedirme alquilar por Airbnb?',
    answer:
      'El decreto no prohíbe el uso turístico en propiedad horizontal, pero deja que el Ministerio te pida en cualquier momento el reglamento de copropiedad para ver si es compatible. Si hay duda o conflicto, puede exigirte una autorización expresa de la asamblea para inscribirte, mantener la inscripción o renovarla (art. 5, lit. h).',
  },
  {
    id: 'plataforma',
    question: '¿Airbnb o Booking van a bajar mi aviso si no tengo número?',
    answer:
      'El decreto no las obliga a hacerlo. La obligación de mostrar el número es tuya, en cada aviso (arts. 8 y 14), y el art. 15 sólo deja abierta la puerta a que el Ministerio dicte normas de cooperación con las plataformas. Lo que cada empresa decida por su cuenta es otra cosa.',
  },
  {
    id: 'impuesto',
    question: '¿El decreto crea un impuesto para el alquiler turístico?',
    answer:
      'No. Sus 17 artículos tratan del registro, de las obligaciones del operador y de los controles; ninguno crea un tributo. Los impuestos por alquilar ya existían y se pagan aparte, estés o no en el registro.',
  },
  {
    id: 'costo',
    question: '¿Cuánto sale inscribirse?',
    answer: `La inscripción general de alojamientos del Ministerio de Turismo dice «No tiene costo». Para los inmuebles de uso turístico el decreto pide certificación notarial, y lo que cobre el escribano corre por tu cuenta. La inscripción vale ${SEASONAL_REGISTRATION_YEARS} años.`,
  },
]

// ── ¿Te toca? ───────────────────────────────────────────────────────────────────────────────────

export interface RegistryServiceOption {
  readonly id: string
  readonly label: string
  /** Whether the decree counts it as an additional service (art. 3, c). */
  readonly counts: boolean
}

/** The services of the decree as options: the ones that bring you in first, then the two it excludes. */
export const REGISTRY_SERVICE_OPTIONS: readonly RegistryServiceOption[] = [
  ...SEASONAL_SERVICES_IN.map(service => ({ ...service, counts: true })),
  { id: 'otro', label: 'Otro servicio al huésped', counts: true },
  ...SEASONAL_SERVICES_OUT.map(service => ({ ...service, counts: false })),
]

export interface RegistryAnswers {
  /** Each stay lasts up to 120 days in a row. */
  readonly shortStay: boolean
  /** Ids of `REGISTRY_SERVICE_OPTIONS`. */
  readonly services: readonly string[]
  /** Already hosting on the day the decree came into force. */
  readonly alreadyHosting: boolean
}

export type RegistryVerdictId = 'long-stay' | 'no-service' | 'deadline' | 'before-first-guest'

/** What the decree says about one owner, article by article: arts. 3, 4 and 12. */
export function registryVerdict(answers: RegistryAnswers): RegistryVerdictId {
  if (!answers.shortStay) return 'long-stay'
  const counts = REGISTRY_SERVICE_OPTIONS.some(
    option => option.counts && answers.services.includes(option.id)
  )
  if (!counts) return 'no-service'
  return answers.alreadyHosting ? 'deadline' : 'before-first-guest'
}

export interface RegistryVerdict {
  readonly applies: boolean
  readonly title: string
  readonly detail: string
}

export const REGISTRY_VERDICTS: Readonly<Record<RegistryVerdictId, RegistryVerdict>> = {
  'long-stay': {
    applies: false,
    title: 'No te toca: la estadía es más larga',
    detail: `El decreto regula hospedajes de hasta ${SEASONAL_MAX_DAYS} días corridos (art. 3, lit. b).`,
  },
  'no-service': {
    applies: false,
    title: 'Con eso solo, no te toca',
    detail:
      'Sin un servicio adicional, el inmueble no es «de uso turístico» para el decreto (art. 3, lit. a y c). Si mañana sumás uno, por ejemplo ropa de cama, pasa a serlo.',
  },
  deadline: {
    applies: true,
    title: `Sí, y tenés hasta el ${DEADLINE}`,
    detail: `Ya alquilabas cuando el decreto entró en vigencia: el art. 12 te da ${SEASONAL_TRANSITION_DAYS} días corridos para inscribirte, sin sanción por no estar registrado.`,
  },
  'before-first-guest': {
    applies: true,
    title: 'Sí, y antes de recibir al primer huésped',
    detail: `El plazo de ${SEASONAL_TRANSITION_DAYS} días es para quienes ya alquilaban. Si empezás ahora, el art. 4 te pide la inscripción previa y el art. 13 prohíbe la actividad sin ella.`,
  },
}

// ── El trámite ──────────────────────────────────────────────────────────────────────────────────

/** The procedure and what follows, in the order the host lives it (decree, arts. 4 to 8). */
export const REGISTRY_STEPS: readonly { title: string; text: string }[] = [
  {
    title: 'Juntá la documentación',
    text:
      'Nombre y RUT o cédula, fotos de la fachada y del interior, y los datos de abajo. Si es una empresa, también su vigencia y sus representantes.\n' +
      '- Inmueble: domicilio con su padrón y la titularidad acreditada.\n' +
      '- Domicilios para notificaciones: uno constituido y uno electrónico, donde te van a llegar las notificaciones.\n' +
      '- Tu vínculo con el inmueble: dueño, administrador, inquilino, con fecha de inicio y plazo.\n' +
      '- Servicios y accesibilidad: los servicios que das y las condiciones de accesibilidad.',
  },
  {
    title: 'Si es un apartamento, mirá el reglamento del edificio',
    text: 'El Ministerio puede pedírtelo en cualquier momento para ver si el uso turístico es compatible y, si hay duda o conflicto, exigirte una autorización expresa de la asamblea de copropietarios.',
  },
  {
    title: 'Presentala en los formularios del Registro',
    text: 'Bajo declaración jurada y con certificación notarial, en el Registro de Prestadores de Servicios Turísticos del Ministerio de Turismo. Verificada la documentación, te dan un número de registro único.',
  },
  {
    title: 'Poné el número en cada aviso',
    text: 'Visible y claro, en toda publicidad digital o física: Airbnb, Booking, Instagram o un cartel. Omitirlo ya es un incumplimiento. Y dejá a mano de los huéspedes las normas de convivencia y la constancia del registro.',
  },
  {
    title: `Con cada huésped, ${SEASONAL_GUEST_REPORT_HOURS} horas`,
    text: `Desde que entra tenés ${SEASONAL_GUEST_REPORT_HOURS} horas para cargarlo en el Registro Informático de Huéspedes y Pasajeros del Ministerio del Interior, con copia de su documento. Pedile antes el consentimiento para usar sus datos y guardalos ${SEASONAL_GUEST_DATA_YEARS} años.`,
  },
  {
    title: 'Una vez por año, y cuando algo cambie',
    text: `Cada año, o cuando te lo pida, le informás al Ministerio de Turismo cuántos turistas alojaste y cuántos días. Un dato que cambia se comunica en 10 días; si dejás de alquilar, el cese se acredita en 30. A los ${SEASONAL_REGISTRATION_YEARS} años hay que reinscribirse antes de que venza.`,
  },
]

// ── Lo que se dijo y lo que dice el texto ───────────────────────────────────────────────────────

export interface RegistryClaim {
  readonly claim: string
  readonly text: string
  readonly article: string
}

/** What circulates about the decree against what its articles say. */
export const REGISTRY_CLAIMS: readonly RegistryClaim[] = [
  {
    claim: 'Todo el que alquila en verano tiene que registrarse',
    text: 'Sólo quien cobra y da al menos un servicio adicional.',
    article: 'Art. 3',
  },
  {
    claim: 'Airbnb y Booking tienen que registrarse y publicar sólo alojamientos registrados',
    text: 'Lo decía el proyecto que el Ministerio presentó en noviembre de 2025. El decreto firmado no lo trae: el número lo tiene que poner el operador.',
    article: 'Arts. 14 y 15',
  },
  {
    claim: `Hay ${SEASONAL_TRANSITION_DAYS} días para inscribirse`,
    text: 'Para quien ya alquilaba el 23 de diciembre de 2026. Quien empieza después se inscribe primero.',
    article: 'Arts. 4 y 12',
  },
  {
    claim: 'Crea un impuesto a los alquileres turísticos',
    text: 'Ninguno de sus 17 artículos crea un tributo.',
    article: 'Todo el texto',
  },
]

/** What is still open on the day the page was checked. */
export const REGISTRY_OPEN_QUESTIONS: readonly { label: string; text: string }[] = [
  {
    label: 'El formulario',
    text: 'El decreto dice que lo emite el Registro. La ficha oficial del trámite todavía no tenía una opción para viviendas turísticas: ofrece «Alojamientos», pensada para hoteles, hostales y similares, con una vigencia de 5 años.',
  },
  {
    label: 'Dónde termina la lista de servicios',
    text: 'Después de los ejemplos, el decreto agrega «cualquier otro servicio» que exceda la limpieza y la llave. No aclara casos como el wifi, las toallas o el lavarropas.',
  },
  {
    label: 'Cómo comprueba un huésped el número',
    text: 'El texto obliga a mostrarlo, pero no dice si habrá una consulta pública para verificarlo.',
  },
]

/** Who said it, for the claims above. */
export const MINTUR_DRAFT_URL =
  'https://www.gub.uy/ministerio-turismo/comunicacion/noticias/ministerio-turismo-presento-proyecto-regulacion-vivienda-turistica'
export const BUSQUEDA_URL =
  'https://www.busqueda.com.uy/economia/se-reglamento-la-ley-alojamientos-turisticos-operadores-creen-que-fija-condiciones-mas-parejas-n5420755'

// ── Lo que da la inscripción ────────────────────────────────────────────────────────────────────

/** The two norms that being registered makes applicable (Ley 20.352, art. 2). Quotes are literal. */
export const REGISTRY_RIGHTS: readonly {
  headline: string
  detail: string
  quote: string
  article: string
  url: string
}[] = [
  {
    headline: 'Si no paga o arma escándalo, el hospedaje termina',
    detail:
      'Por falta de pago no hace falta intimarlo; por desorden o escándalo alcanza con la denuncia policial. La norma permite además prohibirle la entrada y retener sus cosas.',
    quote:
      'se extingue automáticamente en el caso del no pago regular del precio pactado o cuando el huésped promoviera desorden o provocara escándalo',
    article: 'Ley 14.106, art. 307',
    url: 'https://www.impo.com.uy/bases/leyes/14106-1973/307',
  },
  {
    headline: 'Alojarse sabiendo que no puede pagar es una falta',
    detail: 'Se castiga con 7 a 30 días de trabajo comunitario.',
    quote:
      'el que a sabiendas de que no le era posible pagar, usufructuara servicios de hotel, restaurantes, transporte u otro servicio en general',
    article: 'Código Penal, art. 366',
    url: 'https://www.impo.com.uy/bases/codigo-penal/9155-1933/366',
  },
]

export const TOURIST_RENTAL_REGISTRY_PAGE: ContentPageMeta = {
  path: '/registro-alquiler-turistico-uruguay',
  title: 'Ley de Airbnb en Uruguay: quién se registra',
  description:
    'Si das sábanas, limpieza o recepción, tenés que registrarte en Turismo; si sólo entregás la llave, no. Hay plazo hasta el 21 de junio de 2027.',
  h1: 'Registro de alquileres turísticos: ¿te toca si alquilás por Airbnb?',
  eyebrow: 'ALQUILER',
  icon: 'mdi-home-city-outline',
  lead: 'Lo decide un servicio, no el verano ni la plataforma.',
  verifiedAt: TOURIST_RENTAL_REGISTRY_VERIFIED_AT,
  sources: TOURIST_RENTAL_REGISTRY_SOURCES,
  faqs: TOURIST_RENTAL_REGISTRY_FAQS,
  related: [
    {
      to: '/alquiler-de-temporada-uruguay',
      label: 'Alquiler de temporada: el contrato de hasta 120 días',
    },
    {
      to: '/guias/irpf-de-alquileres-uruguay',
      label: 'IRPF de alquileres: cuánto pagás y con qué boleto',
    },
    {
      to: '/guias/alquiler-temporario-uruguay',
      label: 'Alquiler temporario: riesgos para el dueño y el huésped',
    },
  ],
}
