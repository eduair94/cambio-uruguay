// Precio por m² de un alquiler: la cifra por la que ordena "Menor precio por m²" y la que muestra la
// tarjeta. Una sola regla en dos formas — función y expresión de agregación — que
// `tests/unit/rentalPricePerM2.test.ts` prueba una contra la otra.
//
// POR QUÉ NO ES `precio / área`: ordenar de menor a mayor sube al primer lugar los errores de carga,
// no las gangas. Medido el 2026-09-13 sobre 58.265 propiedades públicas: los 20 primeros de
// `priceUyu / area` eran superficies imposibles — un apartamento de 1 dormitorio con 55.000 m²,
// casas de balneario con el terreno cargado como superficie (400–700 m² a $10.000) — y en la otra
// punta había avisos de temporada con 1 m². Es la trampa de la pizarra congelada: ordenar por "más
// barato" premia el dato roto.
//
// `null` NO esconde la propiedad: la manda al final del orden y la tarjeta no muestra la cifra.
import {
  RENTAL_PRICE_PER_M2_AREA_BASE,
  RENTAL_PRICE_PER_M2_AREA_PER_BEDROOM,
  RENTAL_PRICE_PER_M2_AREA_UNKNOWN_BEDROOMS,
  RENTAL_PRICE_PER_M2_EXCLUDED,
  RENTAL_PRICE_PER_M2_FLOOR,
  RENTAL_PRICE_PER_M2_MAX_AREA,
  RENTAL_PRICE_PER_M2_MIN_AREA,
} from './rentals'

// La regla como función (y sus constantes) vive en utils/rentals.ts: ver ahí por qué.
export {
  RENTAL_PRICE_PER_M2_AREA_BASE,
  RENTAL_PRICE_PER_M2_AREA_PER_BEDROOM,
  RENTAL_PRICE_PER_M2_AREA_UNKNOWN_BEDROOMS,
  RENTAL_PRICE_PER_M2_EXCLUDED,
  RENTAL_PRICE_PER_M2_FLOOR,
  RENTAL_PRICE_PER_M2_MAX_AREA,
  RENTAL_PRICE_PER_M2_MIN_AREA,
  rentalPricePerM2,
  type RentalPricePerM2Input,
} from './rentals'

/** Campos temporales del orden: se proyectan antes del `$sort` y se quitan antes de responder. */
export const RENTAL_PRICE_PER_M2_SORT_FIELDS = [
  '_rentalPricePerM2Unknown',
  '_rentalPricePerM2',
] as const

/** La misma regla como expresión de agregación, construida con las mismas constantes. */
export function rentalPricePerM2Expression(): Record<string, unknown> {
  const value = { $divide: ['$priceUyu', '$area'] }
  const cap = {
    $cond: [
      { $isNumber: '$bedrooms' },
      {
        $add: [
          RENTAL_PRICE_PER_M2_AREA_BASE,
          { $multiply: [RENTAL_PRICE_PER_M2_AREA_PER_BEDROOM, { $max: [0, '$bedrooms'] }] },
        ],
      },
      RENTAL_PRICE_PER_M2_AREA_UNKNOWN_BEDROOMS,
    ],
  }
  const floor = {
    $switch: {
      branches: Object.entries(RENTAL_PRICE_PER_M2_FLOOR).map(([type, minimum]) => ({
        case: { $eq: ['$propertyType', type] },
        then: minimum,
      })),
      default: null,
    },
  }
  return {
    $let: {
      vars: { floor },
      in: {
        $cond: [
          {
            // `$and` corta en el primer falso: la división sólo se evalúa con una superficie válida.
            $and: [
              { $not: [{ $in: ['$propertyType', [...RENTAL_PRICE_PER_M2_EXCLUDED]] }] },
              { $isNumber: '$area' },
              { $gte: ['$area', RENTAL_PRICE_PER_M2_MIN_AREA] },
              { $lte: ['$area', RENTAL_PRICE_PER_M2_MAX_AREA] },
              { $isNumber: '$priceUyu' },
              { $gt: ['$priceUyu', 0] },
              {
                $or: [
                  { $eq: ['$$floor', null] },
                  { $and: [{ $lte: ['$area', cap] }, { $gte: [value, '$$floor'] }] },
                ],
              },
            ],
          },
          value,
          null,
        ],
      },
    },
  }
}

/** Las dos claves del orden. Van DESPUÉS de elegir el aviso: el precio es el que se muestra. */
export function rentalPricePerM2Stages(): Array<Record<string, unknown>> {
  return [
    { $set: { _rentalPricePerM2: rentalPricePerM2Expression() } },
    { $set: { _rentalPricePerM2Unknown: { $eq: ['$_rentalPricePerM2', null] } } },
  ]
}
