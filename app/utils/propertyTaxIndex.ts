// Índice liviano de las fichas /contribucion-inmobiliaria-uruguay/<departamento>, para el buscador:
// el catálogo entero (`propertyTaxDepartments.ts`) no viaja al navegador por esto.
// `tests/unit/propertyTaxDepartments.test.ts` verifica que los dos no se desfasen.

export interface CiDeptIndexEntry {
  readonly slug: string
  readonly name: string
  /** Localidades del departamento con las que se busca el mismo impuesto. */
  readonly places: readonly string[]
}

export const CI_DEPT_INDEX: readonly CiDeptIndexEntry[] = Object.freeze([
  { slug: 'montevideo', name: 'Montevideo', places: [] },
  { slug: 'canelones', name: 'Canelones', places: ['Ciudad de la Costa', 'Las Piedras', 'Pando'] },
  {
    slug: 'maldonado',
    name: 'Maldonado',
    places: ['Punta del Este', 'Piriápolis', 'San Carlos', 'José Ignacio'],
  },
  { slug: 'colonia', name: 'Colonia', places: ['Carmelo', 'Nueva Helvecia', 'Juan Lacaze'] },
])
