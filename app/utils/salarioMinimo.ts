// Las cifras de /guias/salario-minimo-uruguay-cuanto-es: los cuatro tramos de 2026 y 2027 con su
// jornal, su hora y lo que queda en mano. Los montos salen de `lowWage.ts` (Decretos 319/025 y
// 333/026) y el líquido, de `payroll.ts`. PURO: sin Vue ni Nuxt.

import { SMN_2026, SMN_2027 } from './lowWage'
import { computePayroll } from './payroll'

export interface SmnTramo {
  desde: string
  mensual: number
  jornal: number
  hora: number
  /** En mano, sin hijos ni cónyuge a cargo: aportes solamente, a este sueldo no hay IRPF. */
  liquido: number
}

const tramo = (desde: string, mensual: number): SmnTramo => ({
  desde,
  mensual,
  jornal: mensual / SMN_2026.divisorJornal,
  hora: mensual / SMN_2026.divisorHora,
  liquido: Math.round(computePayroll({ nominal: mensual }).liquido),
})

export const SMN_TRAMOS: readonly SmnTramo[] = Object.freeze([
  tramo('1.º de julio de 2027', SMN_2027.julio),
  tramo('1.º de enero de 2027', SMN_2027.enero),
  tramo('1.º de julio de 2026', SMN_2026.julio),
  tramo('1.º de enero de 2026', SMN_2026.enero),
])

/** `26300` → `'$ 26.300'`; `1015.32` → `'$ 1.015,32'`. Igual en el servidor y en el navegador. */
export function smnPesos(value: number): string {
  const [entero, decimales] = value.toFixed(2).split('.') as [string, string]
  const miles = entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `$ ${miles}${decimales === '00' ? '' : `,${decimales}`}`
}

export const SMN_TABLA = Object.freeze({
  headers: ['Desde', 'Por mes', 'Por jornal', 'Por hora', 'En mano'],
  rows: SMN_TRAMOS.map(t => [
    t.desde,
    smnPesos(t.mensual),
    smnPesos(t.jornal),
    smnPesos(t.hora),
    smnPesos(t.liquido),
  ]),
})
