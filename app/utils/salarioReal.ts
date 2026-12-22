// /salario-real-uruguay — tipos y textos de la foto que arma el job `currency-salario-real`
// (classes/salarioreal/build.ts, espejo de estos tipos). Todo número que imprime la página sale de
// esa foto, que sale de las planillas de IMS, ISR e IPC del INE: nada se estima acá.
import type { FaqItem } from './faqAnswers'

export interface SalarioRealSource {
  label: string
  url: string
  page: string
}

export interface SectorNow {
  index: number
  yoy: number | null
}

export interface SalarioRealMonth {
  periodo: string
  general: number
  privado: number | null
  publico: number | null
  yoyGeneral: number | null
  yoyPrivado: number | null
  yoyPublico: number | null
}

export interface SalarioRealYear {
  year: number
  avg: number
  change: number | null
}

export interface SalarioRealSnapshot {
  asOf: string
  latest: string
  general: SectorNow
  privado: SectorNow
  publico: SectorNow
  monthChange: number | null
  nominalYoy: number | null
  ipcYoy: number | null
  record: { periodo: string; index: number; gapPct: number }
  vs2019: number | null
  vsBase: number
  monthsDownLast12: number
  months: SalarioRealMonth[]
  years: SalarioRealYear[]
  sources: SalarioRealSource[]
}

/** Rechaza la foto anterior, que no traía el IPC oficial. */
export function isSalarioRealSnapshot(s: SalarioRealSnapshot | null): s is SalarioRealSnapshot {
  return (
    !!s &&
    /^\d{4}-\d{2}$/.test(s.latest) &&
    Array.isArray(s.months) &&
    s.months.length > 100 &&
    Number.isFinite(s.nominalYoy) &&
    Number.isFinite(s.ipcYoy)
  )
}

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

/** "2026-09" → "setiembre de 2026". Cadena vacía si no se lee. */
export function periodLabel(periodo: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo ?? '')
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined
  return m && month ? `${month} de ${m[1]}` : ''
}

/** "2026-09" → "set. 2026", para tablas y ejes. */
export function periodShort(periodo: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(periodo ?? '')
  const month = m ? MONTHS[Number(m[2]) - 1] : undefined
  return m && month ? `${month.slice(0, 3)}. ${m[1]}` : ''
}

/** 1.25 → "1,25 %"; con `signed`, "+1,25 %" / "−0,43 %". "—" si no hay dato. */
export function pct(n: number | null | undefined, signed = false): string {
  if (n == null || !Number.isFinite(n)) return '—'
  const abs = Math.abs(n).toLocaleString('es-UY', {
    // Con signo va en columnas y fichas: dos decimales fijos, para que las comas queden alineadas.
    minimumFractionDigits: signed ? 2 : 1,
    maximumFractionDigits: 2,
  })
  if (!signed) return `${n < 0 ? '−' : ''}${abs}\u00A0%`
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${abs}\u00A0%`
}

/**
 * La respuesta de una línea a "¿los sueldos le ganan a la inflación?".
 *
 * Interanual y no del último mes: el salario real se mueve en escalones (los ajustes de los
 * Consejos de Salarios caen en enero y julio), así que un mes contra el anterior baja casi siempre
 * entre ajuste y ajuste sin que eso sea una pérdida del año.
 */
export function verdict(s: SalarioRealSnapshot): string {
  const yoy = s.general.yoy
  const when = periodLabel(s.latest)
  if (yoy == null || !when) return ''
  if (Math.abs(yoy) < 0.05)
    return `En los doce meses a ${when}, los sueldos subieron lo mismo que los precios.`
  return yoy > 0
    ? `Sí: en los doce meses a ${when}, los sueldos subieron ${pct(s.nominalYoy)} y los precios ${pct(s.ipcYoy)}, así que el salario real creció ${pct(yoy)}.`
    : `No: en los doce meses a ${when}, los sueldos subieron ${pct(s.nominalYoy)} y los precios ${pct(s.ipcYoy)}, así que el salario real cayó ${pct(Math.abs(yoy))}.`
}

/** "el privado subió 1,56 % y el público 0,69 %" — el que más ganó primero. */
export function sectorLine(s: SalarioRealSnapshot): string {
  const p = s.privado.yoy
  const g = s.publico.yoy
  if (p == null || g == null) return ''
  const word = (n: number) => (n >= 0 ? 'subió' : 'bajó')
  return `En términos reales, el salario privado ${word(p)} ${pct(Math.abs(p))} y el público ${word(g)} ${pct(Math.abs(g))} en el mismo año.`
}

/** Los últimos N meses, del más nuevo al más viejo, para la tabla. */
export function lastMonths(s: SalarioRealSnapshot, n = 12): SalarioRealMonth[] {
  return [...s.months].slice(-n).reverse()
}

/**
 * Variación promedio de un mes contra el anterior, por mes del calendario, desde `fromYear`.
 * Sale de la serie y no de una afirmación sobre los convenios: es lo que muestra que el salario
 * real sube en escalones (enero y julio) y baja un poco el resto del año.
 */
export function monthlyPattern(s: SalarioRealSnapshot, fromYear = 2022): Map<number, number> {
  const sums = new Map<number, { total: number; n: number }>()
  for (let i = 1; i < s.months.length; i++) {
    const cur = s.months[i]!
    const prev = s.months[i - 1]!
    if (Number(cur.periodo.slice(0, 4)) < fromYear || prev.general <= 0) continue
    const month = Number(cur.periodo.slice(5, 7))
    const acc = sums.get(month) ?? { total: 0, n: 0 }
    acc.total += (cur.general / prev.general - 1) * 100
    acc.n += 1
    sums.set(month, acc)
  }
  const out = new Map<number, number>()
  for (const [m, { total, n }] of sums) out.set(m, Math.round((total / n) * 100) / 100)
  return out
}

export function buildSalarioRealFaq(s: SalarioRealSnapshot): FaqItem[] {
  const when = periodLabel(s.latest)
  const record = periodLabel(s.record.periodo)
  const faq: FaqItem[] = [
    {
      id: 'salario-real-que-es',
      question: '¿Qué es el salario real?',
      answer:
        'Es el sueldo medido por lo que alcanza a comprar y no por los pesos que dice el recibo. Si los sueldos suben 6 % y los precios 5 %, el salario real sube alrededor de 1 %. El INE lo calcula ajustando el Índice Medio de Salarios por el Índice de Precios del Consumo (IPC).',
    },
    {
      id: 'salario-real-ultimo-anio',
      question: '¿Cuánto creció el salario real en el último año?',
      answer: verdict(s) || 'El INE todavía no publicó el dato.',
    },
    {
      id: 'salario-real-maximo',
      question: '¿Está el salario real en su máximo histórico?',
      answer:
        s.record.gapPct >= 0
          ? `Sí: ${when} es el máximo de la serie del INE que empieza en 1996.`
          : `No: el máximo de la serie del INE (desde 1996) fue en ${record}, y ${when} está ${pct(Math.abs(s.record.gapPct))} por debajo.`,
    },
  ]
  if (s.vs2019 != null) {
    faq.push({
      id: 'salario-real-pandemia',
      question: '¿Se recuperó lo que se perdió en la pandemia?',
      answer: `El salario real cayó en 2020, 2021 y 2022. El promedio de los últimos doce meses está ${pct(Math.abs(s.vs2019))} ${s.vs2019 >= 0 ? 'por encima' : 'por debajo'} del promedio de 2019, el último año antes de la caída.`,
    })
  }
  const pattern = monthlyPattern(s)
  const jan = pattern.get(1)
  const jul = pattern.get(7)
  if (jan != null && jul != null && jan > 0 && jul > 0) {
    faq.push({
      id: 'salario-real-escalones',
      question: '¿Por qué baja de un mes al otro si en el año sube?',
      answer: `Porque los sueldos suben en escalones y los precios todos los meses. En la serie del INE desde 2022, el salario real sube en enero (${pct(jan)} en promedio) y en julio (${pct(jul)}), cuando entran los ajustes de los convenios, y baja un poco casi todos los demás meses. Por eso la comparación que importa es contra el mismo mes del año anterior.`,
    })
  }
  faq.push(
    {
      id: 'salario-real-mi-sueldo',
      question: '¿Esto dice cuánto aumentó MI sueldo?',
      answer:
        'No. El índice mide las remuneraciones de trabajadores dependientes permanentes del sector formal, público y privado. Tu sueldo depende de tu convenio y de tu categoría: para saber cuánto te corresponde, mirá el laudo de tu grupo en los Consejos de Salarios.',
    },
    {
      id: 'salario-real-actualizacion',
      question: '¿Cada cuánto se actualiza?',
      answer:
        'El INE publica el índice una vez por mes, con un mes o dos de atraso. Esta página lee sus planillas todos los días y se actualiza el mismo día en que sale el dato nuevo.',
    }
  )
  return faq
}
