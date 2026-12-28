// /precios-dentista-uruguay: lo que cuesta cada tratamiento según tres fuentes que NO se mezclan ni se
// promedian (la orientación de la AOU, la Facultad de Odontología y las clínicas que publican su
// precio), la comparación de un presupuesto contra esas tres y lo que cuentan los lectores.
//
// Sólo entra un precio leído en la página de quien lo cobra, con nombre y dirección, y vigente. Quedaron
// afuera los sitios sin dentista identificado, los foros y las listas vencidas: el motivo de cada uno
// está en tests/unit/dentalPrices.test.ts, que no los deja volver.
//
// Los precios de las clínicas salen de dos lados: los de abajo, cargados a mano y vueltos a mirar cada
// semana (classes/negocios/dentalCheck.ts), y los que el directorio lee solo (utils/dentalLive.ts).
// `dentalClinicRows` los junta y es lo único que publica la página. Ver docs/app/NEGOCIOS.md.
//
// Módulo puro: lo usan la página, el servidor y los tests.
import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import { quantileSorted } from './scenarioFan'
import { siteId } from './siteId'

export type DentalCurrency = 'UYU' | 'USD'
export const DENTAL_CURRENCIES: readonly DentalCurrency[] = ['UYU', 'USD']

/** El día en que se cargaron a mano los precios de abajo. */
export const DENTAL_READ_AT = '2026-12-27'
export const DENTAL_PATH = '/precios-dentista-uruguay'
export const DENTAL_DIRECTORY_PATH = '/negocios-uruguay/dentistas'

export const AOU_URL =
  'https://web.aou.org.uy/wp-content/uploads/2026/08/Asesoramiento-Colectivizado-agosto-2026-verde.pdf'
/** La edición de mayo: mismo período e iguales importes que la de enero en todo lo que usa la página. */
export const FACULTY_URL =
  'https://odon.edu.uy/sitio/wp-content/uploads/2026/05/Aranceles-2026-Mayo.pdf'
export const FACULTY_PATIENTS_URL = 'https://odon.edu.uy/sitio/pacientes/'
/** La lista de la Facultad rige hasta este día; después la página lo dice. */
export const FACULTY_VALID_TO = '2026-12-31'
export const MSP_PAGE_URL =
  'https://www.gub.uy/ministerio-salud-publica/datos-y-estadisticas/datos/precios-tickets-ordenes-instituciones-asistencia-medica-colectiva-iamc-julio-2026'
/**
 * Las listas oficiales y la página donde aparecería una más nueva. No se leen solas: el job avisa y
 * una persona carga los valores. `named`: lo que dice el nombre del archivo que buscamos.
 */
export const DENTAL_LISTS = [
  {
    id: 'facultad',
    label: 'lista de precios de la Facultad de Odontología',
    url: FACULTY_URL,
    page: FACULTY_PATIENTS_URL,
    named: 'arancel',
    validTo: FACULTY_VALID_TO,
  },
  {
    id: 'aou',
    label: 'valores de la Asociación Odontológica Uruguaya',
    url: AOU_URL,
    page: 'https://web.aou.org.uy/wp-json/wp/v2/media?search=colectivizado&_fields=source_url',
    named: 'colectivizado',
    validTo: null,
  },
  {
    id: 'msp',
    label: 'planilla de tickets de mutualistas del Ministerio de Salud Pública',
    url: MSP_PAGE_URL,
    page: 'https://www.gub.uy/ministerio-salud-publica/datos-y-estadisticas/datos?search_api_views_fulltext=precios+tickets',
    named: 'precios-tickets-ordenes',
    validTo: null,
  },
] as const
export const BPS_LOAN_URL = 'https://www.bps.gub.uy/3491/prestamos-para-protesis.html'
export const SMI_DENTAL_URL = 'https://www.smi.com.uy/mvdcms/Servicios/Fonasa-Odontologia-uc838'
export const SMI_TICKETS_URL =
  'https://www.smi.com.uy/mvdcms/Afiliados/Valores-de-tickets-y-ordenes-Fonasa-Activos-uc89'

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
  tudentista: {
    name: 'Tu Dentista',
    address: '8 de Octubre 2339',
    city: 'Montevideo',
    site: 'https://dentistamontevideo.com.uy/',
  },
  dentaluy: {
    name: 'DentalUY',
    address: 'Eduardo Acevedo 1531',
    city: 'Montevideo',
    site: 'https://agora.red/dentaluy/',
  },
  lumina: {
    name: 'Lumina Dental Sayago',
    address: 'Camino Ariel 4918',
    city: 'Montevideo',
    site: 'https://luminadentalcare.com/',
  },
  ciel: {
    name: 'CIEL Clínicas',
    address: 'Av. Rivera 3784',
    city: 'Montevideo',
    site: 'https://cielclinicas.com/',
  },
  nexora: {
    name: 'Nexora Imagen',
    address: 'Av. Rivera 3784',
    city: 'Montevideo',
    site: 'https://nexoraimagen.uy/',
  },
  fernando: {
    name: 'Clínica San Fernando',
    address: 'Dodera y Ledesma, Edificio San Fernando I, local 001',
    city: 'Maldonado',
    site: 'https://clinicasanfernando.com.uy/',
  },
  piedras: {
    name: 'Consultorio Dental Las Piedras',
    address: 'Av. Artigas 689',
    city: 'Las Piedras',
    site: 'https://www.consultoriodentalaspiedras.com/',
  },
  baranovski: {
    name: 'Implantes Dentales Montevideo',
    address: 'Colonia 1086, apartamento 204',
    city: 'Montevideo',
    site: 'https://www.implantesdentalesmontevideo.com/',
  },
  estetico: {
    name: 'Centro Estético Dental',
    address: 'Colonia 1582',
    city: 'Montevideo',
    site: 'https://centroesteticodental.com.uy/',
  },
  toscas: {
    name: 'Centro Odontológico Las Toscas',
    address: 'Calle 4, entre Central y Calle C',
    city: 'Las Toscas',
    site: 'https://www.centroodontologicolastoscas.com/',
  },
  bmvd: {
    name: 'Clínica Brackets Montevideo',
    address: '26 de Marzo 3379, apartamento 105',
    city: 'Montevideo',
    site: 'https://www.bracketsmontevideo.com.uy/',
  },
  dentalpro: {
    name: 'Dental Pro Cobertura',
    address: 'Av. Alberdi 6253',
    city: 'Montevideo',
    site: 'https://www.dentalprocobertura.com.uy/',
  },
  sonrisa: {
    name: 'Sonrisa',
    address: 'José Ellauri 891',
    city: 'Montevideo',
    site: 'https://sonrisa.com/',
  },
  smartalign: {
    name: 'SmartAlign',
    address: 'Luis Alberto de Herrera 1379',
    city: 'Montevideo',
    site: 'https://smartalign.uy/',
  },
  bdu: {
    name: 'Brackets del Uruguay',
    address: '21 de Setiembre 3035 (y Solís 985, en Pando)',
    city: 'Montevideo',
    site: 'https://bracketsdeluruguay.com/',
  },
  euro: {
    name: 'EURO Clínica Dental',
    address: 'Constituyente 1467, oficina 1709',
    city: 'Montevideo',
    site: 'https://euroodontologia.com.uy/',
  },
  deleste: {
    name: 'Centro Dental del Este',
    address: 'Sarandí 471',
    city: 'Maldonado',
    site: 'https://centrodentaldeleste.com/',
  },
  casefcasmu: {
    name: 'Casefcasmu Servicio Odontológico',
    address: 'Bv. José Batlle y Ordóñez 2891',
    city: 'Montevideo',
    site: 'https://www.casefcasmu.uy/',
  },
  lookdental: {
    name: 'Lookdental',
    address: 'Javier Barrios Amorín 1282 bis',
    city: 'Montevideo',
    site: 'https://lookdentaluy.com/',
  },
  cosmedent: {
    name: 'Cosmedent',
    address: 'Rincón 1303 (y Independencia 814, en Florida)',
    city: 'Paysandú',
    site: 'https://cosmedentuy.com/',
  },
  gso: {
    name: 'Consultorio GSO',
    address: 'Av. Sayago 1117',
    city: 'Montevideo',
    site: 'https://www.instagram.com/gsoodontologico/',
  },
  sonrie: {
    name: 'Sonríe Dental Studio',
    address: '18 de Julio 1025',
    city: 'Maldonado',
    site: 'https://www.instagram.com/sonrie.dental.studio/',
  },
} satisfies Record<string, DentalClinic>

export type DentalClinicId = keyof typeof CLINICS
export const DENTAL_CLINICS: Readonly<Record<DentalClinicId, DentalClinic>> = CLINICS

/**
 * `precio` y `desde` son el precio normal del tratamiento entero y arman el rango. Lo demás nunca entra:
 * una promoción se termina, y una parte del trabajo, un maxilar o una sesión no son el tratamiento.
 */
export type DentalPriceKind = 'precio' | 'desde' | 'parte' | 'por-maxilar' | 'por-sesion' | 'promo'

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
  /** Primer y último día de una promoción con fecha. */
  from?: string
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

type Extra = Partial<Pick<DentalClinicPrice, 'updated' | 'note' | 'from' | 'until'>>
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
      at('tudentista', 1_200, 'precios/', 'precio', { updated: '2026-11' }),
      at('dentaluy', 700, 'servicios/consulta', 'precio', {
        updated: '2026-07',
        note: 'Se deja una seña de $ 350. La de diagnóstico, más corta, $ 500.',
      }),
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
      at('tudentista', 1_800, 'precios/', 'precio', { updated: '2026-11' }),
      at('casefcasmu', 1_573, 'servicios/', 'precio', { note: 'Para quien no es socio.' }),
      at('lumina', 1_500, '', 'desde'),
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
      at('tudentista', 1_900, 'precios/', 'precio', {
        updated: '2026-11',
        note: 'Con retiro de sarro.',
      }),
      at('dentaluy', 1_200, 'servicios/limpieza-dental-completa', 'precio', { updated: '2026-07' }),
      at('lumina', 1_300, '', 'precio', { note: 'Con ultrasonido.' }),
      at('gso', 1_500, 'p/DfX3JrcFnZa/', 'precio', { updated: '2026-11', note: 'Sarro y pulido.' }),
      at('toscas', 1_700, 'service-page/limpieza-dental-1', 'precio', { updated: '2026-03' }),
      at('cosmedent', 890, '', 'promo', {
        note: 'En Paysandú. En Florida, dos limpiezas por $ 1.780.',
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
      at('tudentista', 2_800, 'precios/', 'precio', { updated: '2026-11', note: 'Con resina.' }),
      at('gso', 1_900, 'p/DfX3JrcFnZa/', 'precio', { updated: '2026-11', note: 'Con resina.' }),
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
    clinics: [
      at('tudentista', 2_500, 'precios/', 'precio', { updated: '2026-11' }),
      at('gso', 2_100, 'p/DfX3JrcFnZa/', 'precio', { updated: '2026-11' }),
      at('lumina', 1_300, '', 'desde'),
    ],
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
    clinics: [
      at('tudentista', 6_900, 'precios/', 'precio', {
        updated: '2026-11',
        note: 'No dice si es una muela retenida.',
      }),
    ],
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
    clinics: [at('tudentista', 7_500, 'precios/', 'precio', { updated: '2026-11' })],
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
    clinics: [at('tudentista', 11_500, 'precios/', 'precio', { updated: '2026-11' })],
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
    note: 'Acá van las clínicas que publican un solo precio, sin decir en qué diente. La AOU va de $ 6.868 a $ 15.191 según cuál sea.',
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
      at('tudentista', 25_000, 'precios/', 'precio', { updated: '2026-11' }),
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
      at('tudentista', 53_500, 'precios/', 'precio', {
        updated: '2026-11',
        note: 'Con corona de zirconio.',
      }),
      at('baranovski', 58_500, 'sobre-mi/', 'precio', {
        note: 'Con corona de zirconia. Con corona de acrílico, $ 45.500.',
      }),
      at('baranovski', 53_500, 'sobre-mi/', 'promo', { note: 'Con corona de zirconia.' }),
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
      at('tudentista', 9_900, 'precios/', 'precio', {
        updated: '2026-11',
        note: 'Metálicos. Los cerámicos, $ 16.900.',
      }),
      at('sonrisa', 16_500, 'brackets', 'precio', {
        updated: '2026-11',
        note: 'Metálicos, arriba y abajo. Los cerámicos, $ 20.000.',
      }),
      at('lumina', 2_000, 'protesis-y-brackets', 'precio', { note: 'Metálicos, arriba y abajo.' }),
      at('sonrie', 5_500, 'p/De-iDlQs5TU/', 'promo', {
        updated: '2026-10',
        note: 'Metálicos, arriba y abajo, con una limpieza.',
      }),
      at('lookdental', 1_500, '', 'promo', {
        note: 'Arriba y abajo, con una limpieza. Es una promoción de Navidad.',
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
      at('tudentista', 2_200, 'precios/', 'precio', { updated: '2026-11' }),
      at('sonrisa', 1_800, 'brackets', 'precio', {
        updated: '2026-11',
        note: 'Con cerámicos, $ 2.000.',
      }),
      at('dentaluy', 1_600, 'servicios/ajuste-ortodoncia', 'precio', { updated: '2026-07' }),
      at('piedras', 1_700, 'service-page/ortodoncia'),
      at('bmvd', 2_500, ''),
    ],
    note: 'Se paga cada mes que dura el tratamiento. Preguntá cuántos calculan.',
  },
  {
    key: 'alineadores',
    service: 'alineadores',
    label: 'Alineadores invisibles',
    currency: 'UYU',
    band: [15_000, 250_000],
    aou: null,
    faculty: null,
    clinics: [
      at('tudentista', 89_000, 'precios/', 'precio', {
        updated: '2026-11',
        note: 'Tratamiento completo.',
      }),
      at('bdu', 55_200, 'alineadores', 'desde', {
        note: 'En 12 cuotas. Los tratamientos más largos, $ 67.200 y $ 90.000. Cada control, $ 2.900.',
      }),
      at('smartalign', 70_800, '', 'promo', { note: 'Son 12 cuotas de $ 5.900, todo incluido.' }),
      at('sonrisa', 53_940, 'precios', 'promo', {
        updated: '2026-11',
        until: '2026-12-31',
        note: 'En 12 cuotas. El plan más completo, $ 65.504. Un solo maxilar, $ 45.200.',
      }),
    ],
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
      at('tudentista', 7_900, 'precios/', 'precio', { updated: '2026-11' }),
      at('dentaluy', 6_500, 'servicios/blanqueamiento-dental', 'precio', {
        updated: '2026-07',
        note: 'Un turno de 20 minutos.',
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
    clinics: [
      at('tudentista', 22_000, 'precios/', 'precio', {
        updated: '2026-11',
        note: 'De porcelana. De resina, $ 6.500.',
      }),
    ],
    note: 'El precio es el de zirconia. En la Facultad, la de resina hecha en laboratorio sale $ 3.179.',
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
      at('ciel', 13_300, 'protesis-dentales-montevideo/', 'precio', { note: 'De acrílico.' }),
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
        from: '2027-01-01',
        until: '2027-01-31',
        note: 'De uno a cuatro dientes. Con débito, efectivo o transferencia.',
      }),
      at('tudentista', 11_000, 'precios/', 'precio', {
        updated: '2026-11',
        note: 'De acrílico. No dice cuántos dientes.',
      }),
      at('ciel', 4_900, 'protesis-dentales-montevideo/', 'desde', { note: 'Con un solo diente.' }),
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
        from: '2027-01-01',
        until: '2027-01-31',
        note: 'Arriba o abajo. Con débito, efectivo o transferencia.',
      }),
      at('tudentista', 18_500, 'precios/', 'precio', { updated: '2026-11' }),
      at('ciel', 19_800, 'protesis-dentales-montevideo/'),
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
      at('tudentista', 16_500, 'precios/', 'precio', { updated: '2026-11' }),
      at('ciel', 5_500, 'protesis-dentales-montevideo/', 'desde', {
        note: 'Con un solo diente. La más grande, $ 15.690.',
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
      at('tudentista', 1_800, 'precios/', 'precio', {
        updated: '2026-11',
        note: 'Con limpieza y flúor.',
      }),
      at('piedras', 1_500, 'book-online'),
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
    clinics: [
      at('tudentista', 6_500, 'precios/', 'precio', {
        updated: '2026-11',
        note: 'Placa de descanso.',
      }),
    ],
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
    clinics: [
      at('nexora', 968, 'estudios/ortopantomografia/', 'desde', {
        note: 'La infantil, desde $ 792.',
      }),
      at('fernando', 1_360, 'ortopantomografia/', 'desde', {
        note: 'En efectivo y con envío digital.',
      }),
    ],
  },
  {
    key: 'plan-individual',
    service: 'plan',
    label: 'Plan dental para una persona',
    currency: 'UYU',
    unit: 'por mes',
    band: [150, 8_000],
    aou: null,
    faculty: null,
    clinics: [
      at('estetico', 409, 'precios/'),
      at('deleste', 300, 'socios.html', 'precio', { note: 'Sólo da descuentos.' }),
      at('dentalpro', 950, '', 'desde', {
        updated: '2026-12',
        note: 'Hay otros de $ 1.550 y $ 4.900, con más cosas incluidas.',
      }),
      at('euro', 975, ''),
      at('euro', 488, '', 'promo', { note: 'Los primeros tres meses.' }),
    ],
    note: 'Hay planes que incluyen consultas y limpiezas y otros que sólo dan un descuento. Preguntá qué entra, qué copago tiene y desde cuándo lo podés usar.',
  },
  {
    key: 'plan-familiar',
    service: 'plan',
    label: 'Plan dental familiar',
    currency: 'UYU',
    unit: 'por mes',
    band: [150, 8_000],
    aou: null,
    faculty: null,
    clinics: [
      at('estetico', 511, 'precios/', 'precio', { note: 'Dos personas. De tres a cinco, $ 763.' }),
      at('deleste', 590, 'socios.html', 'precio', {
        note: 'Hasta cinco personas. Sólo da descuentos.',
      }),
      at('dentalpro', 2_450, '', 'precio', {
        updated: '2026-12',
        note: 'Dos adultos y dos menores.',
      }),
      at('euro', 1_885, ''),
      at('euro', 943, '', 'promo', { note: 'Los primeros tres meses.' }),
      at('bmvd', 2_800, '', 'precio', { note: 'Hasta tres hijos mayores de 12 años.' }),
    ],
    note: 'Contá cuántas personas entran: el número cambia en cada clínica.',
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

// ---------------------------------------------------------------------------------------------------
// Los precios de las clínicas que se publican hoy

/** Un precio que nadie volvió a ver en este tiempo sale de la página. */
export const DENTAL_MAX_AGE_DAYS = 100
/** En una sola revisión puede faltar por una página a medio cargar. */
export const DENTAL_MAX_MISSES = 2

/** Un precio que el directorio leyó en el sitio de la clínica (utils/dentalLive.ts). */
export interface DentalLivePrice {
  service: string
  /** null si lo que dice la clínica no alcanza para saber cuál es. */
  treatment: string | null
  label: string
  amount: number
  currency: DentalCurrency
  kind: Extract<DentalPriceKind, 'precio' | 'desde' | 'parte' | 'promo'>
  url: string
  readAt: string
  name: string
  address: string
  city: string
  /** Su ficha en el directorio. */
  ficha: string
}

/** Lo que encontró la revisión semanal de un precio cargado a mano. */
export interface DentalCheck {
  id: string
  /** El día de la última revisión, haya contestado o no. */
  askedAt: string
  /** El último día en que el monto seguía escrito en la página. */
  okAt: string | null
  /** Revisiones seguidas en que la página contestó y ya no lo decía. */
  misses: number
}

export interface DentalPublished {
  live: DentalLivePrice[]
  checks: DentalCheck[]
}
/** Lo que hay si la API no contesta: quedan los precios cargados a mano. */
export const dentalNothingLive = (): DentalPublished => ({ live: [], checks: [] })

/** Con el monto adentro: un precio corregido a mano empieza su revisión de cero. */
export const dentalPriceId = (
  treatment: string,
  { clinic, amount }: Pick<DentalClinicPrice, 'clinic' | 'amount'>
): string => `${treatment}|${clinic}|${amount}`

const pageOf = (url: string) => siteId(url) + new URL(url).pathname.replace(/\/$/, '')

const daysOld = (day: string, today: string) => (Date.parse(today) - Date.parse(day)) / 86_400_000
const isRecent = (day: string, today: string) => daysOld(day, today) <= DENTAL_MAX_AGE_DAYS
const isWhole = (kind: DentalPriceKind) => kind === 'precio' || kind === 'desde'

export interface DentalClinicRow {
  /** null si la clínica nombra un trabajo que no es ninguno de los de la página: no se compara. */
  key: string | null
  service: string
  /** El nombre del tratamiento. */
  treatment: string
  amount: number
  currency: DentalCurrency
  kind: DentalPriceKind
  unit?: string
  host: string
  name: string
  address: string
  city: string
  url: string
  ficha?: string
  note?: string
  until?: string
  /** El último día en que el precio estaba escrito en la página de la clínica. */
  seenAt: string
}

/** El mismo trabajo: «consulta de niños» puede venir como consulta o como odontopediatría. */
const isTheSame = (
  one: Pick<DentalLivePrice, 'service' | 'treatment'>,
  { key, service }: { key: string | null; service: string }
) => one.service === service || (!!key && one.treatment === key)

const CLINIC_NAMES = new Map(Object.values(DENTAL_CLINICS).map(c => [siteId(c.site), c.name]))
const ORDER = DENTAL_TREATMENTS.map(({ key }) => key as string | null)
/** En el orden de los tratamientos; al final lo que no se compara y las consultas gratis. */
const rowOrder = ({ key, amount }: DentalClinicRow) =>
  (amount ? 0 : 1_000) + (key ? ORDER.indexOf(key) : 500)

/**
 * Cada precio que se publica hoy, uno por clínica y tratamiento. Uno cargado a mano se cae si venció, si
 * la revisión no lo encontró dos veces seguidas o si hace 100 días que nadie lo ve. Si el directorio leyó
 * el mismo monto, lo confirma; si leyó otro, vale el que se vio último. Lo que el directorio sabe a medias
 * (una parte del trabajo, o un trabajo que no sabemos cuál es) no va al lado del precio que ya está.
 */
export function dentalClinicRows(
  today: string,
  { live, checks }: DentalPublished = dentalNothingLive()
): { regular: DentalClinicRow[]; promos: DentalClinicRow[] } {
  const byId = new Map(checks.map(check => [check.id, check]))
  const seenOn = (treatment: string, price: DentalClinicPrice) =>
    [price.readAt, byId.get(dentalPriceId(treatment, price))?.okAt ?? ''].sort().at(-1)!
  const isOff = ({ from, until }: DentalClinicPrice) =>
    (!!from && today < from) || (!!until && today > until)
  /** El día de la última revisión, si el monto ya faltó dos veces seguidas. */
  const goneAt = (treatment: string, price: DentalClinicPrice) => {
    const check = byId.get(dentalPriceId(treatment, price))
    return check && check.misses >= DENTAL_MAX_MISSES ? check.askedAt : ''
  }
  const found = live
    .filter(price => isRecent(price.readAt, today))
    .map(price => ({ ...price, host: siteId(price.url) }))
    // Una promoción que no empezó o ya terminó, o un monto que la revisión dejó de encontrar en esa misma página
    // después de que el directorio la leyera, no vuelve por acá.
    .filter(one =>
      DENTAL_TREATMENTS.every(treatment =>
        treatment.clinics.every(
          price =>
            price.amount !== one.amount ||
            !isTheSame(one, treatment) ||
            siteId(price.url) !== one.host ||
            !(
              isOff(price) ||
              (pageOf(price.url) === pageOf(one.url) && one.readAt <= goneAt(treatment.key, price))
            )
        )
      )
    )

  const byHand = DENTAL_TREATMENTS.flatMap(({ key, service, label, currency, unit, clinics }) =>
    clinics.flatMap((price): DentalClinicRow[] => {
      if (isOff(price)) return []
      const { site, ...clinic } = DENTAL_CLINICS[price.clinic]
      const host = siteId(site)
      const theirs = found.filter(one => one.host === host)
      const same = theirs.find(
        one =>
          isTheSame(one, { key, service }) &&
          one.amount === price.amount &&
          one.currency === currency
      )
      const replaced = theirs.some(
        one =>
          one.treatment === key &&
          one.readAt > seenOn(key, price) &&
          (one.kind === 'promo') === (price.kind === 'promo') &&
          (isWhole(one.kind) || !isWhole(price.kind))
      )
      if (!same && (replaced || goneAt(key, price))) return []
      const seenAt = [seenOn(key, price), same?.readAt ?? ''].sort().at(-1)!
      if (!isRecent(seenAt, today)) return []
      const { amount, kind, url, note, until } = price
      const row = { key, service, treatment: label, amount, currency, kind, unit, url, note, until }
      return [{ ...row, ...clinic, host, seenAt, ficha: same?.ficha }]
    })
  )

  const fromDirectory = found.flatMap((price): DentalClinicRow[] => {
    const { treatment: key, service, label, amount, currency, kind, host } = price
    const { url, address, city, ficha, readAt } = price
    const known = byHand.some(
      row =>
        row.host === host &&
        isTheSame(price, row) &&
        (row.amount === amount ||
          ((!key || row.key === key) && (row.kind === 'promo') === (kind === 'promo')))
    )
    if (known) return []
    const treatment = dentalTreatment(key)
    return [
      {
        key,
        service,
        treatment: treatment?.label ?? label,
        amount,
        currency,
        kind,
        unit: treatment?.unit,
        host,
        name: CLINIC_NAMES.get(host) ?? price.name,
        address,
        city,
        url,
        ficha,
        // «Prótesis» no agrega nada al lado de «Prótesis completa».
        note: treatment && !treatment.label.includes(label) ? label : undefined,
        seenAt: readAt,
      },
    ]
  })

  const rows = [...byHand, ...fromDirectory].sort((a, b) => rowOrder(a) - rowOrder(b))
  return {
    regular: rows.filter(row => row.kind !== 'promo'),
    promos: rows.filter(row => row.kind === 'promo'),
  }
}

export interface DentalRange {
  min: number
  max: number
  /** Clínicas distintas. */
  count: number
  /** Alguna publica un «desde»: el precio final puede ser mayor. */
  from: boolean
}

/** El rango de los precios normales de lo publicado. Promociones, partes, maxilares y sesiones no entran. */
export function dentalClinicRange(
  { key, currency }: Pick<DentalTreatment, 'key' | 'currency'>,
  rows: readonly DentalClinicRow[]
): DentalRange | null {
  const normal = rows.filter(
    row => row.key === key && row.currency === currency && isWhole(row.kind)
  )
  if (!normal.length) return null
  const amounts = normal.map(row => row.amount)
  return {
    min: Math.min(...amounts),
    max: Math.max(...amounts),
    count: new Set(normal.map(row => row.host)).size,
    from: normal.some(row => row.kind === 'desde'),
  }
}

export const DENTAL_KIND_LABELS: Readonly<Record<DentalPriceKind, string>> = {
  precio: 'Precio normal',
  desde: 'Desde',
  parte: 'Una parte del trabajo',
  'por-maxilar': 'Por maxilar',
  'por-sesion': 'Por sesión',
  promo: 'Promoción',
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

/** `published`: los precios normales que muestra la página (`dentalClinicRows`). */
export function compareDentalQuote(
  row: DentalQuoteRow,
  published: readonly DentalClinicRow[]
): DentalComparison | null {
  const treatment = dentalTreatment(row.treatment)
  if (!treatment || row.amount === null || !(row.amount > 0)) return null
  const { amount, currency } = row
  const { aou } = treatment
  const base = { treatment, amount, currency }
  if (currency !== treatment.currency)
    return { ...base, otherCurrency: true, reference: null, clinics: null }
  const comparable = aou && !aou.extra && aou.sameJob !== false
  const gap = comparable ? dentalGap(amount, aou.amount) : null
  const range = dentalClinicRange(treatment, published)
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

export function dentalBudget(
  rows: readonly DentalQuoteRow[],
  published: readonly DentalClinicRow[]
): DentalBudget {
  const compared = rows.flatMap(row => compareDentalQuote(row, published) ?? [])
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
        '- Asociación Odontológica Uruguaya: $ 1.235, el valor de agosto de 2026.\n- Facultad de Odontología: la primera consulta es gratis.',
    },
    {
      id: 'brackets',
      question: '¿Cuánto salen los brackets?',
      answer:
        'Se pagan dos cosas: la colocación y el control de cada mes. Multiplicá el control por los meses que te calculan.\n- Facultad de Odontología, en 2026: $ 12.179 la aparatología fija.',
    },
    {
      id: 'conducto',
      question: '¿Cuánto sale un tratamiento de conducto?',
      answer:
        'Depende del diente. El arreglo o la corona que va después se paga aparte.\n- Asociación Odontológica Uruguaya: $ 6.868 en un diente de adelante, $ 9.119 en un premolar y $ 15.191 en una muela.\n- Facultad de Odontología, en 2026: $ 1.227 con una raíz y $ 2.255 con más de una.',
    },
    {
      id: 'implante',
      question: '¿Cuánto sale un implante dental?',
      answer:
        'Mirá si el precio incluye la corona.\n- Facultad de Odontología, en 2026: US$ 310. El diagnóstico, los pilares y la corona van aparte.',
    },
    {
      id: 'carillas',
      question: '¿Cuánto salen las carillas?',
      answer:
        '- Facultad de Odontología, en 2026: entre $ 3.179 y $ 7.216 por diente, según el material.',
    },
    {
      id: 'blanqueamiento',
      question: '¿Cuánto sale un blanqueamiento dental?',
      answer:
        'Depende de si es en el consultorio o en casa. Preguntá cuántas sesiones incluye, porque hay lugares que cobran cada una.',
    },
    {
      id: 'obligatorio',
      question: '¿El dentista tiene que cobrar lo que dice la Asociación Odontológica?',
      answer:
        'No. Son valores para orientar a los odontólogos y cada uno fija su precio.\nUn presupuesto más alto no es una irregularidad: puede incluir materiales, laboratorio o radiografías que la lista cobra aparte.',
    },
    {
      id: 'mutualista',
      question: '¿La mutualista cubre el dentista?',
      answer:
        '- La consulta tiene un ticket con un máximo autorizado: en julio de 2026 iba de $ 0 a $ 968 con IVA, según la institución.\n- Los tratamientos dependen de cada mutualista: preguntá cuáles hace y a qué valor antes de pedir hora.',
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

/** Lo que cada pregunta dice de las clínicas, que cambia con lo publicado: cómo empieza y de qué tratamiento. */
const FAQ_CLINICS: Readonly<Record<string, readonly (readonly [string, string])[]>> = {
  consulta: [['En consultorios particulares', 'consulta']],
  brackets: [
    ['Por la colocación arriba y abajo', 'brackets'],
    ['Por cada control', 'brackets-control'],
  ],
  conducto: [['Sin decir en qué diente', 'conducto']],
  implante: [
    ['Con la corona', 'implante-corona'],
    ['Sin la corona', 'implante'],
  ],
  carillas: [['En consultorios particulares', 'carillas']],
  blanqueamiento: [
    ['En el consultorio', 'blanqueamiento-consultorio'],
    ['Con cubetas para hacerlo en casa', 'blanqueamiento-casa'],
  ],
}

/** «Por cada control, 2 clínicas publican $ 1.500.» Vacío si hoy ninguna lo publica. */
function clinicsSentence(
  [start, key]: readonly [string, string],
  rows: readonly DentalClinicRow[]
): string[] {
  const treatment = dentalTreatment(key)!
  const range = dentalClinicRange(treatment, rows)
  if (!range) return []
  const [min, max] = [range.min, range.max].map(amount => dentalMoney(amount, treatment.currency))
  const price =
    range.max === 0
      ? 'que es gratis'
      : range.min === 0
        ? `su precio: va de gratis a ${max}`
        : range.min === range.max
          ? `${range.from ? 'desde ' : ''}${min}`
          : `entre ${min} y ${max}`
  return [
    `- ${start}, ${range.count === 1 ? 'una clínica publica' : `${range.count} clínicas publican`} ${price}.`,
  ]
}

/** Las preguntas con las respuestas al día: lo de las clínicas sale de los precios normales publicados. */
export const dentalFaqs = (rows: readonly DentalClinicRow[]): FaqItem[] =>
  DENTAL_PRICES_PAGE.faqs!.map(faq => ({
    ...faq,
    answer: [
      faq.answer,
      ...(FAQ_CLINICS[faq.id ?? ''] ?? []).flatMap(clinics => clinicsSentence(clinics, rows)),
    ].join('\n'),
  }))
