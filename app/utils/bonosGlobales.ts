// Bonos globales de Uruguay en circulación: Tabla 8 del Reporte de Deuda Soberana del MEF (agosto 2026,
// datos al 7/8/2026), leído el 2026-12-12. Montos en millones de dólares equivalentes, como los publica el MEF.

export const BONOS_GLOBALES_AS_OF = '2026-08-07'
export const BONOS_GLOBALES_VERIFIED_AT = '2026-12-12'

export type BonoMoneda = 'USD' | 'UYU' | 'UI'

export interface BonoGlobal {
  /** Nombre que usa el MEF en la tabla. */
  name: string
  currency: BonoMoneda
  /** Cupón anual, en %. */
  coupon: number
  /** Vencimiento final, ISO. */
  maturity: string
  /** Circulante en millones de dólares equivalentes al 7/8/2026. */
  outstandingUsdM: number
  /** Columna «Amortizable» del MEF: devuelve el capital en cuotas antes del vencimiento final. */
  amortizing: boolean
}

export const BONOS_GLOBALES: readonly BonoGlobal[] = [
  {
    name: "Global USD Julio '27",
    currency: 'USD',
    coupon: 7.875,
    maturity: '2027-07-15',
    outstandingUsdM: 22,
    amortizing: false,
  },
  {
    name: "Global USD Octubre '27",
    currency: 'USD',
    coupon: 4.375,
    maturity: '2027-10-27',
    outstandingUsdM: 772,
    amortizing: true,
  },
  {
    name: "Global USD '31",
    currency: 'USD',
    coupon: 4.375,
    maturity: '2031-01-23',
    outstandingUsdM: 2073,
    amortizing: true,
  },
  {
    name: "Global USD '33",
    currency: 'USD',
    coupon: 7.875,
    maturity: '2033-01-15',
    outstandingUsdM: 841,
    amortizing: false,
  },
  {
    name: "Global USD BIICC '34",
    currency: 'USD',
    coupon: 5.75,
    maturity: '2034-10-28',
    outstandingUsdM: 2200,
    amortizing: true,
  },
  {
    name: "Global USD '36",
    currency: 'USD',
    coupon: 7.625,
    maturity: '2036-03-21',
    outstandingUsdM: 1057,
    amortizing: true,
  },
  {
    name: "Global USD '37",
    currency: 'USD',
    coupon: 5.442,
    maturity: '2037-02-14',
    outstandingUsdM: 2399,
    amortizing: true,
  },
  {
    name: "Global USD '45",
    currency: 'USD',
    coupon: 4.125,
    maturity: '2045-11-20',
    outstandingUsdM: 731,
    amortizing: true,
  },
  {
    name: "Global USD '50",
    currency: 'USD',
    coupon: 5.1,
    maturity: '2050-06-18',
    outstandingUsdM: 3947,
    amortizing: true,
  },
  {
    name: "Global USD '55",
    currency: 'USD',
    coupon: 4.975,
    maturity: '2055-04-20',
    outstandingUsdM: 2588,
    amortizing: true,
  },
  {
    name: "Global USD '60",
    currency: 'USD',
    coupon: 5.25,
    maturity: '2060-10-09',
    outstandingUsdM: 1298,
    amortizing: true,
  },
  {
    name: "Global UYU '28",
    currency: 'UYU',
    coupon: 8.5,
    maturity: '2028-03-15',
    outstandingUsdM: 515,
    amortizing: false,
  },
  {
    name: "Global UYU '31",
    currency: 'UYU',
    coupon: 8.25,
    maturity: '2031-05-21',
    outstandingUsdM: 1275,
    amortizing: false,
  },
  {
    name: "Global UYU '33",
    currency: 'UYU',
    coupon: 9.75,
    maturity: '2033-07-20',
    outstandingUsdM: 1480,
    amortizing: false,
  },
  {
    name: "Global UYU '35",
    currency: 'UYU',
    coupon: 8,
    maturity: '2035-10-29',
    outstandingUsdM: 2639,
    amortizing: false,
  },
  {
    name: "Global UI '27",
    currency: 'UI',
    coupon: 4.25,
    maturity: '2027-04-05',
    outstandingUsdM: 407,
    amortizing: true,
  },
  {
    name: "Global UI '28",
    currency: 'UI',
    coupon: 4.375,
    maturity: '2028-12-15',
    outstandingUsdM: 1973,
    amortizing: true,
  },
  {
    name: "Global UI '30",
    currency: 'UI',
    coupon: 4,
    maturity: '2030-07-10',
    outstandingUsdM: 1332,
    amortizing: true,
  },
  {
    name: "Global UI '37",
    currency: 'UI',
    coupon: 3.7,
    maturity: '2037-06-26',
    outstandingUsdM: 1168,
    amortizing: true,
  },
  {
    name: "Global UI '40",
    currency: 'UI',
    coupon: 3.875,
    maturity: '2040-07-02',
    outstandingUsdM: 2423,
    amortizing: true,
  },
  {
    name: "Global UI '45",
    currency: 'UI',
    coupon: 3.4,
    maturity: '2045-05-16',
    outstandingUsdM: 1585,
    amortizing: true,
  },
]

/** La reapertura del 28/7/2026 (Reporte de Deuda Soberana, agosto 2026, sección I.3). */
export const REAPERTURA_JULIO_2026 = {
  date: '2026-07-28',
  totalUsdM: 1697,
  uyu: {
    name: "Global UYU '35",
    usdM: 1298,
    yieldPct: 7.75,
    firstCouponPct: 8,
    domesticSharePct: 43,
  },
  usd: { name: "Global USD '37", usdM: 399, yieldPct: 5.356, spreadBp: 75 },
} as const

export const BONOS_GLOBALES_SOURCES = [
  {
    label:
      'MEF, Unidad de Gestión de Deuda — Reporte de Deuda Soberana, agosto 2026 (Tabla 8: títulos de deuda de mercado al 7/8/2026, y sección I.3)',
    url: 'https://deuda.mef.gub.uy/innovaportal/file/32312/1/reporte-de-deuda-soberana-agosto-2026.pdf',
    publisher: 'MEF',
  },
  {
    label:
      'Bolsa de Valores de Montevideo — Operativa: cierre de operaciones y operaciones del mercado',
    url: 'https://www.bvm.com.uy/operativa/cierre',
    publisher: 'BVM',
  },
  {
    label:
      'BROU, Instrumentos financieros — qué son los bonos y las comisiones de compra, venta y custodia',
    url: 'https://www.brou.com.uy/personas/inversiones/instrumentos-financieros',
    publisher: 'BROU',
  },
] as const

const MONEDA: Record<BonoMoneda, string> = {
  USD: 'Dólares',
  UYU: 'Pesos',
  UI: 'Unidades indexadas',
}

const pct = (n: number) => `${n.toLocaleString('es-UY', { maximumFractionDigits: 3 })} %`
const fecha = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return `${Number(d)}/${Number(m)}/${y}`
}
const millones = (n: number) => `US$ ${n.toLocaleString('es-UY')} M`

export function bonoRow(b: BonoGlobal): string[] {
  return [
    b.name,
    MONEDA[b.currency],
    pct(b.coupon),
    fecha(b.maturity),
    millones(b.outstandingUsdM),
    b.amortizing ? 'En cuotas' : 'Al vencimiento',
  ]
}

export const BONO_HEADERS = [
  'Bono',
  'Moneda',
  'Cupón anual',
  'Vence',
  'En circulación',
  'Devuelve el capital',
]

export const bonosDe = (c: BonoMoneda) => BONOS_GLOBALES.filter(b => b.currency === c)
export const bonos2031 = () => BONOS_GLOBALES.filter(b => b.maturity.startsWith('2031'))
export { fecha as fechaBono, pct as pctBono }
