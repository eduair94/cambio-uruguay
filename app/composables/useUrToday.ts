import type { ExchangeRate } from '~/types/api'
import { currentIndicatorValue, indicatorFromSlug } from '~/utils/indicators'

/**
 * Today's Unidad Reajustable in pesos, or `null` when it did not arrive.
 *
 * `currentIndicatorValue` never answers null (it falls back to a reference value written in the
 * catalogue), so whether the figure is live is decided here, on the raw rows. A page that converts a
 * cap in UR shows it in UR alone when there is no live value: never a stale peso amount.
 */
export async function useUrToday() {
  const { getProcessedExchangeData } = useApiService()
  const ur = indicatorFromSlug('unidad-reajustable')!
  const { data } = await useAsyncData<number | null>('ur-hoy', async () => {
    const result = await getProcessedExchangeData('')
    const rows = (result?.exchangeData ?? []) as ExchangeRate[]
    const live = rows.some(
      row =>
        row.code === ur.code &&
        ((typeof row.sell === 'number' && row.sell > 0) ||
          (typeof row.buy === 'number' && row.buy > 0))
    )
    return live ? currentIndicatorValue(rows, ur) : null
  })
  return data
}
