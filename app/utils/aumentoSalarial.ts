// El aumento de sueldos de enero en Uruguay: quién lo cobra, cuánto se sabe hoy y dónde se publica
// lo que falta. Catálogo puro que compone `/guias/aumento-salarial-uruguay`
// (`utils/guideAumentoSalarial.ts`), con la misma arquitectura que `aumentoJubilaciones.ts`: las
// cifras, las fechas y las fuentes viven acá y la guía las redacta con condicionales.
//
// LO QUE SE VERIFICÓ EL 2026-12-07, cada cosa en su documento primario:
//   - Lineamientos del Poder Ejecutivo para la 11.ª ronda (MTSS, 3/7/2025, el PDF de la
//     presentación): convenios a dos años, ajustes semestrales por nivel de salario, la tabla de
//     cuatro ajustes (julio 2025 a enero 2027) y los correctivos sólo para los niveles 1 y 2.
//   - Grupo 21 (servicio doméstico): acta del 6/7/2026 publicada por el MTSS el 8/7/2026, con el
//     ajuste y los mínimos del 1/1/2027. Grupo 19 subgrupo residual: acta del 15/7/2026.
//   - Grupo 9 subgrupo 01 (construcción): acta del 14/8/2026, ajustes cada 1.º de abril.
//   - Funcionarios: Ley 20.446 art. 4 y Decreto 10/026 (el 4,5 % de 2026).
//   - Salario mínimo: Decreto 319/025 (2026). El de 2027 todavía no existe.
//   - IPC de noviembre de 2026 (INE, 3/12/2026).
// NO se leyeron las actas de comercio (Grupo 10) ni de los grupos rurales: la guía no da cifras
// de esos grupos y manda a la página del MTSS.
//
// CUANDO SALGA UN DATO DE 2027 se cargan SÓLO las constantes `PUBLICO_2027_*`, `SMN_2027_*` o
// `IPC_2026_*` de abajo: el título no cambia y la descripción, la prosa y las preguntas se
// recomponen solas. Módulo PURO: sin imports de Vue/Nuxt, para que vitest lo cargue en node.

import {
  aumJubFecha,
  aumJubFechaCorta,
  formatAumJubPct,
  formatAumJubUyu,
} from './aumentoJubilaciones'
import { AJUSTE_PASIVIDADES_2026_PCT } from './bpsFigures2026'
import { DOMESTIC_WORK_CATEGORIES } from './domesticWork'
import { SMN_2026 } from './lowWage'

/** Día en que se leyeron todas las fuentes de este archivo. */
export const AUMSAL_VERIFIED_AT = '2026-12-17'

/** El año del aumento que contesta la guía; el título lo toma de acá. */
export const AUMSAL_ANIO = 2027

/** Un porcentaje con coma decimal y espacio, como el resto de las guías: `3.5` → `'3,5 %'`. */
export const formatAumSalPct = formatAumJubPct
/** Pesos con punto de miles: `33173` → `'$ 33.173'`. */
export const formatAumSalUyu = formatAumJubUyu
/** `'2026-07-06'` → `'6 de julio de 2026'`. */
export const aumSalFecha = aumJubFecha
/** `'2026-07-06'` → `'6/7/2026'`. */
export const aumSalFechaCorta = aumJubFechaCorta

// ---------------------------------------------------------------------------
// Sector privado: la pauta del Poder Ejecutivo (11.ª ronda)
// ---------------------------------------------------------------------------

export const LINEAMIENTOS_NOTICIA_URL =
  'https://www.gub.uy/ministerio-trabajo-seguridad-social/comunicacion/noticias/gobierno-presento-lineamientos-nueva-ronda-salarial-foco-empleo-salarios'
export const LINEAMIENTOS_PDF_URL =
  'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/documentos/noticias/2025%2007%2003%20Lineamientos%20para%20CCSS%2011a%20Ronda.pdf'
/** Día en que el Poder Ejecutivo presentó los lineamientos (noticia del MTSS). */
export const LINEAMIENTOS_FECHA = '2025-07-03'
/** Mesas y trabajadores que abarca la ronda, según la misma noticia. */
export const LINEAMIENTOS_MESAS = 185
export const LINEAMIENTOS_TRABAJADORES = 745000

/** Un nivel de la pauta: su franja de sueldo nominal y sus cuatro ajustes. */
export interface AumSalNivel {
  readonly nivel: 1 | 2 | 3
  /** Sueldo nominal desde, en pesos (null = desde cero). */
  readonly desde: number | null
  /** Sueldo nominal hasta, en pesos (null = sin tope). */
  readonly hasta: number | null
  /** Parte de los trabajadores amparados, en porcentaje (aproximado, como lo dice el PDF). */
  readonly cubrePct: number
  readonly julio2025Pct: number
  readonly enero2026Pct: number
  readonly julio2026Pct: number
  readonly enero2027Pct: number
}

/**
 * La tabla «Ajustes diferenciales según nivel» del PDF de los lineamientos (MTSS, 3/7/2025, leída
 * el 2026-12-07). Las franjas son las de la presentación; el PDF dice que «se ajustan al año de
 * iniciado el convenio según variación del IPC», así que cada acta trae las suyas actualizadas.
 */
export const LINEAMIENTOS_NIVELES: readonly AumSalNivel[] = Object.freeze([
  {
    nivel: 1,
    desde: null,
    hasta: 38950,
    cubrePct: 30,
    julio2025Pct: 3.3,
    enero2026Pct: 3.6,
    julio2026Pct: 2.8,
    enero2027Pct: 3.5,
  },
  {
    nivel: 2,
    desde: 38951,
    hasta: 165228,
    cubrePct: 64,
    julio2025Pct: 2.5,
    enero2026Pct: 3.3,
    julio2026Pct: 1.9,
    enero2027Pct: 3.2,
  },
  {
    nivel: 3,
    desde: 165229,
    hasta: null,
    cubrePct: 6,
    julio2025Pct: 1.6,
    enero2026Pct: 2.9,
    julio2026Pct: 1.7,
    enero2027Pct: 2.7,
  },
])

/** Margen de tolerancia del correctivo intermedio (año 1, IPC con exclusiones), en puntos. */
export const LINEAMIENTOS_MARGEN_NIVEL_1 = 0.5
export const LINEAMIENTOS_MARGEN_NIVEL_2 = 1

// ---------------------------------------------------------------------------
// Sector privado: actas firmadas que se leyeron
// ---------------------------------------------------------------------------

/** Página del MTSS que lista los grupos y subgrupos, cada uno con sus actas fechadas. */
export const MTSS_CONSEJOS_URL =
  'https://www.gub.uy/ministerio-trabajo-seguridad-social/tematica/consejos-salarios-negociacion-colectiva'
/** Consulta gratuita del MTSS sobre el acuerdo de cada sector. */
export const MTSS_CONSULTAS_URL =
  'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/consultas-laborales-salariales-via-web'

/** Una franja de un acta: hasta cuánto (en pesos) cubre y qué ajuste tiene el 1/1/2027. */
export interface AumSalFranja {
  readonly hasta: number | null
  readonly enero2027Pct: number
}

/**
 * Grupo 21, servicio doméstico. Acta del Consejo de Salarios del 6/7/2026 (publicada por el MTSS
 * el 8/7/2026, «Ajustes y categorías julio 2026 y enero 2027»), cláusulas tercera, séptima y
 * octava. Aplica sobre los acuerdos del 5/12/2025 (Diario Oficial del 16/12/2025).
 */
export const GRUPO21 = Object.freeze({
  actaFecha: '2026-07-06',
  acuerdoBaseFecha: '2025-12-05',
  acuerdoBaseUrl: 'https://www.impo.com.uy/bases/otras-normas-originales/SN20251216006-2025',
  pageUrl:
    'https://www.gub.uy/ministerio-trabajo-seguridad-social/politicas-y-gestion/ajustes-categorias-julio-2026-enero-2027',
  pdfUrl:
    'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-07/Grupo%2021%20-%20Ajustes%20y%20categor%C3%ADas.pdf',
  /** IPC general del 1/7/2025 al 30/6/2026 con el que el acta actualizó las franjas. */
  ipcFranjasPct: 4.25,
  /** Franjas mensuales por 44 horas, actualizadas al 1/7/2026 (cláusula tercera). */
  franjas: Object.freeze([
    { hasta: 37223, enero2027Pct: 3.5 },
    { hasta: 157902, enero2027Pct: 3.2 },
    { hasta: null, enero2027Pct: 2.7 },
  ] as AumSalFranja[]),
  /** Valor hora de las mismas franjas. */
  franjasHora: Object.freeze([196, 831] as number[]),
  /** Mínimos desde el 1/1/2027 hasta el 30/6/2027 (cláusula octava). */
  minimosEnero2027: Object.freeze([
    { slug: 'general', name: 'General', mensual: 33173, hora: 175 },
    { slug: 'cocina', name: 'Cocina', mensual: 34979, hora: 184 },
    { slug: 'cuidados', name: 'Cuidados', mensual: 36106, hora: 190 },
  ] as const),
  minimosHasta: '2027-06-30',
})

/** Los mínimos de julio de 2026 son los de `domesticWork.ts` (BPS R 14/2026, iguales al acta). */
export const GRUPO21_MINIMOS_JULIO_2026 = DOMESTIC_WORK_CATEGORIES

/**
 * Grupo 19 «Servicios profesionales, técnicos, especializados y aquellos no incluidos en otros
 * grupos», subgrupo residual. Acta del 15/7/2026 (publicada por el MTSS el 28/7/2026), cláusula
 * tercera: ajuste del 1/1/2027 sobre los mínimos y sobrelaudos vigentes al 31/12/2026, con el
 * nivel medido sobre lo vigente al 30/6/2026.
 */
export const GRUPO19_RESIDUAL = Object.freeze({
  actaFecha: '2026-07-15',
  acuerdoBaseFecha: '2025-12-26',
  pageUrl: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/tematica/residual-0',
  pdfUrl:
    'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-07/19%20Residual.pdf',
  franjas: Object.freeze([
    { hasta: 40607, enero2027Pct: 3.5 },
    { hasta: 172257, enero2027Pct: 3.2 },
    { hasta: null, enero2027Pct: 2.7 },
  ] as AumSalFranja[]),
  /** Jornal de las mismas franjas. */
  franjasJornal: Object.freeze([1624, 6890] as number[]),
})

/**
 * Grupo 9 subgrupo 01, industria de la construcción. Acta del 14/8/2026 (publicada por el MTSS el
 * 17/8/2026), artículos 3 y 4: vigencia del 1/4/2026 al 31/3/2031, ajustes cada 1.º de abril, el
 * primero de 5,17 %. NO tiene ajuste el 1.º de enero.
 */
export const GRUPO9_SUB01 = Object.freeze({
  actaFecha: '2026-08-14',
  pageUrl:
    'https://www.gub.uy/ministerio-trabajo-seguridad-social/tematica/1-industria-instalaciones-construccion',
  pdfUrl:
    'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-08/9.1.pdf',
  vigenciaDesde: '2026-04-01',
  vigenciaHasta: '2031-03-31',
  proximoAjuste: '2027-04-01',
  abril2026Pct: 5.17,
})

// ---------------------------------------------------------------------------
// Funcionarios públicos (Administración Central)
// ---------------------------------------------------------------------------

/**
 * Ley 20.446 (Presupuesto 2025-2029), art. 4, promulgada el 16/12/2025: el ajuste del 1/1/2027 se
 * hace «tomando en cuenta la meta de inflación» del Comité de Coordinación Macroeconómica (CCM) y
 * suma un correctivo si el IPC con exclusiones de 2026 supera el 4,5 % de 2026 más 0,5 de margen.
 * Rige también para los organismos de los arts. 220 y 221 de la Constitución.
 */
export const LEY_PRESUPUESTO_URL = 'https://www.impo.com.uy/bases/leyes/20446-2025/4'
export const PUBLICO_2026_PCT = 4.5
export const PUBLICO_MARGEN_CORRECTIVO_2027 = 0.5

/** Decreto 10/026: 4,5 % desde el 1/1/2026, promulgado el 15/1/2026 y publicado el 22/1/2026. */
export const PUBLICO_2026_NORMA = 'Decreto 10/026'
export const PUBLICO_2026_PROMULGADO = '2026-01-15'
export const PUBLICO_2026_URL = 'https://www.impo.com.uy/bases/decretos/10-2026'

/**
 * El ajuste de enero de 2027 de la Administración Central, en porcentaje. `null` hasta que el
 * Poder Ejecutivo publique el decreto: el de 2026 se promulgó el 15/1/2026 (Decreto 10/026). Cargar
 * con el decreto en IMPO a la vista, junto con la norma, la fecha y la URL de abajo.
 */
export const PUBLICO_2027_PCT: number | null = null
/** La norma, como se escribe en prosa («el Decreto 12/027»). */
export const PUBLICO_2027_NORMA: string | null = null
/** Día (ISO) de promulgación. */
export const PUBLICO_2027_FECHA: string | null = null
/** La norma en IMPO o en Presidencia; entra sola a las fuentes. */
export const PUBLICO_2027_URL: string | null = null

// ---------------------------------------------------------------------------
// Salario mínimo nacional
// ---------------------------------------------------------------------------

export const SMN_2026_URL = 'https://www.impo.com.uy/bases/decretos/319-2025'
/** Noticia del MTSS en que el Gobierno presentó el SMN de 2026 (9/12/2025). */
export const SMN_2026_ANUNCIO_FECHA = '2025-12-09'
export const SMN_2026_ANUNCIO_URL =
  'https://www.gub.uy/ministerio-trabajo-seguridad-social/comunicacion/noticias/gobierno-presento-valor-del-smn-para-2026-se-evaluo-11a-ronda-consejos-0'
/** Los dos tramos de 2026 en porcentaje, de los considerandos del Decreto 319/025. */
export const SMN_2026_ENERO_PCT = 4.1
export const SMN_2026_JULIO_PCT = 3.3

/**
 * El salario mínimo nacional desde el 1/1/2027, en pesos por mes. El Gobierno lo anunció el
 * 16/12/2026 (Presidencia: 3,6 % en enero, a $ 26.300, y 3,2 % en julio, a $ 27.150); el decreto
 * todavía no se firmó (el de 2026 se anunció el 9/12/2025 y se promulgó el 26/12/2025). Mientras
 * la URL no sea de IMPO la prosa dice «anunciado, falta el decreto» (`aumSalSmnDecretado`).
 * CUANDO SALGA EL DECRETO: norma = «Decreto N/026», fecha de promulgación y URL de IMPO.
 */
export const SMN_2027_ENERO: number | null = 26300
/** Aumento de enero de 2027 sobre el mínimo vigente, en porcentaje. */
export const SMN_2027_ENERO_PCT: number | null = 3.6
export const SMN_2027_NORMA: string | null = 'Anuncio del Gobierno del 16/12/2026'
export const SMN_2027_FECHA: string | null = '2026-12-16'
export const SMN_2027_URL: string | null =
  'https://www.gub.uy/presidencia/comunicacion/noticias/gobierno-definio-aumento-7-para-salario-minimo-nacional-2027'
/** El segundo tramo de 2027, desde el 1/7/2027, con su porcentaje sobre el de enero. */
export const SMN_2027_JULIO: number | null = 27150
export const SMN_2027_JULIO_PCT: number | null = 3.2

// ---------------------------------------------------------------------------
// Inflación (INE)
// ---------------------------------------------------------------------------

/** INE, IPC de noviembre de 2026 (publicado el 3/12/2026): la referencia de hoy, no una promesa. */
export const IPC_REFERENCIA = Object.freeze({
  mes: '2026-11',
  acumuladoPct: 5.14,
  doceMesesPct: 5.04,
  publicadoEl: '2026-12-03',
  url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/HTML/IPC/2026/IPC%20Noviembre%202026.html',
})

/** La inflación de 2026 (IPC de diciembre, acumulado en el año). `null` hasta que el INE la publique. */
export const IPC_2026_PCT: number | null = null
export const IPC_2026_URL: string | null = null

// ---------------------------------------------------------------------------
// Otras normas
// ---------------------------------------------------------------------------

/** Ley 10.449, art. 31: el sueldo mensual se paga en los cinco primeros días hábiles, nunca después del día 10. */
export const PAGO_SUELDO_URL = 'https://www.impo.com.uy/bases/leyes/10449-1943/31'
export const RETROACTIVOS_BPS_URL = 'https://www.bps.gub.uy/14980/retroactividades-por-laudo.html'

/** El aumento de las jubilaciones de 2026, para mostrar que es otro número. */
export const AUMSAL_PASIVIDADES_2026_PCT = AJUSTE_PASIVIDADES_2026_PCT
export const AUMSAL_SMN_2026 = SMN_2026

// ---------------------------------------------------------------------------
// Estado de 2027
// ---------------------------------------------------------------------------

/** Lo que de 2027 todavía puede faltar: es lo que reciben las funciones que componen la prosa. */
export interface AumSal2027 {
  readonly publicoPct: number | null
  readonly publicoNorma: string | null
  readonly publicoFecha: string | null
  readonly publicoUrl: string | null
  readonly smnEnero: number | null
  readonly smnEneroPct: number | null
  readonly smnNorma: string | null
  readonly smnFecha: string | null
  readonly smnUrl: string | null
  /** El tramo de julio, si la norma o el anuncio lo trae. */
  readonly smnJulio?: number | null
  readonly smnJulioPct?: number | null
  readonly ipc2026Pct: number | null
  readonly ipc2026Url: string | null
}

export const AUMSAL_2027: AumSal2027 = Object.freeze({
  publicoPct: PUBLICO_2027_PCT,
  publicoNorma: PUBLICO_2027_NORMA,
  publicoFecha: PUBLICO_2027_FECHA,
  publicoUrl: PUBLICO_2027_URL,
  smnEnero: SMN_2027_ENERO,
  smnEneroPct: SMN_2027_ENERO_PCT,
  smnNorma: SMN_2027_NORMA,
  smnFecha: SMN_2027_FECHA,
  smnUrl: SMN_2027_URL,
  smnJulio: SMN_2027_JULIO,
  smnJulioPct: SMN_2027_JULIO_PCT,
  ipc2026Pct: IPC_2026_PCT,
  ipc2026Url: IPC_2026_URL,
})

export type AumSalEstado = 'pendiente' | 'parcial' | 'definitivo'

/** El salario mínimo de 2027 ya tiene decreto en IMPO, o sólo el anuncio del Gobierno. */
export function aumSalSmnDecretado(state: AumSal2027): boolean {
  return state.smnUrl?.includes('impo.com.uy') ?? false
}

/** Pendiente: ni el ajuste público ni el salario mínimo de 2027; parcial: uno; definitivo: los dos. */
export function aumSalEstado(state: AumSal2027 = AUMSAL_2027): AumSalEstado {
  const conocidos = [state.publicoPct, state.smnEnero].filter(v => v !== null).length
  return conocidos === 2 ? 'definitivo' : conocidos === 1 ? 'parcial' : 'pendiente'
}

/**
 * Todos los porcentajes que la guía puede escribir con este estado: el test exige que cada «N %»
 * del texto sea uno de éstos, así no aparece un número que no salga de una constante.
 */
export function aumSalPctsPermitidos(state: AumSal2027 = AUMSAL_2027): readonly number[] {
  const fijos = [
    ...LINEAMIENTOS_NIVELES.flatMap(n => [
      n.cubrePct,
      n.julio2025Pct,
      n.enero2026Pct,
      n.julio2026Pct,
      n.enero2027Pct,
    ]),
    LINEAMIENTOS_MARGEN_NIVEL_1,
    LINEAMIENTOS_MARGEN_NIVEL_2,
    GRUPO21.ipcFranjasPct,
    ...GRUPO21.franjas.map(f => f.enero2027Pct),
    ...GRUPO19_RESIDUAL.franjas.map(f => f.enero2027Pct),
    GRUPO9_SUB01.abril2026Pct,
    PUBLICO_2026_PCT,
    PUBLICO_MARGEN_CORRECTIVO_2027,
    SMN_2026.aumentoAnualPct,
    SMN_2026_ENERO_PCT,
    SMN_2026_JULIO_PCT,
    IPC_REFERENCIA.acumuladoPct,
    IPC_REFERENCIA.doceMesesPct,
    AUMSAL_PASIVIDADES_2026_PCT,
  ]
  const variables = [
    state.publicoPct,
    state.smnEneroPct,
    state.smnJulioPct ?? null,
    state.ipc2026Pct,
  ].filter((v): v is number => v !== null)
  return Object.freeze([...fijos, ...variables])
}

/** Un nivel en prosa: `'hasta $ 38.950'`, `'de $ 38.951 a $ 165.228'`, `'desde $ 165.229'`. */
export function aumSalFranjaTexto(desde: number | null, hasta: number | null): string {
  if (desde === null && hasta !== null) return `hasta ${formatAumSalUyu(hasta)}`
  if (desde !== null && hasta === null) return `desde ${formatAumSalUyu(desde)}`
  return `de ${formatAumSalUyu(desde ?? 0)} a ${formatAumSalUyu(hasta ?? 0)}`
}

/** Las franjas de un acta en prosa, con su ajuste de enero: «hasta $ 37.223, 3,5 %; ...». */
export function aumSalFranjasActa(franjas: readonly AumSalFranja[]): string {
  return franjas
    .map((f, i) => {
      const desde = i === 0 ? null : (franjas[i - 1]!.hasta ?? 0) + 1
      return `${aumSalFranjaTexto(desde, f.hasta)}, ${formatAumSalPct(f.enero2027Pct)}`
    })
    .join('; ')
}

// ---------------------------------------------------------------------------
// Fuentes
// ---------------------------------------------------------------------------

export interface AumSalSource {
  readonly label: string
  readonly url: string
  readonly publisher: 'MTSS' | 'IMPO' | 'INE' | 'BPS' | 'Presidencia'
}

const pct = formatAumSalPct
const uyu = formatAumSalUyu

export const AUMSAL_SOURCES: readonly AumSalSource[] = Object.freeze([
  {
    label: `Lineamientos para la 11.ª ronda de Consejos de Salarios (PDF, ${aumSalFechaCorta(LINEAMIENTOS_FECHA)}): niveles hasta ${uyu(38950)}, hasta ${uyu(165228)} y más; ajuste del 1/1/2027 de ${LINEAMIENTOS_NIVELES.map(n => pct(n.enero2027Pct)).join(', ')}`,
    url: LINEAMIENTOS_PDF_URL,
    publisher: 'MTSS',
  },
  {
    label: `Gobierno presentó lineamientos de la nueva ronda salarial: convenios a dos años, ${LINEAMIENTOS_MESAS} mesas (${aumSalFechaCorta(LINEAMIENTOS_FECHA)})`,
    url: LINEAMIENTOS_NOTICIA_URL,
    publisher: 'MTSS',
  },
  {
    label: `Grupo 21, servicio doméstico: acta del ${aumSalFechaCorta(GRUPO21.actaFecha)} con el ajuste y los mínimos del 1/1/2027`,
    url: GRUPO21.pdfUrl,
    publisher: 'MTSS',
  },
  {
    label: `Grupo 21, servicio doméstico: acuerdo del ${aumSalFechaCorta(GRUPO21.acuerdoBaseFecha)}, vigencia del 1/7/2025 al 30/6/2027 y correctivos`,
    url: GRUPO21.acuerdoBaseUrl,
    publisher: 'IMPO',
  },
  {
    label: `Grupo 19, subgrupo residual: acta del ${aumSalFechaCorta(GRUPO19_RESIDUAL.actaFecha)} con los ajustes de julio de 2026 y enero de 2027`,
    url: GRUPO19_RESIDUAL.pdfUrl,
    publisher: 'MTSS',
  },
  {
    label: `Grupo 9, subgrupo 01, construcción: acta del ${aumSalFechaCorta(GRUPO9_SUB01.actaFecha)}, ajustes cada 1.º de abril hasta 2030`,
    url: GRUPO9_SUB01.pdfUrl,
    publisher: 'MTSS',
  },
  {
    label:
      'Consejos de Salarios y negociación colectiva: los grupos y subgrupos, cada uno con sus actas',
    url: MTSS_CONSEJOS_URL,
    publisher: 'MTSS',
  },
  {
    label: 'Consultas laborales y salariales vía web: el acuerdo de tu sector, gratis',
    url: MTSS_CONSULTAS_URL,
    publisher: 'MTSS',
  },
  {
    label: `Ley 20.446, art. 4: ajuste de los funcionarios cada 1.º de enero según la meta de inflación del CCM, con correctivo en 2027`,
    url: LEY_PRESUPUESTO_URL,
    publisher: 'IMPO',
  },
  {
    label: `${PUBLICO_2026_NORMA}: ${pct(PUBLICO_2026_PCT)} para la Administración Central desde el 1/1/2026`,
    url: PUBLICO_2026_URL,
    publisher: 'IMPO',
  },
  {
    label: `${SMN_2026.decreto}: salario mínimo de ${uyu(SMN_2026.enero)} desde el 1/1/2026 y ${uyu(SMN_2026.julio)} desde el 1/7/2026`,
    url: SMN_2026_URL,
    publisher: 'IMPO',
  },
  {
    label: `Gobierno presentó el valor del salario mínimo para 2026 (${aumSalFechaCorta(SMN_2026_ANUNCIO_FECHA)})`,
    url: SMN_2026_ANUNCIO_URL,
    publisher: 'MTSS',
  },
  {
    label: `IPC de noviembre de 2026: ${pct(IPC_REFERENCIA.acumuladoPct)} en el año y ${pct(IPC_REFERENCIA.doceMesesPct)} en 12 meses (${aumSalFechaCorta(IPC_REFERENCIA.publicadoEl)})`,
    url: IPC_REFERENCIA.url,
    publisher: 'INE',
  },
  {
    label:
      'Ley 10.449, art. 31: el sueldo mensual se paga en los cinco primeros días hábiles y nunca después del día 10 del mes siguiente',
    url: PAGO_SUELDO_URL,
    publisher: 'IMPO',
  },
  {
    label: 'Retroactividades por laudo: cómo se declaran los aumentos firmados tarde',
    url: RETROACTIVOS_BPS_URL,
    publisher: 'BPS',
  },
])

/** Las fuentes de la guía: las fijas más los decretos de 2027 y el IPC de 2026 cuando existan. */
export function aumSalSources(state: AumSal2027 = AUMSAL_2027): readonly AumSalSource[] {
  const extra: AumSalSource[] = []
  if (state.publicoUrl !== null) {
    extra.push({
      label: `${state.publicoNorma ?? 'Ajuste de los funcionarios públicos de 2027'}${state.publicoPct !== null ? `: ${pct(state.publicoPct)} desde el 1/1/2027` : ''}`,
      url: state.publicoUrl,
      publisher: state.publicoUrl.includes('impo.com.uy') ? 'IMPO' : 'Presidencia',
    })
  }
  if (state.smnUrl !== null) {
    extra.push({
      label: `${state.smnNorma ?? 'Salario mínimo nacional de 2027'}${state.smnEnero !== null ? `: ${uyu(state.smnEnero)} desde el 1/1/2027` : ''}`,
      url: state.smnUrl,
      publisher: state.smnUrl.includes('impo.com.uy') ? 'IMPO' : 'Presidencia',
    })
  }
  if (state.ipc2026Url !== null) {
    extra.push({
      label: `IPC de diciembre de 2026${state.ipc2026Pct !== null ? `: ${pct(state.ipc2026Pct)} en el año` : ''}`,
      url: state.ipc2026Url,
      publisher: 'INE',
    })
  }
  return extra.length ? Object.freeze([...extra, ...AUMSAL_SOURCES]) : AUMSAL_SOURCES
}
