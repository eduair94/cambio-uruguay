/**
 * Places people search by name that no portal publishes as a neighbourhood: «Punta del Este» is
 * Playa Mansa, Playa Brava, Península, Roosevelt…; «Ciudad de la Costa» is Solymar, El Pinar,
 * Lagomar… A search for the neighbourhood of that name alone found 79 of the ~1.000 houses.
 *
 * Names are the ones the catalogues carry (compared without accents or case). The page that uses a
 * zone prints its list, so what counts as «Punta del Este» is never hidden. PURE module.
 */
export interface PropertyMacroZone {
  readonly id: string
  readonly name: string
  readonly department: string
  readonly neighborhoods: readonly string[]
}

export const PROPERTY_MACRO_ZONES: readonly PropertyMacroZone[] = Object.freeze([
  {
    // The city, not the coast east or west of it: La Barra, Manantiales, José Ignacio, Punta Ballena,
    // Solanas and Portezuelo have their own name and their own prices.
    id: 'punta-del-este',
    name: 'Punta del Este',
    department: 'Maldonado',
    neighborhoods: [
      'Punta del Este',
      'Playa Mansa',
      'Playa Brava',
      'Península',
      'Roosevelt',
      'Aidy Grill',
      'Pinares',
      'San Rafael',
      'Rincón del Indio',
      'Cantegril',
      'La Pastora',
      'Lugano',
      'Golf',
      'Puerto',
      'Playa Mansa Las Delicias',
      'Playa Mansa Pinares',
      'Arcobaleno',
      'Beverly Hills',
      'Club del Lago',
      'Punta Shopping',
    ],
  },
  {
    id: 'ciudad-de-la-costa',
    name: 'Ciudad de la Costa',
    department: 'Canelones',
    neighborhoods: [
      'Ciudad de la Costa',
      'Solymar',
      'El Pinar',
      'Pinar',
      'Lagomar',
      'Lomas de Solymar',
      'Shangrilá',
      'San José de Carrasco',
      'Médanos de Solymar',
      'Montes de Solymar',
      'Parque de Solymar',
      'Colinas de Solymar',
      'Pinares de Solymar',
    ],
  },
  {
    id: 'atlantida',
    name: 'Atlántida',
    department: 'Canelones',
    neighborhoods: [
      'Atlántida',
      'Atlántida Sur',
      'Atlántida Norte',
      'Villa Argentina',
      'Las Toscas',
    ],
  },
  {
    id: 'parque-del-plata',
    name: 'Parque del Plata',
    department: 'Canelones',
    neighborhoods: ['Parque del Plata', 'Parque del Plata Sur', 'Parque del Plata Norte'],
  },
  {
    id: 'costa-de-oro',
    name: 'Costa de Oro',
    department: 'Canelones',
    neighborhoods: [
      'Neptunia',
      'Pinamar',
      'Salinas',
      'Marindia',
      'Villa Argentina',
      'Atlántida',
      'Atlántida Sur',
      'Atlántida Norte',
      'Las Toscas',
      'Parque del Plata',
      'Parque del Plata Sur',
      'Parque del Plata Norte',
      'La Floresta',
      'Costa Azul',
      'Bello Horizonte',
      'Guazúvirá',
      'San Luis',
      'Los Titanes',
      'La Tuna',
      'Araminda',
      'Santa Lucía del Este',
      'Cuchilla Alta',
      'Santa Ana',
      'Balneario Argentino',
      'Jaureguiberry',
    ],
  },
])

export function propertyMacroZone(id: unknown): PropertyMacroZone | null {
  return PROPERTY_MACRO_ZONES.find(zone => zone.id === id) ?? null
}
