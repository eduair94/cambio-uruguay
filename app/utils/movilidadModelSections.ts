// El índice de la ficha de un modelo de monopatín o de bicicleta eléctrica: las dos páginas tienen las
// mismas secciones, con los mismos ids.
import { listingSections, type ListingSection } from './listingSections'
import { movilidadMoney } from './movilidad'

export interface MovilidadModelSectionsInput {
  sellers: number
  fromUyu: number | null
  /** Las filas de la ficha técnica, ya con su rótulo. */
  specs: readonly { label: string; value: string }[]
  /** Los titulares de «Cuánto rinde de verdad». */
  performance: readonly { head: string }[]
  siblings: number
}

export function movilidadModelSections(input: MovilidadModelSectionsInput): ListingSection[] {
  const { sellers, fromUyu, specs, performance, siblings } = input
  return listingSections([
    {
      href: '#ofertas-title',
      label: 'Dónde comprar',
      icon: 'mdi-storefront-outline',
      note: [
        `${sellers} ${sellers === 1 ? 'vendedor' : 'vendedores'}`,
        fromUyu ? `desde ${movilidadMoney(fromUyu)}` : null,
      ]
        .filter(Boolean)
        .join(', '),
    },
    specs.length && {
      href: '#ficha-title',
      label: 'Ficha técnica',
      icon: 'mdi-format-list-checks',
      note: specs
        .slice(0, 2)
        .map(row => `${row.label}: ${row.value}`)
        .join(' · '),
    },
    performance.length && {
      href: '#rinde-title',
      label: 'Cuánto rinde',
      icon: 'mdi-battery-charging-outline',
      note: performance[0]!.head.replace(/:$/, ''),
    },
    {
      href: '#comparar-title',
      label: 'Comparar',
      icon: 'mdi-scale-balance',
      note: siblings ? `${siblings} parecidos por precio` : 'Todos los modelos',
    },
    { href: '#preguntas', label: 'Preguntas', icon: 'mdi-help-circle-outline' },
  ])
}
