import type { MarketTrendPublicDoc } from '~/utils/marketTrends'

/**
 * The trend documents of a page, fetched during SSR through `/api/market-trends/series`. A key the
 * job has no document for (or a down Mongo) leaves its slot null, and MarketTrendVerdict renders
 * nothing for it.
 */
export async function useMarketTrends(keys: () => readonly string[]) {
  const joined = computed(() => [...new Set(keys())].sort().join(','))
  const { data } = await useAsyncData(
    () => `market-trends-${joined.value}`,
    async () => {
      if (!joined.value) return [] as MarketTrendPublicDoc[]
      try {
        const res = await $fetch<{ docs: MarketTrendPublicDoc[] }>('/api/market-trends/series', {
          query: { keys: joined.value },
        })
        return res.docs ?? []
      } catch {
        return [] as MarketTrendPublicDoc[]
      }
    },
    { default: () => [] as MarketTrendPublicDoc[] }
  )
  return (key: string): MarketTrendPublicDoc | null =>
    data.value?.find(doc => doc.key === key) ?? null
}
