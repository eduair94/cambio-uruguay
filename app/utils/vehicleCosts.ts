// «Cuánto cuesta tenerlo» de los dos tasadores (/cuanto-vale-mi-auto-uruguay y
// /cuanto-vale-mi-moto-uruguay): el mismo desglose —energía, patente, seguro obligatorio,
// mantenimiento y pérdida de valor— visto por mes, por bimestre (como se paga la patente), por año
// o por kilómetro, con los kilómetros que la persona hace de verdad.
//
// NO HAY UN MODELO DE COSTOS NUEVO ACÁ. El del auto es `carOwnershipCosts`, el que ya usan el asesor
// de compra, el comparador y la ficha de cada aviso; el de la moto usa las cifras fechadas de
// `transportAssumptions.ts`, las mismas del comparador de transporte. Este archivo sólo los pone en
// una forma común (una lista de renglones) para que un componente los dibuje y la persona pueda
// mover los kilómetros sin volver al servidor.
//
// DOS REGLAS:
//   * Un renglón que no se puede estimar NO vale cero: lleva `annualUyu: null`, se muestra con su
//     motivo y queda fuera del total, que entonces se rotula «sin patente». El caso real es la
//     patente de casi todas las motos usadas, que no tiene fórmula publicada.
//   * El seguro voluntario arranca apagado. No hay tarifa publicada por modelo, y un porcentaje del
//     valor sería inventado (la prima casi no crece con el precio del auto). Si la persona lo suma, se
//     usa el rango que declaran los avisos para autos de ese precio, o lo que ella escribe que paga.
import { DEFAULT_CAR_ECONOMY_UNIT, formatEconomy, type CarEconomyUnit } from './carEconomyUnits'
import type { CarInsightCosts } from './carInsight'
import {
  CAR_COST_COVER_HINTS,
  CAR_COST_COVER_LABELS,
  CAR_COST_COVERS,
  CAR_COST_DEFAULT,
  CAR_INSURANCE_ZONE_LABELS,
  CAR_INSURANCE_ZONES,
  carInsuranceFuelNote,
  carInsuranceZoneClaim,
  carPatenteSource,
  type CarCostKm,
} from './carOwnership'
import type {
  PublicCarCover,
  PublicCarFuel,
  PublicCarInsuranceBand,
  PublicCarInsuranceZone,
} from './carsPublic'
import { CAR_ADVISOR_FIGURES } from './carAdvisorFigures'
import { calculatePatente, patenteValueFromUsd, PATENTE_MISS_SHORT } from './patenteCalculator'
import { TRANSPORT_MODE_ASSUMPTIONS } from './transportAssumptions'

export type VehicleCostPeriod = 'mes' | 'bimestre' | 'anio' | 'km'

export const VEHICLE_COST_PERIODS: ReadonlyArray<{
  value: VehicleCostPeriod
  label: string
  /** «por mes», para la frase del total. */
  phrase: string
}> = Object.freeze([
  { value: 'mes', label: 'Por mes', phrase: 'por mes' },
  { value: 'bimestre', label: 'Por bimestre', phrase: 'por bimestre' },
  { value: 'anio', label: 'Por año', phrase: 'por año' },
  { value: 'km', label: 'Por km', phrase: 'por kilómetro' },
])

export type VehicleCostItemId =
  'energia' | 'patente' | 'seguro' | 'mantenimiento' | 'voluntario' | 'extra' | 'depreciacion'

export interface VehicleCostItem {
  id: VehicleCostItemId
  label: string
  /** De dónde sale el número, en una línea. */
  note: string
  /** null = no se puede estimar: se muestra con su motivo y no entra en el total. */
  annualUyu: number | null
  /** Sale del bolsillo: todo menos la pérdida de valor. */
  cash: boolean
  /** La nota dice un consumo: el renglón lleva el botón para cambiarlo de unidad. */
  economy?: 'fuel' | 'electric'
}

export interface VehicleCostSummary {
  items: VehicleCostItem[]
  kmYear: number
  /** Lo que sale del bolsillo en el año, sin la pérdida de valor. */
  cashAnnualUyu: number
  /** Todo, pérdida de valor incluida. */
  totalAnnualUyu: number
  /** Los renglones que no se pudieron estimar y por eso faltan en los totales. */
  missing: VehicleCostItemId[]
}

/** Kilómetros por año que se asumen si la persona no dice los suyos. */
export const VEHICLE_COST_DEFAULT_KM = Object.freeze({ auto: 12_000, moto: 9_600 })
export const VEHICLE_COST_KM_RANGE = Object.freeze({ min: 1_000, max: 100_000 })

export const vehicleCostKm = (value: unknown, fallback: number): number => {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback
  return Math.min(
    VEHICLE_COST_KM_RANGE.max,
    Math.max(VEHICLE_COST_KM_RANGE.min, Math.round(parsed))
  )
}

export function vehicleCostSummary(
  items: readonly VehicleCostItem[],
  kmYear: number
): VehicleCostSummary {
  const known = items.filter(
    (item): item is VehicleCostItem & { annualUyu: number } => item.annualUyu !== null
  )
  const sum = (list: readonly { annualUyu: number }[]): number =>
    list.reduce((total, item) => total + item.annualUyu, 0)
  return {
    items: [...items],
    kmYear,
    cashAnnualUyu: sum(known.filter(item => item.cash)),
    totalAnnualUyu: sum(known),
    missing: items.filter(item => item.annualUyu === null).map(item => item.id),
  }
}

/** Un importe anual llevado al período elegido. */
export function vehicleCostAmount(
  annualUyu: number,
  period: VehicleCostPeriod,
  kmYear: number
): number {
  if (period === 'mes') return annualUyu / 12
  if (period === 'bimestre') return annualUyu / 6
  if (period === 'km') return kmYear > 0 ? annualUyu / kmYear : 0
  return annualUyu
}

/** `$ 12.300`, o `$ 4,1` cuando es por kilómetro. */
export function vehicleCostFormat(amount: number, period: VehicleCostPeriod): string {
  if (period === 'km')
    return `$ ${amount.toLocaleString('es-UY', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`
  return `$ ${Math.round(amount).toLocaleString('es-UY')}`
}

const decimal = (value: number): string =>
  value.toLocaleString('es-UY', { maximumFractionDigits: 1 })
const grouped = (value: number): string => Math.round(value).toLocaleString('es-UY')

/** A centenas: un rango orientativo no tiene precisión de pesos. */
const roughly = (value: number): string => grouped(Math.round(value / 100) * 100)

const extraItem = (label: string, monthlyUyu = 0): VehicleCostItem[] =>
  monthlyUyu > 0
    ? [
        {
          id: 'extra',
          label,
          note: 'Lo que escribiste vos, por mes',
          annualUyu: monthlyUyu * 12,
          cash: true,
        },
      ]
    : []

/** Las coberturas con cifra medida, más «Otro precio»: la cotización que escribe la persona. */
export type VehicleCover = PublicCarCover | 'own'

export interface VehicleCoverOption {
  value: VehicleCover
  label: string
  /** Cuánto suma por mes, o qué es si no suma una cifra conocida. */
  price: string
  hint: string
}

/** Dónde se va a tener el auto: una zona del BSE, o null si no se sabe (vale la cifra del país). */
export type VehicleZone = PublicCarInsuranceZone | null

/**
 * El todo riesgo del auto llevado a otra zona: la franja del aviso por el factor de la zona elegida sobre el de la
 * zona del aviso. Sin zona, o con la del aviso, es la franja tal cual. Terceros no se toca: es del país.
 */
export function carTotalForZone(
  costs: CarInsightCosts,
  zone: VehicleZone | undefined
): PublicCarInsuranceBand | null {
  const insurance = costs.insurance
  const band = insurance?.total ?? null
  const from = insurance?.zone ?? null
  if (!band || !zone || zone === from) return band
  const factorOf = (item: VehicleZone): number => (item && insurance.zones?.[item]?.factor) || 1
  const ratio = factorOf(zone) / factorOf(from)
  const scaled = (value: number): number =>
    ratio === 1 ? value : Math.round((value * ratio) / 100) * 100
  const own = insurance.zones?.[zone]
  const moved: PublicCarInsuranceBand = {
    ...band,
    p25: scaled(band.p25),
    median: scaled(band.median),
    p75: scaled(band.p75),
  }
  if (own) moved.zone = { zone, ...own }
  else delete moved.zone
  return moved
}

/** Las opciones de seguro de un auto: sólo las que tienen rango medido, y siempre la propia. */
export function carCoverOptions(costs: CarInsightCosts, zone?: VehicleZone): VehicleCoverOption[] {
  const measured = CAR_COST_COVERS.filter(cover => cover === 'soa' || !!costs.insurance?.[cover])
  const median = (cover: 'terceros' | 'total'): number =>
    (cover === 'total' ? carTotalForZone(costs, zone) : costs.insurance?.terceros)?.median ?? 0
  return [
    ...measured.map(value => ({
      value,
      label: CAR_COST_COVER_LABELS[value],
      price: value === 'soa' ? 'obligatorio' : `+ $ ${grouped(median(value) / 12)} por mes`,
      hint: [
        CAR_COST_COVER_HINTS[value],
        value === 'total' && carInsuranceFuelNote(costs.insurance?.total, costs.fuel),
      ]
        .filter(Boolean)
        .join(' '),
    })),
    {
      value: 'own',
      label: 'Otro precio',
      price: 'lo que te cotizaron',
      hint: 'Escribí el total del año que te pasó la compañía o el corredor.',
    },
  ]
}

export interface VehicleZoneOption {
  value: PublicCarInsuranceZone
  label: string
  /** Cuánto suma el todo riesgo por mes en esa zona. */
  price: string
}

/** Lo que el desglose ofrece de seguro voluntario: las coberturas según la zona, y las zonas. */
export interface VehicleInsuranceChoices {
  covers: (zone: VehicleZone) => VehicleCoverOption[]
  /** Vacío si ninguna zona cambia el todo riesgo: entonces no se pregunta. */
  zones: VehicleZoneOption[]
  /** La zona del aviso, con la que arranca la elección; null si no se sabe. */
  zone: VehicleZone
}

/** Las coberturas y las zonas de un auto, las mismas en la ficha, el tasador y el panel de la tarjeta. */
export function carInsuranceChoices(costs: CarInsightCosts): VehicleInsuranceChoices {
  const zones = costs.insurance?.zones ?? {}
  const differs = Object.values(zones).some(item => item && item.factor !== 1)
  return {
    covers: zone => carCoverOptions(costs, zone),
    zones:
      differs && costs.insurance?.total
        ? CAR_INSURANCE_ZONES.map(value => ({
            value,
            label: CAR_INSURANCE_ZONE_LABELS[value],
            price: `$ ${grouped((carTotalForZone(costs, value)?.median ?? 0) / 12)} por mes`,
          }))
        : [],
    zone: costs.insurance?.zone ?? null,
  }
}

/** Con qué kilómetros y seguro venía mirando la persona los costos, para que la ficha siga de ahí. */
export interface CarCostChoice {
  km: CarCostKm
  cover: VehicleCover
  /** Con `cover: 'own'`: lo que le cotizaron por año, y el aviso para el que se lo cotizaron. */
  own?: { carKey: string; annualUyu: number }
  /** Dónde dijo que va a tener el auto: es de la persona, así que pasa de un aviso a otro. */
  zone?: PublicCarInsuranceZone
}

/** Lo que de esa elección vale para un aviso: la cotización de otro auto no pasa. */
export const carCostChoiceFor = (
  choice: CarCostChoice | null,
  carKey: string
): CarCostChoice | undefined => {
  if (!choice) return undefined
  return choice.cover === 'own' && choice.own?.carKey !== carKey
    ? { km: choice.km, cover: CAR_COST_DEFAULT.cover, ...(choice.zone && { zone: choice.zone }) }
    : choice
}

/** El pie del desglose: de dónde sale el seguro voluntario que está sumado, o por qué no hay ninguno. */
export function vehicleInsuranceNote(
  covers: readonly VehicleCoverOption[],
  cover: VehicleCover,
  ownInsuranceUyu: number
): string {
  if (cover === 'own' && ownInsuranceUyu > 0)
    return 'El seguro es el que escribiste vos. El estacionamiento no está incluido salvo que lo escribas arriba.'
  if (cover !== 'own' && covers.some(({ value }) => value === 'terceros' || value === 'total'))
    return 'El seguro voluntario es un rango de lo que declaran los avisos, no una cotización. El estacionamiento no está incluido salvo que lo escribas arriba.'
  return 'Sin seguro voluntario ni estacionamiento salvo que los escribas arriba: no hay una tarifa publicada y un porcentaje del valor sería un número inventado.'
}

export interface VehicleCostOptions {
  kmYear: number
  /** Lo que la persona paga por mes de cochera y otros; en una moto, también el seguro voluntario. */
  extraMonthlyUyu?: number
  /** El consumo que la persona mide en SU vehículo (L o kWh cada 100 km); manda sobre el estimado. */
  consumption?: number | null
  /** En qué unidad se escribe el consumo en la nota; la cuenta va siempre cada 100 km. */
  economyUnit?: CarEconomyUnit
  /** Cobertura voluntaria que se suma, con lo que declaran los avisos (sólo autos). */
  cover?: VehicleCover
  /** Lo que le cotizaron por año, con `cover: 'own'`. */
  ownInsuranceUyu?: number
  /** Dónde va a tener el auto, para el todo riesgo; sin decir, la zona del aviso. */
  zone?: VehicleZone
}

/**
 * Un consumo creíble escrito por la persona, en unidades cada 100 km, o null: «6,5» y «6.5» valen;
 * «65» de un auto no. Escrito en km por litro no se redondea: 15 km/L tienen que seguir siendo 15.
 */
export function vehicleCostConsumption(
  value: unknown,
  unit: CarEconomyUnit = 'per100'
): number | null {
  const parsed = Number(String(value ?? '').replace(',', '.'))
  if (!Number.isFinite(parsed) || parsed <= 0) return null
  const per100 = unit === 'per100' ? Math.round(parsed * 10) / 10 : 100 / parsed
  return per100 >= 1 && per100 <= 30 ? per100 : null
}

/** Qué avisos hay detrás de un rango de seguro, con lo que hace falta saber para no leerlo de más. */
function voluntaryNote(
  cover: 'terceros' | 'total',
  band: PublicCarInsuranceBand,
  fuel: PublicCarFuel,
  zone: VehicleZone
): string {
  const adjusted = band.fuel?.factor === 1 ? undefined : band.fuel
  const oneSeller = cover === 'terceros' && (band.topSeller ?? 0) * 2 > band.adverts
  return [
    `Orientativo: entre $\u00A0${roughly(band.p25)} y $\u00A0${roughly(band.p75)} por año, según ${band.adverts} avisos uruguayos`,
    cover === 'total' && ' de autos de este precio',
    adjusted && ' que no son híbridos ni eléctricos,',
    band.sellers && ` de ${band.sellers} vendedores`,
    oneSeller && `, ${band.topSeller} de ellos de una misma automotora`,
    adjusted &&
      `, ajustado con lo que declaran ${adjusted.adverts} avisos uruguayos de ${fuel === 'electrico' ? 'eléctricos' : 'híbridos'}`,
    oneSeller && '; en autos de más valor suele ser más',
    '. ',
    cover === 'total' && band.zone && `${carInsuranceZoneClaim(band.zone, band.zone.zone)} `,
    cover === 'total' &&
      zone &&
      !band.zone &&
      `Para ${zone === 'interior' ? 'el resto del país' : CAR_INSURANCE_ZONE_LABELS[zone]} no hay avisos suficientes: es la cifra del país. `,
    cover === 'terceros' && 'Es la cifra de todo el país: no cambia por zona. ',
    'Puede incluir el SOA',
  ]
    .filter(Boolean)
    .join('')
}

/** El seguro voluntario elegido: la mediana que declaran los avisos, con su rango al lado. */
function voluntaryItem(
  costs: CarInsightCosts,
  { cover = 'soa', ownInsuranceUyu = 0, zone }: VehicleCostOptions
): VehicleCostItem[] {
  if (cover === 'own')
    return ownInsuranceUyu > 0
      ? [
          {
            id: 'voluntario',
            label: 'Tu seguro',
            note: 'Lo que te cotizaron',
            annualUyu: ownInsuranceUyu,
            cash: true,
          },
        ]
      : []
  if (cover === 'soa') return []
  const band = cover === 'total' ? carTotalForZone(costs, zone) : costs.insurance?.terceros
  if (!band) return []
  return [
    {
      id: 'voluntario',
      label: cover === 'total' ? 'Seguro todo riesgo' : 'Seguro contra terceros o triple',
      note: voluntaryNote(cover, band, costs.fuel, zone ?? costs.insurance?.zone ?? null),
      annualUyu: band.median,
      cash: true,
    },
  ]
}

/**
 * Los renglones de un auto, a partir de los costos que ya calculó `carOwnershipCosts` para los km
 * por año del análisis, llevados a los km de la persona. De los cinco renglones sólo dos dependen
 * de los km: el combustible (proporcional) y la parte variable del mantenimiento; la parte fija es
 * la de `CAR_ADVISOR_FIGURES`. Patente, SOA y pérdida de valor no cambian.
 */
export function carCostItems(
  costs: CarInsightCosts,
  options: VehicleCostOptions
): VehicleCostItem[] {
  const ratio = costs.kmYear > 0 ? options.kmYear / costs.kmYear : 1
  const fixedMaintenance = CAR_ADVISOR_FIGURES.maintenanceFixedUyu.value
  const variableMaintenance = Math.max(0, costs.maintenanceUyu - fixedMaintenance)
  const electric = costs.fuel === 'electrico'
  const perUnit = costs.fuel === 'diesel' ? costs.fuelPrices.gasoil50s : costs.fuelPrices.super95
  // El consumo propio reemplaza al estimado: el combustible es proporcional, así que alcanza con
  // escalar lo ya calculado.
  const own =
    options.consumption && costs.consumption && costs.consumption > 0 ? options.consumption : null
  const consumptionRatio = own ? own / costs.consumption! : 1
  const used = own ?? costs.consumption
  const consumption =
    used === null
      ? 'Consumo sin dato'
      : formatEconomy(used, options.economyUnit ?? DEFAULT_CAR_ECONOMY_UNIT, {
          electric,
          long: true,
        })
  const origin = own
    ? 'el que escribiste'
    : costs.consumptionEstimated
      ? 'consumo típico'
      : 'consumo del modelo'
  const energyNote = electric
    ? `${consumption}${own ? ' (el que escribiste)' : ''}, cargando en casa con la tarifa residencial de UTE`
    : `${consumption} (${origin}), ${costs.fuel === 'diesel' ? 'gasoil' : 'nafta'} a $ ${decimal(perUnit)}`
  return [
    // Primero, porque es lo que la persona acaba de elegir.
    ...voluntaryItem(costs, options),
    {
      id: 'energia',
      label: electric ? 'Electricidad' : 'Combustible',
      note: energyNote,
      annualUyu: costs.fuelUyu * ratio * consumptionRatio,
      cash: true,
      ...(used === null ? {} : { economy: electric ? 'electric' : 'fuel' }),
    },
    {
      id: 'patente',
      label: 'Patente',
      note: costs.patente
        ? carPatenteSource(costs.patente)
        : 'Estimada: la fórmula del SUCIVE 2026 sobre el precio, corregida con lo que declaran los avisos',
      annualUyu: costs.patenteUyu,
      cash: true,
    },
    {
      id: 'seguro',
      label: 'Seguro obligatorio (SOA)',
      note: 'Prima promedio del mercado que publica el BCU',
      annualUyu: costs.soaUyu,
      cash: true,
    },
    {
      id: 'mantenimiento',
      label: 'Mantenimiento',
      note: `$ ${grouped(fixedMaintenance)} fijos por año más el desgaste por kilómetro`,
      annualUyu: fixedMaintenance + variableMaintenance * ratio,
      cash: true,
    },
    ...extraItem('Cochera y otros', options.extraMonthlyUyu),
    ...(costs.depreciationKnown
      ? [
          {
            id: 'depreciacion' as const,
            label: 'Pérdida de valor',
            note: costs.depreciationFromMarket
              ? 'Con la caída anual típica de un auto usado'
              : 'Con la caída anual medida para este modelo',
            annualUyu: costs.depreciationUyu,
            cash: false,
          },
        ]
      : []),
  ]
}

/** kWh cada 100 km de una moto eléctrica: supuesto del sitio, sin etiquetado oficial uruguayo. */
export const MOTO_COST_KWH_PER_100_KM = 4

export interface MotoCostInput {
  priceUsd: number
  year: number
  displacement: number | null
  electric: boolean
  /** L/100 km que escribió la persona; null usa el supuesto del comparador de transporte. */
  litersPer100Km: number | null
  /**
   * Lo que el catálogo de motos dice que pesan un año y 10.000 km en el precio pedido (los mismos
   * coeficientes con que el tasador lleva cada comparable a tu moto); null = sin dato.
   */
  coefficients: { annualDrop: number; perTenThousandKm: number } | null
  usdUyu: number
  super95: number
}

/** Los renglones de una moto. La patente sólo tiene número si la moto tributa por alícuota. */
export function motoCostItems(
  input: MotoCostInput,
  options: VehicleCostOptions
): VehicleCostItem[] {
  const moto = TRANSPORT_MODE_ASSUMPTIONS.moto
  const own = options.consumption ?? input.litersPer100Km
  const consumption =
    own ?? (input.electric ? MOTO_COST_KWH_PER_100_KM : moto.consumptionPer100Km.value)
  const assumed = own === null
  const unitPrice = input.electric ? CAR_ADVISOR_FIGURES.kwhUyu.value : input.super95
  const consumptionText = formatEconomy(
    consumption,
    options.economyUnit ?? DEFAULT_CAR_ECONOMY_UNIT,
    { electric: input.electric, long: true }
  )
  const energyNote = input.electric
    ? `${consumptionText} (${assumed ? 'supuesto del sitio' : 'el que escribiste'}), cargando en casa con la tarifa residencial de UTE`
    : `${consumptionText} (${assumed ? 'supuesto del sitio para una moto de ciudad: poné el de la tuya' : 'el que escribiste'}), nafta a $ ${decimal(unitPrice)}`
  const patente = calculatePatente({
    kind: 'moto-usada',
    valueUyu: patenteValueFromUsd(input.priceUsd),
    modelYear: input.year,
    displacement: input.displacement,
  })
  const fixedMaintenance = moto.fixedMaintenanceUyu.value
  const drop = motoAnnualDrop(input.coefficients, options.kmYear)
  return [
    {
      id: 'energia',
      label: input.electric ? 'Electricidad' : 'Combustible',
      note: energyNote,
      annualUyu: (consumption * options.kmYear * unitPrice) / 100,
      cash: true,
    },
    {
      id: 'patente',
      label: 'Patente',
      note: patente.result
        ? 'Estimada con el Texto Ordenado del SUCIVE 2026, antes de bonificaciones'
        : PATENTE_MISS_SHORT[patente.miss],
      annualUyu: patente.result ? patente.result.annualUyu : null,
      cash: true,
    },
    {
      id: 'seguro',
      label: 'Seguro obligatorio (SOA)',
      note: 'Prima promedio del mercado que publica el BCU',
      annualUyu: moto.insuranceUyu!.value,
      cash: true,
    },
    {
      id: 'mantenimiento',
      label: 'Mantenimiento',
      note: `$ ${grouped(fixedMaintenance)} fijos por año (service, aceite) más cubiertas, cadena y frenos por kilómetro: supuesto del sitio`,
      annualUyu: fixedMaintenance + moto.maintenancePerKmUyu.value * options.kmYear,
      cash: true,
    },
    ...extraItem('Seguro voluntario, cochera y otros', options.extraMonthlyUyu),
    ...(drop !== null && drop > 0
      ? [
          {
            id: 'depreciacion' as const,
            label: 'Pérdida de valor',
            note: `Un año más y ${grouped(options.kmYear)} km más, con lo que pesan en los precios del catálogo de motos`,
            annualUyu: drop * input.priceUsd * input.usdUyu,
            cash: false,
          },
        ]
      : []),
  ]
}

/**
 * Cuánto pierde una moto en un año de uso: es un año más vieja Y tiene los km del año encima. Los
 * dos efectos se componen con los coeficientes medidos; por eso andar más la desvaloriza más.
 */
export function motoAnnualDrop(
  coefficients: { annualDrop: number; perTenThousandKm: number } | null,
  kmYear: number
): number | null {
  if (!coefficients) return null
  return (
    1 - (1 - coefficients.annualDrop) * (1 - coefficients.perTenThousandKm) ** (kmYear / 10_000)
  )
}
