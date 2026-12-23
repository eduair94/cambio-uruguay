// Content of `/hacer-curriculum-uruguay`, around the builder. PURE module: no Vue or Nuxt, relative
// imports only. The advice comes from what people who hire and people who got hired wrote in Uruguayan
// forums (December 2026), kept only where several agreed; what nobody could back is not here.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

export const CV_VERIFIED_AT = '2026-12-23'

export const CV_SOURCES: readonly PageSource[] = [
  {
    label: 'CV digital, el del Estado',
    url: 'https://www.gub.uy/tramites/cv-digital',
    publisher: 'gub.uy',
  },
]

/** The situations that make people freeze in front of the sheet, and what to write. */
export const CV_SITUATIONS = [
  {
    id: 'nunca',
    situation: 'Nunca trabajaste en regla',
    write:
      'Poné arriba lo que hiciste igual: changas, cuidados, el negocio de tu tía. Con tareas y fechas, como si fuera un empleo.',
  },
  {
    id: 'hueco',
    situation: 'Hay años sin trabajo',
    write:
      'Decí qué hacías: «2022 a 2025: cuidado de mi madre». Un hueco explicado en una línea no llama la atención.',
  },
  {
    id: 'mucho-estudio',
    situation: 'Tenés más estudio del que piden',
    write:
      'Para un puesto de entrada, bajá la carrera al final o dejá sólo el bachillerato. No es mentir: es poner lo que sirve.',
  },
  {
    id: 'despido',
    situation: 'Te despidieron',
    write:
      'En el currículum no se aclara. Si preguntan, «hubo un recorte» o «terminó el contrato», si fue eso. Mentir se cae con una llamada.',
  },
  {
    id: 'mayor',
    situation: 'Tenés más de 45',
    write:
      'Dejá los últimos diez o quince años y sacá la edad y la fecha de los estudios. Lo viejo, en una línea.',
  },
  {
    id: 'sin-casa',
    situation: 'No tenés dirección fija',
    write: 'No la pongas. Con el departamento, un teléfono y un correo alcanza.',
  },
] as const

export const CV_FAQS: readonly FaqItem[] = [
  {
    id: 'sin-experiencia',
    question: '¿Cómo hago un currículum si nunca trabajé?',
    answer:
      'Contá lo que hiciste aunque no te hayan pagado: cuidar a alguien, ayudar en un comercio, un voluntariado, un proyecto del liceo. Para cada cosa, dos o tres tareas concretas. Después, qué días y horarios podés: en los puestos de entrada pesa tanto como la experiencia.',
  },
  {
    id: 'foto',
    question: '¿Le pongo foto?',
    answer:
      'No hace falta. Algunos avisos de atención al público la piden, y ahí mandala aparte. Este armador no la incluye para que el archivo pese poco y se lea bien en los formularios.',
  },
  {
    id: 'paginas',
    question: '¿Cuántas páginas tiene que tener?',
    answer:
      'Una. Quien lo lee tiene muchos más para mirar, así que lo importante va arriba. Si pasa de una página, sacá lo que no sirva para ese puesto.',
  },
  {
    id: 'uno-por-puesto',
    question: '¿Tengo que hacer uno distinto para cada trabajo?',
    answer:
      'Uno por tipo de puesto. Cambiá el puesto que buscás, poné primero la experiencia más parecida y usá las palabras del aviso. Acá lo hacés en un minuto: cambiás el puesto, bajás el PDF y el archivo ya sale con ese nombre.',
  },
  {
    id: 'inteligencia-artificial',
    question: '¿Puedo pedirle a una inteligencia artificial que me lo escriba?',
    answer:
      'Te puede ayudar a ordenar, pero no dejes que invente ni que lo llene de frases. «Persona proactiva orientada a resultados» no dice nada, y quien contrata lo reconoce. Mejor «cobraba en caja y hacía el cierre».',
  },
  {
    id: 'guardan',
    question: '¿Ustedes guardan mis datos?',
    answer:
      'No. Lo que escribís queda en tu navegador y el PDF se arma ahí mismo. Si usás una computadora prestada, tocá «Borrar mis datos de este navegador» antes de irte.',
  },
]

export const CV_PAGE: ContentPageMeta = {
  path: '/hacer-curriculum-uruguay',
  title: 'Hacer un currículum vitae gratis',
  description:
    'Armá tu currículum gratis y bajalo en PDF, sin crear una cuenta. Te ayuda a poner en palabras changas, cuidados y todo lo que hiciste sin contrato.',
  h1: 'Hacé tu currículum, también si nunca tuviste un empleo',
  eyebrow: 'TRABAJO',
  icon: 'mdi-file-account-outline',
  lead: 'Contestás unas preguntas y bajás un PDF de una página. Es gratis, no pide cuenta y lo que escribís no sale de tu navegador.',
  verifiedAt: CV_VERIFIED_AT,
  sources: CV_SOURCES,
  sourcesNote:
    'Los consejos salen de lo que cuentan en foros uruguayos personas que contratan y personas que consiguieron trabajo.',
  faqs: CV_FAQS,
  related: [
    { to: '/donde-dejar-el-curriculum-uruguay', label: 'Dónde dejar el currículum' },
    { to: '/conseguir-trabajo-uruguay', label: 'Conseguir trabajo: por dónde empezar' },
    { to: '/llamados-publicos-uruguay', label: 'Llamados públicos abiertos' },
    { to: '/programas-de-empleo-uruguay', label: 'Programas de empleo y cursos gratis' },
  ],
}
