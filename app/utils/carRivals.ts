// «¿Hay uno igual más barato?»: el aviso contra los demás del MISMO modelo y año. Lo pidió el dueño el
// 22/12/2026 para quien busca precio: la ficha decía cómo está el precio contra la mediana, y el auto
// concreto que conviene más estaba nueve pantallas más abajo, en «Alternativas».
//
// Se compara sólo contra avisos limpios (utils/carInsight.ts#carInsightClean): un chocado a mitad de
// precio no es una alternativa. El botón, en cambio, abre TODOS los del directorio, así que su número
// es otro (`listed`) y es el que la persona va a encontrar del otro lado.
//
// Un 0 km se compara con los demás 0 km de su modelo, sin mirar el año: es el del modelo que se vende y
// hay webs que no lo dicen.
import type { PublicCarListing } from './carsPublic'
import {
  CARS_PATH,
  carsLocation,
  carsQueryParams,
  carYearText,
  normalizeCarsQuery,
  type CarSort,
} from './cars'

/** Menos que esto se lee «mismo precio»: la cotización del día ya mueve unos dólares. */
export const CAR_SAME_PRICE_USD = 50
/** Menos que esto se leen los mismos kilómetros. */
export const CAR_SAME_KM = 500

export interface CarRivalPick {
  /** `cheapest`: el que menos pide; `fewer-km`: el de menos km por esta plata o menos. */
  kind: 'cheapest' | 'fewer-km'
  car: PublicCarListing
}

export interface CarRivals {
  /** Los publicados del modelo y año, con éste adentro si está en el directorio. */
  listed: number
  /** Los otros del mismo modelo y año sin nada declarado: contra éstos se compara. */
  clean: number
  cheaper: number
  /** De los más baratos, cuántos además tienen menos kilómetros. */
  cheaperWithFewerKm: number
  picks: CarRivalPick[]
}

export function buildCarRivals(input: {
  car: PublicCarListing
  /** Todos los avisos vigentes del modelo; puede incluir al propio. */
  listings: readonly PublicCarListing[]
  /** Los limpios, sin el propio aviso. */
  clean: readonly PublicCarListing[]
  /** Hasta cuánto es «por esta plata». */
  ceilingUsd: number
  trustedKm: (car: PublicCarListing) => number | null
}): CarRivals {
  const { car, trustedKm } = input
  const comparable = (item: PublicCarListing): boolean =>
    car.condition === 'new' || item.year === car.year
  const listed = input.listings.filter(comparable).length
  const clean = input.clean.filter(comparable)
  // Con la moneda deducida, «más barato» puede ser una lectura nuestra: no se afirma.
  if (car.currencyInferred)
    return { listed, clean: clean.length, cheaper: 0, cheaperWithFewerKm: 0, picks: [] }

  const ownKm = trustedKm(car)
  const fewerKm = (item: PublicCarListing): boolean => {
    const km = trustedKm(item)
    return ownKm !== null && km !== null && km <= ownKm - CAR_SAME_KM
  }
  const cheaper = clean
    .filter(item => item.priceUsd <= car.priceUsd - CAR_SAME_PRICE_USD)
    .sort((a, b) => a.priceUsd - b.priceUsd || a.key.localeCompare(b.key))
  const cheapest = cheaper[0] ?? null
  const lowestKm =
    clean
      .filter(item => item !== cheapest && item.priceUsd <= input.ceilingUsd && fewerKm(item))
      .sort((a, b) => a.km! - b.km! || a.priceUsd - b.priceUsd || a.key.localeCompare(b.key))[0] ??
    null
  return {
    listed,
    clean: clean.length,
    cheaper: cheaper.length,
    cheaperWithFewerKm: cheaper.filter(fewerKm).length,
    picks: [
      ...(cheapest ? [{ kind: 'cheapest' as const, car: cheapest }] : []),
      ...(lowestKm ? [{ kind: 'fewer-km' as const, car: lowestKm }] : []),
    ],
  }
}

const grouped = (value: number): string => Math.round(value).toLocaleString('es-UY')

export interface CarDifference {
  what: 'price' | 'km' | 'year'
  /** `better` le conviene a quien compra: menos plata, menos km, más nuevo. */
  tone: 'better' | 'worse' | 'same'
  text: string
}

/** Otro auto contra éste: plata, kilómetros y año, cada diferencia por separado. */
export function carDifferences(
  own: Pick<PublicCarListing, 'priceUsd' | 'km' | 'year' | 'yearInferred'>,
  other: Pick<PublicCarListing, 'priceUsd' | 'km' | 'year' | 'yearInferred'>
): CarDifference[] {
  const out: CarDifference[] = []
  const money = other.priceUsd - own.priceUsd
  out.push(
    Math.abs(money) < CAR_SAME_PRICE_USD
      ? { what: 'price', tone: 'same', text: 'mismo precio' }
      : {
          what: 'price',
          tone: money < 0 ? 'better' : 'worse',
          text: `US$ ${grouped(Math.abs(money))} ${money < 0 ? 'menos' : 'más'}`,
        }
  )
  if (other.km !== null && own.km !== null) {
    const km = other.km - own.km
    if (Math.abs(km) >= CAR_SAME_KM)
      out.push({
        what: 'km',
        tone: km < 0 ? 'better' : 'worse',
        text: `${grouped(Math.abs(km))} km ${km < 0 ? 'menos' : 'más'}`,
      })
  }
  const years = carYearText(own) && carYearText(other) ? other.year - own.year : 0
  if (years)
    out.push({
      what: 'year',
      tone: years > 0 ? 'better' : 'worse',
      text: `${Math.abs(years)} año${Math.abs(years) > 1 ? 's' : ''} ${years > 0 ? 'más nuevo' : 'más viejo'}`,
    })
  return out
}

/** Con qué autos se compara, en dos palabras: «Hilux 2021», o «Hilux 0 km». */
export const carRivalsName = (
  car: Pick<PublicCarListing, 'model' | 'year' | 'condition'>
): string => `${car.model} ${car.condition === 'new' ? '0 km' : car.year}`

export interface CarRivalsText {
  title: string
  note: string
  tone: 'cheaper' | 'lowest' | 'none'
}

/** Un 0 km no declara deuda ni choque, y lo que más mueve su precio es la versión: se dice. */
function newCarRivalsText(rivals: CarRivals, name: string): CarRivalsText {
  if (rivals.clean === 0)
    return {
      tone: 'none',
      title: `Es el único ${name} publicado`,
      note: 'No encontramos otro del mismo modelo para comparar el precio.',
    }
  const against =
    rivals.clean === 1
      ? 'Es el único otro publicado.'
      : `Comparado con otros ${grouped(rivals.clean)}, de cualquier versión.`
  if (rivals.cheaper === 0)
    return { tone: 'lowest', title: `Ningún otro ${name} pide menos`, note: against }
  return {
    tone: 'cheaper',
    title:
      rivals.cheaper === 1
        ? `Hay un ${name} más barato`
        : `Hay ${grouped(rivals.cheaper)} ${name} más baratos`,
    note: against,
  }
}

/** Lo que dice el bloque: un título que se entiende solo y una línea con contra qué se comparó. */
export function carRivalsText(
  rivals: CarRivals,
  car: Pick<PublicCarListing, 'model' | 'year' | 'currencyInferred' | 'condition'>
): CarRivalsText {
  const name = carRivalsName(car)
  if (car.currencyInferred)
    return {
      tone: 'none',
      title: `Compará con otros ${name}`,
      note: 'La moneda de este aviso es deducida: confirmala antes de decir cuál es más barato.',
    }
  if (car.condition === 'new') return newCarRivalsText(rivals, name)
  if (rivals.cheaper > 0) {
    const both = rivals.cheaperWithFewerKm
    return {
      tone: 'cheaper',
      title:
        rivals.cheaper === 1
          ? `Hay un ${name} más barato`
          : `Hay ${grouped(rivals.cheaper)} ${name} más baratos`,
      note: [
        rivals.clean === 1
          ? 'Es el único otro sin deuda ni choque declarados.'
          : `De ${grouped(rivals.clean)} sin deuda ni choque declarados.`,
        both === 0
          ? ''
          : both === rivals.cheaper
            ? both === 1
              ? 'Y tiene menos kilómetros.'
              : 'Y todos tienen menos kilómetros.'
            : both === 1
              ? 'Uno, además, tiene menos kilómetros.'
              : `${grouped(both)}, además, tienen menos kilómetros.`,
      ]
        .filter(Boolean)
        .join(' '),
    }
  }
  if (rivals.clean > 0) {
    // Los que quedaron afuera pueden pedir menos y están a la vista más abajo: se dice por qué no
    // cuentan, o el título parece mentir.
    const others = rivals.listed - 1 - rivals.clean
    return {
      tone: 'lowest',
      title: `Ningún ${name} comparable pide menos`,
      note: [
        rivals.clean === 1
          ? 'Hay sólo otro sin deuda ni choque declarados.'
          : `Comparado con ${grouped(rivals.clean)} sin deuda ni choque declarados.`,
        others <= 0
          ? ''
          : others === 1
            ? 'El que falta declara un problema o no confirma el precio.'
            : `Los otros ${grouped(others)} declaran un problema o no confirman el precio.`,
      ]
        .filter(Boolean)
        .join(' '),
    }
  }
  return rivals.listed > 1
    ? {
        tone: 'none',
        title: `No hay otro ${name} para comparar`,
        note: 'Los demás publicados declaran deuda o choque, o no dicen la moneda.',
      }
    : {
        tone: 'none',
        title: `Es el único ${name} publicado`,
        note: 'No encontramos otro del mismo año para comparar el precio.',
      }
}

/** La búsqueda del directorio con los del mismo modelo y año. */
export const carSameYearQuery = (
  car: Pick<PublicCarListing, 'brandSlug' | 'marketSlug' | 'year'>,
  sort: CarSort = 'price_asc'
): Record<string, string> =>
  carsQueryParams(
    normalizeCarsQuery({
      brand: car.brandSlug,
      model: car.marketSlug,
      yearMin: car.year,
      yearMax: car.year,
      sort,
    })
  )

/** Dónde se ven todos los que cuenta `listed`, del más barato al más caro. */
export const carRivalsLocation = (
  car: Pick<PublicCarListing, 'brandSlug' | 'marketSlug' | 'year' | 'condition'>
): { path: string; query: Record<string, string> } =>
  car.condition === 'new'
    ? carsLocation(
        normalizeCarsQuery({
          estado: '0km',
          brand: car.brandSlug,
          model: car.marketSlug,
          sort: 'price_asc',
        })
      )
    : { path: CARS_PATH, query: carSameYearQuery(car) }
