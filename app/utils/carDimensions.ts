import type { PublicCarBodyType, PublicCarDimensions } from './carsPublic'

/**
 * Lo que dibuja el bloque «Medidas» (components/cars/Dimensions.vue): el auto de perfil, a escala,
 * al lado de una persona de 1,70 m, y cuánto le sobra en un garaje común.
 *
 * Los dibujos son grabados del estilo de las viñetas del sitio, uno por carrocería, guardados
 * como máscaras de sólo tinta (public/img/grabados/autos/, generados el 2026-12-02): la página los
 * imprime con el color de tinta del tema, así sirven en claro y en oscuro.
 */
export const CAR_ENGRAVINGS: Record<PublicCarBodyType, string> = {
  sedan: '/img/grabados/autos/sedan.webp',
  hatchback: '/img/grabados/autos/hatchback.webp',
  suv: '/img/grabados/autos/suv.webp',
  pickup: '/img/grabados/autos/pickup.webp',
  rural: '/img/grabados/autos/rural.webp',
  furgon: '/img/grabados/autos/furgon.webp',
  monovolumen: '/img/grabados/autos/monovolumen.webp',
  coupe: '/img/grabados/autos/coupe.webp',
  cabriolet: '/img/grabados/autos/cabriolet.webp',
}
export const PERSON_ENGRAVING = '/img/grabados/autos/persona.webp'
/** Ancho sobre alto del grabado de la persona (recortado a la figura). */
export const PERSON_ASPECT = 260 / 804
export const PERSON_HEIGHT_M = 1.7

/** Un garaje común en Uruguay: 5 × 2,5 m. */
export const GARAGE_MM = { length: 5000, width: 2500 } as const

/** Sin carrocería conocida se dibuja un sedán, que es lo que más hay; el dibujo lo dice igual. */
export const engravingFor = (body: PublicCarBodyType | null | undefined): string =>
  CAR_ENGRAVINGS[body ?? 'sedan']

const metres = (mm: number): string =>
  (mm / 1000).toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** "54 cm"; desde un metro, "1,00 m". */
const centimetres = (mm: number): string =>
  mm >= 1000 ? `${metres(mm)} m` : `${Math.round(mm / 10)} cm`

/** "4,46 m". */
export const formatMetres = (mm: number | null | undefined): string | null =>
  mm ? `${metres(mm)} m` : null

/**
 * El escenario del dibujo, en metros: la persona (0,55 m) y 40 cm de aire, el auto, y lugar
 * para el rótulo del alto. Un furgón largo agranda el escenario en vez de salirse.
 */
export function dimensionsStage(dimensions: Pick<PublicCarDimensions, 'lengthMm' | 'heightMm'>) {
  const personWidth = PERSON_HEIGHT_M * PERSON_ASPECT
  const carLeft = personWidth + 0.4
  const length = dimensions.lengthMm / 1000
  const height = dimensions.heightMm / 1000
  return {
    carLeft,
    personWidth,
    // Un metro a la derecha del auto: el rótulo del alto entra aun a 360 px con un furgón de 6 m.
    width: Math.max(6.5, carLeft + length + 1),
    height: Math.max(2.1, height + 0.45, PERSON_HEIGHT_M + 0.45),
    length,
    carHeight: height,
  }
}

/** La oración del garaje: cuánto le sobra, o cuánto le falta. */
export function garageNote(dimensions: Pick<PublicCarDimensions, 'lengthMm' | 'widthMm'>): string {
  const spareLength = GARAGE_MM.length - dimensions.lengthMm
  const spareWidth = dimensions.widthMm === null ? null : GARAGE_MM.width - dimensions.widthMm
  if (spareLength < 0)
    return `No entra en un garaje común de 5 m de largo: le faltan ${centimetres(-spareLength)}.`
  if (spareWidth === null)
    return `Un garaje común de 5 m de largo le deja ${centimetres(spareLength)} libres.`
  if (spareWidth < 0)
    return `No entra en un garaje común de 2,5 m de ancho: le faltan ${centimetres(-spareWidth)}.`
  return `Un garaje común de 5 × 2,5 m le deja ${centimetres(spareLength)} de largo y ${centimetres(spareWidth)} de ancho libres.`
}

/** De dónde salen las medidas, para la marca del bloque. */
export function dimensionsBasisLabel(dimensions: Pick<PublicCarDimensions, 'basis'>): string {
  return dimensions.basis === 'advert' ? 'Según la ficha del aviso' : '≈ del modelo'
}

/** La misma procedencia, dicha entera, para la nota de abajo. */
export function dimensionsBasisNote(
  dimensions: Pick<PublicCarDimensions, 'basis' | 'sellers' | 'statedLengthMm'>
): string | null {
  if (dimensions.basis === 'advert') return null
  if (dimensions.basis === 'reference')
    return dimensions.statedLengthMm
      ? `La ficha del aviso dice ${formatMetres(dimensions.statedLengthMm)} de largo, que no es lo que mide este modelo: mostramos las medidas de su generación según Wikipedia.`
      : 'El aviso no trae ficha: son las medidas de esa generación del modelo según Wikipedia. La versión que se vendió acá puede variar unos centímetros.'
  const sellers = dimensions.sellers ?? 0
  return dimensions.basis === 'model_year'
    ? `El aviso no trae ficha: son las medidas que declaran ${sellers} vendedores del mismo modelo y año.`
    : `El aviso no trae ficha: son las medidas que declaran ${sellers} vendedores del mismo modelo, de años cercanos.`
}
