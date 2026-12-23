// Content of `/incubadoras-de-empresas-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// The lists of incubators that circulate have no date and still name some that closed. This page says
// which ones take projects today, what each asks for and keeps, and which public money does not have
// to be returned. Where an institution does not publish a figure, the page says so: none is guessed.
//
// Left out on purpose: the amounts Gepian charges (its own page gives two, undated), the link to
// Khem's incubation page (it was hacked on the day it was read) and Sinergia as an option.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

/** Day every fact below was read from its source. */
export const STARTUP_INCUBATORS_VERIFIED_AT = '2026-12-23'

export const STARTUP_INCUBATORS_SOURCES: readonly PageSource[] = [
  {
    label: 'Preguntas frecuentes del CIE',
    url: 'https://cie.ort.edu.uy/acerca-del-cie/preguntas-frecuentes',
    publisher: 'Universidad ORT Uruguay',
  },
  {
    label: 'Preguntas frecuentes de Ithaka',
    url: 'https://www.ucu.edu.uy/Institucionales/Preguntas-frecuentes-uc524',
    publisher: 'Universidad Católica del Uruguay, 2023',
  },
  {
    label: 'Initium',
    url: 'https://www.um.edu.uy/initium',
    publisher: 'Universidad de Montevideo',
  },
  {
    label: 'Preincubación de Initium',
    url: 'https://www.uruguayemprendedor.uy/programa-de-apoyo/programa-de-preincubacion-um-initium/',
    publisher: 'Uruguay Emprendedor',
  },
  {
    label: 'Preguntas frecuentes de ThalesLab',
    url: 'https://thaleslab.com/preguntas-frecuentes/',
    publisher: 'ThalesLab',
  },
  {
    label: 'Incubación en Ingenio',
    url: 'https://ingenio.org.uy/incubacion/',
    publisher: 'Ingenio, Latitud',
  },
  {
    label: 'Preguntas frecuentes de Gepian',
    url: 'https://www.gepian.com.uy/preguntas-frecuentes',
    publisher: 'Centro Comercial e Industrial de Salto',
  },
  {
    label: 'Incubación UTEC 2026',
    url: 'https://utec.edu.uy/es/actividad/incubacion-utec-2026/',
    publisher: 'Universidad Tecnológica del Uruguay',
  },
  {
    label: 'Bases de Validación de Ideas de Negocios 2026',
    url: 'https://anii.org.uy/upcms/files/llamados/documentos/bases-validacio-n-de-ideas-de-negocios-2026.pdf',
    publisher: 'ANII y ANDE',
  },
  {
    label: 'Bases de Semilla ANDE 2026',
    url: 'https://ande.org.uy/images/2026/Emprendimientos/Bases_Semilla_ANDE_2026.pdf',
    publisher: 'ANDE',
  },
  {
    label: 'Bases de Apoyo a Emprendimientos Innovadores, junio de 2026',
    url: 'https://anii.org.uy/upcms/files/llamados/documentos/bases-de-apoyo-a-emprendimientos-innovadores-actualizadas-junio-2026-.docx-3-1-.pdf',
    publisher: 'ANII',
  },
]

const NOT_PUBLISHED = 'No lo publica'

export interface Incubator {
  readonly id: string
  readonly name: string
  readonly institution: string
  readonly place: string
  /** Takes projects today. */
  readonly open: boolean
  /** What the team needs to have. */
  readonly entry: string
  readonly cost: string
  /** Its share of the company. */
  readonly equity: string
  readonly window: string
  /** The condition that leaves people out, or what to ask before applying. */
  readonly condition: string
  readonly applyUrl: string
}

/** The ones that take a team with nothing but an idea. */
export const INCUBATORS_FROM_IDEA: readonly Incubator[] = [
  {
    id: 'cie-ort',
    name: 'CIE',
    institution: 'Universidad ORT Uruguay',
    place: 'Montevideo',
    open: true,
    entry: 'Una idea',
    cost: 'Gratis',
    equity: 'Nada',
    window: 'Todo el año',
    condition:
      'Alguien del equipo tiene que ser estudiante, graduado, investigador o profesor de la ORT.',
    applyUrl: 'https://cie.ort.edu.uy/presenta-tu-idea',
  },
  {
    id: 'ithaka',
    name: 'Ithaka',
    institution: 'Universidad Católica del Uruguay',
    place: 'Montevideo',
    open: true,
    entry: 'Una idea',
    cost: 'Gratis',
    equity: NOT_PUBLISHED,
    window: 'Todo el año',
    condition:
      'Las actividades son para cualquiera. Las mentorías, según sus preguntas frecuentes de 2023, son para la comunidad de la UCU: consultá si no sos de ahí.',
    applyUrl: 'https://www.ucu.edu.uy/Institucionales/contanos-tu-idea-uc514',
  },
  {
    id: 'initium',
    name: 'Initium',
    institution: 'Universidad de Montevideo',
    place: 'Montevideo',
    open: true,
    entry: 'Una idea',
    cost: 'Gratis',
    equity: NOT_PUBLISHED,
    window: 'Formulario abierto',
    condition:
      'Uruguay Emprendedor dice que alguien del equipo tiene que ser alumno o graduado de la UM o del IEEM. La página de la universidad no lo menciona: consultalo antes.',
    applyUrl: 'https://www.um.edu.uy/form/contacto-initium',
  },
  {
    id: 'thaleslab',
    name: 'ThalesLab',
    institution: 'Privada, en el parque del LATU',
    place: 'Montevideo',
    open: true,
    entry: 'Una idea de tecnología',
    cost: NOT_PUBLISHED,
    equity: 'Una parte chica',
    window: 'Todo el año',
    condition:
      'No pide vínculo con una universidad. Se queda con una «baja participación» de tu empresa y no publica cuánto: preguntalo en la primera reunión.',
    applyUrl: 'https://thaleslab.com/postulate/',
  },
]

/** The ones that ask for something built or validated. */
export const INCUBATORS_WITH_PRODUCT: readonly Incubator[] = [
  {
    id: 'ingenio',
    name: 'Ingenio',
    institution: 'Latitud, del LATU',
    place: 'Montevideo',
    open: true,
    entry: 'Un producto mínimo que funcione',
    cost: NOT_PUBLISHED,
    equity: NOT_PUBLISHED,
    window: 'Formulario abierto',
    condition:
      'Busca proyectos muy innovadores, y decide un comité. El programa dura 12 meses y tiene laboratorio de electrónica para prototipar.',
    applyUrl: 'https://ingenio.org.uy/incubacion/',
  },
  {
    id: 'gepian',
    name: 'Gepian',
    institution: 'Centro Comercial e Industrial de Salto',
    place: 'Salto, Artigas y Rivera',
    open: true,
    entry: 'Una idea ya validada',
    cost: 'Cuota mensual',
    equity: NOT_PUBLISHED,
    window: 'Evalúa en mayo y octubre',
    condition:
      'Alguien del equipo tiene que dedicarse a tiempo completo. El programa dura 12 meses. Pedí el valor actual de la cuota: su página da dos distintos.',
    applyUrl: 'https://www.gepian.com.uy/',
  },
  {
    id: 'utec',
    name: 'Incubadora UTEC',
    institution: 'Universidad Tecnológica del Uruguay',
    place: 'Virtual y sedes del interior',
    open: false,
    entry: 'Una idea ya validada',
    cost: 'Gratis',
    equity: NOT_PUBLISHED,
    window: 'Cerró el 20/12/2026',
    condition:
      'Reciben a cualquiera, sin ser de UTEC, de seis meses a tres años. La convocatoria de 2027 todavía no tiene fecha. Los insumos y prototipos los paga el equipo.',
    applyUrl: 'https://utec.edu.uy/es/actividad/incubacion-utec-2026/',
  },
]

export const OPEN_INCUBATORS = [...INCUBATORS_FROM_IDEA, ...INCUBATORS_WITH_PRODUCT].filter(
  incubator => incubator.open
)

export interface StartupFund {
  readonly name: string
  readonly stage: string
  readonly amount: string
  readonly share: string
  readonly sponsor: string
  readonly state: string
  readonly url: string
}

/** The public money that is not returned, in the order a team goes through it. */
export const STARTUP_FUNDS: readonly StartupFund[] = [
  {
    name: 'Validación de Ideas (VIN)',
    stage: 'Averiguar si alguien lo quiere, en hasta 6 meses',
    amount: '$ 200.000',
    share: NOT_PUBLISHED,
    sponsor: 'Obligatorio',
    state: 'Los tres cierres de 2026 ya pasaron; los de 2027 no tienen fecha',
    url: 'https://ande.org.uy/convocatorias/item/validacion-de-ideas-de-negocios-vin2026.html',
  },
  {
    name: 'Semilla ANDE',
    stage: 'Salir a vender una idea ya validada, en 12 meses',
    amount: '$ 1.000.000',
    share: 'Al menos el 20 % del costo',
    sponsor: 'Obligatorio',
    state: 'Los dos cierres de 2026 ya pasaron; los de 2027 no tienen fecha',
    url: 'https://ande.org.uy/convocatorias/item/semilla-ande-2026.html',
  },
  {
    name: 'Emprendimientos Innovadores',
    stage: 'Crecer con algo innovador y potencial global, en hasta 24 meses',
    amount: '$ 3.000.000',
    share: 'Al menos el 20 % (10 % si lo lidera una mujer o es sobre cambio climático)',
    sponsor: 'Opcional',
    state: 'Abierto mientras haya fondos',
    url: 'https://anii.org.uy/apoyos/emprendimientos/49/apoyo-a-emprendimientos-innovadores/',
  },
]

export const INCUBATION_STEPS = [
  {
    title: 'Elegí por etapa, no por nombre',
    text: 'Con una idea sola, las de las universidades o ThalesLab. Con algo que ya funciona, Ingenio, Gepian o UTEC. Fijate primero si piden que alguien del equipo sea de la universidad.',
  },
  {
    title: 'Completá el formulario web',
    text: 'Preguntan qué problema resolvés, qué tenés hecho, quiénes son, cuántas horas le dedican por semana y si ya hablaste con posibles clientes. Lo último es lo que más pesa y lo más barato de conseguir.',
  },
  {
    title: 'Andá a la entrevista',
    text: 'El CIE e Ithaka te citan a una reunión. Gepian hace una preselección, una entrevista y una presentación ante su comité.',
  },
  {
    title: 'Leé el contrato antes de firmar',
    text: 'Ahí está si cobran, si se quedan con una parte de la empresa y a qué te comprometés. Ingenio y UTEC lo firman al entrar.',
  },
  {
    title: 'Validá con plata pública',
    text: 'Para VIN hacés un curso gratuito y una institución patrocinadora presenta tu proyecto. Tu incubadora puede ser esa institución.',
  },
  {
    title: 'Pedí el capital semilla',
    text: 'Semilla ANDE o Emprendimientos Innovadores de ANII: uno de los dos, porque son incompatibles. Haber terminado un VIN no te impide pedir Semilla.',
  },
  {
    title: 'Constituí la empresa cuando te la pidan',
    text: 'Para postular a Semilla no hace falta; para firmar, sí. Una SAS la puede abrir una sola persona.',
  },
] as const

/** What to ask before signing, with the case that shows why. */
export const INCUBATION_QUESTIONS = [
  {
    title: '¿Se quedan con una parte de la empresa?',
    text: 'El CIE dice que no. ThalesLab dice que sí y no publica cuánto. Las demás no lo aclaran en su sitio.',
  },
  {
    title: '¿Cobran, ahora o más adelante?',
    text: 'Gepian cobra una cuota por mes. UTEC cubre el programa, pero sus bases prevén acordar una «modalidad de retribución» en el contrato.',
  },
  {
    title: '¿De quién es lo que construyas?',
    text: 'En UTEC la propiedad intelectual queda en el emprendimiento. Que lo diga por escrito la que elijas.',
  },
  {
    title: '¿Me van a patrocinar ante ANDE y ANII?',
    text: 'Es lo que más vale de una incubadora: sin una institución patrocinadora no podés pedir ni VIN ni Semilla.',
  },
] as const

export const STARTUP_INCUBATORS_FAQS: readonly FaqItem[] = [
  {
    id: 'cuanto-cuesta',
    question: '¿Cuánto cuesta entrar a una incubadora?',
    answer:
      'En las de la ORT, la UCU, la UM y UTEC, nada. Gepian, en Salto, cobra una cuota mensual. Ingenio y ThalesLab no publican si cobran: hay que preguntarlo.',
  },
  {
    id: 'dan-plata',
    question: '¿La incubadora te da plata?',
    answer:
      'No es lo habitual: da mentores, contactos, talleres y un lugar para trabajar. El CIE aclara que no invierte ni aporta capital semilla. La plata sale de los fondos de ANDE y ANII, y para los dos primeros necesitás que una institución patrocinadora presente tu proyecto.',
  },
  {
    id: 'empresa-constituida',
    question: '¿Tengo que tener la empresa abierta?',
    answer:
      'Para postular al CIE, a ThalesLab o a UTEC, no. Tampoco para postular a Semilla ANDE, aunque sí para firmar el contrato si te eligen. Si tu proyecto prospera, una SAS la puede abrir una sola persona.',
  },
  {
    id: 'sin-universidad',
    question: 'No estudio en ninguna universidad, ¿a dónde puedo ir?',
    answer:
      'ThalesLab y UTEC no piden vínculo, y Gepian recibe a personas de Salto y la región. Ithaka abre sus actividades a todo público. El CIE pide que al menos una persona del equipo sea de la ORT: puede ser un socio.',
  },
  {
    id: 'interior',
    question: '¿Hay incubadoras en el interior?',
    answer:
      'Gepian, en Salto, cubre también Artigas y Rivera. UTEC trabaja en forma virtual y en sus sedes del interior, con la próxima convocatoria todavía sin fecha.',
  },
  {
    id: 'incubadora-aceleradora',
    question: '¿Qué diferencia hay entre una incubadora y una aceleradora?',
    answer:
      'La incubadora acompaña a un equipo que arranca, durante meses, para que la idea se vuelva una empresa. La aceleradora toma empresas que ya venden y las empuja a crecer en poco tiempo, por lo general a cambio de una parte.',
  },
]

export const STARTUP_INCUBATORS_PAGE: ContentPageMeta = {
  path: '/incubadoras-de-empresas-uruguay',
  title: 'Incubadoras de empresas: cómo entrar',
  description:
    'Seis incubadoras reciben proyectos hoy en Uruguay: qué piden, si cobran o se quedan con una parte, y los fondos de hasta $ 3.000.000 que no se devuelven.',
  h1: 'Incubadoras de empresas en Uruguay: qué dan, cuánto cuestan y cómo entrar',
  eyebrow: 'EMPRENDER',
  icon: 'mdi-sprout-outline',
  verifiedAt: STARTUP_INCUBATORS_VERIFIED_AT,
  sources: STARTUP_INCUBATORS_SOURCES,
  sourcesNote:
    'Las páginas de ThalesLab, Gepian y Uruguay Emprendedor no tienen fecha: confirmá las condiciones antes de postular.',
  faqs: STARTUP_INCUBATORS_FAQS,
  related: [
    {
      to: '/ideas-de-negocio-para-retomar-uruguay',
      label: 'Ideas de negocio para retomar',
      note: 'Proyectos uruguayos que se detuvieron, con puntaje y su primera prueba.',
    },
    {
      to: '/que-empresa-abrir-uruguay',
      label: 'Qué empresa abrir',
      note: 'Monotributo, unipersonal, SRL o SAS, según cuánto vas a facturar.',
    },
    {
      to: '/registrar-una-marca-uruguay',
      label: 'Registrar una marca',
      note: 'Cuánto sale por clase y qué se paga cuando tiene logo.',
    },
    {
      to: '/cuanto-cuesta-un-empleado-uruguay',
      label: 'Cuánto cuesta un empleado',
      note: 'Los aportes que se suman al sueldo cuando contratás.',
    },
  ],
}
