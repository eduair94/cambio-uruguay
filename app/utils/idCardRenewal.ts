// Cómo se renueva la cédula de identidad uruguaya: la audiencia, los papeles de cada caso, las
// oficinas, la vigencia y la renovación desde el exterior.
//
// Módulo PURO (sin Vue/Nuxt, imports relativos) para que `pages/renovar-cedula-de-identidad-
// uruguay.vue` no escriba datos y vitest lo cargue en Node.
//
// POR QUÉ UNA PÁGINA APARTE. `/cuanto-sale-la-cedula-de-identidad-uruguaya` contesta el precio,
// y la gente que llega por la cédula busca otra cosa: cómo se saca fecha, qué hay que llevar y
// qué pasa si está vencida. Eso está repartido entre la ficha de renovación, la de primera vez, la
// de cada vía de residencia, la lista de oficinas y una ley de 1978, y ninguna pantalla lo junta.
//
// UNA SOLA FUENTE PARA LO COMPARTIDO. Los importes, las exoneraciones, los plazos de retiro y la
// fecha de verificación son los de `utils/idCard.ts`: acá se leen, no se copian. Lo de acá es lo
// que sólo esta página publica.
//
// LA REGLA DE LAS CIFRAS. Todo sale textual de una ficha de gub.uy, de la lista de oficinas de la
// DNIC, de la página de un consulado o de IMPO, leídas el {@link ID_CARD_VERIFIED_AT}. Lo que esas
// fuentes no dicen no se publica (ver {@link ID_CARD_RENEWAL_UNPUBLISHED}): el plazo de entrega de
// la renovación, común o urgente, y cuánto tiempo sirve una cédula vencida.

import type { ContentPageMeta, PageLink } from './contentPage'
import type { FaqItem } from './faqAnswers'
import {
  ID_CARD_BY_KEY,
  ID_CARD_DEADLINES,
  ID_CARD_PATH,
  ID_CARD_RENEWAL_PATH,
  ID_CARD_VERIFIED_AT,
  ID_CARD_WAIVERS,
  idCardDate,
  idCardPesos,
  type IdCardSource,
} from './idCard'
import type { SourceDiscrepancy } from './sourceDiscrepancy'

export { ID_CARD_RENEWAL_PATH, ID_CARD_VERIFIED_AT } from './idCard'

/** La ficha de renovación de las personas nacidas en Uruguay, la que abre casi todo el mundo. */
export const RENEWAL_FICHA_URL =
  'https://www.gub.uy/tramites/documento-nacional-identidad-renovacion-personas-ciudadanas-naturales-uruguayas'

/** El botón «Iniciar trámite en línea» de esa ficha: la agenda web de la DNIC. */
export const BOOKING_ONLINE_URL =
  'https://bpmgob.minterior.gub.uy/autenticacion/login?redirect=https://bpmgob.minterior.gub.uy/tramites/iniciar/345'

/** La lista oficial de oficinas, con dirección, teléfono y horario de cada una. */
export const OFFICES_URL =
  'https://www.gub.uy/ministerio-interior/tramites-y-servicios/servicios/oficinas-direccion-nacional-identificacion-civil'

const FIRST_TIME_FICHA_URL =
  'https://www.gub.uy/tramites/documento-nacional-identidad-primera-vez-personas-ciudadanas-naturales-uruguayas'
const RESIDENT_RENEWAL_URL =
  'https://www.gub.uy/tramites/documento-nacional-identidad-renovacion-personas-nacidas-exterior-residencia-tramite-legal-definitiva-definitiva-mercosur'
const RESIDENT_FIRST_TIME_URL =
  'https://www.gub.uy/tramites/documento-nacional-identidad-primera-vez-personas-nacidas-exterior-residencia-tramite-legal-definitiva-definitiva-mercosur'
const LAW_14762_URL = 'https://www.impo.com.uy/bases/decretos-ley/14762-1978'
const DECREE_501_URL = 'https://www.impo.com.uy/bases/decretos/501-1978'
const CONSULATE_CANARIAS_URL =
  'https://www.gub.uy/ministerio-relaciones-exteriores/consulado-general-islas-canarias/tramites-servicios/renovacion-cedula-identidad'
const CONSULATE_CORDOBA_URL =
  'https://www.gub.uy/ministerio-relaciones-exteriores/consulado-general-cordoba/tramites-servicios/renovacion-cedula-identidad'
const REFUND_URL =
  'https://www.gub.uy/tramites/reclamo-devolucion-pagos-tramites-ministerio-interior'

// ---------------------------------------------------------------------------
// Cómo se saca la audiencia
// ---------------------------------------------------------------------------

/** Una vía para agendar la audiencia, tal como la describe la ficha de renovación. */
export interface BookingChannel {
  readonly id: string
  readonly title: string
  readonly icon: string
  /** Qué hacés, en una o dos frases. */
  readonly how: string
  /** Cómo se paga por esa vía; `null` cuando la ficha no lo dice. */
  readonly pay: string | null
  /** Enlace oficial para empezar, si lo hay. */
  readonly link?: { readonly label: string; readonly href: string }
}

export const BOOKING_CHANNELS: readonly BookingChannel[] = [
  {
    id: 'web',
    title: 'Por internet',
    icon: 'mdi-laptop',
    how: 'Entrás con usuario gub.uy, la cédula digital con lector, Identidad Digital de Abitab o TuID de Antel, y elegís el día, la hora y la oficina.',
    pay: 'Sólo con la billetera electrónica BROU o Sistarbanc.',
    link: { label: 'Iniciar el trámite en línea', href: BOOKING_ONLINE_URL },
  },
  {
    id: 'app',
    title: 'Con Tuapp',
    icon: 'mdi-cellphone',
    how: 'Te registrás en Tuapp (sirve con cualquier compañía de celular), entrás a «Servicios» y después a «Reserva CI».',
    pay: null,
  },
  {
    id: 'phone',
    title: 'Por teléfono fijo de Antel',
    icon: 'mdi-phone-outline',
    how: 'Llamás al 0900 1080 y elegís la oficina, el día y el horario.',
    pay: 'Se debita en la factura de Antel.',
  },
  {
    id: 'in-person',
    title: 'En persona',
    icon: 'mdi-storefront-outline',
    how: 'En una oficina de la DNIC que venda audiencias, o en Abitab, Redpagos o el Correo Uruguayo.',
    pay: 'En pesos, en efectivo o con débito. Abitab, Redpagos y el Correo suman un costo operativo que la ficha no cifra.',
  },
]

/** Las oficinas que atienden pero NO venden audiencias: ahí se llega con la audiencia ya sacada. */
export const OFFICES_WITHOUT_BOOKING: readonly string[] = [
  'Belloni',
  'Colón',
  'Ciudad del Plata',
  'Géant',
  'Hospital Pereira Rossell',
]

// ---------------------------------------------------------------------------
// El paso a paso
// ---------------------------------------------------------------------------

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/**
 * Los plazos de retiro que publica la ficha de primera vez, en una frase, leídos de
 * `ID_CARD_DEADLINES` para que el paso a paso y la pregunta frecuente no repitan los números.
 */
export const PICKUP_SENTENCE = ID_CARD_DEADLINES.filter(d =>
  ['menores-9', 'mayores-10'].includes(d.key)
)
  .map(d => `${d.quien}: ${lowerFirst(d.plazo)}`)
  .join(' ')

/** Los cuatro pasos del trámite, para `<StepList>`. */
export const RENEWAL_STEPS: readonly { readonly title: string; readonly text: string }[] = [
  {
    title: 'Sacá la audiencia y pagala',
    text: 'Por internet, con Tuapp, por teléfono fijo o en persona (las vías están abajo). Sin audiencia no se hace: la ficha pide agenda previa.',
  },
  {
    title: 'Juntá los papeles de tu caso',
    text: 'Para renovar alcanza con la cédula que tenés, cualquiera sea su vigencia y su estado. Si la perdiste o te la robaron, la constancia de la seccional policial.',
  },
  {
    title: 'Andá vos, el día y la hora de la audiencia',
    text: 'La cédula la tramita sólo el titular, en la oficina que elegiste. Si tiene menos de 14 años, va con una persona mayor de edad que tenga su documento vigente.',
  },
  {
    title: 'Retirá la cédula',
    text: `La ficha de primera vez publica el plazo. ${PICKUP_SENTENCE} La de renovación no publica plazo.`,
  },
]

// ---------------------------------------------------------------------------
// Qué llevar, según el caso
// ---------------------------------------------------------------------------

/** Un caso del trámite, con los papeles que pide su ficha oficial. */
export interface RenewalCase {
  readonly id: string
  /** Rótulo corto de la pestaña. */
  readonly tab: string
  readonly title: string
  /** Bloques de papeles; `heading` cuando el caso tiene más de una vía. */
  readonly groups: readonly { readonly heading?: string; readonly items: readonly string[] }[]
  /** Una aclaración que la ficha hace y la gente no espera. */
  readonly note?: string
  readonly fichaUrl: string
  readonly fichaLabel: string
  /** Páginas del sitio que siguen el caso. */
  readonly related?: readonly { readonly to: string; readonly label: string }[]
}

const theft = ID_CARD_WAIVERS.find(w => w.key === 'hurto-rapina')!

export const RENEWAL_CASES: readonly RenewalCase[] = [
  {
    id: 'renovacion',
    tab: 'Renovar',
    title: 'Renovar, si naciste en Uruguay',
    groups: [
      {
        items: [
          'La cédula que vas a renovar, «cualquiera sea su vigencia y estado de conservación».',
          'Si no la tenés, la constancia de hurto o extravío de la seccional policial, dentro del territorio nacional.',
        ],
      },
    ],
    note: 'La ficha no pide ningún otro papel. Vencida, rota o ilegible se renueva igual, con el mismo trámite y el mismo precio.',
    fichaUrl: RENEWAL_FICHA_URL,
    fichaLabel: 'Ficha de renovación en gub.uy',
  },
  {
    id: 'primera-vez',
    tab: 'Primera vez',
    title: 'Sacarla por primera vez, si naciste en Uruguay',
    groups: [
      {
        items: [
          'La partida de nacimiento. En papel, con menos de 30 días de expedida.',
          'Si es digital, la DNIC la puede ver en el sistema de Estado Civil, siempre que ese sistema esté disponible ese día y la oficina la pueda descargar. Impresa también sirve, con la misma condición.',
        ],
      },
    ],
    note: 'En Uruguay hay que tener cédula desde los 45 días de nacido.',
    fichaUrl: FIRST_TIME_FICHA_URL,
    fichaLabel: 'Ficha de primera vez en gub.uy',
    related: [
      {
        to: '/cuanto-sale-la-partida-de-nacimiento-uruguay',
        label: 'Cómo se pide la partida de nacimiento',
      },
    ],
  },
  {
    id: 'menores',
    tab: 'Menores',
    title: 'Menores de edad',
    groups: [
      {
        items: [
          'Va el menor en persona: la cédula la tramita sólo el titular.',
          'Con menos de 14 años, lo acompaña una persona mayor de edad con documento de identidad vigente. La ficha no dice que tenga que ser el padre o la madre.',
          'Los papeles son los del caso: la cédula a renovar o, la primera vez, la partida de nacimiento con menos de 30 días.',
        ],
      },
    ],
    note: 'En Montevideo, la oficina del Hospital Pereira Rossell atiende sólo la primera cédula de menores de hasta 9 años, y no vende audiencias: se sacan por otra vía.',
    fichaUrl: FIRST_TIME_FICHA_URL,
    fichaLabel: 'Ficha de primera vez en gub.uy',
    related: [
      {
        to: '/permiso-de-menor-para-viajar-uruguay',
        label: 'Permiso de menor para viajar',
      },
    ],
  },
  {
    id: 'extravio',
    tab: 'Perdida o robada',
    title: 'Si la perdiste o te la robaron',
    groups: [
      {
        items: [
          'Hacé la denuncia en la seccional policial y pedí la constancia de hurto o extravío.',
          'Con esa constancia en lugar de la cédula, es la misma renovación común: no hay un trámite de duplicado.',
        ],
      },
      {
        heading: 'Si fue hurto o rapiña, la renovación común no se paga',
        items: [theft.como, theft.alcance],
      },
    ],
    fichaUrl: RENEWAL_FICHA_URL,
    fichaLabel: 'Ficha de renovación en gub.uy',
  },
  {
    id: 'extranjeros',
    tab: 'Extranjeros residentes',
    title: 'Extranjeros con residencia en trámite, legal definitiva o definitiva Mercosur',
    groups: [
      {
        heading: 'Para renovar',
        items: [
          'La cédula a renovar, cualquiera sea su vigencia y estado, o la constancia policial de hurto o extravío.',
          'La partida de nacimiento inscripta en el registro de extranjeros del Registro Civil uruguayo.',
          'El certificado de residencia; si todavía no tenés la residencia legal definitiva o la definitiva Mercosur, el de residencia en trámite de la Dirección Nacional de Migración.',
          'Si en el dorso de tu cédula figura el número de expediente con «D.N.M.» o «DNM / M.RR.EE.», el certificado migratorio para renovación de documento de identidad.',
        ],
      },
      {
        heading: 'Por primera vez',
        items: [
          'El testimonio de la partida de nacimiento inscripta en la Sección extranjeros del Registro Civil uruguayo.',
          'El certificado de residencia de la Dirección Nacional de Migración.',
          'Sin la partida inscripta, se puede expedir un documento provisorio: con el certificado de residencia y la partida de tu país en español, traducida y apostillada, o un certificado consular.',
          'Lo que esté en otro idioma va traducido por un traductor público inscripto en la DNIC.',
        ],
      },
    ],
    note: 'Con residencia temporaria, carta de ciudadanía, refugio u otra situación hay una ficha propia para cada caso. Si no encajás en ninguna, la DNIC atiende en el 2030 3701 al 3704 y en rrpp@dnic.gub.uy.',
    fichaUrl: RESIDENT_RENEWAL_URL,
    fichaLabel: 'Ficha de renovación para residentes en gub.uy',
    related: [
      { to: '/mudarme-a-uruguay-residencia', label: 'Residencia legal en Uruguay' },
      { to: '/guias/cedula-uruguaya-para-argentinos', label: 'Cédula para argentinos' },
    ],
  },
]

// ---------------------------------------------------------------------------
// Cuánto dura
// ---------------------------------------------------------------------------

/** Un tramo de vigencia, tal como lo escriben la ley y su decreto. */
export interface ValidityBand {
  readonly id: string
  readonly who: string
  readonly lasts: string
  readonly source: string
}

/**
 * Cuánto dura la cédula, por edad.
 *
 * El art. 14 de la Ley 14.762 (redacción de las leyes 19.996 y 20.212) fija los tramos «excepto lo
 * previsto en el artículo 7°», que deja a los menores de cinco años a la reglamentación: es el
 * art. 17 del Decreto 501/978, en la redacción del Decreto 69/018.
 */
export const VALIDITY_BANDS: readonly ValidityBand[] = [
  {
    id: 'menor-5',
    who: 'Sacada antes de los 5 años',
    lasts: '5 años, si sos uruguayo. La de un extranjero depende de su calidad migratoria.',
    source: 'Decreto 501/978, art. 17',
  },
  {
    id: 'hasta-18',
    who: 'Hasta los 18 años',
    lasts: 'Se renueva cada 6 años.',
    source: 'Ley 14.762, art. 14 a)',
  },
  {
    id: '18-a-68',
    who: 'De los 18 a los 68 años',
    lasts: 'Se renueva cada 10 años.',
    source: 'Ley 14.762, art. 14 b)',
  },
  {
    id: 'desde-68',
    who: 'Desde los 68 años',
    lasts:
      'Permanente. Un residente legal tiene que acreditar que no se ausentó del país más de tres años seguidos.',
    source: 'Ley 14.762, art. 14 c)',
  },
]

/** Lo que la ley dice de la cédula vencida. */
export const EXPIRED_RULES: readonly string[] = [
  'La ley pide renovarla «dentro de los treinta días inmediatos a su vencimiento» (art. 15 de la Ley 14.762), y el Decreto 69/018 lo lee como los treinta días anteriores a que venza.',
  'Si se te pasó, se renueva igual: la ficha acepta la cédula «cualquiera sea su vigencia», y el arancel es el mismo. Ninguna ficha publica un recargo por renovar tarde.',
]

// ---------------------------------------------------------------------------
// Dónde se hace
// ---------------------------------------------------------------------------

/** Una oficina de Montevideo o del área metropolitana con algo que conviene saber antes. */
export interface Office {
  readonly id: string
  readonly name: string
  readonly address: string
  readonly hours: string
  /** Qué atiende o qué no: lo que hace que valga la pena mirarla. */
  readonly note: string
}

const DNIC_HOME_URL =
  'https://www.gub.uy/ministerio-interior/direccion-nacional-identificacion-civil'

/** Dos páginas oficiales que no dicen lo mismo de una oficina: se publican las dos versiones. */
export interface OfficeDiscrepancy extends SourceDiscrepancy {
  readonly officeId: string
}

/**
 * Leídas las dos el 20/12/2026. La tabla sigue a la lista de oficinas, que es la página que trae
 * dirección y horario de CADA oficina; la portada da un solo dato de atención presencial. No hay
 * una tercera fuente oficial que desempate, así que no se elige: se avisa.
 */
export const RINCON_DISCREPANCY: OfficeDiscrepancy = {
  officeId: 'rincon',
  summary: 'Dos páginas oficiales no coinciden sobre la sede de Rincón.',
  versions: [
    {
      source: 'La lista de oficinas de la DNIC',
      says: 'Rincón 663, de lunes a viernes de 7 a 17',
      url: OFFICES_URL,
    },
    {
      source: 'La portada de la DNIC',
      says: 'Rincón 665, con atención presencial de lunes a viernes de 8 a 16',
      url: DNIC_HOME_URL,
    },
  ],
  advice:
    'Los teléfonos son los mismos en las dos, así que es la misma sede. La tabla muestra lo de la lista de oficinas; si pensás ir antes de las 8 o después de las 16, confirmá el horario por teléfono.',
  checkedOn: '2026-12-20',
}

/** Las de Montevideo y Géant, tal como las lista la DNIC. El resto del país, en {@link OFFICES_URL}. */
export const MONTEVIDEO_OFFICES: readonly Office[] = [
  {
    id: 'rincon',
    name: 'Sede central (Rincón)',
    address: 'Rincón 663',
    hours: 'Lunes a viernes de 7 a 17',
    note: 'La de horario más largo entre semana, según la lista de oficinas. Mirá el aviso debajo de la tabla.',
  },
  {
    id: 'mitre',
    name: 'Sede central (Bartolomé Mitre)',
    address: 'Bartolomé Mitre 1434',
    hours: 'Lunes a viernes de 8 a 16',
    note: 'La lista la rotula como oficina de pasaporte. En Montevideo, acá se sacan las audiencias exoneradas por hurto o rapiña.',
  },
  {
    id: 'belloni',
    name: 'Belloni',
    address: 'Av. Belloni 2881',
    hours: 'Lunes a viernes de 9:15 a 14:30',
    note: 'No vende audiencias.',
  },
  {
    id: 'colon',
    name: 'Colón',
    address: 'Av. Gral. E. Garzón 2122',
    hours: 'Lunes a viernes de 9:15 a 14:30',
    note: 'No vende audiencias.',
  },
  {
    id: 'pereira-rossell',
    name: 'Hospital Pereira Rossell',
    address: 'Somme 1567',
    hours: 'Lunes a viernes de 9:15 a 14:30',
    note: 'Sólo primera vez de menores de hasta 9 años. No vende audiencias.',
  },
  {
    id: 'geant',
    name: 'Géant',
    address: 'Av. a la Playa 99',
    hours: 'Lunes a viernes de 9:15 a 18:30; sábados y domingos de 9:15 a 20',
    note: 'Sólo renovación, y la única con horario de fin de semana. No vende audiencias.',
  },
]

/** Los canales de consulta de la DNIC, de su página institucional. */
export const DNIC_CONTACT = {
  phone: '2030 3700 al 2030 3704',
  phoneHours: 'lunes a viernes de 8 a 15',
  email: 'rrpp@dnic.gub.uy',
} as const

// ---------------------------------------------------------------------------
// Desde el exterior
// ---------------------------------------------------------------------------

/** Lo que dicen las páginas de los consulados, sin estirarlo a todos. */
export const ABROAD_FACTS: readonly string[] = [
  'Los consulados sólo renuevan: la primera cédula se saca únicamente en Uruguay.',
  'Cada consulado publica su costo, su plazo y cómo pedir turno en su página de gub.uy, casi siempre por correo electrónico. Islas Canarias cobra 15 euros y estima de 30 a 40 días; Córdoba, de 30 a 45 días, con un costo en pesos argentinos que fija cada mes.',
  'La cédula se imprime en Montevideo y llega al consulado por valija diplomática.',
  'Si sos residente permanente en Uruguay y renovás como residente, se hace sólo en Uruguay.',
]

export const ABROAD_EXAMPLES: readonly IdCardSource[] = [
  { label: 'Consulado General en Islas Canarias', url: CONSULATE_CANARIAS_URL },
  { label: 'Consulado General en Córdoba', url: CONSULATE_CORDOBA_URL },
]

// ---------------------------------------------------------------------------
// Lo que la fuente no publica
// ---------------------------------------------------------------------------

export const ID_CARD_RENEWAL_UNPUBLISHED: readonly {
  readonly id: string
  readonly text: string
}[] = [
  {
    id: 'plazo-renovacion',
    text: 'Cuánto demora la renovación, común o urgente: la ficha de renovación no publica plazo de entrega, y no damos por hecho que sea el de primera vez.',
  },
  {
    id: 'vencida',
    text: 'Hasta cuándo sirve una cédula vencida para identificarte: ninguna ficha ni la ley lo dicen.',
  },
]

// ---------------------------------------------------------------------------
// Preguntas frecuentes
// ---------------------------------------------------------------------------

const comun = ID_CARD_BY_KEY['renovacion-comun']!
const urgente = ID_CARD_BY_KEY['renovacion-urgente']!
const primera = ID_CARD_BY_KEY['primera-comun']!

export const ID_CARD_RENEWAL_FAQ: readonly FaqItem[] = [
  {
    id: 'cedula-fecha',
    question: '¿Cómo saco fecha para renovar la cédula?',
    answer:
      'Agendando una audiencia: por internet, desde la ficha del trámite en gub.uy con usuario gub.uy o identidad digital; con la app Tuapp, en «Servicios» y «Reserva CI»; llamando al 0900 1080 desde un fijo de Antel; o en persona, en una oficina de la DNIC que venda audiencias o en Abitab, Redpagos y el Correo Uruguayo.',
  },
  {
    id: 'cedula-requisitos',
    question: '¿Qué necesito para renovar la cédula?',
    answer:
      'Sólo la cédula que vas a renovar, cualquiera sea su vigencia y estado. Si la perdiste o te la robaron, la constancia de la seccional policial en su lugar. Tenés que ir vos, en persona, el día y la hora de la audiencia.',
  },
  {
    id: 'cedula-costo',
    question: '¿Cuánto sale renovar la cédula?',
    answer: `${idCardPesos(comun.arancel)} el trámite común y ${idCardPesos(urgente.arancel)} el urgente, desde el ${idCardDate(comun.desde)}. Sacarla por primera vez sale ${idCardPesos(primera.arancel)}, y si fue hurto o rapiña la renovación común no se paga.`,
  },
  {
    id: 'cedula-vencida',
    question: '¿Puedo renovar la cédula vencida?',
    answer:
      'Sí, con el mismo trámite y el mismo precio: la ficha acepta la cédula «cualquiera sea su vigencia». La ley pide renovarla dentro de los 30 días anteriores a que venza, pero ninguna ficha publica un recargo por hacerlo tarde.',
  },
  {
    id: 'cedula-vigencia',
    question: '¿Cuántos años dura la cédula?',
    answer:
      'Depende de la edad: la que se saca antes de los 5 años dura 5; hasta los 18 se renueva cada 6 años; de los 18 a los 68, cada 10; y desde los 68 es permanente. Lo fijan el artículo 14 de la Ley 14.762 y el 17 del Decreto 501/978.',
  },
  {
    id: 'cedula-demora',
    question: '¿Cuánto demora la cédula?',
    answer: `La ficha de primera vez publica el plazo. ${PICKUP_SENTENCE} La de renovación no publica plazo, ni para el trámite común ni para el urgente.`,
  },
  {
    id: 'cedula-exterior',
    question: '¿Puedo renovar la cédula desde el exterior?',
    answer:
      'Sí, en un consulado uruguayo, pero sólo la renovación: la primera cédula se saca únicamente en Uruguay. Cada consulado publica su costo y su plazo, y la cédula se imprime en Montevideo y llega por valija diplomática.',
  },
  {
    id: 'cedula-menor',
    question: '¿Un menor puede ir solo a sacar la cédula?',
    answer:
      'Con menos de 14 años, no: va acompañado por una persona mayor de edad con documento de identidad vigente. Y tiene que ir él, porque la cédula la tramita sólo el titular.',
  },
]

// ---------------------------------------------------------------------------
// Enlaces y fuentes
// ---------------------------------------------------------------------------

/** Lo que el reembolso tiene de regla, para la sección de costos. */
export const REFUND_NOTE = {
  text: ID_CARD_DEADLINES.find(d => d.key === 'devolucion')!.plazo,
  url: REFUND_URL,
} as const

export const ID_CARD_RENEWAL_RELATED: readonly PageLink[] = [
  { to: ID_CARD_PATH, label: 'Cuánto sale la cédula, y cuándo es gratis' },
  { to: '/cuanto-sale-el-pasaporte-uruguayo', label: 'Cuánto sale el pasaporte' },
  { to: '/cuanto-sale-la-partida-de-nacimiento-uruguay', label: 'La partida de nacimiento' },
  { to: '/guias/credencial-civica-uruguay', label: 'La credencial cívica' },
  { to: '/apostillar-un-documento-uruguay', label: 'Apostillar un documento' },
  { to: '/a-quien-le-reclamo-uruguay', label: 'A quién le reclamo' },
]

export const ID_CARD_RENEWAL_SOURCES: readonly IdCardSource[] = [
  {
    label:
      'gub.uy — Documento Nacional de Identidad, renovación (personas ciudadanas naturales uruguayas): requisitos, vías para agendar, oficinas que no venden audiencias, costos y exoneración por hurto o rapiña',
    url: RENEWAL_FICHA_URL,
  },
  {
    label:
      'gub.uy — Documento Nacional de Identidad, primera vez (personas ciudadanas naturales uruguayas): partida de nacimiento, obligación desde los 45 días y plazos de retiro',
    url: FIRST_TIME_FICHA_URL,
  },
  {
    label:
      'gub.uy — Renovación para personas nacidas en el exterior con residencia en trámite, legal definitiva o definitiva Mercosur',
    url: RESIDENT_RENEWAL_URL,
  },
  {
    label:
      'gub.uy — Primera vez para personas nacidas en el exterior con residencia en trámite, legal definitiva o definitiva Mercosur, y el documento provisorio',
    url: RESIDENT_FIRST_TIME_URL,
  },
  {
    label:
      'Ministerio del Interior — Oficinas de la Dirección Nacional de Identificación Civil: direcciones, teléfonos y horarios de todo el país',
    url: OFFICES_URL,
  },
  {
    label:
      'Ministerio del Interior — Dirección Nacional de Identificación Civil: canales de consulta',
    url: DNIC_HOME_URL,
  },
  {
    label:
      'IMPO — Decreto-Ley 14.762, arts. 14 y 15: vigencia por edad (redacción de las leyes 19.996 y 20.212) y plazo para renovar',
    url: LAW_14762_URL,
  },
  {
    label:
      'IMPO — Decreto 501/978, art. 17 (redacción del Decreto 69/018): la cédula de los menores de cinco años vale cinco años',
    url: DECREE_501_URL,
  },
  {
    label:
      'Ministerio de Relaciones Exteriores — Consulado General en Islas Canarias: renovación de cédula',
    url: CONSULATE_CANARIAS_URL,
  },
  {
    label:
      'Ministerio de Relaciones Exteriores — Consulado General en Córdoba: renovación de cédula',
    url: CONSULATE_CORDOBA_URL,
  },
]

export const ID_CARD_RENEWAL_PAGE: ContentPageMeta = {
  path: ID_CARD_RENEWAL_PATH,
  title: 'Renovar la cédula: agenda, papeles y costo',
  description: `Se agenda por internet, Tuapp, el 0900 1080 o en Abitab. Llevás la cédula aunque esté vencida o rota: ${idCardPesos(comun.arancel)}, urgente ${idCardPesos(urgente.arancel)}. Papeles por caso.`,
  h1: 'Cómo renovar la cédula de identidad en Uruguay',
  crumb: 'Cómo renovar la cédula de identidad',
  eyebrow: 'CÉDULA',
  icon: 'mdi-card-account-details-outline',
  verifiedAt: ID_CARD_VERIFIED_AT,
  card: {
    title: 'Cómo renovar la cédula de identidad',
    subtitle: `Agenda, papeles por caso y costo: ${idCardPesos(comun.arancel)}, urgente ${idCardPesos(urgente.arancel)}`,
    tag: 'CÉDULA',
  },
  keywords: [
    'renovar cedula de identidad',
    'cedula de identidad renovacion',
    'sacar fecha para la cedula',
    'agenda cedula de identidad',
    'requisitos renovar cedula uruguay',
    'cedula vencida uruguay',
    'cuantos años dura la cedula',
    'renovar cedula en el exterior',
  ],
  sources: ID_CARD_RENEWAL_SOURCES,
  sourcesNote:
    'Los aranceles y los requisitos del Estado cambian: confirmá en la ficha de tu caso antes de pagar.',
  faqs: ID_CARD_RENEWAL_FAQ,
  related: ID_CARD_RENEWAL_RELATED,
}
