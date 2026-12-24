import { facebookItemIdFromUrl } from '../../utils/facebookItem'
import type { ComparablesGroup } from '../../utils/listingComparables'
import { withFacebookCovers } from './facebookCovers'
import { facebookPublishedAt } from './facebookDates'

/**
 * A los avisos de Facebook de la lista, la foto copiada (la de su tarjeta vence a los ~4 días, y la
 * muestra de un precio usado llega a 30) y cuándo se publicaron. Una lectura de cada cosa para todos.
 */
export async function withFacebookComparables(
  groups: readonly ComparablesGroup[]
): Promise<ComparablesGroup[]> {
  const items = groups.flatMap(group => group.items)
  const [covered, dates] = await Promise.all([
    withFacebookCovers(items, { link: 'href', photo: 'image' }),
    facebookPublishedAt(items.flatMap(item => facebookItemIdFromUrl(item.href) ?? [])),
  ])
  let at = 0
  return groups.map(group => ({
    ...group,
    items: group.items.map(() => {
      const item = covered[at++]!
      return { ...item, publishedAt: dates.get(facebookItemIdFromUrl(item.href) ?? '') ?? null }
    }),
  }))
}
