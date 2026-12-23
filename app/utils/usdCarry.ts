// app/utils/usdCarry.ts
// La cuenta de /conviene-pasar-dolares-a-pesos-uruguay: tengo dólares, los paso a pesos para que
// rindan en Prex Inversión Violeta o en Mercado Pago, y algún día los vuelvo a dólares.
//
// El viaje tiene un costo fijo que el rendimiento tiene que pagar antes de dejar ganancia: el
// spread. Vendés los dólares al precio de COMPRA de la casa y los recomprás al de VENTA, así que
// con el dólar quieto la ida y vuelta inmediata ya pierde (venta / compra − 1): en Prex, 2,0 % el
// 28/11/2026 (40,24 / 41,06). Con un fondo que rinde cerca de la TPM (6,25 % anual) ese peaje tarda
// unos cuatro meses en pagarse, y más en una casa de spread ancho. Esta es la cifra que los
// titulares de "tu saldo rinde" no hacen.
//
// Módulo PURO (sin Vue/Nuxt): la página y su test comparten la misma aritmética. No inventa tasas:
// la tasa es un dato de entrada, porque ningún emisor uruguayo publica una (ver yieldAccounts.ts).
//
// Informativo, no es asesoramiento financiero.

/** Días del año para pasar de tasa anual a período. El fondo devenga por día calendario. */
export const DAYS_PER_YEAR = 365

export interface CarryInput {
  /** Dólares que tenés y pasás a pesos. */
  usd: number
  /** Días que la plata queda rindiendo en pesos. */
  days: number
  /** Rendimiento anual NETO del fondo, en % (lo que ves en la app, ya sin la comisión). */
  annualNetPct: number
  /** Precio al que te COMPRAN los dólares hoy (lo que recibís por cada US$). */
  buyNow: number
  /** Precio al que te VENDEN los dólares hoy (lo que pagás por cada US$). */
  sellNow: number
  /**
   * Cuánto se mueve el dólar entre hoy y el día que volvés, en %. Se aplica a la venta, que es el
   * precio al que recomprás: +3 quiere decir que el dólar subió un 3 %.
   */
  dollarMovePct?: number
}

export interface CarryResult {
  /** Pesos que recibís al vender los dólares. */
  pesosStart: number
  /** Pesos al final del plazo, con el rendimiento capitalizado. */
  pesosEnd: number
  /** Lo que rindieron los pesos (la ganancia en pesos). */
  interestUyu: number
  /** Precio de venta del dólar el día que volvés, según el escenario. */
  sellExit: number
  /** Dólares que recuperás al recomprar con todos los pesos. */
  usdEnd: number
  /** Ganancia (o pérdida, negativa) en dólares contra los que tenías. */
  gainUsd: number
  /** La misma ganancia valuada en pesos al precio de salida. */
  gainUsdInUyu: number
  /** Retorno del viaje completo, en % del capital en dólares. */
  roiPct: number
  /** El mismo retorno llevado a un año, en %. null si el plazo es menor a un día. */
  annualizedPct: number | null
  /** Spread de ida y vuelta: venta / compra − 1, en %. */
  spreadPct: number
  /** Lo que perderías en dólares si volvieras hoy mismo, con el dólar quieto. */
  spreadCostUsd: number
  /** Lo que rindió el fondo, en % sobre los pesos del plazo. */
  yieldPct: number
  /**
   * Precio de venta del dólar al que el viaje queda en cero. Si al volver el dólar está por
   * debajo, ganás; por encima, perdés.
   */
  breakEvenSell: number
  /** Cuánto puede subir (o tiene que bajar, si es negativo) el dólar para quedar en cero, en %. */
  breakEvenMovePct: number
  /**
   * Días que tarda el rendimiento en pagar el spread con el dólar quieto. null si el fondo no
   * rinde (tasa ≤ 0): en ese caso nunca se recupera.
   */
  recoveryDays: number | null
  /**
   * Comparación sin volver a dólares: pesos al final menos lo que valdrían en pesos los dólares
   * que no cambiaste, vendidos el mismo día de salida (la compra también se mueve con el dólar).
   */
  vsKeepingUyu: number
}

const finite = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? n : 0)
const round2 = (n: number): number => Math.round(n * 100) / 100

/** Factor de capitalización de una tasa anual en % sobre `days` días. Nunca debajo de cero. */
export function growthFactor(annualPct: number, days: number): number {
  const r = Math.max(-99, finite(annualPct)) / 100
  const t = Math.max(0, finite(days)) / DAYS_PER_YEAR
  return Math.pow(1 + r, t)
}

/** Días que tarda una tasa anual en compensar un spread (venta/compra). null si nunca. */
export function recoveryDaysFor(annualPct: number, buy: number, sell: number): number | null {
  const r = finite(annualPct) / 100
  if (r <= 0 || buy <= 0 || sell <= 0) return null
  if (sell <= buy) return 0
  return (Math.log(sell / buy) / Math.log(1 + r)) * DAYS_PER_YEAR
}

export function computeCarry(input: CarryInput): CarryResult {
  const usd = Math.max(0, finite(input.usd))
  const days = Math.max(0, finite(input.days))
  const buyNow = Math.max(0, finite(input.buyNow))
  const sellNow = Math.max(0, finite(input.sellNow))
  const move = finite(input.dollarMovePct) / 100

  const pesosStart = usd * buyNow
  const factor = growthFactor(input.annualNetPct, days)
  const pesosEnd = pesosStart * factor
  const interestUyu = pesosEnd - pesosStart

  const sellExit = sellNow * (1 + move)
  const buyExit = buyNow * (1 + move)
  const usdEnd = sellExit > 0 ? pesosEnd / sellExit : 0
  const gainUsd = usdEnd - usd
  const roiPct = usd > 0 ? (gainUsd / usd) * 100 : 0
  const annualizedPct =
    usd > 0 && days >= 1 && usdEnd > 0
      ? (Math.pow(usdEnd / usd, DAYS_PER_YEAR / days) - 1) * 100
      : null

  const spreadPct = buyNow > 0 && sellNow > 0 ? (sellNow / buyNow - 1) * 100 : 0
  const spreadCostUsd = sellNow > 0 ? usd - pesosStart / sellNow : 0
  const breakEvenSell = usd > 0 ? pesosEnd / usd : 0
  const breakEvenMovePct = sellNow > 0 && usd > 0 ? (breakEvenSell / sellNow - 1) * 100 : 0

  return {
    pesosStart: round2(pesosStart),
    pesosEnd: round2(pesosEnd),
    interestUyu: round2(interestUyu),
    sellExit: round2(sellExit),
    usdEnd: round2(usdEnd),
    gainUsd: round2(gainUsd),
    gainUsdInUyu: round2(gainUsd * sellExit),
    roiPct: round2(roiPct),
    annualizedPct: annualizedPct === null ? null : round2(annualizedPct),
    spreadPct: round2(spreadPct),
    spreadCostUsd: round2(spreadCostUsd),
    yieldPct: round2((factor - 1) * 100),
    breakEvenSell: round2(breakEvenSell),
    breakEvenMovePct: round2(breakEvenMovePct),
    recoveryDays: (() => {
      const d = recoveryDaysFor(input.annualNetPct, buyNow, sellNow)
      return d === null ? null : Math.round(d)
    })(),
    vsKeepingUyu: round2(pesosEnd - usd * buyExit),
  }
}

/**
 * Cómo se reparte el rendimiento del plazo entre pagar el spread y la ganancia, para dibujar la
 * barra del peaje. Con el dólar quieto: `tollShare` es la parte del plazo que se va en recuperar
 * el spread (0..1); si el plazo no alcanza, vale 1 y `shortfall` es true.
 */
export function tollSplit(
  days: number,
  recoveryDays: number | null
): {
  tollShare: number
  shortfall: boolean
} {
  const d = Math.max(0, finite(days))
  if (recoveryDays === null) return { tollShare: 1, shortfall: true }
  if (d <= 0) return { tollShare: 1, shortfall: recoveryDays > 0 }
  const share = recoveryDays / d
  return { tollShare: Math.min(1, Math.max(0, share)), shortfall: share > 1 }
}
