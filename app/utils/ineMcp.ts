// /mcp-ine-uruguay: the open-source MCP server for INE Uruguay's official statistics
// (github.com/eduair94/ine-uruguay-mcp), hosted by this site at mcp.cambio-uruguay.com/mcp/ine.
// The tool names mirror mcp/src/register/ine.ts (tests/unit/ineMcp.test.ts checks them), the
// coverage figures come from the package's catalogue of 2026-11-29, and every alternative in
// INE_ALTERNATIVES was opened and checked that day — dated, so it can age honestly.

export const INE_MCP_ENDPOINT = 'https://mcp.cambio-uruguay.com/mcp/ine'
export const INE_MCP_REPO = 'https://github.com/eduair94/ine-uruguay-mcp'
export const INE_SPAIN_MCP = 'https://github.com/es-ine/mcp'
export const INE_CATALOG_DATE = '29/11/2026'

/** Catalogue totals on INE_CATALOG_DATE (Resources/Catalogo.md in the repo). */
export const INE_CATALOG_TOTALS = Object.freeze({
  operations: 40,
  spreadsheets: 341,
  readable: 228,
  notSeries: 102,
  brokenLinks: 11,
})

export interface IneStep {
  tool: string
  title: string
  what: string
  /** When the server answers BLOCKED instead. */
  blockedWhen: string
}

export const INE_STEPS: readonly IneStep[] = Object.freeze([
  {
    tool: 'ine_select_operation',
    title: 'La operación',
    what: 'Busca en el catálogo por nombre y descripción: IPC, salarios, desempleo, alquileres…',
    blockedWhen: 'Es la entrada: siempre se puede llamar.',
  },
  {
    tool: 'ine_select_multiple_tables',
    title: 'La tabla',
    what: 'Lista las planillas de esa operación, con el período que cubren y sus variables.',
    blockedWhen: 'La operación no está en el catálogo.',
  },
  {
    tool: 'ine_select_multiple_table_groups',
    title: 'Las variables',
    what: 'Baja la planilla oficial del INE y devuelve sus variables: serie, periodicidad, hoja.',
    blockedWhen: 'La tabla no salió del paso 2 en esta sesión.',
  },
  {
    tool: 'ine_select_multiple_values',
    title: 'Los valores',
    what: 'Devuelve los valores de cada variable, con los identificadores para filtrar.',
    blockedWhen: 'No se consultaron las variables de esa tabla (paso 3).',
  },
  {
    tool: 'ine_select_multiple_table_data',
    title: 'Los datos',
    what: 'Extrae las cifras con esos filtros y el período pedido, con la planilla de origen.',
    blockedWhen: 'Falta algún paso anterior o un filtro no salió del paso 4.',
  },
])

export interface IneExample {
  id: string
  label: string
  question: string
  /** Operation code to pick in step 1 (searched with `search`). */
  operation: string
  search: string[]
  /** Words that pick the table in step 2 (first match wins). */
  table: string[]
  /** Per variable name, words that pick its value in step 4 (first match wins, else the first value). */
  values: Record<string, string[]>
  nult: number
  /** Unit when the series name does not say it ("Total Pais" is a rate, "Importe" is pesos). */
  unit: string
  /** Decimals to show (default: by magnitude). */
  digits?: number
  /**
   * Ask for the window that ends today instead of the latest published period: INE publishes the
   * UI a month ahead, so "the latest" is not "today".
   */
  untilToday?: boolean
}

export const INE_EXAMPLES: readonly IneExample[] = Object.freeze([
  {
    id: 'desempleo',
    label: 'Desempleo',
    question: '¿Cuál es la tasa de desempleo de Uruguay?',
    operation: 'ECH-AED',
    search: ['desempleo'],
    table: ['desempleo', 'área geográfica'],
    values: { Serie: ['total pais', 'total'], Periodicidad: ['mensual'] },
    nult: 24,
    unit: '%',
  },
  {
    id: 'inflacion',
    label: 'Inflación',
    question: '¿Cuánto subieron los precios en los últimos 12 meses?',
    operation: 'IPC',
    search: ['inflación', 'IPC'],
    table: ['variación mensual', 'variaciones'],
    values: { Serie: ['12 meses'] },
    nult: 24,
    unit: '%',
  },
  {
    id: 'salario-minimo',
    label: 'Salario mínimo',
    question: '¿Cuánto es el salario mínimo nacional?',
    operation: 'SMN',
    search: ['salario mínimo'],
    table: ['salario mínimo'],
    values: {},
    nult: 16,
    unit: '$',
  },
  {
    id: 'pobreza',
    label: 'Línea de pobreza',
    question: '¿Cuál es la línea de pobreza en Montevideo para quien alquila?',
    operation: 'POBREZA',
    search: ['pobreza'],
    table: ['metodología 2017'],
    // CBT = canasta básica total = línea de pobreza; CBA is the indigence line.
    values: { Serie: ['montevideo - cbt - inquilinos', 'montevideo - cbt'] },
    nult: 24,
    unit: '$',
  },
  {
    id: 'ui',
    label: 'Unidad Indexada',
    question: '¿Cuánto vale hoy la Unidad Indexada?',
    operation: 'UI',
    search: ['unidad indexada'],
    table: ['unidad indexada'],
    values: {},
    nult: 60,
    unit: '$',
    digits: 4,
    untilToday: true,
  },
  {
    id: 'salarios',
    label: 'Salario real',
    question: '¿Cómo evolucionó el salario real?',
    operation: 'IMS',
    search: ['salarios'],
    table: ['real', 'imsr'],
    values: { Serie: ['general', 'índice'] },
    nult: 36,
    unit: '',
  },
])

export interface IneCoverage {
  code: string
  name: string
  from: string
  to: string
  tables: number
}

/** The operations a reader looks for first, with the span the published spreadsheets cover. */
export const INE_COVERAGE: readonly IneCoverage[] = Object.freeze([
  {
    code: 'IPC',
    name: 'Índice de Precios del Consumo (inflación)',
    from: '1937',
    to: 'oct. 2026',
    tables: 9,
  },
  {
    code: 'IMS',
    name: 'Índice Medio de Salarios, nominal y real',
    from: '1968',
    to: 'set. 2026',
    tables: 9,
  },
  { code: 'SMN', name: 'Salario Mínimo Nacional', from: '1969', to: 'jul. 2026', tables: 1 },
  {
    code: 'ECH-AED',
    name: 'Actividad, empleo y desempleo (ECH)',
    from: '2001',
    to: 'oct. 2026',
    tables: 54,
  },
  {
    code: 'ECH-ING',
    name: 'Ingresos de las personas y los hogares (ECH)',
    from: '2004',
    to: 'set. 2026',
    tables: 23,
  },
  {
    code: 'POBREZA',
    name: 'Líneas de pobreza e indigencia',
    from: '2001',
    to: 'oct. 2026',
    tables: 2,
  },
  {
    code: 'IAI-ALQ',
    name: 'Alquileres por barrio, departamento y tipo de vivienda',
    from: '2019',
    to: 'set. 2026',
    tables: 29,
  },
  { code: 'IAI-CV', name: 'Compraventa de inmuebles', from: '2017', to: 'set. 2026', tables: 4 },
  {
    code: 'ICCV',
    name: 'Costo de la construcción de vivienda',
    from: '1976',
    to: 'oct. 2026',
    tables: 3,
  },
  {
    code: 'IVFIM',
    name: 'Producción de la industria manufacturera',
    from: '2018',
    to: 'set. 2026',
    tables: 5,
  },
  { code: 'IPPN', name: 'Precios al productor', from: '1988', to: 'oct. 2026', tables: 3 },
  {
    code: 'UI · UP · UR · BPC',
    name: 'Unidades de cuenta y base de prestaciones',
    from: '1968',
    to: 'dic. 2026',
    tables: 4,
  },
  {
    code: 'COTIZ',
    name: 'Cotizaciones del BROU (compra y venta)',
    from: '2001',
    to: 'nov. 2026',
    tables: 1,
  },
  {
    code: 'PROY',
    name: 'Proyecciones de población por sexo y edad',
    from: '1996',
    to: '2070',
    tables: 11,
  },
])

export interface IneConnector {
  id: string
  title: string
  snippet: string
}

export const INE_CONNECTORS: readonly IneConnector[] = Object.freeze([
  {
    id: 'claude-code',
    title: 'Claude Code',
    snippet: `claude mcp add --transport http ine-uruguay ${INE_MCP_ENDPOINT}`,
  },
  {
    id: 'cursor',
    title: 'Cursor (.cursor/mcp.json)',
    snippet: JSON.stringify({ mcpServers: { 'ine-uruguay': { url: INE_MCP_ENDPOINT } } }, null, 2),
  },
  {
    id: 'vscode',
    title: 'VS Code (.vscode/mcp.json)',
    snippet: JSON.stringify(
      { servers: { 'ine-uruguay': { type: 'http', url: INE_MCP_ENDPOINT } } },
      null,
      2
    ),
  },
  {
    id: 'local',
    title: 'Local, sin depender de este sitio (stdio)',
    snippet: 'npx -y github:eduair94/ine-uruguay-mcp',
  },
])

export interface IneAlternative {
  name: string
  url: string
  kind: string
  covers: string
  /** Where it is genuinely better than ours: comparisons here admit it. */
  strength: string
  limit: string
}

/** Checked one by one on INE_CATALOG_DATE (GitHub API, a live call or tools/list). */
export const INE_ALTERNATIVES: readonly IneAlternative[] = Object.freeze([
  {
    name: 'datosuruguay.com',
    url: 'https://datosuruguay.com/api',
    kind: 'API REST (CC BY 4.0)',
    covers:
      '31 series: IPC, IMS, salario mínimo, mercado laboral, pobreza, deciles de ingreso, UR, PBI, TPM, BROU',
    strength: 'API estable y simple, con PBI, tasa de política y el BROU cada 10 minutos.',
    limit: 'No es un servidor MCP y no baja al detalle de cada tabla del INE.',
  },
  {
    name: 'manusabbath-arch/mcp-uruguay',
    url: 'https://github.com/manusabbath-arch/mcp-uruguay',
    kind: 'MCP en Python (stdio)',
    covers: 'BCU (cotizaciones y UI), Censo 2023 por localidad, indicadores sociales del MIDES',
    strength:
      'Muy cuidadoso con la calidad: huella de cada archivo leído, evaluaciones y BCU diario.',
    limit: 'No trae las tablas de IPC, salarios ni empleo del INE; sólo stdio.',
  },
  {
    name: 'Ellweb3/uruguay-mcp',
    url: 'https://github.com/Ellweb3/uruguay-mcp',
    kind: 'MCP en Python (stdio, SSE)',
    covers: '17 módulos: BCU por SOAP, BPS, IMPO, IDE, catálogo de datos abiertos',
    strength: 'Cubre el BCU y cruza fuentes en una base local.',
    limit: 'Su parte del INE usa ANDA, que hoy responde 403, y datos abiertos de 2018.',
  },
  {
    name: 'okfn/mcp-datos-uruguay (OKFN, AGESIC, CGU)',
    url: 'https://github.com/okfn/mcp-datos-uruguay',
    kind: 'MCP con chat hosteado (alfa)',
    covers: 'Balance energético y compras públicas',
    strength: 'El único con respaldo de gobierno, presentado en Abrelatam 2026.',
    limit: 'Todavía no incluye datos del INE.',
  },
  {
    name: 'habla-con-tu-censo',
    url: 'https://github.com/caloisio1/habla-con-tu-censo',
    kind: 'Aplicación web (no es MCP)',
    covers: 'Microdatos de los censos 2011 y 2023',
    strength: 'Conteos exactos por barrio y segmento censal, que las tablas publicadas no dan.',
    limit: 'Sólo censos, y no se conecta a un asistente.',
  },
  {
    name: 'econuy',
    url: 'https://github.com/rxavier/econuy',
    kind: 'Biblioteca Python + econ.uy',
    covers:
      'Series macro del BCU, el INE y el MEF, con desestacionalización y conversión a dólares',
    strength: 'Mucho más amplia en macro (fiscal, cuentas nacionales) y con transformaciones.',
    limit: 'No es MCP y lleva unos dos años sin cambios.',
  },
])

// ---------------------------------------------------------------------------------------------
// Pure helpers of the live demo (components/ine/McpDemo.vue).
// ---------------------------------------------------------------------------------------------

const foldText = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** The first item whose name contains one of the words, tried in order; else the first item. */
export function pickByWords<T>(
  items: readonly T[],
  words: readonly string[],
  name: (t: T) => string
): T | undefined {
  for (const w of words) {
    const hit = items.find(it => foldText(name(it)).includes(foldText(w)))
    if (hit) return hit
  }
  return items[0]
}

const MONTHS = [
  'ene.',
  'feb.',
  'mar.',
  'abr.',
  'may.',
  'jun.',
  'jul.',
  'ago.',
  'set.',
  'oct.',
  'nov.',
  'dic.',
]

/** "2026-10" → "oct. 2026", "2026-10T" → "ago.–oct. 2026", "2026-11-27" → "27/11/2026". */
export function periodLabel(periodo: string): string {
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(periodo)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  m = /^(\d{4})-(\d{2})T$/.exec(periodo)
  if (m) {
    const end = Number(m[2])
    const start = ((end + 9) % 12) + 1
    return `${MONTHS[start - 1]}–${MONTHS[end - 1]} ${m[1]}`
  }
  m = /^(\d{4})-(\d{2})$/.exec(periodo)
  if (m) return `${MONTHS[Number(m[2]) - 1]} ${m[1]}`
  m = /^(\d{4})-Q(\d)$/.exec(periodo)
  if (m) return `${m[2]}.º trim. ${m[1]}`
  m = /^(\d{4})-S(\d)$/.exec(periodo)
  if (m) return `${m[2]}.º sem. ${m[1]}`
  return periodo
}

/** es-UY figures: "6,51 %", "$ 25.383", "1,8205". */
export function formatValue(v: number, unit: string, fixedDigits?: number): string {
  const abs = Math.abs(v)
  const digits = fixedDigits ?? (abs >= 1000 ? 0 : abs >= 100 ? 1 : abs >= 1 ? 2 : 4)
  const n = new Intl.NumberFormat('es-UY', { maximumFractionDigits: digits }).format(v)
  if (unit === '%') return `${n} %`
  if (unit === '$') return `$ ${n}`
  return n
}

/** The unit a series name states; the fallback when it states none ("Número - Índice" has none). */
export function unitOf(name: string, fallback = ''): string {
  const n = foldText(name)
  if (/indice|numero/.test(n)) return ''
  if (/tasa|variaci|%|porcentaje|acum/.test(n)) return '%'
  if (/pesos|importe|\$|valor|promedio|mediana|linea|canasta|cba|cbt/.test(n)) return '$'
  return fallback
}

/** 'YYYYMMDD:YYYYMMDD' for the `days` before `today` (local date), for the `date` filter. */
export function windowUntil(today: Date, days: number): string {
  const ymd = (d: Date) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  const from = new Date(today)
  from.setDate(from.getDate() - days)
  return `${ymd(from)}:${ymd(today)}`
}
