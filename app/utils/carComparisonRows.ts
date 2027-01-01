import {
  carComparisonEquipment,
  carComparisonWarningItems,
  type CarComparisonEntry,
} from './carComparison'
import {
  CAR_ECONOMY_UNIT_LABELS,
  formatEconomyNumber,
  type CarEconomyUnit,
} from './carEconomyUnits'
import { formatCarBattery, formatCarRange } from './carElectric'
import { carMonthlyCost, formatCarPatente, formatCarUyu } from './carOwnership'
import { formatCarDate, formatCarKm, formatCarPrice, formatCarUsd } from './cars'
import type { PublicCarEquipment, PublicCarListing } from './carsPublic'
import { bestCompareIndexes, type CompareCell, type CompareRow } from './compareTable'

type Translate = (key: string, values?: Record<string, unknown>) => string

export const CAR_COMPARISON_SORTS = ['added', 'price', 'year', 'km', 'monthly'] as const
export type CarComparisonSort = (typeof CAR_COMPARISON_SORTS)[number]

/** El precio se puede poner contra otro: no es una entrega ni tiene la moneda adivinada. */
const comparablePrice = (car: PublicCarListing): number | null =>
  car.currencyInferred || car.flags.some(flag => flag === 'financing' || flag === 'price_mismatch')
    ? null
    : car.priceUsd

const SORT_VALUE: Record<
  Exclude<CarComparisonSort, 'added'>,
  (car: PublicCarListing) => number | null
> = {
  price: comparablePrice,
  year: car => -car.year,
  km: car => car.km,
  monthly: car => carMonthlyCost(car.ownership),
}

/** Las columnas en el orden pedido; lo que no se sabe va al final, en el orden en que se agregó. */
export function sortCarComparison(
  entries: readonly CarComparisonEntry[],
  sort: CarComparisonSort
): CarComparisonEntry[] {
  if (sort === 'added') return [...entries]
  const value = SORT_VALUE[sort]
  return [...entries].sort(
    (a, b) =>
      (value(a.car) ?? Number.POSITIVE_INFINITY) - (value(b.car) ?? Number.POSITIVE_INFINITY) || 0
  )
}

const text = (value: string | number | null | undefined): string | null =>
  value === null || value === undefined || value === '' ? null : String(value)

const metres = (mm: number): string => (mm / 1000).toFixed(2).replace('.', ',')

interface RowDefinition {
  id: string
  cell: (car: PublicCarListing) => CompareCell
  note?: string
  /** Sin `best` la fila no tiene un mejor: una caja automática no es mejor que una manual. */
  best?: { prefer: 'min' | 'max'; value: (car: PublicCarListing) => number | null; label: string }
}

/**
 * Las filas de /autos-usados-uruguay/comparar, en el orden en que se decide: la plata, cómo es el
 * auto, la seguridad y el aviso. Marca el mejor de una fila, nunca un auto ganador.
 */
export function carComparisonRows(
  entries: readonly CarComparisonEntry[],
  t: Translate,
  unit: CarEconomyUnit
): CompareRow[] {
  const cars = entries.map(entry => entry.car)
  const equipment = (id: string, key: PublicCarEquipment): RowDefinition => ({
    id,
    cell: car => {
      const value = carComparisonEquipment(car, key)
      return value === null ? null : t(value ? 'yes' : 'no')
    },
  })
  // Litros y kWh no se comparan entre sí, ni lo que declara un aviso contra una estimación.
  const sameConsumption =
    new Set(cars.map(car => `${car.fuel === 'electrico'}:${car.fuelEconomy?.basis === 'advert'}`))
      .size === 1
  const groups: Array<{ id: string; rows: RowDefinition[] }> = [
    {
      id: 'groupPrice',
      rows: [
        {
          id: 'price',
          cell: car => ({
            value: formatCarPrice(car),
            note: [
              car.currencyInferred ? t('inferred') : '',
              car.listedPrice !== null
                ? t('cash', {
                    price: formatCarPrice({ price: car.listedPrice, currency: car.currency }),
                  })
                : '',
            ]
              .filter(Boolean)
              .join(' · '),
          }),
          best: { prefer: 'min', value: comparablePrice, label: t('bestPrice') },
        },
        ...(cars.some(car => car.priceConverted)
          ? [
              {
                id: 'dollars',
                cell: (car: PublicCarListing) => ({
                  value: `${car.priceConverted ? '≈ ' : ''}${formatCarUsd(car.priceUsd)}`,
                  note: car.priceConverted ? t('converted') : undefined,
                }),
              },
            ]
          : []),
        {
          id: 'monthly',
          cell: car => {
            const monthly = carMonthlyCost(car.ownership)
            return monthly === null ? null : `≈ ${formatCarUyu(monthly)}`
          },
          note: t('monthlyNote'),
          best: { prefer: 'min', value: car => carMonthlyCost(car.ownership), label: t('bestLow') },
        },
        {
          id: 'patente',
          cell: car => (car.ownership ? formatCarPatente(car.ownership.patente) : null),
          best: {
            prefer: 'min',
            value: car => car.ownership?.patente.annualUyu ?? null,
            label: t('bestLow'),
          },
        },
      ],
    },
    {
      id: 'groupCar',
      rows: [
        {
          id: 'year',
          cell: car => text(car.year),
          best: { prefer: 'max', value: car => car.year, label: t('bestYear') },
        },
        {
          id: 'km',
          cell: car => (car.km === null ? null : formatCarKm(car.km)),
          best: { prefer: 'min', value: car => car.km, label: t('bestLow') },
        },
        { id: 'version', cell: car => text([car.trim, car.engine].filter(Boolean).join(' · ')) },
        { id: 'fuel', cell: car => (car.fuel ? t(`fuelLabels.${car.fuel}`) : null) },
        {
          id: 'transmission',
          cell: car => (car.transmission ? t(`transmissionLabels.${car.transmission}`) : null),
        },
        {
          id: 'consumption',
          cell: car =>
            car.fuelEconomy && car.fuel !== 'electrico'
              ? {
                  value: `${car.fuelEconomy.basis === 'advert' ? '' : '≈ '}${formatEconomyNumber(car.fuelEconomy.litersPer100Km, unit)} ${CAR_ECONOMY_UNIT_LABELS.fuel[unit].short}`,
                  note: t(
                    car.fuelEconomy.basis === 'advert' ? 'consumptionAdvert' : 'consumptionEstimate'
                  ),
                }
              : null,
          best: {
            prefer: 'min',
            value: car => (sameConsumption ? (car.fuelEconomy?.litersPer100Km ?? null) : null),
            label: t('bestConsumption'),
          },
        },
        ...(cars.some(car => car.ev?.range)
          ? [
              {
                id: 'range',
                cell: (car: PublicCarListing) => formatCarRange(car.ev),
                best: {
                  prefer: 'max' as const,
                  value: (car: PublicCarListing) => car.ev?.range?.km ?? null,
                  label: t('bestRange'),
                },
              },
              { id: 'battery', cell: (car: PublicCarListing) => formatCarBattery(car.ev) },
            ]
          : []),
        {
          id: 'body',
          cell: car =>
            car.body
              ? `${car.body.basis === 'advert' ? '' : '≈ '}${t(`bodyLabels.${car.body.type}`)}`
              : null,
        },
        {
          id: 'size',
          cell: car =>
            car.dimensions
              ? {
                  value: `${car.dimensions.basis === 'advert' ? '' : '≈ '}${[
                    car.dimensions.lengthMm,
                    car.dimensions.widthMm,
                    car.dimensions.heightMm,
                  ]
                    .filter((value): value is number => value !== null)
                    .map(metres)
                    .join(' × ')} m`,
                  note: car.dimensions.basis === 'advert' ? undefined : t('sizeEstimate'),
                }
              : null,
        },
        { id: 'doors', cell: car => text(car.doors) },
      ],
    },
    {
      id: 'groupSafety',
      rows: [
        equipment('abs', 'abs'),
        equipment('stability', 'control_estabilidad'),
        equipment('isofix', 'isofix'),
      ],
    },
    {
      id: 'groupAdvert',
      rows: [
        {
          id: 'warnings',
          cell: car => {
            const warnings = carComparisonWarningItems(car)
            return warnings.length
              ? warnings
                  .map(item => `${t(item.labelKey)}${item.quote ? `: «${item.quote}»` : ''}`)
                  .join(' · ')
              : t('noWarnings')
          },
        },
        {
          id: 'place',
          cell: car => text([car.neighborhood, car.department].filter(Boolean).join(', ')),
        },
        { id: 'lastSeen', cell: car => text(formatCarDate(car.lastSeen)) },
        {
          id: 'source',
          cell: car =>
            car.permalink
              ? { value: t('original', { source: car.sourceName }), href: car.permalink }
              : car.sourceName,
        },
      ],
    },
  ]
  return groups.flatMap(group =>
    group.rows.map(row => ({
      key: row.id,
      label: t(row.id),
      group: t(group.id),
      cells: cars.map(row.cell),
      best: row.best ? bestCompareIndexes(cars.map(row.best.value), row.best.prefer) : [],
      bestLabel: row.best?.label,
      note: row.note,
    }))
  )
}

/** Los filtros de «Parecidos»: la misma carrocería y hasta 20 % más o menos de precio. */
export function similarCarFilters(
  car: Pick<PublicCarListing, 'priceUsd' | 'body'>
): Record<string, string> {
  const round = (value: number) => String(Math.round(value / 500) * 500)
  return {
    priceMin: round(car.priceUsd * 0.8),
    priceMax: round(car.priceUsd * 1.2),
    ...(car.body ? { body: car.body.type } : {}),
  }
}
