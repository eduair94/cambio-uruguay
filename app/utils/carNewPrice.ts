// La diferencia entre un usado y uno 0 km del mismo modelo y año (la calcula classes/autos/newCars.ts;
// ver docs/app/AUTOS.md, «Autos 0 km»). Una sola redacción para la vista rápida y la ficha.
import { formatCarUsd, normalizeCarsQuery, carsLocation, carPercent } from './cars'
import type { PublicCarListing, PublicCarNewPrice, PublicCarUsedPrice } from './carsPublic'

/** Hasta acá los dos precios son el mismo: decir «1 % menos» sería precisión que no tenemos. */
export const CAR_NEW_PRICE_SAME = 0.03

/**
 * Lo que guardó el job, revalidado: sólo se publica lo que pudo haber escrito, y sólo si el precio
 * comparado es del mismo año que el auto (`year`).
 */
export function carUsedPriceRow(value: unknown, carYear: unknown): PublicCarUsedPrice | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const basis = row.basis === 'version' || row.basis === 'model' ? row.basis : null
  const priceUsd = Number(row.priceUsd)
  const gapUsd = Number(row.gapUsd)
  const gap = Number(row.gap)
  const year = Number(row.year)
  const adverts = Number(row.adverts)
  if (!basis || !(priceUsd > 0) || !(gap < 1) || !Number.isFinite(gapUsd)) return null
  if (!Number.isInteger(year) || year !== Number(carYear) || !(adverts > 0)) return null
  return { priceUsd, basis, year, adverts, gapUsd, gap }
}

export function carNewPriceRow(value: unknown, carYear: unknown): PublicCarNewPrice | null {
  const row = carUsedPriceRow(value, carYear)
  const sellers = Number((value as { sellers?: unknown } | null)?.sellers)
  return row && sellers > 0 ? { ...row, sellers } : null
}

export type CarNewPriceTone = 'less' | 'same' | 'more'
export const carNewPriceTone = (price: Pick<PublicCarNewPrice, 'gap'>): CarNewPriceTone =>
  Math.abs(price.gap) < CAR_NEW_PRICE_SAME ? 'same' : price.gap > 0 ? 'less' : 'more'

/** La diferencia en tres palabras: «31 % menos que 0 km». */
export function carNewPriceLabel(price: Pick<PublicCarNewPrice, 'gap'>): string {
  return `${carNewGapLabel(price.gap)} que 0 km`
}

/** Lo mismo dicho desde el usado, para una columna que ya dice «0 km»: «31 % menos». */
export const carNewGapLabel = (gap: number): string => {
  const tone = carNewPriceTone({ gap })
  return tone === 'same'
    ? 'Casi lo mismo'
    : `${carPercent(Math.abs(gap))} ${tone === 'less' ? 'menos' : 'más'}`
}

/** Contra qué precio: con la misma versión es uno; sin ella, el 0 km más barato del modelo. */
export const carNewPriceAmount = (price: Pick<PublicCarNewPrice, 'basis' | 'priceUsd'>): string =>
  `${price.basis === 'model' ? 'desde ' : ''}${formatCarUsd(price.priceUsd)}`

/** La cuenta explicada, para la ficha. */
export function carNewPriceSentence(car: {
  brand: string
  model: string
  trim: string | null
  newPrice: PublicCarNewPrice
}): string {
  const { newPrice } = car
  const name = `${car.brand} ${car.model} ${newPrice.year}`
  const what =
    newPrice.basis === 'version' && car.trim
      ? `Un ${name} ${car.trim} 0 km sale unos ${formatCarUsd(newPrice.priceUsd)}`
      : `El ${name} 0 km más barato sale ${formatCarUsd(newPrice.priceUsd)}`
  const tone = carNewPriceTone(newPrice)
  if (tone === 'same') return `${what}, casi lo mismo que pide este usado.`
  return `${what}: este usado pide ${formatCarUsd(Math.abs(newPrice.gapUsd))} ${tone === 'less' ? 'menos' : 'más'}.`
}

/** Lo mismo desde un 0 km: cuánto sale comprarlo usado. */
export function carUsedPriceSentence(car: {
  brand: string
  model: string
  trim: string | null
  usedPrice: PublicCarUsedPrice
}): string {
  const { usedPrice } = car
  const version = usedPrice.basis === 'version' && car.trim ? ` ${car.trim}` : ''
  const what = `Por un ${car.brand} ${car.model} ${usedPrice.year}${version} usado piden unos ${formatCarUsd(usedPrice.priceUsd)}`
  const tone = carNewPriceTone(usedPrice)
  if (tone === 'same') return `${what}, casi lo mismo que por este 0 km.`
  return `${what}: ${formatCarUsd(Math.abs(usedPrice.gapUsd))} ${tone === 'less' ? 'menos' : 'más'} que por este 0 km.`
}

/** Los 0 km y los usados del mismo modelo y año en una sola lista, del más barato al más caro. */
export const carSameYearLocation = (
  car: Pick<PublicCarListing, 'brandSlug' | 'marketSlug' | 'year'>
) =>
  carsLocation(
    normalizeCarsQuery({
      estado: 'todos',
      brand: car.brandSlug,
      model: car.marketSlug,
      yearMin: String(car.year),
      yearMax: String(car.year),
      sort: 'price_asc',
    })
  )

/** Los avisos 0 km de su modelo. */
export const carNewCarsLocation = (car: Pick<PublicCarListing, 'brandSlug' | 'marketSlug'>) =>
  carsLocation(normalizeCarsQuery({ estado: '0km', brand: car.brandSlug, model: car.marketSlug }))
