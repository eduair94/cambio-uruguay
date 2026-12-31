// What /api/uy-figures serves when the backend is unreachable: the same verified 2026 baseline
// that used to live in server/utils/uyFiguresLive.ts (now migrated to the backend's
// classes/figures/bands.ts — BASELINE_FIGURES there is the source of truth; this is a faithful
// copy so the page never blanks).
import { boletoEn, precioBoleto } from '../../utils/boletoMontevideo'
import { smnEn } from '../../utils/salarioMinimoVigente'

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
const datedFigures = (now: Date) => ({
  salarioMinimo: smnEn(now).vigente.mensual,
  boletoStm: precioBoleto(boletoEn(now).vigente.conTarjeta, 'una-hora'),
})

export const uyFiguresFallback = (now = new Date()): UyFigures => ({
  ...datedFigures(now),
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
  const dated = datedFigures(now)
  return {
    ...figures,
    salarioMinimo: Math.max(figures.salarioMinimo, dated.salarioMinimo),
    boletoStm: Math.max(figures.boletoStm || 0, dated.boletoStm),
  }
}
