// Content of `/contrato-de-alquiler-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// Why it exists: the site explained how to look for a home and what to do after signing, and the
// moment in between was a guide with no source (`/guias/que-revisar-antes-de-firmar-alquiler`, now
// consolidated here). The laws were read one by one on IMPO, and three things came out that a
// generic checklist does not say:
//   1. If the contract does not describe the home, the law presumes it was in good condition (1827),
//      and moving in without asking for repairs presumes you took it as it was (1797).
//   2. Which clauses are null depends on which of three regimes rules the contract. The famous list
//      of art. 76 covers only buildings from before June 1968: art. 102 leaves the rest out.
//   3. Without an exit clause, leaving early means paying the rent that is left (1785).
//
// What each source covers is written beside it: a rule of one regime is never told as if it were
// everyone's. Evictions, guarantees and the deposit have their own pages; here they are one line.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

export const RENTAL_CONTRACT_PATH = '/contrato-de-alquiler-uruguay'

/** Day every rule below was read from its source. */
export const RENTAL_CONTRACT_VERIFIED_AT = '2026-12-23'

const civilCode = (article: number) =>
  `https://www.impo.com.uy/bases/codigo-civil/16603-1994/${article}`
const rentLaw = (article: number) =>
  `https://www.impo.com.uy/bases/decretos-ley/14219-1974/${article}`
const noGuaranteeLaw = (article: number) =>
  `https://www.impo.com.uy/bases/leyes/19889-2020/${article}`
const CGN_TENANT =
  'https://www.gub.uy/ministerio-economia-finanzas/garantia-de-alquileres/derechos-obligaciones-del-inquilino'
const CGN_FAQ = 'https://www.gub.uy/ministerio-economia-finanzas/politicas-y-gestion/inquilinos'
const POLICE =
  'https://www.gub.uy/ministerio-interior/comunicacion/noticias/advertencia-poblacion-prevencion-estafas-alquileres-temporarios'

/** A rule with the article that says it. */
export interface CitedRule {
  readonly cite: string
  readonly url: string
}

// ---------------------------------------------------------------------------
// The list to tick
// ---------------------------------------------------------------------------

export interface ChecklistItem {
  /** Stored in the reader's browser: never change one that is published. */
  readonly id: string
  readonly title: string
  readonly text: string
}

export interface ChecklistGroup {
  readonly id: string
  readonly title: string
  readonly icon: string
  readonly items: readonly ChecklistItem[]
}

export const RENTAL_CHECKLIST: readonly ChecklistGroup[] = [
  {
    id: 'antes',
    title: 'Antes de ir a verla',
    icon: 'mdi-phone-outline',
    items: [
      {
        id: 'total',
        title: 'Cuánto sale por mes, todo junto',
        text: 'Alquiler, gastos comunes, tributos y la comisión mensual de la garantía. Pedí los importes, no un «más o menos».',
      },
      {
        id: 'garantias',
        title: 'Qué garantías aceptan',
        text: 'Preguntalo antes de viajar: si no aceptan la tuya, la visita no sirve.',
      },
      {
        id: 'quien',
        title: 'Con quién estás hablando',
        text: 'El dueño, un familiar o una inmobiliaria. Anotá nombre completo y teléfono.',
      },
    ],
  },
  {
    id: 'visita',
    title: 'En la visita',
    icon: 'mdi-home-search-outline',
    items: [
      {
        id: 'agua',
        title: 'Todas las canillas, abiertas a la vez',
        text: 'Mirá la presión, si sale agua caliente, si la pileta y la ducha desagotan y si la cisterna pierde. Abrí el mueble de abajo: ahí se ve la pérdida.',
      },
      {
        id: 'luz',
        title: 'Cada enchufe, con un cargador',
        text: 'Probá también las llaves de luz y mirá el tablero: tiene que tener llaves térmicas y diferencial, sin cables sueltos.',
      },
      {
        id: 'humedad',
        title: 'Humedad en techos, esquinas y placares',
        text: 'Corré un mueble y abrí los placares contra la pared de afuera. Una sola pared recién pintada y el olor a encierro son para preguntar.',
      },
      {
        id: 'aberturas',
        title: 'Puertas, ventanas, persianas y vidrios',
        text: 'Abrí y cerrá todo. Mirá si las cerraduras traban y si hay vidrios rajados.',
      },
      {
        id: 'artefactos',
        title: 'Calefón, cocina, aire y estufa, encendidos',
        text: 'Que estén no quiere decir que anden. Preguntá cuáles quedan en la casa y quién los arregla.',
      },
      {
        id: 'senal',
        title: 'Señal del celular e internet',
        text: 'Hacé una llamada desde el dormitorio y fijate qué servicio de fibra llega a esa dirección.',
      },
      {
        id: 'medidas',
        title: 'Las medidas de tus muebles grandes',
        text: 'Puerta, escalera o ascensor, y el lugar de la heladera, el lavarropas y la cama.',
      },
      {
        id: 'horarios',
        title: 'La cuadra a otra hora',
        text: 'Volvé de noche o en hora pico: cambian el ruido, el tránsito y el camino a la parada.',
      },
      {
        id: 'vecinos',
        title: 'Un vecino o el portero',
        text: 'Preguntá por el agua, el ascensor, los ruidos y si hay obras votadas en el edificio.',
      },
      {
        id: 'fotos',
        title: 'Fotos de todo lo roto, gastado o manchado',
        text: 'De lejos y de cerca, el mismo día. Son la base del inventario.',
      },
    ],
  },
  {
    id: 'plata',
    title: 'Antes de entregar plata',
    icon: 'mdi-cash-lock',
    items: [
      {
        id: 'dueno',
        title: 'Que quien alquila pueda alquilar',
        text: 'Pedí la cédula y un papel que lo una a la casa: el título, un poder o el contrato con la inmobiliaria.',
      },
      {
        id: 'cuenta',
        title: 'Que la cuenta sea de esa persona',
        text: 'Si el nombre de la cuenta no coincide y no te lo explican por escrito, no transfieras.',
      },
      {
        id: 'sena',
        title: 'Un recibo de la seña que diga qué reserva',
        text: 'Monto, dirección, hasta cuándo te la guardan y qué pasa con la plata si el alquiler no se hace.',
      },
      {
        id: 'comunes',
        title: 'La última liquidación de gastos comunes',
        text: 'La boleta, no el promedio. Fijate si hay cuotas de obras o deuda de la unidad.',
      },
      {
        id: 'deudas',
        title: 'UTE, OSE y tributos sin deuda',
        text: 'Pedí las últimas facturas pagas: también te dan los números de cuenta para poner los servicios a tu nombre.',
      },
      {
        id: 'permiso',
        title: 'De cuándo es el edificio',
        text: 'Si el permiso de construcción se empezó a tramitar antes del 2 de junio de 1968, te rige una ley que te protege más.',
      },
    ],
  },
  {
    id: 'contrato',
    title: 'En el contrato',
    icon: 'mdi-file-document-check-outline',
    items: [
      {
        id: 'partes',
        title: 'Nombres, cédulas, dirección y padrón',
        text: 'Los del dueño y los tuyos. Sin sus datos y los del inmueble tampoco podés usar el crédito de IRPF por alquiler.',
      },
      {
        id: 'regimen',
        title: 'Si dice que es «sin garantía» de la Ley 19.889',
        text: 'Ese régimen tiene desalojos más cortos y sólo corre si el contrato lo dice expresamente.',
      },
      {
        id: 'plazo',
        title: 'Cuánto dura y cómo se renueva',
        text: 'La fecha de inicio, la de fin y qué pasa si nadie avisa nada.',
      },
      {
        id: 'salida',
        title: 'Cómo te podés ir antes',
        text: 'Desde qué mes, con cuánto aviso y cuánto pagás. Sin esa cláusula, la ley te hace pagar lo que falta.',
      },
      {
        id: 'ajuste',
        title: 'Con qué índice sube y cada cuánto',
        text: 'Si no podés explicar la cuenta con tus palabras, pedí que la escriban con un ejemplo.',
      },
      {
        id: 'cuentas',
        title: 'Qué pagás vos y qué paga el dueño',
        text: 'Gastos comunes ordinarios y obras, tributos, saneamiento, arreglos. Uno por uno, con nombre.',
      },
      {
        id: 'promesas',
        title: 'Los arreglos prometidos, con fecha',
        text: 'Lo que te dijeron que van a arreglar va escrito y firmado antes de que entres.',
      },
      {
        id: 'reglas',
        title: 'Mascotas, visitas del dueño y subalquiler',
        text: 'Lo que para vos es importante, escrito. Un «no hay problema» de palabra no figura en ningún lado.',
      },
      {
        id: 'multas',
        title: 'Multas y mora automática',
        text: 'Cuánto te cobran por atrasarte y si quedás en mora sin que nadie te avise.',
      },
    ],
  },
  {
    id: 'firma',
    title: 'El día que firmás',
    icon: 'mdi-draw-pen',
    items: [
      {
        id: 'inventario',
        title: 'Inventario firmado por los dos',
        text: 'Cuarto por cuarto, con las fotos adentro. Va como parte del contrato.',
      },
      {
        id: 'medidores',
        title: 'Foto de los medidores de luz y agua',
        text: 'Con el número que marcan ese día.',
      },
      {
        id: 'copia',
        title: 'Tu copia del contrato, firmada',
        text: 'No te vayas con un «te la mando».',
      },
      {
        id: 'recibos',
        title: 'Recibo de cada cosa que pagaste',
        text: 'Primer mes, comisión, depósito y seña, cada uno con su concepto.',
      },
      {
        id: 'llaves',
        title: 'Todas las llaves, contadas',
        text: 'Portón, puerta, buzón y cochera. Anotá cuántas recibís.',
      },
    ],
  },
]

const CHECKLIST_ITEMS = RENTAL_CHECKLIST.flatMap(group => group.items)
const CHECKLIST_IDS = new Set(CHECKLIST_ITEMS.map(item => item.id))
export const RENTAL_CHECKLIST_TOTAL = CHECKLIST_ITEMS.length
export const RENTAL_CHECKLIST_STORAGE = 'cu_rental_checklist'

/** What the browser had stored, reduced to items that exist today. */
export function sanitizeRentalChecklist(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw)].filter(
    (id): id is string => typeof id === 'string' && CHECKLIST_IDS.has(id)
  )
}

/** The items still open as a message to paste in a chat. Empty when everything is ticked. */
export function pendingChecklistText(checked: readonly string[]): string {
  const groups = RENTAL_CHECKLIST.map(group => ({
    title: group.title,
    items: group.items.filter(item => !checked.includes(item.id)),
  })).filter(group => group.items.length)
  if (!groups.length) return ''
  return [
    'Me falta revisar antes de firmar el alquiler:',
    ...groups.map(group =>
      [`\n${group.title}`, ...group.items.map(item => `- ${item.title}`)].join('\n')
    ),
    `\nhttps://cambio-uruguay.com${RENTAL_CONTRACT_PATH}`,
  ].join('\n')
}

// ---------------------------------------------------------------------------
// The inventory
// ---------------------------------------------------------------------------

export const INVENTORY_STEPS: readonly { title: string; text: string }[] = [
  {
    title: 'Recorré la casa vacía con el dueño o la inmobiliaria',
    text: 'Cuarto por cuarto: paredes, techo, piso, aberturas, vidrios, enchufes, baño, cocina y artefactos.',
  },
  {
    title: 'Escribí lo que está mal con palabras concretas',
    text: '«Vidrio de la ventana del dormitorio rajado, esquina de abajo» sirve. «Detalles varios» no sirve.',
  },
  {
    title: 'Sumá fotos con fecha y numeralas',
    text: 'Cada renglón del inventario dice a qué foto corresponde.',
  },
  {
    title: 'Firmen los dos, en cada hoja',
    text: 'Y que el contrato diga que el inventario es parte de él. Quedate con una copia igual.',
  },
  {
    title: 'Mandá todo por correo ese mismo día',
    text: 'Al dueño o a la inmobiliaria. La fecha del envío queda como prueba si después lo discuten.',
  },
]

export const INVENTORY_NORMS: readonly {
  headline: string
  detail: string
  quote: string
  article: string
  url: string
}[] = [
  {
    headline: 'Sin inventario, la casa estaba bien',
    detail: 'Podés probar lo contrario, pero el que tiene que probarlo sos vos.',
    quote:
      'Si en el contrato no se ha especificado el estado en que se encontraba al tiempo de la entrega, se presume que el arrendatario la ha recibido en buen estado de conservación y debe así devolverla, salvo la prueba en contrario.',
    article: 'Código Civil, art. 1827',
    url: civilCode(1827),
  },
  {
    headline: 'Los arreglos se piden antes de entrar',
    detail:
      'El dueño tiene que entregarla en buen estado, salvo que hayan acordado que la recibís como está. Y ese acuerdo se da por hecho si entrás sin pedir nada.',
    quote:
      'Este convenio se presume cuando se arriendan edificios arruinados y cuando se entra en el goce de la cosa sin exigir reparaciones en ella.',
    article: 'Código Civil, art. 1797',
    url: civilCode(1797),
  },
]

export const CGN_INVENTORY: CitedRule = {
  cite: 'Contaduría General de la Nación, preguntas de inquilinos',
  url: CGN_FAQ,
}

// ---------------------------------------------------------------------------
// Which law rules the contract
// ---------------------------------------------------------------------------

export const REGIME_HEADERS = [
  { key: 'what', title: 'Qué cambia' },
  { key: 'free', title: 'Edificio posterior a 1968', prose: true },
  { key: 'protected', title: 'Edificio anterior a 1968', prose: true },
  { key: 'noGuarantee', title: 'Sin garantía (Ley 19.889)', prose: true },
] as const

export interface RegimeRow {
  readonly what: string
  readonly free: string
  readonly protected: string
  readonly noGuarantee: string
}

export const REGIME_ROWS: readonly RegimeRow[] = [
  {
    what: 'Plazo',
    free: 'El que acuerden.',
    protected: 'Dos años como mínimo, y un año más de prórroga si seguís al día.',
    noGuarantee:
      'El que acuerden. Se renueva solo por el mismo plazo si nadie avisa en los 30 días antes de que venza.',
  },
  {
    what: 'Moneda',
    free: 'La que acuerden.',
    protected: 'Pesos. Si pusieron dólares, se pasa a pesos.',
    noGuarantee: 'Pesos, dólares, UR o UI.',
  },
  {
    what: 'Ajuste',
    free: 'El que diga el contrato.',
    protected:
      'Una vez por año, por el coeficiente oficial. Si pactaron aumentos más altos, podés pedir que se use el coeficiente.',
    noGuarantee: 'El que diga el contrato. Si no dice nada y es en pesos, IPC una vez por año.',
  },
  {
    what: 'Garantía',
    free: 'Depósito de hasta cinco meses, o la que acuerden.',
    protected: 'Depósito de hasta cinco meses, o la que acuerden.',
    noGuarantee: 'Ninguna. Si te piden una, no es este régimen.',
  },
]

export const REGIME_SOURCES: readonly CitedRule[] = [
  { cite: 'Decreto-Ley 14.219, art. 102 (qué edificios quedan fuera)', url: rentLaw(102) },
  { cite: 'art. 3 (plazo y ajuste)', url: rentLaw(3) },
  { cite: 'art. 4 (prórroga)', url: rentLaw(4) },
  { cite: 'art. 38 (depósito)', url: rentLaw(38) },
  { cite: 'Ley 19.889, art. 421 (cuándo es sin garantía)', url: noGuaranteeLaw(421) },
  { cite: 'art. 422 (plazo, moneda y ajuste)', url: noGuaranteeLaw(422) },
]

// ---------------------------------------------------------------------------
// The clauses to read twice
// ---------------------------------------------------------------------------

export interface ContractClause extends CitedRule {
  readonly id: string
  readonly title: string
  readonly icon: string
  /** What happens when the contract says nothing, or says it badly. */
  readonly risk: string
  /** What to ask for. */
  readonly ask: string
}

export const CONTRACT_CLAUSES: readonly ContractClause[] = [
  {
    id: 'salida',
    title: 'Irte antes de tiempo',
    icon: 'mdi-door-open',
    risk: 'Si el contrato no lo prevé, devolver la casa antes te obliga a pagar el alquiler de los meses que faltan.',
    ask: 'Desde qué mes te podés ir, con cuántos días de aviso y qué monto fijo pagás.',
    cite: 'Código Civil, art. 1785',
    url: civilCode(1785),
  },
  {
    id: 'venta',
    title: 'Que vendan la casa',
    icon: 'mdi-home-export-outline',
    risk: 'Quien compra respeta tu plazo sólo si el contrato está registrado y el dueño no se reservó en él la facultad de vender.',
    ask: 'Si el plazo es largo, inscribir el contrato en el Registro de la Propiedad y sacar esa reserva.',
    cite: 'Código Civil, art. 1792',
    url: civilCode(1792),
  },
  {
    id: 'subalquiler',
    title: 'Subalquilar una pieza',
    icon: 'mdi-account-multiple-plus-outline',
    risk: 'En general podés, salvo que el contrato lo prohíba. En el régimen sin garantía es al revés: tiene que estar escrito que se puede.',
    ask: 'Si vas a compartir, que figure quiénes van a vivir o que se permite.',
    cite: 'Código Civil, art. 1791, y Ley 19.889, art. 424',
    url: civilCode(1791),
  },
  {
    id: 'entrada',
    title: 'Que el dueño entre a la casa',
    icon: 'mdi-key-outline',
    risk: 'Sin garantía, el contrato puede darle permiso para inspeccionarla en cualquier momento.',
    ask: 'Visitas con aviso previo de 24 o 48 horas y en horario acordado, salvo una emergencia.',
    cite: 'Ley 19.889, art. 422',
    url: noGuaranteeLaw(422),
  },
  {
    id: 'mora',
    title: 'Mora automática',
    icon: 'mdi-calendar-alert',
    risk: 'Sin garantía te tienen que intimar y tenés tres días hábiles para pagar. Si el contrato dice «mora automática», perdés ese aviso.',
    ask: 'Sacar la cláusula o sumar unos días de gracia después del vencimiento.',
    cite: 'Ley 19.889, art. 437',
    url: noGuaranteeLaw(437),
  },
  {
    id: 'mejoras',
    title: 'Pintar, colgar o cambiar algo',
    icon: 'mdi-format-paint',
    risk: 'Con garantía de Contaduría, una mejora sin permiso escrito se puede tasar como un daño, y la autorizada queda para la casa sin que te la paguen.',
    ask: 'Permiso por escrito antes de hacerla y, si la paga el dueño, cuánto te descuenta.',
    cite: 'Contaduría General de la Nación, preguntas de inquilinos',
    url: CGN_FAQ,
  },
]

// ---------------------------------------------------------------------------
// Clauses that do not count even when signed
// ---------------------------------------------------------------------------

export const NULL_CLAUSE_HEADERS = [
  { key: 'clause', title: 'Lo que dice el contrato', prose: true },
  { key: 'where', title: 'Dónde no vale', prose: true },
  { key: 'cite', title: 'Norma' },
] as const

export interface NullClause extends CitedRule {
  readonly clause: string
  readonly where: string
}

const BEFORE_1968 = 'Edificio anterior a 1968'
const NO_GUARANTEE = 'Régimen sin garantía'

export const NULL_CLAUSES: readonly NullClause[] = [
  {
    clause: 'Renunciás por adelantado a los plazos de desalojo',
    where: `${BEFORE_1968} y ${NO_GUARANTEE.toLowerCase()}`,
    cite: 'DL 14.219, art. 76; Ley 19.889, art. 428',
    url: noGuaranteeLaw(428),
  },
  {
    clause: 'Al vencer el plazo, el alquiler sube o se paga por adelantado',
    where: `${BEFORE_1968} y ${NO_GUARANTEE.toLowerCase()}`,
    cite: 'DL 14.219, art. 76; Ley 19.889, art. 428',
    url: noGuaranteeLaw(428),
  },
  {
    clause: 'Multa de más de cinco alquileres por no entregar la casa al vencer el plazo',
    where: NO_GUARANTEE,
    cite: 'Ley 19.889, art. 428',
    url: noGuaranteeLaw(428),
  },
  {
    clause: 'Pagás más de un mes de alquiler por adelantado',
    where: NO_GUARANTEE,
    cite: 'Ley 19.889, art. 422',
    url: noGuaranteeLaw(422),
  },
  {
    clause: 'Pagás los impuestos que la ley le pone al dueño',
    where: `${BEFORE_1968}. Los tributos por usar la casa sí son tuyos`,
    cite: 'DL 14.219, art. 76',
    url: rentLaw(76),
  },
  {
    clause: 'El alquiler es en dólares',
    where: `${BEFORE_1968}, salvo temporada con turistas y contratos con extranjeros`,
    cite: 'DL 14.219, art. 76',
    url: rentLaw(76),
  },
  {
    clause: 'Depósito de más de cinco meses',
    where: 'En los dos regímenes con garantía',
    cite: 'DL 14.219, art. 38',
    url: rentLaw(38),
  },
]

// ---------------------------------------------------------------------------
// Who pays what
// ---------------------------------------------------------------------------

export const WHO_PAYS_HEADERS = [
  { key: 'what', title: 'Qué se rompió o qué llega', prose: true },
  { key: 'who', title: 'Quién paga' },
  { key: 'cite', title: 'De dónde sale' },
] as const

export interface WhoPays extends CitedRule {
  readonly what: string
  readonly who: 'Dueño' | 'Inquilino' | 'Nadie'
}

export const WHO_PAYS: readonly WhoPays[] = [
  {
    what: 'Caños, humedad e instalación eléctrica',
    who: 'Dueño',
    cite: 'Contaduría, derechos del inquilino',
    url: CGN_TENANT,
  },
  {
    what: 'Lo que falla por viejo o por mal construido',
    who: 'Dueño',
    cite: 'Código Civil, arts. 1798 y 1819',
    url: civilCode(1819),
  },
  {
    what: 'Un vidrio que se rompió mientras vivías ahí',
    who: 'Inquilino',
    cite: 'Código Civil, art. 1820',
    url: civilCode(1820),
  },
  {
    what: 'Puertas, ventanas y cerraduras: que sigan andando',
    who: 'Inquilino',
    cite: 'Código Civil, art. 1820',
    url: civilCode(1820),
  },
  {
    what: 'Lo que rompió alguien de tu casa o una visita',
    who: 'Inquilino',
    cite: 'Código Civil, art. 1822',
    url: civilCode(1822),
  },
  {
    what: 'El desgaste normal por vivir en la casa',
    who: 'Nadie',
    cite: 'Código Civil, arts. 1819 y 1827',
    url: civilCode(1827),
  },
  {
    what: 'Luz, agua y gastos comunes',
    who: 'Inquilino',
    cite: 'DL 14.219, art. 77; Ley 19.889, art. 427',
    url: noGuaranteeLaw(427),
  },
]

// ---------------------------------------------------------------------------
// The money of the first day
// ---------------------------------------------------------------------------

/** A month plus 22 % VAT: the fee of the Chamber's private tariff. No law sets it. */
export const AGENCY_FEE_RENTS = 1.22
export const MAX_DEPOSIT_RENTS = 5
export const CGN_MONTHLY_PERCENT = 3

export const ENTRY_COST_HEADERS = [
  { key: 'what', title: 'Qué te piden' },
  { key: 'amount', title: 'Cuánto' },
  { key: 'note', title: 'A tener en cuenta', prose: true },
] as const

export interface EntryCost {
  readonly what: string
  readonly amount: string
  readonly note: string
  readonly to: string
  readonly label: string
}

export const ENTRY_COSTS: readonly EntryCost[] = [
  {
    what: 'Primer mes',
    amount: '1 alquiler',
    note: 'Más los gastos comunes de ese mes, si hay.',
    to: '/primer-alquiler-uruguay',
    label: 'Armar el presupuesto de entrada',
  },
  {
    what: 'Comisión de la inmobiliaria',
    amount: `${AGENCY_FEE_RENTS.toLocaleString('es-UY')} alquileres`,
    note: 'Un mes más IVA: es costumbre del rubro, ninguna ley la fija.',
    to: '/guias/comision-inmobiliaria-uruguay',
    label: 'Cómo se calcula la comisión',
  },
  {
    what: 'Garantía de Contaduría',
    amount: `${CGN_MONTHLY_PERCENT} % por mes`,
    note: 'No hay que juntar plata al entrar: se descuenta todos los meses.',
    to: '/garantia-de-alquiler-uruguay',
    label: 'Cuánto sale cada garantía',
  },
  {
    what: 'Depósito, si es la garantía elegida',
    amount: `Hasta ${MAX_DEPOSIT_RENTS} alquileres`,
    note: 'En una cuenta en UI a tu nombre, no en la mano del dueño.',
    to: '/guias/deposito-de-alquiler-uruguay',
    label: 'Cómo se deposita y se retira',
  },
]

// ---------------------------------------------------------------------------
// Scams
// ---------------------------------------------------------------------------

export const SCAM_SIGNS: readonly string[] = [
  'Piden una seña o un giro antes de que veas la casa.',
  'El precio está muy por debajo de avisos parecidos y hay apuro por cerrar hoy.',
  'Quien alquila «está en el exterior» y manda las llaves por encomienda.',
  'Las fotos aparecen en otro aviso, con otro precio u otra dirección.',
  'El perfil es nuevo o usa el logo de una inmobiliaria que, cuando la llamás, no conoce el aviso.',
]

export const SCAM_SOURCE: CitedRule = {
  cite: 'Jefatura de Policía de Maldonado, 31/12/2025',
  url: POLICE,
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

export const RENTAL_CONTRACT_SOURCES: readonly PageSource[] = [
  {
    label:
      'Código Civil, arts. 1785, 1791, 1792, 1797 a 1799, 1804, 1818 a 1820, 1822 y 1827 (arrendamiento)',
    url: civilCode(1827),
    publisher: 'IMPO',
  },
  {
    label: 'Decreto-Ley 14.219, arts. 3 a 5, 15, 38, 76, 77 y 102 (arrendamientos urbanos)',
    url: 'https://www.impo.com.uy/bases/decretos-ley/14219-1974',
    publisher: 'IMPO',
  },
  {
    label: 'Ley 19.889, arts. 421 a 428 y 437 (arrendamiento sin garantía)',
    url: noGuaranteeLaw(421),
    publisher: 'IMPO',
  },
  {
    label: 'Ley 18.795, art. 25 (el depósito va en Unidades Indexadas)',
    url: 'https://www.impo.com.uy/bases/leyes/18795-2011/25',
    publisher: 'IMPO',
  },
  {
    label: 'Derechos y obligaciones del inquilino',
    url: CGN_TENANT,
    publisher: 'Contaduría General de la Nación',
  },
  {
    label: 'Preguntas de inquilinos: inventario, plazos y mejoras',
    url: CGN_FAQ,
    publisher: 'Contaduría General de la Nación',
  },
  {
    label: 'Prevención de estafas en alquileres',
    url: POLICE,
    publisher: 'Ministerio del Interior',
  },
]

export const RENTAL_CONTRACT_FAQS: readonly FaqItem[] = [
  {
    id: 'sin-inventario',
    question: 'Ya firmé y no hicimos inventario, ¿qué hago?',
    answer:
      'Hacelo hoy. Sacá fotos de todo lo que está roto o gastado y mandáselas al dueño o a la inmobiliaria por correo, con la fecha y una lista.\n' +
      'La ley presume que recibiste la casa en buen estado, pero admite prueba en contrario (Código Civil, art. 1827). Cuanto más cerca de la entrega esté esa prueba, mejor.\n' +
      'Con garantía de Contaduría e inventario hecho por sus inspectores, los cambios se piden así:\n' +
      '- Dentro de los cinco días hábiles de firmado el contrato: podés pedirlos por tu cuenta.\n' +
      '- Después: hace falta que estén de acuerdo los dos.',
  },
  {
    id: 'humedad',
    question: '¿Quién paga la humedad?',
    answer:
      'El dueño, si la humedad viene del edificio.\n' +
      'Esto dicen las normas y la Contaduría:\n' +
      '- Obligación del dueño: el Código Civil lo obliga a mantener la casa en condiciones de uso (art. 1796).\n' +
      '- Lo que no paga el inquilino: el Código aclara que no responde por los daños de la vejez, la mala calidad o los defectos de construcción (art. 1819).\n' +
      '- Contaduría: pone la humedad y las cañerías entre los arreglos del arrendador.\n' +
      'Si el problema era grave e impedía usar la casa, podés pedir una rebaja o terminar el contrato, salvo que ya lo conocieras al firmar (art. 1804).',
  },
  {
    id: 'irme-antes',
    question: '¿Puedo irme antes de que termine el contrato?',
    answer:
      'Depende de lo que hayas firmado. Si hay una cláusula de salida, se aplica esa. Si no la hay, el Código Civil dice que devolver la casa antes obliga a pagar lo que falta hasta el vencimiento (art. 1785), aunque siempre se puede acordar otra cosa con el dueño por escrito. Por eso conviene pedir la cláusula antes de firmar.',
    link: { label: 'Cómo rescindir', to: '/guias/como-rescindir-contrato-alquiler-uruguay' },
  },
  {
    id: 'dolares',
    question: '¿Me pueden cobrar el alquiler en dólares?',
    answer:
      'En un edificio posterior a 1968 y en el régimen sin garantía, sí, si está en el contrato. En uno anterior a junio de 1968 la cláusula es nula: el precio se pasa a pesos con la cotización del día anterior a la firma, salvo en alquileres de temporada con turistas extranjeros y algunos contratos con organismos, diplomáticos o empresas del exterior (Decreto-Ley 14.219, art. 76).',
  },
  {
    id: 'venden',
    question: '¿Qué pasa si venden la casa mientras alquilo?',
    answer:
      'El comprador tiene que respetar el plazo si el contrato está en escritura pública o en un documento privado registrado, y el dueño no se reservó el derecho de vender. Si no está inscripto, puede pedirte el desalojo como en un alquiler sin plazo (Código Civil, art. 1792). En el régimen sin garantía la regla es parecida: vale frente al comprador desde que se inscribe (Ley 19.889, art. 423).',
  },
  {
    id: 'que-edificio',
    question: '¿Cómo sé si mi edificio es anterior a 1968?',
    answer:
      'La fecha que cuenta es la del inicio del trámite del permiso de construcción, no la de terminación de la obra: antes o después del 2 de junio de 1968, según explica la Contaduría. Preguntásela al dueño o a la administración del edificio y pedí que figure en el contrato.',
  },
]

export const RENTAL_CONTRACT_PAGE: ContentPageMeta = {
  path: RENTAL_CONTRACT_PATH,
  title: 'Contrato de alquiler: qué mirar al firmar',
  description:
    'Si el contrato no describe la casa, la ley supone que la recibiste en buen estado. Lista para la visita, cláusulas que no valen y quién paga cada arreglo.',
  h1: 'Contrato de alquiler en Uruguay: qué revisar antes de firmar',
  eyebrow: 'ALQUILER',
  icon: 'mdi-file-sign',
  verifiedAt: RENTAL_CONTRACT_VERIFIED_AT,
  sources: RENTAL_CONTRACT_SOURCES,
  sourcesNote:
    'Es información general: si el contrato tiene algo que no entendés o el monto es alto, que lo lea un abogado o un escribano antes de firmar.',
  faqs: RENTAL_CONTRACT_FAQS,
  related: [
    { to: '/primer-alquiler-uruguay', label: 'Ya firmaste: cuentas, UTE, OSE y presupuesto' },
    { to: '/mejores-garantias-de-alquiler-uruguay', label: 'Qué garantía de alquiler conviene' },
    { to: '/desalojo-de-alquiler-uruguay', label: 'Los plazos de un desalojo' },
    { to: '/credito-fiscal-por-alquiler-uruguay', label: 'Descontar el alquiler del IRPF' },
    { to: '/alquileres-uruguay', label: 'Buscar alquileres de todos los portales' },
  ],
}
