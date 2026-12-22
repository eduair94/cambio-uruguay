// Lo que se toma de una factura de UTE para la calculadora solar, y nada más: ni nombre, ni
// dirección, ni número de cuenta, ni documento. PURO (sin Vue ni Nuxt).

export interface UteBillReading {
  tariff: 'simple' | 'doble' | 'triple' | null
  contractedKw: number | null
  /** AAAA-MM-DD. */
  periodFrom: string | null
  /** AAAA-MM-DD. */
  periodTo: string | null
  kwhTotal: number | null
  kwhPeak: number | null
  /** «Llano» en la Triple; «fuera de punta» en la Doble. */
  kwhFlat: number | null
  kwhValley: number | null
  totalUyu: number | null
  /** El gráfico de consumos anteriores. `month` = AAAA-MM. */
  monthlyKwh: { month: string; kwh: number }[]
}
