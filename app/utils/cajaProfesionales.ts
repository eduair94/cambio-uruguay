// Aportes a la Caja de Profesionales (CJPPU): la tasa del Decreto 244/025, las opciones de la Ley
// 20.410 y la escala de sueldos fictos que la Caja publica, leídos el 2026-12-19. Lo compone
// `utils/guideCajaProfesionales.ts`. PURO (sin Vue/Nuxt, imports relativos).
import { formatUYU } from './format'

export const CAJA_PROF_VERIFIED_AT = '2026-12-19'

/** Tasa de aportación sobre el sueldo ficto (Ley 17.738 art. 58; Decreto 244/025 art. 1). */
export const CAJA_PROF_TASAS: readonly { desde: string; pct: number }[] = Object.freeze([
  { desde: '2026-01-01', pct: 20.5 },
  { desde: '2027-01-01', pct: 21.5 },
  { desde: '2028-01-01', pct: 22.5 },
])

/** Plazos y condiciones de las opciones (Decreto 244/025 arts. 1-4; páginas de la Caja). */
export const CAJA_PROF_OPCIONES = Object.freeze({
  /** Días, desde cada aumento de tasa, para volver a aportar sobre un ficto menor. */
  diasParaBajarTrasAumento: 90,
  /** En la escala de 10 se puede bajar hasta la 2ª; en la de 15, hasta la 4ª. */
  pisoBajadaEscala10: 2,
  pisoBajadaEscala15: 4,
  /** Escala de fictos reducidos (Ley 20.410 art. 2): una sola vez, irrevocable, hasta esta fecha. */
  escalaReducidaHasta: '2028-07-31',
  /** La escala de 15 para habilitados antes de 2026 exige haber nacido después de esta fecha. */
  escala15NacidosDespuesDe: '1984-12-31',
  /** Toda declaración de ejercicio o no ejercicio se mantiene por lo menos estos días. */
  diasMinimosDeclaracion: 90,
  /** Una declaración con más retroactividad que esto es «fuera del plazo legal». */
  diasRetroactividadEnPlazo: 90,
})

/** Ficto y cuota unificada mensual, escala de 10 categorías (Ley 17.738), vigente desde 1/1/2026. */
export const CAJA_PROF_ESCALA_2026: readonly {
  categoria: string
  ficto: number
  cuota: number
}[] = Object.freeze([
  { categoria: '1ª especial', ficto: 36_729, cuota: 3_802 },
  { categoria: '1ª', ficto: 36_729, cuota: 7_566 },
  { categoria: '2ª', ficto: 69_479, cuota: 14_312 },
  { categoria: '3ª', ficto: 98_463, cuota: 20_283 },
  { categoria: '4ª', ficto: 123_510, cuota: 25_444 },
  { categoria: '5ª', ficto: 144_617, cuota: 29_791 },
  { categoria: '6ª', ficto: 161_998, cuota: 33_372 },
  { categoria: '7ª', ficto: 175_601, cuota: 36_174 },
  { categoria: '8ª', ficto: 185_194, cuota: 38_150 },
  { categoria: '9ª', ficto: 191_016, cuota: 39_349 },
  { categoria: '10ª', ficto: 192_884, cuota: 39_734 },
])

/** Cuota mensual 2026 de la 1ª categoría en la carrera de 15 (mismo PDF de la Caja). */
export const CAJA_PROF_ESCALA15_PRIMERA_CUOTA = 7_566

/** Pesos sin centavos: 25.444 → «$ 25.444». */
export function pesosCaja(n: number): string {
  return formatUYU(Math.round(n), 0)
}

/** Cuánto más se aporta por mes con el mismo ficto cuando la tasa sube `puntos` puntos. */
export function subaPorPuntos(ficto: number, puntos: number): number {
  return (ficto * puntos) / 100
}

/** «20,5 %» */
export function pct(n: number): string {
  return `${String(n).replace('.', ',')} %`
}

export const CAJA_PROF_SOURCES = Object.freeze([
  {
    label:
      'Decreto 244/025: la tasa de aportación sube a 20,5 % en 2026, 21,5 % en 2027 y 22,5 % en 2028, y las opciones de escala',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/decretos/244-2025',
  },
  {
    label:
      'Ley 17.738, art. 58 en la redacción de la Ley 20.410: tasa de aportación y opción de bajar de ficto',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/17738-2004/58',
  },
  {
    label:
      'Ley 20.410: escala de fictos reducidos con monto de aporte constante y escala de 15 categorías',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/leyes/20410-2025',
  },
  {
    label: 'Escalas vigentes: carrera de categorías y descargas de la escala de aportes 2026',
    publisher: 'CJPPU',
    url: 'https://www.cjppu.org.uy/activos.php?t=act&i=6&is=9',
  },
  {
    label: 'Escala de sueldos fictos y aportes vigente desde el 1/1/2026 (resumen comparativo)',
    publisher: 'CJPPU',
    url: 'https://www.cjppu.org.uy/download.php?m=acts&i=106',
  },
  {
    label: 'Condiciones para permanecer o bajar de categoría, y su plazo',
    publisher: 'CJPPU',
    url: 'https://www.cjppu.org.uy/activos.php?t=act&i=6&is=10',
  },
  {
    label: '¿Cuándo declarar ejercicio? (art. 43 de la Ley 17.738)',
    publisher: 'CJPPU',
    url: 'https://www.cjppu.org.uy/activos.php?t=act&i=7&is=29',
  },
  {
    label: '¿Cuándo declarar no ejercicio? y la declaración fuera del plazo legal',
    publisher: 'CJPPU',
    url: 'https://www.cjppu.org.uy/activos.php?t=act&i=8&is=32',
  },
  {
    label: 'Texto ordenado 2023, Título 7, art. 49: deducciones del IRPF (aportes a la CJPPU)',
    publisher: 'IMPO',
    url: 'https://www.impo.com.uy/bases/todgi2023/101-2024/49_T7',
  },
])
