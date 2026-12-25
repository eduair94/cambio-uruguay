import { facebookItemIdFromUrl } from '../../utils/facebookItem'
import type { ComparablesDirectory, ComparablesGroup } from '../../utils/listingComparables'
import { withFacebookCovers } from './facebookCovers'
import { facebookPublishedAt } from './facebookDates'

/** Lo que el popup espera el total de «Ver todos» antes de mostrarse sin ese botón. */
const COUNT_WAIT_MS = 2_000

/**
 * A cada grupo, el directorio con sus filtros y cuántos avisos muestra hoy (`count` cuenta con la
 * misma regla que ese directorio). Con menos de dos no hay nada más que ver. El enlace es un extra: si
 * contar falla o tarda más de `COUNT_WAIT_MS`, la muestra se contesta igual y sin él.
 */
export const withDirectoryTotals = (
  groups: readonly ComparablesGroup[],
  directoryOf: (group: ComparablesGroup) => ComparablesDirectory | null,
  count: (directory: ComparablesDirectory) => Promise<number>
): Promise<ComparablesGroup[]> =>
  Promise.all(
    groups.map(async group => {
      const directory = directoryOf(group)
      if (!directory) return { ...group, all: null }
      let timer: ReturnType<typeof setTimeout> | undefined
      const late = new Promise<number>(resolve => {
        timer = setTimeout(resolve, COUNT_WAIT_MS, 0)
      })
      const total = await Promise.race([count(directory).catch(() => 0), late])
      clearTimeout(timer)
      return { ...group, all: total > 1 ? { ...directory, total } : null }
    })
  )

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
