// /precios-dentista-uruguay: lo que cuesta cada tratamiento según tres fuentes que NO se mezclan ni se
// promedian (la orientación de la AOU, la Facultad de Odontología y las clínicas que publican su
// precio), la comparación de un presupuesto contra esas tres y lo que cuentan los lectores.
//
// Sólo entra un precio leído en la página de quien lo cobra, con nombre y dirección, y vigente. Quedaron
// afuera los sitios sin dentista identificado, los foros y las listas vencidas: el motivo de cada uno
// está en tests/unit/dentalPrices.test.ts, que no los deja volver.
//
// Módulo puro: lo usan la página, el servidor y los tests.
import type { ContentPageMeta } from './contentPage'
import { quantileSorted } from './scenarioFan'

export type DentalCurrency = 'UYU' | 'USD'
export const DENTAL_CURRENCIES: readonly DentalCurrency[] = ['UYU', 'USD']

/** El día en que se leyeron todas las páginas de abajo. */
export const DENTAL_READ_AT = '2026-12-27'
export const DENTAL_PATH = '/precios-dentista-uruguay'
export const DENTAL_DIRECTORY_PATH = '/negocios-uruguay/dentistas'

export const AOU_URL =
  'https://web.aou.org.uy/wp-content/uploads/2026/08/Asesoramiento-Colectivizado-agosto-2026-verde.pdf'
export const FACULTY_URL = 'https://odon.edu.uy/sitio/wp-content/uploads/2026/01/Aranceles-2026.pdf'
export const FACULTY_PATIENTS_URL = 'https://odon.edu.uy/sitio/pacientes/'
/** La lista de la Facultad rige hasta este día; después la página lo dice. */
export const FACULTY_VALID_TO = '2026-12-31'
export const BPS_LOAN_URL = 'https://www.bps.gub.uy/3491/prestamos-para-protesis.html'
export const SMI_DENTAL_URL = 'https://www.smi.com.uy/mvdcms/Servicios/Fonasa-Odontologia-uc838'
export const SMI_TICKETS_URL =
  'https://www.smi.com.uy/mvdcms/Afiliados/Valores-de-tickets-y-ordenes-Fonasa-Activos-uc89'
export const MSP_PAGE_URL =
  'https://www.gub.uy/ministerio-salud-publica/datos-y-estadisticas/datos/precios-tickets-ordenes-instituciones-asistencia-medica-colectiva-iamc-julio-2026'

export interface DentalClinic {
  name: string
  address: string
  city: string
  site: string
}

const CLINICS = {
  cado: {
    name: 'CADO Salto',
    address: 'Uruguay 1163',
    city: 'Salto',
    site: 'https://www.cadosalto.uy/',
  },
  punto: {
    name: 'Punto Odontológico',
    address: 'Guayabos 1753, 8 de Octubre 3493 y Bulevar España 2277',
    city: 'Montevideo',
    site: 'https://www.puntoodontologico.com/',
  },
  advance: {
    name: 'Advance Dental & Facial',
    address: '8 de Octubre 3936',
    city: 'Montevideo',
    site: 'https://dentaladvanceuy.com/',
  },
  essence: {
    name: 'Dental Essence',
    address: 'Mercedes 1747',
    city: 'Montevideo',
    site: 'https://dentalessence.com.uy/',
  },
  unident: {
    name: 'Unident',
    address: 'Joanicó 3492',
    city: 'Montevideo',
    site: 'https://unident.com.uy/',
  },
  espacio: {
    name: 'Espacio Dental',
    address: 'Carlos Roxlo 1331 y 8 de Octubre 4645',
    city: 'Montevideo',
    site: 'https://espaciodental.uy/',
  },
  berro: {
    name: 'Clínica Berro',
    address: 'Luis Alberto de Herrera 1379',
    city: 'Montevideo',
    site: 'https://mail.blanqueamiento.com.uy/',
  },
} satisfies Record<string, DentalClinic>

export type DentalClinicId = keyof typeof CLINICS
export const DENTAL_CLINICS: Readonly<Record<DentalClinicId, DentalClinic>> = CLINICS

/**
 * `precio` y `desde` son el precio normal del tratamiento entero y arman el rango. Lo demás nunca entra:
 * una promoción se termina, y un precio por maxilar o por sesión no es el del tratamiento.
 */
export type DentalPriceKind = 'precio' | 'desde' | 'por-maxilar' | 'por-sesion' | 'promo'

export interface DentalClinicPrice {
  clinic: DentalClinicId
  amount: number
  kind: DentalPriceKind
  url: string
  /** Mes en que la clínica modificó su página, si lo dice. */
  updated: string | null
  readAt: string
  /** Qué incluye o qué falta, en una frase. */
  note?: string
  /** Último día de una promoción con fecha. */
  until?: string
}

export interface DentalTreatment {
  key: string
  /** El servicio del rubro «dentistas» del directorio (classes/negocios/rubros.ts). */
  service: string
  label: string
  currency: DentalCurrency
  /** «por mes», cuando el precio no es el del tratamiento entero. */
  unit?: string
  /** Fuera de esto un monto en pesos es un error de tipeo. La paridad con el rubro la vigila el test. */
  band: readonly [number, number]
  /**
   * La orientación de la AOU, con la fila de su lista de donde sale. `extra`: lo que ese monto deja afuera. `sameJob: false` cuando la fila de la
   * AOU no es el mismo trabajo: se muestra, pero no se calcula una diferencia contra ella.
   */
  aou: { amount: number; row: string; extra?: string; sameJob?: false } | null
  faculty: { amount: number } | null
  clinics: readonly DentalClinicPrice[]
  /** Lo que el lector tiene que saber antes de comparar. */
  note?: string
}

type Extra = Partial<Pick<DentalClinicPrice, 'updated' | 'note' | 'until'>>
const at = (
  clinic: DentalClinicId,
  amount: number,
  path: string,
  kind: DentalPriceKind = 'precio',
  extra: Extra = {}
): DentalClinicPrice => ({
  clinic,
  amount,
  kind,
  url: CLINICS[clinic].site + path,
  updated: null,
  readAt: DENTAL_READ_AT,
  ...extra,
})

const CASH = 'En efectivo o transferencia. Con tarjeta es 10 % más.'
const PUNTO = 'servicios-odontologicos-en-montevideo/'
const WITHOUT_LAB = 'más los dientes y el laboratorio'

export const DENTAL_TREATMENTS: readonly DentalTreatment[] = [
  {
    key: 'consulta',
    service: 'consulta',
    label: 'Consulta',
    currency: 'UYU',
    band: [300, 6_000],
    aou: { amount: 1_235, row: '01.01' },
    faculty: { amount: 0 },
    clinics: [
      at('cado', 1_200, 'consulta-de-diagnstico-y-plan-de-tratamiento', 'precio', {
        note: 'Diagnóstico y plan de tratamiento.',
      }),
      at('advance', 0, 'dentista-union-montevideo', 'precio', { note: 'Consulta y valoración.' }),
    ],
    note: 'La AOU separa la consulta por un problema puntual del examen con ficha y plan, que pone en $ 2.509. La Facultad no cobra la primera consulta y sí la clínica a la que te deriva.',
  },
  {
    key: 'urgencias',
    service: 'urgencias',
    label: 'Urgencia',
    currency: 'UYU',
    band: [200, 9_000],
    aou: { amount: 3_050, row: 'urgencia endodóntica', sameJob: false },
    faculty: { amount: 240 },
    clinics: [
      at('cado', 2_200, 'urgencia-odontolgica-diurna', 'precio', { note: 'Urgencia de día.' }),
    ],
    note: 'El valor de la AOU es el de una urgencia de conducto. El de la Facultad incluye una radiografía; para niños es $ 510.',
  },
  {
    key: 'limpieza',
    service: 'limpieza',
    label: 'Limpieza',
    currency: 'UYU',
    band: [400, 9_000],
    aou: { amount: 2_853, row: 'profilaxis' },
    faculty: { amount: 470 },
    clinics: [
      at('punto', 1_700, `${PUNTO}limpieza-de-sarro-en-montevideo/`, 'precio', {
        updated: '2026-08',
        note: 'Sarro con ultrasonido, pulido y evaluación.',
      }),
      at('cado', 2_500, 'limpieza-dental-profesional-y-profilaxis'),
      at('advance', 1_500, 'limpieza-dental-montevideo', 'por-maxilar', {
        updated: '2026-11',
        note: CASH,
      }),
    ],
    note: 'El valor de la AOU es para una boca sin enfermedad de las encías.',
  },
  {
    key: 'arreglo',
    service: 'arreglo',
    label: 'Arreglo de caries',
    currency: 'UYU',
    unit: 'por diente',
    band: [400, 15_000],
    aou: { amount: 4_205, row: '06.03' },
    faculty: { amount: 425 },
    clinics: [
      at('punto', 2_500, `${PUNTO}restauraciones-esteticas-montevideo/`, 'desde', {
        updated: '2026-08',
        note: 'Con resina.',
      }),
    ],
    note: 'Es un arreglo simple con resina. En la AOU va de $ 3.161 el más chico a $ 5.401 el complejo.',
  },
  {
    key: 'extraccion',
    service: 'extraccion',
    label: 'Extracción simple',
    currency: 'UYU',
    unit: 'por diente',
    band: [200, 20_000],
    aou: { amount: 2_691, row: 'exodoncia simple' },
    faculty: { amount: 235 },
    clinics: [],
    note: 'Si hay que abrir la encía, la AOU la pone en $ 6.795 y la Facultad en $ 866.',
  },
  {
    key: 'muela-de-juicio',
    service: 'muela-de-juicio',
    label: 'Muela de juicio retenida',
    currency: 'UYU',
    unit: 'por diente',
    band: [1_000, 45_000],
    aou: { amount: 11_883, row: 'diente retenido' },
    faculty: { amount: 1_021 },
    clinics: [],
    note: 'Las dos listas dicen «retenido»: un diente que no salió. Si la muela ya salió, mirá la extracción simple.',
  },
  {
    key: 'conducto-una-raiz',
    service: 'conducto',
    label: 'Conducto en un diente de adelante',
    currency: 'UYU',
    band: [1_000, 40_000],
    aou: { amount: 6_868, row: 'dientes anteriores' },
    faculty: { amount: 1_227 },
    clinics: [],
    note: 'No incluye el arreglo ni la corona que van después. La Facultad incluye tres radiografías.',
  },
  {
    key: 'conducto-premolar',
    service: 'conducto',
    label: 'Conducto en un premolar',
    currency: 'UYU',
    band: [1_000, 40_000],
    aou: { amount: 9_119, row: 'premolares' },
    faculty: null,
    clinics: [],
    note: 'La Facultad cobra según las raíces: $ 1.227 con una y $ 2.255 con más de una.',
  },
  {
    key: 'conducto-muela',
    service: 'conducto',
    label: 'Conducto en una muela',
    currency: 'UYU',
    band: [1_000, 40_000],
    aou: { amount: 15_191, row: 'molares' },
    faculty: { amount: 2_255 },
    clinics: [],
    note: 'La AOU suma 15 % si se usa instrumental mecanizado. No incluye el arreglo ni la corona.',
  },
  {
    key: 'conducto',
    service: 'conducto',
    label: 'Conducto, sin saber en qué diente',
    currency: 'UYU',
    band: [1_000, 40_000],
    aou: null,
    faculty: null,
    clinics: [
      at('cado', 6_200, 'tratamiento-de-conducto-endodoncia', 'precio', {
        note: 'No dice en qué diente.',
      }),
      at('advance', 6_600, 'tratamiento-de-conducto-montevideo', 'precio', {
        updated: '2026-11',
        note: `Plan de tres sesiones. ${CASH}`,
      }),
    ],
    note: 'Estas clínicas publican un solo precio, sin decir en qué diente. La AOU va de $ 6.868 a $ 15.191 según cuál sea.',
  },
  {
    key: 'corona',
    service: 'corona',
    label: 'Corona de zirconio',
    currency: 'UYU',
    unit: 'por diente',
    band: [4_000, 70_000],
    aou: null,
    faculty: { amount: 7_216 },
    clinics: [
      at('advance', 15_000, 'protesis-fija-zirconio-montevideo', 'precio', {
        updated: '2026-10',
        note: CASH,
      }),
    ],
    note: 'La de metal con cerámica sale $ 6.225 en la Facultad. La AOU nombra las coronas y no les pone precio.',
  },
  {
    key: 'implante',
    service: 'implante',
    label: 'Implante sin la corona',
    currency: 'USD',
    unit: 'por diente',
    band: [10_000, 150_000],
    aou: null,
    faculty: { amount: 310 },
    clinics: [
      at('essence', 615, 'tratamientos/implantes', 'precio', {
        note: 'La corona es aparte: US$ 385.',
      }),
    ],
    note: 'Es sólo el implante. En la Facultad el diagnóstico ($ 1.441), los pilares y la corona ($ 10.698 en zirconia) se pagan aparte.',
  },
  {
    key: 'implante-corona',
    service: 'implante',
    label: 'Implante con corona',
    currency: 'UYU',
    unit: 'por diente',
    band: [10_000, 150_000],
    aou: null,
    faculty: null,
    clinics: [
      at('punto', 48_000, 'implantes-dentales-montevideo-precio/', 'desde', {
        updated: '2026-08',
        note: 'Implante, corona provisoria y corona definitiva de cerámica, en dos pagos.',
      }),
      at('punto', 38_400, 'implantes-dentales-montevideo-precio/', 'promo', {
        updated: '2026-08',
        note: 'Sólo en Guayabos 1753 y según disponibilidad. Al contado, $ 34.560.',
      }),
    ],
    note: 'Preguntá si incluye la tomografía y, si hace falta, el injerto de hueso.',
  },
  {
    key: 'brackets',
    service: 'brackets',
    label: 'Brackets, colocación',
    currency: 'UYU',
    band: [1_000, 90_000],
    aou: null,
    faculty: { amount: 12_179 },
    clinics: [
      at('punto', 8_000, `${PUNTO}ortodoncia-y-brackets-en-montevideo/`, 'precio', {
        updated: '2026-09',
        note: 'Metálicos, arriba y abajo.',
      }),
      at('advance', 8_000, 'ortodoncia-montevideo', 'precio', {
        updated: '2026-11',
        note: `Arriba y abajo. ${CASH}`,
      }),
      at('unident', 6_600, '', 'promo', {
        note: 'Son 12 cuotas de $ 550, arriba y abajo. Cada control mensual, $ 1.000.',
      }),
    ],
    note: 'Es la colocación arriba y abajo. Los controles de cada mes se pagan aparte. La Facultad pone un solo precio para la aparatología fija y no dice qué incluye.',
  },
  {
    key: 'brackets-control',
    service: 'brackets',
    label: 'Brackets, control mensual',
    currency: 'UYU',
    unit: 'por mes',
    band: [150, 8_000],
    aou: null,
    faculty: null,
    clinics: [
      at('punto', 1_500, `${PUNTO}ortodoncia-y-brackets-en-montevideo/`, 'precio', {
        updated: '2026-09',
      }),
      at('advance', 1_500, 'ortodoncia-montevideo', 'precio', { updated: '2026-11', note: CASH }),
    ],
    note: 'Preguntá cuántos meses calculan: con este precio, seis controles ya cuestan más que la colocación.',
  },
  {
    key: 'alineadores',
    service: 'alineadores',
    label: 'Alineadores invisibles',
    currency: 'UYU',
    band: [15_000, 250_000],
    aou: null,
    faculty: null,
    clinics: [],
    note: 'No encontramos ninguna clínica con nombre y dirección que publique el precio.',
  },
  {
    key: 'blanqueamiento-casa',
    service: 'blanqueamiento',
    label: 'Blanqueamiento en casa, con cubetas',
    currency: 'UYU',
    band: [1_000, 40_000],
    aou: null,
    faculty: { amount: 1_888 },
    clinics: [
      at('punto', 4_600, `${PUNTO}blanqueamiento-dental-en-montevideo/`, 'precio', {
        updated: '2026-08',
        note: 'Diagnóstico, dos cubetas, producto y control.',
      }),
    ],
    note: 'La Facultad cobra las cubetas y los modelos de arriba y abajo. No dice si el gel está incluido.',
  },
  {
    key: 'blanqueamiento-consultorio',
    service: 'blanqueamiento',
    label: 'Blanqueamiento en el consultorio',
    currency: 'UYU',
    band: [1_000, 40_000],
    aou: null,
    faculty: null,
    clinics: [
      at('cado', 7_800, 'blanqueamiento-dental-led-en-consultorio', 'precio', {
        note: 'Con luz led.',
      }),
      at('advance', 8_500, 'blanqueamiento-dental-montevideo', 'precio', {
        updated: '2026-11',
        note: `Tratamiento completo. ${CASH}`,
      }),
      at('punto', 3_300, `${PUNTO}blanqueamiento-dental-en-montevideo/`, 'por-sesion', {
        updated: '2026-08',
      }),
      at('berro', 4_400, '', 'promo', {
        note: 'Sólo si comprás por la web. El precio de lista es $ 6.200.',
      }),
    ],
    note: 'Preguntá cuántas sesiones incluye.',
  },
  {
    key: 'carillas',
    service: 'carillas',
    label: 'Carilla',
    currency: 'UYU',
    unit: 'por diente',
    band: [2_000, 60_000],
    aou: null,
    faculty: { amount: 7_216 },
    clinics: [],
    note: 'El precio es el de zirconia. En la Facultad, la de resina hecha en laboratorio sale $ 3.179. No encontramos una clínica particular que publique el suyo.',
  },
  {
    key: 'protesis-completa',
    service: 'protesis',
    label: 'Prótesis completa, arriba o abajo',
    currency: 'UYU',
    band: [2_000, 120_000],
    aou: { amount: 13_970, row: '08.02', extra: WITHOUT_LAB },
    faculty: { amount: 3_747 },
    clinics: [
      at('advance', 10_500, 'protesis-dentales-montevideo', 'precio', {
        updated: '2026-11',
        note: `De acrílico, con cinco dientes o más. ${CASH}`,
      }),
      at('punto', 11_000, `${PUNTO}protesis-dentales-montevideo/`, 'precio', {
        updated: '2026-08',
        note: 'De acrílico. Las dos, $ 20.000.',
      }),
    ],
    note: 'El valor de la AOU es el de arriba; el de abajo es $ 15.375. La Facultad no incluye los dientes y cobra el diagnóstico aparte: $ 1.041.',
  },
  {
    key: 'protesis-parcial',
    service: 'protesis',
    label: 'Prótesis parcial de acrílico',
    currency: 'UYU',
    band: [2_000, 120_000],
    aou: { amount: 9_053, row: '08.07', extra: WITHOUT_LAB },
    faculty: { amount: 4_476 },
    clinics: [
      at('advance', 5_500, 'protesis-dentales-montevideo', 'precio', {
        updated: '2026-11',
        note: `Hasta cuatro dientes. ${CASH}`,
      }),
      at('espacio', 2_990, '', 'promo', {
        until: '2027-01-31',
        note: 'De uno a cuatro dientes. Con débito, efectivo o transferencia.',
      }),
    ],
    note: 'La Facultad la llama «prótesis a placa» y no incluye los dientes.',
  },
  {
    key: 'protesis-cromo',
    service: 'protesis',
    label: 'Prótesis de cromo',
    currency: 'UYU',
    band: [2_000, 120_000],
    aou: { amount: 20_463, row: '08.08', extra: WITHOUT_LAB },
    faculty: { amount: 8_536 },
    clinics: [
      at('advance', 17_500, 'protesis-cromo-montevideo', 'desde', {
        updated: '2026-10',
        note: `Con dientes de mejor calidad, $ 19.500. ${CASH}`,
      }),
      at('punto', 18_500, `${PUNTO}protesis-dentales-montevideo/`, 'precio', {
        updated: '2026-08',
      }),
      at('espacio', 6_900, 'promos-aguinaldo-protesisdentales/', 'promo', {
        updated: '2026-12',
        until: '2027-01-31',
        note: 'Arriba o abajo. Con débito, efectivo o transferencia.',
      }),
    ],
    note: 'En la Facultad sumamos el esqueleto ($ 5.621) y la terminación ($ 2.915). No incluye los dientes.',
  },
  {
    key: 'protesis-flexible',
    service: 'protesis',
    label: 'Prótesis flexible',
    currency: 'UYU',
    band: [2_000, 120_000],
    aou: null,
    faculty: null,
    clinics: [
      at('punto', 16_500, `${PUNTO}protesis-dentales-montevideo/`, 'precio', {
        updated: '2026-08',
      }),
    ],
  },
  {
    key: 'ninos',
    service: 'ninos',
    label: 'Consulta de niños',
    currency: 'UYU',
    band: [500, 12_000],
    aou: { amount: 3_362, row: 'primera consulta de odontopediatría' },
    faculty: { amount: 510 },
    clinics: [
      at('cado', 1_800, 'consulta-odontopeditrica-preventiva', 'precio', {
        note: 'Consulta preventiva.',
      }),
    ],
    note: 'El valor de la AOU es el de la primera consulta.',
  },
  {
    key: 'placa',
    service: 'placa',
    label: 'Placa para bruxismo',
    currency: 'UYU',
    band: [1_500, 25_000],
    aou: null,
    faculty: { amount: 3_936 },
    clinics: [],
    note: 'La Facultad la llama «dispositivo oclusal». El precio es el de acrílico rígido; la estampada sale $ 1.962 y la impresa en 3D, $ 1.749.',
  },
  {
    key: 'panoramica',
    service: 'panoramica',
    label: 'Radiografía panorámica',
    currency: 'UYU',
    band: [300, 6_000],
    aou: null,
    faculty: { amount: 625 },
    clinics: [],
  },
]

const BY_KEY = new Map(DENTAL_TREATMENTS.map(item => [item.key, item]))
export const dentalTreatment = (key: unknown): DentalTreatment | null =>
  (typeof key === 'string' && BY_KEY.get(key)) || null

/** «$ 1.235», «US$ 615», «Gratis». Con espacio duro: el signo no se separa de la cifra. */
export function dentalMoney(amount: number, currency: DentalCurrency = 'UYU'): string {
  if (amount === 0) return 'Gratis'
  return `${currency === 'USD' ? 'US$' : '$'}\u00A0${Math.round(amount).toLocaleString('es-UY')}`
}

/** Una promoción con fecha deja de mostrarse al día siguiente. */
export const dentalPriceIsCurrent = (price: Pick<DentalClinicPrice, 'until'>, today: string) =>
  !price.until || today <= price.until

export interface DentalRange {
  min: number
  max: number
  /** Clínicas distintas. */
  count: number
  /** Alguna publica un «desde»: el precio final puede ser mayor. */
  from: boolean
}

/** El rango de los precios normales. Promociones, por maxilar y por sesión quedan afuera. */
export function dentalClinicRange(treatment: DentalTreatment): DentalRange | null {
  const normal = treatment.clinics.filter(({ kind }) => kind === 'precio' || kind === 'desde')
  if (!normal.length) return null
  const amounts = normal.map(price => price.amount)
  return {
    min: Math.min(...amounts),
    max: Math.max(...amounts),
    count: new Set(normal.map(price => price.clinic)).size,
    from: normal.some(price => price.kind === 'desde'),
  }
}

export const DENTAL_KIND_LABELS: Readonly<Record<DentalPriceKind, string>> = {
  precio: 'Precio normal',
  desde: 'Desde',
  'por-maxilar': 'Por maxilar',
  'por-sesion': 'Por sesión',
  promo: 'Promoción',
}

export interface DentalClinicRow extends DentalClinicPrice {
  treatment: string
  currency: DentalCurrency
  unit?: string
  name: string
  address: string
  city: string
}

/** Cada precio publicado con su clínica: los normales en una lista y las promociones vigentes en otra. */
export function dentalClinicRows(today: string): {
  regular: DentalClinicRow[]
  promos: DentalClinicRow[]
} {
  const rows = DENTAL_TREATMENTS.flatMap(treatment =>
    treatment.clinics
      .filter(price => dentalPriceIsCurrent(price, today))
      .map(price => {
        const { name, address, city } = DENTAL_CLINICS[price.clinic]
        const { label, currency, unit } = treatment
        return { ...price, treatment: label, currency, unit, name, address, city }
      })
  )
  return {
    regular: rows.filter(row => row.kind !== 'promo'),
    promos: rows.filter(row => row.kind === 'promo'),
  }
}

// ---------------------------------------------------------------------------------------------------
// ¿Es caro mi presupuesto?

export interface DentalQuoteRow {
  treatment: string | null
  amount: number | null
  currency: DentalCurrency
}

export interface DentalGap {
  /** Redondeado y sin signo. */
  percent: number
  direction: 'encima' | 'debajo' | 'igual'
}

export function dentalGap(amount: number, base: number): DentalGap | null {
  if (!(base > 0)) return null
  const percent = Math.round((Math.abs(amount - base) / base) * 100)
  if (!percent) return { percent, direction: 'igual' }
  return { percent, direction: amount > base ? 'encima' : 'debajo' }
}

export interface DentalComparison {
  treatment: DentalTreatment
  amount: number
  currency: DentalCurrency
  /** Los precios publicados están en otra moneda: no se convierte ni se compara. */
  otherCurrency: boolean
  /** Contra la AOU, o null si no hay fila, no es el mismo trabajo o deja algo afuera. */
  reference: { amount: number; gap: DentalGap } | null
  /** Contra el rango: adentro, o a cuánto del extremo más cercano. */
  clinics: (DentalRange & { gap: DentalGap | null }) | null
}

export function compareDentalQuote(row: DentalQuoteRow): DentalComparison | null {
  const treatment = dentalTreatment(row.treatment)
  if (!treatment || row.amount === null || !(row.amount > 0)) return null
  const { amount, currency } = row
  const { aou } = treatment
  const base = { treatment, amount, currency }
  if (currency !== treatment.currency)
    return { ...base, otherCurrency: true, reference: null, clinics: null }
  const comparable = aou && !aou.extra && aou.sameJob !== false
  const gap = comparable ? dentalGap(amount, aou.amount) : null
  const range = dentalClinicRange(treatment)
  const edge = range && (amount > range.max ? range.max : amount < range.min ? range.min : null)
  return {
    ...base,
    otherCurrency: false,
    reference: gap && aou ? { amount: aou.amount, gap } : null,
    clinics: range && { ...range, gap: edge === null ? null : dentalGap(amount, edge) },
  }
}

export interface DentalBudget {
  rows: DentalComparison[]
  /** Lo que suma el presupuesto entero, en cada moneda. */
  totals: { UYU: number; USD: number }
  /** Sólo las filas con referencia de la AOU: lo que piden, lo que suma la referencia y la diferencia. */
  compared: { count: number; quoted: number; reference: number; gap: DentalGap } | null
  /** Filas que no entraron en esa cuenta. */
  withoutReference: number
}

export function dentalBudget(rows: readonly DentalQuoteRow[]): DentalBudget {
  const compared = rows.flatMap(row => compareDentalQuote(row) ?? [])
  const totals = { UYU: 0, USD: 0 }
  for (const row of compared) totals[row.currency] += row.amount
  const withReference = compared.filter(row => row.reference)
  const quoted = withReference.reduce((sum, row) => sum + row.amount, 0)
  const reference = withReference.reduce((sum, row) => sum + row.reference!.amount, 0)
  const gap = dentalGap(quoted, reference)
  return {
    rows: compared,
    totals,
    compared: gap && { count: withReference.length, quoted, reference, gap },
    withoutReference: compared.length - withReference.length,
  }
}

// ---------------------------------------------------------------------------------------------------
// Contá cuánto pagaste

export const DENTAL_PLACES = ['particular', 'mutualista', 'facultad', 'plan'] as const
export type DentalPlace = (typeof DENTAL_PLACES)[number]
export const DENTAL_PLACE_LABELS: Readonly<Record<DentalPlace, string>> = {
  particular: 'Dentista o clínica particular',
  mutualista: 'Mutualista',
  facultad: 'Facultad de Odontología',
  plan: 'Plan o seguro dental',
}

/** Con menos personas que esto no se publica ninguna cifra. */
export const DENTAL_MIN_REPORTS = 5
export const DENTAL_MAX_ROWS = 8
/** Un precio de hace más de dos años ya no describe lo que se cobra. */
export const DENTAL_REPORT_MONTHS = 24

/** Los últimos 24 meses como AAAA-MM, del más nuevo al más viejo. */
export function dentalReportMonths(today: string): string[] {
  const last = Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1
  return Array.from({ length: DENTAL_REPORT_MONTHS }, (_, back) => {
    const month = last - back
    return `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}`
  })
}

/** Lo que puede costar de verdad. En dólares la banda es ancha: sólo saca un error de tipeo. */
export function dentalAmountIsPlausible(
  treatment: DentalTreatment,
  amount: unknown,
  currency: DentalCurrency
): amount is number {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return false
  // Gratis puede ser sólo la consulta, como en el directorio (classes/negocios/accept.ts).
  if (amount === 0) return treatment.key === 'consulta'
  const [low, high] = treatment.band
  return currency === 'USD'
    ? amount >= low / 50 && amount <= high / 30
    : amount >= low && amount <= high
}

export type DentalReportField = 'rows' | 'department' | 'place' | 'month'

export interface DentalReport {
  treatment: string
  amount: number
  currency: DentalCurrency
  department: string
  place: DentalPlace
  month: string
}

export function dentalRowIsValid(row: Partial<DentalQuoteRow> | null | undefined): boolean {
  const treatment = dentalTreatment(row?.treatment)
  return (
    !!treatment &&
    DENTAL_CURRENCIES.includes(row!.currency!) &&
    dentalAmountIsPlausible(treatment, row!.amount, row!.currency!)
  )
}

/**
 * Lo que manda el formulario, campo por campo: lo que no está en la lista no pasa. Un tratamiento
 * repetido cuenta una vez, con el primer precio. `errors` son los campos a corregir.
 */
export function dentalReportsOf(
  body: unknown,
  departments: readonly string[],
  today: string
): { reports: DentalReport[] } | { errors: DentalReportField[] } {
  const raw = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const rows = (Array.isArray(raw.rows) ? raw.rows : []) as DentalQuoteRow[]
  const errors: DentalReportField[] = []
  if (!rows.length || rows.length > DENTAL_MAX_ROWS || !rows.every(dentalRowIsValid))
    errors.push('rows')
  if (!departments.includes(raw.department as string)) errors.push('department')
  if (!DENTAL_PLACES.includes(raw.place as DentalPlace)) errors.push('place')
  if (!dentalReportMonths(today).includes(raw.month as string)) errors.push('month')
  if (errors.length) return { errors }
  const seen = new Set<string>()
  return {
    reports: rows.flatMap(({ treatment, amount, currency }) => {
      if (seen.has(treatment!)) return []
      seen.add(treatment!)
      return {
        treatment: treatment!,
        amount: amount!,
        currency,
        department: raw.department as string,
        place: raw.place as DentalPlace,
        month: raw.month as string,
      }
    }),
  }
}

export interface DentalReportSummary {
  treatment: string
  place: DentalPlace
  currency: DentalCurrency
  count: number
  p25: number
  median: number
  p75: number
}

/**
 * Sólo agregados, y sólo con cinco personas distintas: por tratamiento, por lugar y por moneda, porque el
 * ticket de una mutualista y el precio de un particular no son el mismo dato. Una persona cuenta una vez
 * en cada grupo, con lo último que pagó.
 */
export function dentalReportSummary(
  reports: ReadonlyArray<Omit<DentalReport, 'department'> & { person: string }>
): DentalReportSummary[] {
  const groups = new Map<string, Map<string, { month: string; amount: number }>>()
  for (const report of reports) {
    const key = [report.treatment, report.place, report.currency].join('|')
    const people = groups.get(key) ?? new Map<string, { month: string; amount: number }>()
    groups.set(key, people)
    const known = people.get(report.person)
    if (!known || known.month < report.month) people.set(report.person, report)
  }
  return DENTAL_TREATMENTS.flatMap(({ key: treatment }) =>
    DENTAL_PLACES.flatMap(place =>
      DENTAL_CURRENCIES.flatMap(currency => {
        const people = groups.get([treatment, place, currency].join('|'))
        if (!people || people.size < DENTAL_MIN_REPORTS) return []
        const amounts = [...people.values()].map(({ amount }) => amount).sort((a, b) => a - b)
        const quantile = (share: number) => Math.round(quantileSorted(amounts, share))
        return {
          treatment,
          place,
          currency,
          count: amounts.length,
          p25: quantile(0.25),
          median: quantile(0.5),
          p75: quantile(0.75),
        }
      })
    )
  )
}

// ---------------------------------------------------------------------------------------------------
// El ticket de la mutualista

/** Vigencia de la planilla del MSP. */
export const DENTAL_TICKET_MONTH = '2026-07-01'
/** La planilla da el valor sin IVA; las mutualistas que publican el suyo cobran ese valor más 10 %. */
export const DENTAL_TICKET_IVA = 0.1

/**
 * `gratis`: la planilla da $ 0 a los afiliados por FONASA. `menos`: además del tope tiene importes más
 * bajos para algunos grupos, sin decir cuáles. `tope`: sólo tiene el tope.
 */
export type DentalTicketFonasa = 'gratis' | 'menos' | 'tope'
export const DENTAL_TICKET_FONASA_LABELS: Readonly<Record<DentalTicketFonasa, string>> = {
  gratis: 'Gratis',
  menos: 'Algunos pagan menos o nada',
  tope: 'El mismo máximo',
}

export interface DentalTicket {
  /** El id de la mutualista en utils/mutualistaCosts.ts, que es también su página. */
  id: string
  name: string
  /** Máximo autorizado para la consulta odontológica, sin IVA, como está en la planilla. */
  net: number
  fonasa: DentalTicketFonasa
}

const ticket = (
  id: string,
  name: string,
  net: number,
  fonasa: DentalTicketFonasa = 'menos'
): DentalTicket => ({ id, name, net, fonasa })

/** Fila «CONSULTA ODONTOLOGICA» de las 34 hojas de la planilla del MSP de julio de 2026. */
export const DENTAL_TICKETS: readonly DentalTicket[] = [
  ticket('a-espanola', 'ASOCIACION ESPAÑOLA', 781.7846),
  ticket('h-evangelico', 'MUTUALISTA HOSPITAL EVANGELICO', 509.0886),
  ticket('casmu', 'CASMU', 721.764),
  ticket('ccou', 'CCOU', 0, 'gratis'),
  ticket('cudam', 'CUDAM', 0, 'gratis'),
  ticket('cosem', 'COSEM', 762.2038, 'tope'),
  ticket('gremca', 'GREMCA', 442.2563),
  ticket('mucam', 'MUCAM', 732.153, 'gratis'),
  ticket('smi', 'SMI', 543.4038),
  ticket('universal', 'UNIVERSAL', 240.8834, 'gratis'),
  ticket('gremeda', 'GREMEDA', 510.5448),
  ticket('caamepa', 'CAAMEPA', 824.8029),
  ticket('crami', 'CRAMI', 825.5651),
  ticket('comeca', 'COMECA', 511.5836),
  ticket('camcel', 'CAMCEL', 533.7598),
  ticket('camec', 'CAMEC', 262.2226),
  ticket('camoc', 'CAMOC', 637.0806),
  ticket('camedur', 'CAMEDUR', 442.8179),
  ticket('comeflo', 'COMEFLO', 341.5915, 'tope'),
  ticket('comef', 'COMEF', 577.0306),
  ticket('camdel', 'CAMDEL', 564.4048),
  ticket('amdm', 'AMECOM', 880, 'tope'),
  ticket('crame-semmautone', 'CRAME', 740.2573),
  ticket('comepa', 'COMEPA', 371.7734),
  ticket('amedrin', 'AMEDRIN', 553.8404),
  ticket('camy', 'CAMY', 539.5242, 'tope'),
  ticket('casmer', 'CASMER', 601.185, 'tope'),
  ticket('comeri', 'COMERI', 531.6255),
  ticket('comero', 'COMERO', 733.0591),
  ticket('smqsalto', 'SMQS', 631.4878),
  ticket('amsanjose', 'AM SAN JOSÉ', 725.5567),
  ticket('cams', 'CAMS', 539.2945),
  ticket('comta', 'COMTA', 632.3849),
  ticket('iac', 'IAC', 749.3129),
]

export const dentalTicketTotal = ({ net }: Pick<DentalTicket, 'net'>): number =>
  Math.round(net * (1 + DENTAL_TICKET_IVA))

// ---------------------------------------------------------------------------------------------------

export const DENTAL_PRICES_PAGE: ContentPageMeta = {
  path: DENTAL_PATH,
  title: 'Precios de dentista en Uruguay, uno por uno',
  description:
    'Cuánto sale una consulta, una limpieza, un conducto, un implante o los brackets en Uruguay. Compará tu presupuesto con los precios publicados.',
  h1: 'Precios de dentista en Uruguay',
  eyebrow: 'SALUD BUCAL',
  icon: 'mdi-tooth-outline',
  verifiedAt: DENTAL_READ_AT,
  sources: [
    { label: 'Asociación Odontológica Uruguaya: valores de agosto de 2026', url: AOU_URL },
    { label: 'Facultad de Odontología: precios de 2026', url: FACULTY_URL },
    { label: 'Facultad de Odontología: cómo atenderse', url: FACULTY_PATIENTS_URL },
    { label: 'Ministerio de Salud Pública: tickets de julio de 2026', url: MSP_PAGE_URL },
    { label: 'BPS: préstamo para prótesis', url: BPS_LOAN_URL },
    { label: 'SMI: odontología para afiliados por FONASA', url: SMI_DENTAL_URL },
    { label: 'SMI: valores de tickets y órdenes', url: SMI_TICKETS_URL },
    ...Object.values(DENTAL_CLINICS).map(({ name, site }) => ({ label: name, url: site })),
  ],
  sourcesNote:
    'Ninguna clínica pagó por estar en esta página. Un precio publicado puede cambiar antes de que lo volvamos a leer: confirmalo antes de ir.',
  faqs: [
    {
      id: 'consulta',
      question: '¿Cuánto sale una consulta con el dentista en Uruguay?',
      answer:
        'La Asociación Odontológica Uruguaya la pone en $ 1.235 para agosto de 2026. En la Facultad de Odontología la primera consulta es gratis. De las clínicas que publican su precio, una cobra $ 1.200 y otra no la cobra.',
    },
    {
      id: 'brackets',
      question: '¿Cuánto salen los brackets?',
      answer:
        'Dos clínicas de Montevideo publican $ 8.000 por la colocación arriba y abajo y $ 1.500 por cada control mensual. Los controles pesan más que la colocación: doce meses suman $ 18.000.',
    },
    {
      id: 'conducto',
      question: '¿Cuánto sale un tratamiento de conducto?',
      answer:
        'Depende del diente. Los valores de la Asociación Odontológica Uruguaya son $ 6.868 en un diente de adelante, $ 9.119 en un premolar y $ 15.191 en una muela. Dos clínicas publican $ 6.200 y $ 6.600 sin decir en qué diente. En la Facultad sale $ 1.227 con una raíz y $ 2.255 con más de una. El arreglo o la corona que va después se paga aparte.',
    },
    {
      id: 'implante',
      question: '¿Cuánto sale un implante dental?',
      answer:
        'Mirá si el precio incluye la corona. Una clínica de Montevideo publica desde $ 48.000 por el implante con la corona. Otra cobra US$ 615 por el implante y US$ 385 por la corona. En la Facultad el implante sale US$ 310, y el diagnóstico, los pilares y la corona van aparte.',
    },
    {
      id: 'carillas',
      question: '¿Cuánto salen las carillas?',
      answer:
        'No encontramos una clínica particular con nombre y dirección que publique el precio. La Facultad de Odontología cobra entre $ 3.179 y $ 7.216 por diente, según el material.',
    },
    {
      id: 'blanqueamiento',
      question: '¿Cuánto sale un blanqueamiento dental?',
      answer:
        'En el consultorio, dos clínicas publican $ 7.800 y $ 8.500. Con cubetas para hacerlo en casa, una publica $ 4.600. Preguntá cuántas sesiones incluye, porque hay lugares que cobran cada una.',
    },
    {
      id: 'obligatorio',
      question: '¿El dentista tiene que cobrar lo que dice la Asociación Odontológica?',
      answer:
        'No. Son valores para orientar a los odontólogos y cada uno fija su precio. Un presupuesto más alto no es una irregularidad: puede incluir materiales, laboratorio o radiografías que la lista cobra aparte.',
    },
    {
      id: 'mutualista',
      question: '¿La mutualista cubre el dentista?',
      answer:
        'La consulta tiene un ticket con un máximo autorizado, que en julio de 2026 iba de $ 0 a $ 968 con IVA según la institución. Los tratamientos dependen de cada mutualista: preguntá cuáles hace y con qué valor antes de pedir hora.',
      link: { label: 'Ver los tickets de cada mutualista', to: '/tickets-mutualistas-uruguay' },
    },
  ],
  related: [
    {
      to: '/tickets-mutualistas-uruguay',
      label: 'Tickets y órdenes de mutualistas',
      note: 'El máximo de cada consulta y estudio.',
    },
    {
      to: '/cambiar-de-mutualista-uruguay',
      label: 'Cambiar de mutualista',
      note: 'Cuándo se puede y cómo se hace.',
    },
    {
      to: '/carne-de-salud-uruguay',
      label: 'Carné de salud',
      note: 'Dónde sacarlo y cuánto sale.',
    },
  ],
}
