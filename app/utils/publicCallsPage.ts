// Content of `/llamados-publicos-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// Uruguay Concursa lists every call of the State, but two thirds of what is open are university teaching
// posts and each card shows the title and nothing about what it asks. Whoever did not finish school has to
// open them one by one. This page answers «¿a cuál me puedo anotar yo?».

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

/** Day the portal's rules (its help page) were read. The calls carry their own date. */
export const PUBLIC_CALLS_VERIFIED_AT = '2026-12-23'

export const PUBLIC_CALLS_SOURCES: readonly PageSource[] = [
  {
    label: 'Uruguay Concursa: llamados abiertos',
    url: 'https://www.uruguayconcursa.gub.uy/',
    publisher: 'Oficina Nacional del Servicio Civil',
  },
  {
    label: 'Uruguay Concursa: preguntas frecuentes',
    url: 'https://www.uruguayconcursa.gub.uy/preguntas',
    publisher: 'Oficina Nacional del Servicio Civil',
  },
]

/** What the portal's own help says, in the order someone does it for the first time. */
export const PUBLIC_CALLS_STEPS = [
  {
    title: 'Sacá tu Usuario gub.uy',
    text: 'Es gratis. En el portal tocá «Iniciar sesión» y «Crear mi identificación digital», y elegí el nivel de seguridad Básico. Te piden un documento vigente y un correo tuyo.',
  },
  {
    title: 'Completá «Mi perfil» y prendé los avisos',
    text: 'Poné un correo y un teléfono que mires: por ahí te citan. En «Avisos por Correo Electrónico» marcá que querés enterarte de los llamados nuevos.',
  },
  {
    title: 'Leé las bases antes de anotarte',
    text: 'Están en la ficha, en «Documentos», con el nombre «Bases y Perfil». Ahí figura si hay prueba, sorteo o entrevista, y qué papeles tenés que mostrar.',
  },
  {
    title: 'Postulate y esperá el número',
    text: 'La postulación vale cuando el sistema te da un número y te llega el certificado al correo. Si te equivocaste, volvé a postularte antes del cierre: cuenta la última.',
  },
] as const

export const PUBLIC_CALLS_FAQS: readonly FaqItem[] = [
  {
    id: 'sin-bachillerato',
    question: '¿Puedo entrar a trabajar en el Estado sin bachillerato?',
    answer:
      'Sí, a algunos puestos. Peones, choferes, auxiliares de servicio y operarios suelen pedir primaria o ciclo básico, y varios piden además una libreta de conducir. Son pocos y no siempre hay uno abierto: por eso la lista arranca por los que piden menos estudios.',
  },
  {
    id: 'cuanto-demora',
    question: '¿Cuánto demora un llamado público?',
    answer:
      'Puede llevar varios meses. El propio portal recomienda no dejar el trabajo que tenés ni rechazar otras ofertas hasta que la contratación esté firme. Si necesitás plata este mes, anotate igual y buscá por otro lado al mismo tiempo.',
  },
  {
    id: 'lista-de-prelacion',
    question: '¿Qué es una lista de prelación?',
    answer:
      'Es el orden en que quedaron los que pasaron el concurso. El organismo va llamando de esa lista cuando necesita gente. En los llamados que gestiona Uruguay Concursa vale 18 meses, así que te pueden llamar bastante después.',
  },
  {
    id: 'edad',
    question: '¿Hay un límite de edad para concursar?',
    answer:
      'En general no. Tenés que tener 18 años cumplidos cuando cierra la inscripción y no haber llegado a los 70. Algunos llamados ponen otro límite en sus bases, como las pasantías para jóvenes.',
  },
  {
    id: 'docentes',
    question: '¿Por qué no aparecen los llamados docentes?',
    answer:
      'Son la mayoría de los abiertos, casi todos cargos universitarios, y tapaban al resto. Los contamos arriba y podés verlos en Uruguay Concursa eligiendo el tipo de tarea «Docentes».',
  },
  {
    id: 'quien-lee',
    question: '¿Cómo saben qué pide cada llamado?',
    answer:
      'Una inteligencia artificial lee el texto que publica el portal y anota cada requisito con la frase exacta que lo dice. Si esa frase no está en el texto, el dato no se muestra. Igual se puede equivocar: antes de anotarte, leé las bases.',
  },
]

export const PUBLIC_CALLS_PAGE: ContentPageMeta = {
  path: '/llamados-publicos-uruguay',
  title: 'Llamados públicos abiertos en Uruguay',
  description:
    'Los llamados del Estado abiertos hoy, ordenados por lo que piden: primaria, ciclo básico, bachillerato o título. Con fecha de cierre y cómo anotarte.',
  h1: 'Llamados públicos abiertos: a cuáles te podés anotar',
  eyebrow: 'TRABAJO',
  icon: 'mdi-bullhorn-outline',
  lead: 'Todos los días leemos Uruguay Concursa y anotamos qué pide cada llamado. Arriba van los que piden menos estudios.',
  verifiedAt: PUBLIC_CALLS_VERIFIED_AT,
  sources: PUBLIC_CALLS_SOURCES,
  sourcesNote: 'La lista de llamados se actualiza dos veces por día y lleva su propia fecha.',
  faqs: PUBLIC_CALLS_FAQS,
  related: [
    { to: '/conseguir-trabajo-uruguay', label: 'Conseguir trabajo: por dónde empezar' },
    { to: '/hacer-curriculum-uruguay', label: 'Hacer el currículum' },
    { to: '/programas-de-empleo-uruguay', label: 'Programas de empleo y cursos gratis' },
    { to: '/donde-dejar-el-curriculum-uruguay', label: 'Dónde dejar el currículum' },
  ],
}
