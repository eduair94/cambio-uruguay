// Content of `/conseguir-trabajo-uruguay`, the front page of the job pages. The tool that orders the steps
// is `jobPlan.ts`. PURE module: no Vue or Nuxt, relative imports only.
//
// It was born from a post in r/uruguay (December 2026): someone about to lose their home who had handed
// out 88 CVs in person and got one answer. The tone follows what people in that place thank for: names,
// links and what to do today. No statistics as an answer, no «reinventate», no «seguro que sale».

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { SendAction } from './messageChannels'
import type { PageSource } from './pageSeo'

export const JOB_SEARCH_VERIFIED_AT = '2026-12-23'

// ── The messages ────────────────────────────────────────────────────────────────────────────────

export const JOB_MESSAGE_ACTIONS: SendAction[] = [
  { channel: 'whatsapp', label: 'WhatsApp', icon: 'mdi-whatsapp', color: 'success' },
  { channel: 'telegram', label: 'Telegram', icon: 'mdi-send', color: 'info' },
  { channel: 'email', label: 'Correo', icon: 'mdi-email-outline', subject: 'Busco trabajo' },
]

export const MESSAGE_KINDS = [
  { id: 'conocidos', label: 'A un conocido' },
  { id: 'vecinos', label: 'A un vecino' },
  { id: 'empresa', label: 'A una empresa' },
  { id: 'insistir', label: 'Para insistir' },
] as const
export type MessageKind = (typeof MESSAGE_KINDS)[number]['id']

export interface MessageFields {
  /** «limpieza», «caja o reposición». */
  job: string
  place: string
  hours: string
}

/** The text to send. A blank stays as an instruction in brackets, never as a hole in the sentence. */
export function jobMessage(kind: MessageKind, fields: MessageFields): string {
  const job = fields.job.trim() || '[puesto]'
  const place = fields.place.trim() || '[barrio]'
  const hours = fields.hours.trim() || '[días y horarios]'
  const messages: Record<MessageKind, string> = {
    conocidos: `Hola, ¿cómo andás? Estoy buscando trabajo de ${job}, por ${place} o cerca. Puedo ${hours} y empezar ya. ¿Sabés de algún lugar donde estén tomando gente, o de alguien a quien le pueda escribir? Con un nombre ya me das una mano enorme. ¡Gracias!`,
    vecinos: `Hola, soy de ${place}. Esta semana estoy haciendo trabajos de ${job}. Puedo ${hours}. Decime qué necesitás y te paso el precio antes de empezar. Si no precisás nada, ¿se lo pasás a alguien que sí?`,
    empresa: `Buen día. Vivo en ${place} y me interesa trabajar con ustedes en ${job}. Tengo disponibilidad ${hours} y puedo empezar ya. Les dejo mi currículum. ¿A quién se lo puedo enviar si no es por acá? Muchas gracias.`,
    insistir: `Buen día. Hace unos días les mandé mi currículum para ${job}. Me sigue interesando y mantengo la disponibilidad: ${hours}. ¿Pudieron verlo? Quedo a las órdenes, gracias.`,
  }
  return messages[kind]
}

// ── Is this offer real? ─────────────────────────────────────────────────────────────────────────

export interface OfferSign {
  readonly id: string
  readonly label: string
  readonly why: string
  /** On its own it is enough to walk away. */
  readonly stop: boolean
}

export const OFFER_SIGNS: readonly OfferSign[] = [
  {
    id: 'plata',
    label: 'Me piden plata: un curso, el uniforme, un trámite, un producto',
    why: 'En un trabajo te pagan a vos. Si hay que poner plata para entrar, el negocio es ése.',
    stop: true,
  },
  {
    id: 'cedula',
    label: 'Me piden foto de la cédula, una selfie o un código antes de la entrevista',
    why: 'Con eso sacan préstamos a tu nombre. Los datos se dan al firmar, en persona.',
    stop: true,
  },
  {
    id: 'tareas',
    label: 'Es dar «me gusta», ver videos o recargar saldo para cobrar más',
    why: 'Te pagan las primeras veces para que después deposites vos.',
    stop: true,
  },
  {
    id: 'extranjero',
    label: 'Me escribieron desde un número de otro país',
    why: 'Una empresa que contrata acá llama desde acá. En Uruguay los celulares empiezan con +598 9.',
    stop: false,
  },
  {
    id: 'empresa',
    label: 'No me dicen el nombre de la empresa',
    why: 'Preguntalo. Una consultora puede no decirlo en el aviso, pero sí cuando te citan.',
    stop: false,
  },
  {
    id: 'web',
    label: 'Usan el nombre de una empresa conocida y el aviso no está en su web',
    why: 'Entrá a la página oficial escribiéndola vos, sin tocar el enlace que te mandaron.',
    stop: false,
  },
  {
    id: 'entrevista',
    label: 'Me tomaron sin entrevista',
    why: 'Nadie contrata a alguien que no vio, salvo que busque tus datos.',
    stop: false,
  },
  {
    id: 'sueldo',
    label: 'Pagan mucho por muy poco, o no dicen cuánto',
    why: 'Pedí que te escriban el sueldo, el horario y si es en planilla.',
    stop: false,
  },
]

export interface OfferVerdict {
  tone: 'success' | 'warning' | 'error'
  title: string
  text: string
}

export function offerVerdict(marked: readonly string[]): OfferVerdict {
  const signs = OFFER_SIGNS.filter(sign => marked.includes(sign.id))
  if (signs.some(sign => sign.stop)) {
    return {
      tone: 'error',
      title: 'Cortá acá',
      text: 'Lo que marcaste es de una estafa. No mandes nada más, bloqueá el contacto y guardá las capturas.',
    }
  }
  if (signs.length >= 2) {
    return {
      tone: 'error',
      title: 'Muy mala pinta',
      text: 'Una sola de esas cosas se explica; varias juntas, casi nunca. No des datos hasta hablar con alguien por el teléfono oficial de la empresa.',
    }
  }
  if (signs.length === 1) {
    return {
      tone: 'warning',
      title: 'Preguntá antes de ir',
      text: 'Puede tener explicación. Pedí por escrito el nombre de la empresa, la dirección, el sueldo y el horario.',
    }
  }
  return {
    tone: 'success',
    title: 'Hasta ahora, nada raro',
    text: 'Si algo de la lista aparece después, volvé a mirarla. A la primera entrevista andá a una dirección que puedas ver en un mapa y avisale a alguien.',
  }
}

// ── The interview ───────────────────────────────────────────────────────────────────────────────

export const INTERVIEW_ANSWERS = [
  {
    id: 'hueco',
    question: '¿Por qué estuviste tanto sin trabajar?',
    answer:
      'La verdad, corta, y volver al presente: «Cuidé a mi madre. Ya lo resolvimos y puedo trabajar todos los días».',
  },
  {
    id: 'despido',
    question: '¿Por qué te fuiste del último?',
    answer:
      'Un hecho, sin hablar mal de nadie: «Terminó la zafra», «achicaron el local». Si te despidieron, no digas que renunciaste.',
  },
  {
    id: 'experiencia',
    question: 'No tenés experiencia, ¿por qué te tomaría?',
    answer:
      'Algo que hiciste y se parezca: «En la feria cobraba y atendía a la vez». Y qué horarios podés cubrir.',
  },
  {
    id: 'sueldo',
    question: '¿Cuánto querés ganar?',
    answer:
      'Averiguá antes el mínimo de ese puesto, y contestá: «Lo que corresponda por la categoría. ¿Cuánto están pagando?».',
  },
  {
    id: 'personal',
    question: '¿Tenés hijos? ¿Pareja? ¿Estás en el Clearing?',
    answer:
      'No tenés por qué contestar. Se puede llevar al trabajo: «No tengo problema para cumplir el horario».',
  },
] as const

export const JOB_SEARCH_SOURCES: readonly PageSource[] = [
  {
    label: 'Centros Públicos de Empleo',
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/centros-publicos-empleo',
    publisher: 'Ministerio de Trabajo',
  },
  {
    label: 'Uruguay Concursa',
    url: 'https://www.uruguayconcursa.gub.uy/',
    publisher: 'Oficina Nacional del Servicio Civil',
  },
  {
    label: 'Mercado laboral, noviembre de 2026',
    url: 'https://www5.ine.gub.uy/documents/Demograf%C3%ADayEESS/HTML/ECH/Empleo/2026/Mercado_laboral_IN_SOC_MEL_2026_M_11_v1_0.html',
    publisher: 'INE',
  },
  {
    label: 'Encuesta Nacional de Adolescencia y Juventud 2018',
    url: 'https://www.gub.uy/ministerio-desarrollo-social/sites/ministerio-desarrollo-social/files/documentos/publicaciones/INJU-MIDES_ENAJ%20IV.pdf',
    publisher: 'INJU y MIDES',
  },
]

export const JOB_SEARCH_FAQS: readonly FaqItem[] = [
  {
    id: 'como-consiguieron',
    question: '¿Por dónde consigue trabajo la gente en Uruguay?',
    answer:
      'Lo más repetido fue un conocido: 18 de los 66 relatos que leímos de uruguayos que contaron en foros cómo consiguieron.\n' +
      'Después aparecen:\n' +
      '- LinkedIn: 11, casi todo oficina e informática.\n' +
      '- Los portales: 8.\n' +
      '- Escribirle directo a la empresa: 6.\n' +
      '- Las pasantías del Estado: 6.\n' +
      '- Llevar el currículum en mano: 2.\n' +
      'No es una encuesta, pero coincide con la de Juventud de 2018: casi 7 de cada 10 jóvenes llegaron a su primer trabajo por un amigo, un familiar o un conocido.',
  },
  {
    id: 'cuanto-demora',
    question: '¿Cuánto se demora en conseguir trabajo?',
    answer:
      'No hay un plazo que podamos prometerte. De cada diez personas que buscaban en octubre de 2026, dos tenían trabajo un mes después y seis seguían buscando (INE). O sea que pasar un mes sin nada es lo más común. Lo que sí controlás es cuántos caminos tenés abiertos a la vez.',
  },
  {
    id: 'fiestas',
    question: '¿Qué trabajo sale rápido en las fiestas y el verano?',
    answer:
      'Supermercados, jugueterías, hoteles, gastronomía y reparto toman para la zafra. Los llamados se abren desde octubre, así que en diciembre y enero conviene preguntar por reemplazos. Un contrato de zafra tiene fecha de fin y es en planilla.',
  },
  {
    id: 'cincuenta',
    question: 'Tengo más de 45, ¿dónde toman?',
    answer:
      'Es más difícil, y no es por vos. Limpieza, seguridad, portería, cuidados y transporte valoran más que cumplas el horario que la edad. Si pasaste los 45 y llevás más de seis meses sin trabajo, la empresa que te toma puede pedir un subsidio de parte de tu sueldo: está explicado en los programas de empleo, con la frase para contarlo.',
  },
  {
    id: 'sin-liceo',
    question: 'No terminé el liceo, ¿a qué me puedo presentar?',
    answer:
      'A casi todo lo que está en el directorio de empresas: la mayoría de los formularios no lo exige. En el Estado hay llamados para peones, choferes y auxiliares que piden primaria o ciclo básico. Y desde los 21 se puede sacar el ciclo básico con una sola prueba gratis, Acredita.',
  },
]

export const JOB_SEARCH_PAGE: ContentPageMeta = {
  path: '/conseguir-trabajo-uruguay',
  title: 'Conseguir trabajo en Uruguay: tu plan',
  description:
    'Buscás trabajo y no te contestan: qué hacer hoy, esta semana y este mes según tu caso, con currículum, empresas que toman y llamados públicos.',
  h1: 'Conseguir trabajo en Uruguay cuando nadie contesta',
  eyebrow: 'TRABAJO',
  icon: 'mdi-briefcase-search-outline',
  lead: 'Mandar currículums y que no llegue ni un «no» es lo que le pasa a casi todos. No sos vos. Contanos tu caso y te ordenamos qué hacer primero.',
  verifiedAt: JOB_SEARCH_VERIFIED_AT,
  sources: JOB_SEARCH_SOURCES,
  sourcesNote:
    'Lo que cuenta la gente sale de 43 conversaciones públicas en foros uruguayos, leídas en diciembre de 2026.',
  faqs: JOB_SEARCH_FAQS,
  related: [
    { to: '/donde-dejar-el-curriculum-uruguay', label: 'Dónde dejar el currículum' },
    { to: '/llamados-publicos-uruguay', label: 'Llamados públicos abiertos' },
    { to: '/hacer-curriculum-uruguay', label: 'Hacer el currículum' },
    { to: '/programas-de-empleo-uruguay', label: 'Programas de empleo y cursos gratis' },
    { to: '/ayuda-si-te-quedas-sin-techo-uruguay', label: 'Si te quedás sin techo' },
    { to: '/cuanto-me-tienen-que-pagar-uruguay', label: 'Cuánto me tienen que pagar' },
  ],
}
