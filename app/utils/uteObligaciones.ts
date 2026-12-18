// Obligaciones negociables de UTE para el parque solar de Fray Bentos (diciembre de 2026): el
// prospecto inscripto en el BCU, la página de la emisión en ute.com.uy, la nota de Presidencia y la
// tabla de IRPF de la DGI, leídos el 2026-12-18. Lo compone `utils/guideInvertirEnUte.ts`.

export const UTE_ON_VERIFIED_AT = '2026-12-18'

/** Sumario de términos y condiciones del prospecto (BCU, expediente 2026-50-1-01822). */
export const UTE_ON = Object.freeze({
  montoMaximoUsd: 30_000_000,
  plazoAnios: 5,
  /** Tasa fija lineal anual, base 360 días y meses de 30. */
  tasaAnualPct: 5.25,
  pagosPorAnio: 2,
  minimoUsd: 500,
  incrementoUsd: 100,
  potenciaMw: 30,
  calificacion: 'AAA(uy)',
  calificadora: 'Fix SCR Uruguay',
  /** Recepción de solicitudes ante los agentes: del 15/12 a las 08:00 al 21/12 a las 17:00. */
  solicitudesDesde: '2026-12-15',
  solicitudesHasta: '2026-12-21',
  solicitudesHastaHora: '17:00',
  /** Fecha de emisión: el día en que se debitan los dólares adjudicados. */
  emision: '2027-01-04',
  /** Único pago de capital (bullet). */
  vencimiento: '2032-01-04',
  /** Preaviso para pedir la recompra en cada aniversario, en días hábiles. */
  preavisoRecompraDiasHabiles: 15,
})

/** Tope acumulado de la recompra a valor nominal por aniversario, en % del monto emitido. */
export const RECOMPRA_TOPES: readonly { aniversario: string; tope: string }[] = Object.freeze([
  { aniversario: 'Primer aniversario (enero de 2028)', tope: 'Hasta 33,3 % del monto emitido' },
  {
    aniversario: 'Segundo aniversario (enero de 2029)',
    tope: 'Hasta 66,6 % acumulado del monto emitido',
  },
  { aniversario: 'Del tercer aniversario en adelante', tope: 'Sin tope' },
])

/** Agentes de distribución que nombra el prospecto (operadores de BEVSA). */
export const AGENTES = Object.freeze([
  'BROU',
  'Bolsa de Valores de Montevideo',
  'Itaú',
  'Santander',
  'BBVA',
  'Scotiabank',
  'Heritage',
])

/**
 * IRPF sobre intereses de obligaciones en moneda extranjera a más de tres años, emitidas por
 * suscripción pública y con cotización bursátil (Título 7, art. 37 lit. A; tabla de la DGI).
 */
export const IRPF_INTERES_PCT = 7

/** Interés de un semestre por cada `usd` de valor nominal (tasa lineal, base 360/30). */
export function interesSemestral(usd: number): number {
  return (usd * UTE_ON.tasaAnualPct) / 100 / UTE_ON.pagosPorAnio
}

/** El mismo interés después de la retención de IRPF. */
export function interesSemestralNeto(usd: number): number {
  return interesSemestral(usd) * (1 - IRPF_INTERES_PCT / 100)
}

/** US$ con coma decimal: 26,25. */
export function usd(n: number): string {
  return `US$ ${n.toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** 2032-01-04 → 4/1/2032. */
export function fechaCorta(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return `${d}/${m}/${y}`
}

export const UTE_ON_SOURCES = Object.freeze([
  {
    label:
      'Prospecto de la emisión inscripto en el BCU: tasa, plazo, recompra, fechas y mecanismo de corte',
    publisher: 'BCU',
    url: 'https://www.bcu.gub.uy/_layouts/15/BCU.Registros/handler/FilesHandler.ashx?op=GetDocumentFile&NombreArchivo=RF8xOTQ1MV8w',
  },
  {
    label: 'Emisión de obligaciones negociables Fray Bentos: condiciones y proceso de suscripción',
    publisher: 'UTE',
    url: 'https://www.ute.com.uy/institucional/ute/emision-de-obligaciones-negociables-fray-bentos',
  },
  {
    label:
      'Pequeños ahorristas podrán financiar parque fotovoltaico de UTE con inversión mínima de 500 dólares',
    publisher: 'Presidencia',
    url: 'https://www.gub.uy/presidencia/comunicacion/noticias/pequenos-ahorristas-podran-financiar-parque-fotovoltaico-ute-inversion-minima',
  },
  {
    label:
      'Términos de la emisión anterior, de 2024: parque solar de Punta del Tigre, hasta US$ 27 millones a 5 años',
    publisher: 'UTE',
    url: 'https://www.ute.com.uy/sites/default/files/generico/T%C3%89RMINOS%20Y%20CONDICIONES%20DE%20LA%20EMISI%C3%93N.pdf',
  },
  {
    label:
      'IRPF sobre rendimientos de capital mobiliario: 7 % para obligaciones en moneda extranjera a más de tres años',
    publisher: 'DGI',
    url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/irpf-rendimientos-capital-mobiliario',
  },
])
