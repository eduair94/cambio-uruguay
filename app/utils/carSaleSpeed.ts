// Velocidad de venta estimada de un auto del directorio (la calcula classes/autos/saleSpeed.ts).
// No son días: Mercado Libre vence los avisos a los 30, así que lo único medible es cuántos se van
// ANTES de las 4 semanas sin volver a publicarse. Ver docs/app/AUTOS.md, «Velocidad de venta».
import type {
  PublicCarReportRotation,
  PublicCarSaleSpeed,
  PublicCarSaleSpeedTier,
} from './carsPublic'

export const CAR_SALE_SPEEDS = [
  'fast',
  'normal',
  'slow',
] as const satisfies readonly PublicCarSaleSpeedTier[]

export const CAR_SALE_SPEED_LABELS: Record<PublicCarSaleSpeedTier, string> = {
  fast: 'Rápida',
  normal: 'Normal',
  slow: 'Lenta',
}

/** Lo que guardó el job, revalidado: sólo se publica lo que el job pudo haber escrito. */
export function carSaleSpeedRow(value: unknown): PublicCarSaleSpeed | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const tier = CAR_SALE_SPEEDS.find(item => item === row.tier)
  const share = Number(row.share)
  const adverts = Number(row.adverts)
  const basis = row.basis === 'model' || row.basis === 'brand' ? row.basis : null
  if (!tier || !basis || !(share > 0 && share < 1) || !(adverts > 0)) return null
  return { tier, share, basis, adverts: Math.round(adverts) }
}

/** «De cada 10 autos como éste, unos 4 se van en menos de 4 semanas», con su base. */
export function carSaleSpeedSentence(speed: PublicCarSaleSpeed): string {
  const tenths = Math.round(speed.share * 10)
  const howMany = tenths < 1 ? 'menos de 1 de cada 10' : `unos ${tenths} de cada 10`
  const basis =
    speed.basis === 'model'
      ? `medido sobre ${speed.adverts.toLocaleString('es-UY')} avisos de su modelo`
      : `medido sobre su marca: el modelo tiene pocos avisos`
  return `De los autos como éste, ${howMany} se van en menos de 4 semanas (${basis}).`
}

/**
 * Lo mismo para todo el mercado, en /mercado-de-autos-usados-uruguay y /vender-mi-auto-uruguay.
 * Null hasta que el informe traiga `earlyShare`: el guardado antes del 12/12/2026 trae la vida
 * mediana (30 días), que era el vencimiento de Mercado Libre y no se vuelve a mostrar.
 */
export function carMarketSaleSentence(
  rotation: PublicCarReportRotation | null | undefined
): string | null {
  if (!rotation?.measurable || typeof rotation.earlyShare !== 'number') return null
  const tenths = Math.max(1, Math.round(rotation.earlyShare * 10))
  return (
    `Unos ${tenths} de cada 10 avisos se retiran antes de las 4 semanas sin volver a publicarse, ` +
    'que es lo más parecido a una venta que los avisos dejan medir. No se cuenta en días: Mercado ' +
    'Libre vence los avisos a los 30, y contar hasta que desaparecen mide ese vencimiento.'
  )
}
