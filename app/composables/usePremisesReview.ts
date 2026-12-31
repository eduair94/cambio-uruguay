import type { WatchSource } from 'vue'
import type { PremiseCard } from '~/utils/negocioLocales'
import { premiseListingMark } from '~/utils/negocioLocalesQuickView'

/** La vista rápida de los locales, la misma desde la lista y desde el mapa (docs/app/MODO_REPASO.md). */
export const usePremisesReview = (list: {
  all: () => readonly PremiseCard[]
  total: () => number | null
  resetOn: WatchSource
  offset?: () => number
}) =>
  useDirectoryReview<PremiseCard>({
    feed: 'locales-comida',
    keyOf: ({ id }) => id,
    snapshot: premiseListingMark,
    cardAttribute: 'data-local',
    ...list,
  })
