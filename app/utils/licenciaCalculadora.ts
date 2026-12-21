// app/utils/licenciaCalculadora.ts
// La cuenta de `/herramientas/calculadora-licencia-y-salario-vacacional`: cuántos días de licencia
// generaste en un año civil (o hasta el día en que te vas de la empresa) y cuánto es el salario
// vacacional de esos días, con el jornal líquido y el IRPF.
//
// POR QUÉ EXISTE. `/salario-vacacional-uruguay` ya tiene un simulador, pero arranca de los días: el
// lector tiene que saber cuántos le tocan. La pregunta que se escribe es la de antes («cómo se
// calcula la licencia», «cuántos días me corresponden si entré en julio») y la de después («me voy,
// qué me tienen que pagar»). Esta utilidad agrega lo que faltaba —los días según las fechas, por año
// civil— y para el dinero REUSA `simularSalarioVacacional` y `tasaMarginalMaximaDelMes`
// (utils/salarioVacacional.ts), así la herramienta y la página dan el mismo número con el mismo
// sueldo.
//
// LO QUE DICE LA NORMA, leído el 2026-12-20 (fuentes en LICENCIA_CALCULADORA_SOURCES):
//   - 20 días por año (Ley 12.590, art. 1), más un día complementario por cada cuatro años de
//     antigüedad en la misma empresa a quien tiene más de cinco (art. 2). El MTSS lo pone en el
//     calendario: el día se genera el año en que se cumplen los cinco años y se goza al siguiente
//     (su ejemplo: ingreso en mayo de 1993, primer día en 1998, segundo en 2001). Por eso la
//     antigüedad que cuenta es la que se cumple DENTRO del año civil: año − año de ingreso.
//   - Quien no completa 12 meses dentro del año civil recibe «los días que puedan corresponderles,
//     por el tiempo en que generen derecho a licencia hasta el 31 de diciembre» (art. 4). El MTSS
//     da la cuenta del mensual: «1,66 de licencia por mes trabajado» (20 ÷ 12), y la del jornalero:
//     días por semana × 4,32 × meses × 0,066 («5 * 4,32 * 12 * 0,066 = 17 días de licencia al año»).
//   - Al terminar el contrato, por cualquiera de las partes, el patrono paga la licencia no gozada
//     (art. 9). El BPS: la licencia no gozada al egreso «no constituye materia gravada» (Manual de
//     materia gravada, dic. 2024). La DGI: la licencia no gozada y el salario vacacional están
//     gravados por IRPF (Consulta 6530, 2023).
//
// LO QUE ESTA CUENTA NO HACE, a propósito, porque ninguna fuente lo fija:
//   - Sumar el día por antigüedad en un año INCOMPLETO (ingreso o egreso en el año): la ley no dice
//     si ese día se prorratea o va entero. Sólo se suma con el año civil completo, y la página lo
//     avisa cuando la antigüedad llega a cinco años.
//   - Redondear la fracción de días: la ley no lo dice. Se muestra con un decimal.
//   - Estimar el IRPF de la licencia no gozada: está gravada, pero ninguna fuente dice a qué tasa.
//   - Los regímenes propios (construcción, rural, convenios que mejoran el mínimo).
//
// PURO (sin Vue ni Nuxt, imports relativos): lo cargan la página y
// `tests/unit/licenciaCalculadora.test.ts`.

import { round } from './calculators'
import { computePayroll } from './payroll'
import {
  LICENCIA_BASE_DIAS,
  diasDeLicencia,
  salarioVacacionalMinimo,
  simularSalarioVacacional,
  tasaMarginalMaximaDelMes,
} from './salarioVacacional'

/** Fecha en que se leyeron las fuentes de este archivo. */
export const LICENCIA_CALCULADORA_VERIFIED_AT = '2026-12-20'

/** Días de licencia que genera un mensual por mes trabajado: 20 ÷ 12 (el MTSS lo escribe 1,66). */
export const LICENCIA_POR_MES = LICENCIA_BASE_DIAS / 12

/** Semanas por mes en la cuenta del jornalero del MTSS. */
export const MTSS_SEMANAS_POR_MES = 4.32

/** Días de licencia por jornal trabajado en la cuenta del jornalero del MTSS. */
export const MTSS_LICENCIA_POR_JORNAL = 0.066

/** Sueldo mensual fijo, o pago por jornal. */
export type Regimen = 'mensual' | 'jornalero'

/** La licencia de un año civil, o la que queda sin gozar al irse de la empresa. */
export type ModoLicencia = 'anual' | 'egreso'

// ---------------------------------------------------------------------------
// Fechas
// ---------------------------------------------------------------------------

/** `YYYY-MM-DD` a milisegundos UTC del mediodía, o `null` si no es una fecha real. */
function parseIso(iso: string | null | undefined): number | null {
  if (typeof iso !== 'string') return null
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = Date.UTC(y, mo - 1, d, 12)
  const back = new Date(t)
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) {
    return null
  }
  return t
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
}

/**
 * Meses trabajados entre dos fechas del MISMO año civil, ambas incluidas. Un mes entero vale 1 y
 * uno parcial la parte de sus días: del 15 al 31 de julio son 17/31. Así la cuenta sale igual para
 * quien entra el día 1 que para quien entra a mitad de mes, sin elegir una regla de redondeo que la
 * ley no escribe. Fechas inválidas, invertidas o de años distintos devuelven 0.
 */
export function mesesTrabajadosEnElAnio(desde: string, hasta: string): number {
  const a = parseIso(desde)
  const b = parseIso(hasta)
  if (a === null || b === null || b < a) return 0
  const da = new Date(a)
  const db = new Date(b)
  const year = da.getUTCFullYear()
  if (db.getUTCFullYear() !== year) return 0
  let meses = 0
  for (let mo = da.getUTCMonth(); mo <= db.getUTCMonth(); mo++) {
    const total = daysInMonth(year, mo)
    const first = mo === da.getUTCMonth() ? da.getUTCDate() : 1
    const last = mo === db.getUTCMonth() ? db.getUTCDate() : total
    meses += (last - first + 1) / total
  }
  return round(meses, 4)
}

/**
 * Años enteros de antigüedad cumplidos al día `hasta`. Al 31 de diciembre da año − año de ingreso,
 * que es la lectura del MTSS: el día complementario se genera el año en que se cumplen los años.
 */
function aniosCumplidos(ingreso: number, hasta: number): number {
  const a = new Date(ingreso)
  const b = new Date(hasta)
  let anios = b.getUTCFullYear() - a.getUTCFullYear()
  const antes =
    b.getUTCMonth() < a.getUTCMonth() ||
    (b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() < a.getUTCDate())
  if (antes) anios -= 1
  return Math.max(0, anios)
}

function isoOf(t: number): string {
  return new Date(t).toISOString().slice(0, 10)
}

// ---------------------------------------------------------------------------
// Cuántos días
// ---------------------------------------------------------------------------

export interface DiasInput {
  readonly modo: ModoLicencia
  readonly regimen: Regimen
  /** Fecha de ingreso a la empresa, `YYYY-MM-DD`. */
  readonly ingreso: string
  /** Modo `anual`: el año civil en que se GENERA la licencia (se goza al año siguiente). */
  readonly anio?: number
  /** Modo `egreso`: el último día de trabajo, `YYYY-MM-DD`. */
  readonly egreso?: string
  /** Modo `egreso`: días ya generados en años anteriores que no llegaste a gozar. */
  readonly pendientes?: number
  /** Jornalero: días que trabajás por semana. */
  readonly diasPorSemana?: number
}

export interface DiasResult {
  /** El año civil de la cuenta (el elegido, o el del egreso). */
  readonly anio: number
  /** Desde qué día y hasta qué día se cuenta dentro de ese año; `null` si no hay período. */
  readonly desde: string | null
  readonly hasta: string | null
  /** Meses trabajados dentro del año civil (con fracción). */
  readonly meses: number
  /** Si trabajó el año civil entero: entonces corresponde la licencia completa. */
  readonly anioCompleto: boolean
  /** Años de antigüedad que se cumplen dentro de ese año civil. */
  readonly antiguedad: number
  /** Días del año: los 20 (o la proporción por meses, o la cuenta del jornalero). */
  readonly diasBase: number
  /** Días complementarios por antigüedad que se SUMARON (sólo con el año completo). */
  readonly diasAntiguedad: number
  /**
   * Días por antigüedad que corresponderían con el año completo y que la cuenta NO sumó porque el
   * año está incompleto: la ley no dice si se prorratean. La página lo avisa.
   */
  readonly diasAntiguedadSinSumar: number
  /** Días pendientes de años anteriores (sólo en egreso). */
  readonly diasPendientes: number
  /** El total, con un decimal. */
  readonly total: number
}

/** La cuenta de días del jornalero del MTSS para `meses` de trabajo. */
export function diasJornalero(diasPorSemana: number, meses: number): number {
  const dps = Number.isFinite(diasPorSemana) ? Math.min(7, Math.max(0, diasPorSemana)) : 0
  const m = Number.isFinite(meses) ? Math.min(12, Math.max(0, meses)) : 0
  return dps * MTSS_SEMANAS_POR_MES * m * MTSS_LICENCIA_POR_JORNAL
}

/**
 * Los días de licencia que generaste. En modo `anual`, los del año civil `anio` (se gozan al año
 * siguiente); en modo `egreso`, los del año en que te vas, hasta ese día, más los pendientes.
 */
export function calcularDiasDeLicencia(input: DiasInput): DiasResult {
  const ingreso = parseIso(input.ingreso)
  const egreso = input.modo === 'egreso' ? parseIso(input.egreso) : null
  const anio =
    input.modo === 'egreso'
      ? egreso === null
        ? NaN
        : new Date(egreso).getUTCFullYear()
      : Number.isFinite(input.anio)
        ? Math.floor(input.anio as number)
        : NaN
  const pendientes =
    input.modo === 'egreso' && Number.isFinite(input.pendientes)
      ? round(Math.max(0, input.pendientes as number), 1)
      : 0

  const empty: DiasResult = {
    anio: Number.isFinite(anio) ? anio : 0,
    desde: null,
    hasta: null,
    meses: 0,
    anioCompleto: false,
    antiguedad: 0,
    diasBase: 0,
    diasAntiguedad: 0,
    diasAntiguedadSinSumar: 0,
    diasPendientes: pendientes,
    total: pendientes,
  }
  if (ingreso === null || !Number.isFinite(anio)) return empty

  const inicioAnio = Date.UTC(anio, 0, 1, 12)
  const finAnio = Date.UTC(anio, 11, 31, 12)
  const desde = Math.max(ingreso, inicioAnio)
  const hasta = input.modo === 'egreso' ? (egreso as number) : finAnio
  if (hasta < desde) return empty

  const meses = mesesTrabajadosEnElAnio(isoOf(desde), isoOf(hasta))
  const anioCompleto = desde === inicioAnio && hasta === finAnio
  const antiguedad = aniosCumplidos(ingreso, hasta)
  const extras = diasDeLicencia(antiguedad) - LICENCIA_BASE_DIAS

  const base =
    input.regimen === 'jornalero'
      ? diasJornalero(input.diasPorSemana ?? 0, meses)
      : anioCompleto
        ? LICENCIA_BASE_DIAS
        : meses * LICENCIA_POR_MES
  const diasBase = round(base, 1)
  const diasAntiguedad = anioCompleto ? extras : 0
  const diasAntiguedadSinSumar = anioCompleto ? 0 : extras

  return {
    anio,
    desde: isoOf(desde),
    hasta: isoOf(hasta),
    meses,
    anioCompleto,
    antiguedad,
    diasBase,
    diasAntiguedad,
    diasAntiguedadSinSumar,
    diasPendientes: pendientes,
    total: round(diasBase + diasAntiguedad + pendientes, 1),
  }
}

// ---------------------------------------------------------------------------
// Cuánto
// ---------------------------------------------------------------------------

export interface DineroInput {
  readonly regimen: Regimen
  /** Días de licencia (lo que devuelve `calcularDiasDeLicencia`). */
  readonly dias: number
  /** Mensual: sueldo nominal mensual. */
  readonly sueldoNominal?: number
  /** Jornalero: jornal nominal vigente. */
  readonly jornalNominal?: number
  /** Jornalero: días por semana, para estimar el sueldo del mes (FONASA e IRPF). */
  readonly diasPorSemana?: number
  readonly hijos?: number
  readonly conyugeACargo?: boolean
}

export interface DescuentoLinea {
  readonly id: 'jubilatorio' | 'fonasa' | 'frl'
  readonly label: string
  /** Tasa en %. */
  readonly rate: number
  /** Monto sobre la base (el sueldo del mes para el mensual, el jornal para el jornalero). */
  readonly amount: number
}

export interface DineroResult {
  readonly regimen: Regimen
  readonly dias: number
  /** Sobre qué se restan los aportes: el sueldo del mes (mensual) o el jornal (jornalero). */
  readonly base: 'mes' | 'jornal'
  readonly baseNominal: number
  readonly descuentos: readonly DescuentoLinea[]
  /** base nominal − aportes. */
  readonly baseConDescuentos: number
  /** 30 para el mensual (Ley 12.590, art. 10, lit. A), 1 para el jornalero. */
  readonly divisor: number
  /** El jornal nominal de vacaciones. */
  readonly jornalNominal: number
  /** El jornal líquido de vacaciones (Decreto 615/989, art. 3). */
  readonly jornalLiquido: number
  /** jornal nominal × días: lo que se cobra por los días de licencia (o la licencia no gozada). */
  readonly jornalesDeLicencia: number
  /** jornal líquido × días: el mínimo legal (Ley 16.101, art. 4). */
  readonly salarioVacacional: number
  /** Tasa marginal máxima del sueldo del mes, en %; la del IRPF sobre el salario vacacional. */
  readonly tasaIrpf: number
  readonly irpfSalarioVacacional: number
  /** salario vacacional − IRPF: lo que queda en mano de esa partida. */
  readonly salarioVacacionalNeto: number
  /** Jornalero: el sueldo del mes estimado (jornal × días por semana × 4,32). */
  readonly sueldoMensualEstimado: number
}

const LABELS: Record<DescuentoLinea['id'], string> = {
  jubilatorio: 'Aporte jubilatorio',
  fonasa: 'FONASA',
  frl: 'FRL',
}

/**
 * El dinero de esos días. El mensual va entero por `simularSalarioVacacional` (la fórmula del
 * MTSS: sueldo menos descuentos, ÷ 30, × días). El jornalero usa el jornal vigente (Ley 12.590,
 * art. 10, lit. B) y le resta los mismos aportes en la misma proporción que al sueldo del mes que
 * resulta de su jornal: la tasa de FONASA depende de ese sueldo, no del jornal.
 */
export function calcularDineroDeLicencia(input: DineroInput): DineroResult {
  const dias = Number.isFinite(input.dias) ? Math.max(0, input.dias) : 0
  const opts = { hijos: input.hijos, conyugeACargo: input.conyugeACargo }

  if (input.regimen === 'mensual') {
    const sim = simularSalarioVacacional({
      sueldoNominal: input.sueldoNominal ?? 0,
      diasDeLicencia: dias,
      ...opts,
    })
    const payroll = computePayroll({ nominal: sim.sueldoNominal, ...opts })
    const descuentos: DescuentoLinea[] = [
      {
        id: 'jubilatorio',
        label: LABELS.jubilatorio,
        rate: payroll.jubilatorio.rate,
        amount: sim.jubilatorio,
      },
      { id: 'fonasa', label: LABELS.fonasa, rate: sim.fonasaRate, amount: sim.fonasa },
      { id: 'frl', label: LABELS.frl, rate: payroll.frl.rate, amount: sim.frl },
    ]
    return {
      regimen: 'mensual',
      dias,
      base: 'mes',
      baseNominal: sim.sueldoNominal,
      descuentos,
      baseConDescuentos: round(sim.sueldoNominal - sim.aportes),
      divisor: 30,
      jornalNominal: sim.jornalNominal,
      jornalLiquido: sim.jornalLiquido,
      jornalesDeLicencia: round(sim.jornalNominal * dias),
      salarioVacacional: sim.salarioVacacional,
      tasaIrpf: sim.tasaMarginalMaxima,
      irpfSalarioVacacional: sim.irpfSobreSalarioVacacional,
      salarioVacacionalNeto: sim.neto,
      sueldoMensualEstimado: sim.sueldoNominal,
    }
  }

  const jornal = Number.isFinite(input.jornalNominal)
    ? Math.max(0, input.jornalNominal as number)
    : 0
  const dps = Number.isFinite(input.diasPorSemana)
    ? Math.min(7, Math.max(0, input.diasPorSemana as number))
    : 0
  const mensual = round(jornal * dps * MTSS_SEMANAS_POR_MES)
  const payroll = computePayroll({ nominal: mensual, ...opts })
  const share = (amount: number) => (mensual > 0 ? round((jornal * amount) / mensual) : 0)
  const descuentos: DescuentoLinea[] = [
    {
      id: 'jubilatorio',
      label: LABELS.jubilatorio,
      rate: payroll.jubilatorio.rate,
      amount: share(payroll.jubilatorio.amount),
    },
    {
      id: 'fonasa',
      label: LABELS.fonasa,
      rate: payroll.fonasa.rate,
      amount: share(payroll.fonasa.amount),
    },
    { id: 'frl', label: LABELS.frl, rate: payroll.frl.rate, amount: share(payroll.frl.amount) },
  ]
  const jornalLiquido = round(jornal - descuentos.reduce((s, d) => s + d.amount, 0))
  const salarioVacacional = round(salarioVacacionalMinimo(jornalLiquido, dias))
  const tasaIrpf = tasaMarginalMaximaDelMes(payroll)
  const irpf = round((salarioVacacional * tasaIrpf) / 100)
  return {
    regimen: 'jornalero',
    dias,
    base: 'jornal',
    baseNominal: round(jornal),
    descuentos,
    baseConDescuentos: jornalLiquido,
    divisor: 1,
    jornalNominal: round(jornal),
    jornalLiquido,
    jornalesDeLicencia: round(jornal * dias),
    salarioVacacional,
    tasaIrpf,
    irpfSalarioVacacional: irpf,
    salarioVacacionalNeto: round(salarioVacacional - irpf),
    sueldoMensualEstimado: mensual,
  }
}

// ---------------------------------------------------------------------------
// Fuentes
// ---------------------------------------------------------------------------

export interface LicenciaSource {
  readonly label: string
  readonly url: string
}

export const LICENCIA_CALCULADORA_SOURCES: readonly LicenciaSource[] = Object.freeze([
  {
    label:
      'IMPO — Ley 12.590: 20 días (art. 1), día por antigüedad (art. 2), licencia proporcional al año civil (art. 4), licencia no gozada al egreso (art. 9), jornal de vacaciones (art. 10) y pago antes de la licencia salvo mensuales (art. 25)',
    url: 'https://www.impo.com.uy/bases/leyes/12590-1958',
  },
  {
    label:
      'IMPO — Ley 16.101, arts. 4 y 5: salario vacacional mínimo del 100 % del jornal líquido, pagado antes de la licencia y en proporción a sus días',
    url: 'https://www.impo.com.uy/bases/leyes/16101-1989',
  },
  {
    label:
      'IMPO — Decreto 615/989, arts. 3, 4, 6 y 7: jornal líquido, libre de gravamen social, pago antes de la licencia y por tramo',
    url: 'https://www.impo.com.uy/bases/decretos/615-1989',
  },
  {
    label:
      'IMPO — Ley 13.556, art. 3: el jornal de vacaciones se toma a las remuneraciones vigentes al gozar la licencia; el variable, por el promedio del año anterior',
    url: 'https://www.impo.com.uy/bases/leyes/13556-1966',
  },
  {
    label:
      'IMPO — Decreto 497/978: los sábados se computan dentro de la licencia «por no ser feriados»; su considerando VII recuerda que la reglamentación de 1962 considera feriados a los domingos',
    url: 'https://www.impo.com.uy/bases/decretos/497-1978',
  },
  {
    label:
      'MTSS — Preguntas frecuentes en materia laboral: 1,66 días por mes (mensual), la cuenta del jornalero, la fórmula del salario vacacional y qué días se cuentan (ni feriados ni domingos; sábados sí)',
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/institucional/preguntas-frecuentes/materia-laboral',
  },
  {
    label:
      'MTSS — Régimen de licencia: la escala por antigüedad con su ejemplo, licencia proporcional, egreso e irrenunciabilidad; del cómputo sólo nombra los feriados y los sábados',
    url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/institucional/derecho-laboral-uruguayo/regimen-licencia',
  },
  {
    label:
      'BPS — Manual de materia gravada (dic. 2024): la licencia no gozada al egreso no es materia gravada; el salario vacacional legal está exento de aportes',
    url: 'https://www.bps.gub.uy/bps/file/11618/6/manual-de-materia-gravada.pdf',
  },
  {
    label: 'BPS — Tasas de FONASA por franja y situación familiar',
    url: 'https://www.bps.gub.uy/10314/tasas-fonasa.html',
  },
  {
    label:
      'DGI — IRPF para trabajadores dependientes (11/06/2026): el salario vacacional legal se grava aparte, a la tasa marginal máxima',
    url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/irpf-para-trabajadores-dependientes',
  },
  {
    label:
      'DGI — Consulta 6530 (2023): la licencia no gozada y el salario vacacional están gravados por IRPF',
    url: 'https://www.impo.com.uy/bases/consultas-tributarias/6530-2023',
  },
])
