import type { WatchSource } from 'vue'
import type { ComputerPublicListing } from '~/utils/computadorasPublic'
import { computerAvisoPath } from '~/utils/computadoras'
import { computerListingMark, computerQuickView } from '~/utils/computerQuickView'

/**
 * El modo repaso de /computadoras-usadas-uruguay y de sus oportunidades (docs/app/MODO_REPASO.md).
 * Las dos páginas muestran los mismos avisos, así que comparten lo oculto y lo guardado.
 */
export function useComputerReview(options: {
  all: () => readonly ComputerPublicListing[]
  total: () => number | undefined
  /** Otra búsqueda es otra lista: cierra la vista rápida. */
  resetOn: WatchSource
}) {
  const localePath = useLocalePath()
  const review = useDirectoryReview<ComputerPublicListing>({
    feed: 'computadoras',
    all: options.all,
    total: options.total,
    keyOf: computer => computer.slug,
    snapshot: computerListingMark,
    cardAttribute: 'data-computer-slug',
    resetOn: options.resetOn,
  })
  const model = (computer: ComputerPublicListing) =>
    computerQuickView(computer, localePath(computerAvisoPath(computer.slug)))
  return { review, model }
}
