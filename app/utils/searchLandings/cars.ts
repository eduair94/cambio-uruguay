// `/autos-usados-uruguay/en-<departamento>`: the used-car directory with the department set. The other searches
// people make already have a page: budgets (`/autos-usados-uruguay/hasta-…`), models (`/precios/…`)
// and body or fuel (`/preguntas/…`). PURE module.
import { slugifyText } from '../longform'
import type { SearchLanding } from './core'

export const CAR_LANDINGS: readonly SearchLanding[] = Object.freeze(
  [
    ...['Montevideo', 'Maldonado', 'Salto'],
    ...['Tacuarembó', 'Paysandú', 'Rivera', 'Durazno', 'Canelones'],
  ].map(name => ({
    path: `/autos-usados-uruguay/en-${slugifyText(name)}`,
    filters: { department: name },
    name: `Autos usados en ${name}`,
    title: `Autos usados en venta en ${name}`,
    lead: `Autos usados publicados en el departamento de ${name} en Mercado Libre, Facebook Marketplace, clasificados y webs de automotoras, comparados con autos iguales de todo el país.`,
    pitch:
      ' de Mercado Libre, Facebook y automotoras: precio en dólares, kilómetros, versión y comparación con autos iguales.',
    noun: `autos usados en ${name}`,
  }))
)
