// What /api/uy-figures serves when the backend is unreachable: the same verified 2026 baseline
// that used to live in server/utils/uyFiguresLive.ts (now migrated to the backend's
// classes/figures/bands.ts — BASELINE_FIGURES there is the source of truth; this is a faithful
// copy so the page never blanks).
import { BOLETO_TABLAS, boletoEn, precioBoleto } from '../../utils/boletoMontevideo'
import { SMN_ESCALONES, diaUruguay, smnEn } from '../../utils/salarioMinimoVigente'

export interface UyFigures {
  /** Salario mínimo nacional (UYU/mes, nominal). */
  salarioMinimo: number
  /** Base de Prestaciones y Contribuciones (UYU). */
  bpc: number
  /** Boleto común de Montevideo con tarjeta STM (UYU). */
  boletoStm: number
  /** Variación anual del IPC (%). */
  inflacionAnual: number
  /** ISO timestamp of the last successful live refresh, or null (baseline only). */
  asOf: string | null
  updated: string[]
  sources: Array<{ label: string; url: string }>
}

/** Las dos cifras que ya tienen publicado el monto y el día en que empieza cada uno. */
const publishedFigures = (now: Date) => ({
  salarioMinimo: smnEn(now).vigente.mensual,
  boletoStm: precioBoleto(boletoEn(now).vigente.conTarjeta, 'una-hora'),
})

export function datedFigures(now: Date, live: { salarioMinimo?: number; boletoStm?: number } = {}) {
  const day = diaUruguay(now)
  const { salarioMinimo: salary, boletoStm: fare } = publishedFigures(now)
  const smn = live.salarioMinimo ?? 0
  const stm = live.boletoStm ?? 0
  // Las fuentes también anuncian escalones futuros. Ninguno rige antes de su fecha.
  return {
    salarioMinimo:
      smn > salary && !SMN_ESCALONES.some(s => s.desde > day && s.mensual === smn) ? smn : salary,
    boletoStm:
      stm > fare &&
      !BOLETO_TABLAS.some(t => t.desde > day && precioBoleto(t.conTarjeta, 'una-hora') === stm)
        ? stm
        : fare,
  }
}

/** La caché del servidor sólo cambia de clave al entrar en vigencia otro escalón. */
export function figuresCacheKey(now = new Date()): string {
  const { salarioMinimo, boletoStm } = publishedFigures(now)
  return 'live-' + salarioMinimo + '-' + boletoStm
}

export const uyFiguresFallback = (now = new Date()): UyFigures => ({
  ...publishedFigures(now),
  bpc: 6864, // valor 2026 (BPC 2025 era $6.576)
  inflacionAnual: 4.3, // IPC interanual ~jun-2026
  asOf: null,
  updated: [],
  sources: [],
})

/**
 * Las cifras del job, con el salario mínimo y el boleto que rigen en `now`. El job corre una vez por
 * día: sin esto, el día que cambia una de las dos la API sirve la de ayer hasta la corrida siguiente.
 */
export function withDatedFigures(figures: UyFigures, now = new Date()): UyFigures {
  return { ...figures, ...datedFigures(now, figures) }
}
