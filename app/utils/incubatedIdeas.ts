// Content of `/ideas-de-negocio-para-retomar-uruguay`. PURE module: no Vue or Nuxt, relative imports
// only.
//
// Uruguayan incubators and agencies publish which projects stopped, and nobody had read those lists
// to ask which ideas make sense today, when a person with an advanced AI can build what used to need
// a team. The ideas and their notes come from the API (`utils/ideaEvaluation.ts`); this is the text
// around them. How it works: docs/app/INCUBADORAS.md.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

/** Day the sources and the norm below were read. The ideas carry their own date. */
export const INCUBATED_IDEAS_VERIFIED_AT = '2026-12-23'

export const INCUBATED_IDEAS_SOURCES: readonly PageSource[] = [
  {
    label: 'Emprendimientos suspendidos',
    url: 'https://cie.ort.edu.uy/emprendimientos-suspendidos',
    publisher: 'Centro de Innovación y Emprendimientos, Universidad ORT Uruguay',
  },
  {
    label: 'Buscador de proyectos apoyados',
    url: 'https://anii.org.uy/proyectos/',
    publisher: 'Agencia Nacional de Investigación e Innovación',
  },
  {
    label: 'Ley 9.739, artículo 5: qué protege el derecho de autor',
    url: 'https://www.impo.com.uy/bases/leyes/9739-1937/5',
    publisher: 'IMPO',
  },
]

export const INCUBATED_IDEAS_FAQS: readonly FaqItem[] = [
  {
    id: 'puedo-usarla',
    question: '¿Puedo usar una de estas ideas?',
    answer:
      'La idea sí. El artículo 5 de la Ley 9.739 dice que el derecho de autor protege las expresiones y no las ideas. Lo que no podés tomar es lo que sus autores hicieron con ella: el nombre si está registrado como marca, el logo, los textos, el código o una patente. Y conviene escribirles antes: algunos proyectos siguen por su cuenta y sus autores pueden querer sumarse.',
  },
  {
    id: 'por-que-se-detuvieron',
    question: '¿Por qué se detuvieron estos proyectos?',
    answer:
      'Las fuentes publican el estado y casi nunca el motivo.\n' +
      'En la página de cada proyecto está lo que encontramos, con la frase y el enlace de quien lo dice; si nadie contó por qué paró, la página lo dice y no supone nada.\n' +
      'Un proyecto se detiene por muchas razones que no hablan de la idea:\n' +
      '- El equipo consiguió otro trabajo.\n' +
      '- Faltó plata o tiempo.\n' +
      '- Llegó antes de que hubiera clientes.\n' +
      'En los de ANII, además, lo que terminó es el apoyo de la agencia: el proyecto puede haber seguido sin él.',
  },
  {
    id: 'quien-puntua',
    question: '¿Quién puso los puntajes?',
    answer:
      'Una IA (Claude Opus 5.6) leyó la ficha pública de cada proyecto y le puso cinco notas de 0 a 3, siempre con los mismos criterios. El puntaje sale de sumar esas notas con pesos fijos, que están publicados en esta página. Los textos de la primera tanda se leyeron uno por uno antes de publicarlos. No es un estudio de mercado: sirve para decidir por dónde empezar a mirar.',
  },
  {
    id: 'puntaje-alto',
    question: '¿Un puntaje alto quiere decir que va a funcionar?',
    answer:
      'No. Quiere decir que hoy cuesta poco averiguarlo. Ninguna de estas ideas tiene un cliente asegurado, y por eso cada una trae una prueba para hacer antes de construir, con una señal que se puede contar.',
  },
  {
    id: 'otras-incubadoras',
    question: '¿Por qué sólo hay proyectos del CIE y de ANII?',
    answer:
      'Porque son los que publican cuáles se detuvieron. Se revisaron también los sitios de Ingenio, Ithaka, Khem, Gepian, Da Vinci, UTEC, Sinergia y el IEEM, y ninguno tiene una lista así. De ANII se tomaron los apoyos a emprendimientos de acá a los que el propio equipo renunció y que explican su idea; los que canceló la agencia quedaron afuera.',
  },
  {
    id: 'es-mi-proyecto',
    question: 'Uno de estos proyectos es mío, ¿cómo lo corrijo o lo saco?',
    answer:
      'Escribinos desde la página de contacto con el nombre del proyecto y qué querés cambiar. Si sigue activo, lo decimos; si preferís que no esté, lo sacamos.',
  },
]

export const INCUBATED_IDEAS_PAGE: ContentPageMeta = {
  path: '/ideas-de-negocio-para-retomar-uruguay',
  title: 'Ideas de negocio para retomar en Uruguay',
  description:
    'Más de 100 proyectos uruguayos que se detuvieron, evaluados uno por uno: cuáles puede probar hoy una persona con IA y cómo saber si alguien pagaría.',
  h1: 'Ideas de negocio uruguayas que se detuvieron y hoy se pueden retomar con IA',
  eyebrow: 'EMPRENDER',
  icon: 'mdi-lightbulb-on-outline',
  type: 'website',
  verifiedAt: INCUBATED_IDEAS_VERIFIED_AT,
  sources: INCUBATED_IDEAS_SOURCES,
  sourcesNote:
    'Las dos listas se vuelven a leer todas las semanas; se evalúa de nuevo lo que aparece o cambia.',
  faqs: INCUBATED_IDEAS_FAQS,
  related: [
    {
      to: '/incubadoras-de-empresas-uruguay',
      label: 'Incubadoras de empresas',
      note: 'Quién recibe proyectos hoy, qué cobra y qué fondos no se devuelven.',
    },
    {
      to: '/que-empresa-abrir-uruguay',
      label: 'Qué empresa abrir',
      note: 'Monotributo, unipersonal, SRL o SAS, según cuánto vas a facturar.',
    },
    {
      to: '/registrar-una-marca-uruguay',
      label: 'Registrar una marca',
      note: 'Cómo ver si el nombre ya tiene dueño y cuánto sale registrarlo.',
    },
    {
      to: '/apps-hechas-en-uruguay',
      label: 'Apps hechas en Uruguay',
      note: 'Lo que ya construyeron otros acá, revisado en la web de cada proyecto.',
    },
  ],
}

/** Before taking up an idea someone else already worked on. */
export const RESUME_STEPS = [
  {
    title: 'Escribiles a quienes la empezaron',
    text: 'La ficha oficial dice quiénes son. Una charla te ahorra meses: qué probaron, quién les dijo que no y si alguno quiere volver.',
  },
  {
    title: 'Fijate si el nombre está libre',
    text: 'La idea se puede usar; la marca registrada, el logo, los textos y el código no. Poné un nombre tuyo desde el primer día.',
  },
  {
    title: 'Hacé la prueba antes de construir',
    text: 'Cada idea trae la suya: a quién hablarle y qué número esperar. Si no se da, ahorraste el resto del trabajo.',
  },
  {
    title: 'Armá la versión más chica con ayuda de la IA',
    text: 'Para un solo tipo de cliente y con lo difícil hecho a mano. El botón «Copiar para mi IA» de cada idea te da la consigna para empezar.',
  },
] as const
