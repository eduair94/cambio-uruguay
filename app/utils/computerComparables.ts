import {
  COMPUTADORAS_PATH,
  COMPUTER_SOURCE_LABEL,
  computerAvisoPath,
  computerGroupOf,
  computerPlace,
  computerReferenceOf,
  computerSafePermalink,
} from './computadoras'
import type { ComputerPublicComparableGroup, ComputerPublicListing } from './computadorasPublic'
import type {
  ComparablesDirectory,
  ComparablesGroup,
  ComparablesSource,
} from './listingComparables'
import { PC_PARTS_PATH } from './pcBuilder'

type Compared = Pick<
  ComputerPublicListing,
  'slug' | 'kind' | 'kindGroup' | 'valuation' | 'comparables' | 'opportunity'
>

/**
 * Contra qué grupos de `computercomparables` se midió el precio: el que dice la línea de comparación
 * (la oportunidad manda sobre el veredicto, como en `computerQuickView`). Contra sus piezas usadas es
 * un grupo por pieza; contra las nuevas no hay avisos que mostrar. Una fila escrita antes del
 * 24/12/2026 no trae los ids y no ofrece la lista.
 */
export function computerComparedWith(computer: Compared): { ids: string[]; count: number | null } {
  const none = { ids: [], count: null }
  const parts = computer.valuation?.parts ?? []
  const reference =
    computer.opportunity?.reference ??
    computerReferenceOf(computer, computer.valuation?.reference) ??
    null
  if (reference === 'comparables') {
    const { id, n } = computer.comparables ?? {}
    return id ? { ids: [id], count: n ?? null } : none
  }
  // Un combo (mother + procesador + RAM) es del grupo de las piezas pero se mide contra la suma de las
  // suyas, como una PC.
  const single = computer.kindGroup === 'part' && computer.kind !== 'combo'
  if (reference === 'part' || (reference === 'used' && single)) {
    const part = parts[0]
    return part?.usedSlug ? { ids: [part.usedSlug], count: part.usedN } : none
  }
  if (reference !== 'used') return none
  return { ids: [...new Set(parts.flatMap(part => part.usedSlug ?? []))], count: null }
}

/** Lo que necesita el botón «Ver los 6 avisos»; null si no hay lista que mostrar. */
export function computerComparablesSource(computer: Compared): ComparablesSource | null {
  const { ids, count } = computerComparedWith(computer)
  return ids.length
    ? {
        from: `/api/computadoras/comparables?aviso=${encodeURIComponent(computer.slug)}`,
        count,
      }
    : null
}

/**
 * El directorio con los avisos de un grupo, para «Ver todos». Una pieza (`ram:ddr4:16`) es un modelo
 * del directorio de componentes; una máquina es su grupo (`computerGroupOf`) sin fallas declaradas,
 * que es como el catálogo arma la muestra. `null` si el directorio no lo sabe pedir: abrir uno más
 * ancho mostraría avisos con los que no se comparó.
 */
export function computerGroupDirectory(id: string): ComparablesDirectory | null {
  if (!id.includes('|'))
    return { path: PC_PARTS_PATH, query: { modelo: id, estado: 'usado', orden: 'precio_asc' } }
  return computerGroupOf(id)
    ? { path: COMPUTADORAS_PATH, query: { grupo: id, sinFallas: '1', orden: 'precio_asc' } }
    : null
}

/** Los grupos guardados, en el orden en que los nombra el aviso y como los lee el popup. */
export function computerComparableGroups(
  slug: string,
  ids: readonly string[],
  groups: readonly ComputerPublicComparableGroup[],
  listed: ReadonlySet<string>
): ComparablesGroup[] {
  const byId = new Map(groups.map(group => [group.id, group]))
  return ids.flatMap(id => {
    const group = byId.get(id)
    if (!group?.items?.length) return []
    return [
      {
        id,
        label: group.label,
        medianUsd: group.medianUsd,
        n: group.n,
        items: group.items.map(item => ({
          id: item.slug,
          title: item.title,
          image: item.image,
          price: item.price,
          currency: item.currency,
          priceUsd: item.priceUsd,
          facts: computerPlace(item),
          sourceName: COMPUTER_SOURCE_LABEL[item.source] ?? '',
          to: listed.has(item.slug) ? computerAvisoPath(item.slug) : null,
          href: computerSafePermalink(item.url) || null,
          publishedAt: null,
          lastSeen: item.lastSeen,
          own: item.slug === slug,
        })),
      },
    ]
  })
}
