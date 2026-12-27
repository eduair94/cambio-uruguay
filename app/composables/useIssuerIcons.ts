import type { UsefulAppsStoresPayload } from '~/utils/usefulAppsStores'
import { DEBIT_STORE_APP } from '~/utils/debitCards'

/**
 * The logo of each issuer of the debit ranking, by card id: the icon of its app in the stores, which
 * the weekly job `currency-useful-apps` already keeps. Only the URLs travel to the page, not the
 * whole snapshot. Without the snapshot the map is empty and each card falls back to its monogram.
 */
export async function useIssuerIcons() {
  const { data } = await useAsyncData<Record<string, string>>(
    'issuer-icons',
    async () => {
      const stores = await $fetch<UsefulAppsStoresPayload | null>('/api/useful-apps/stores').catch(
        () => null
      )
      return Object.fromEntries(
        Object.entries(DEBIT_STORE_APP).flatMap(([cardId, appId]) => {
          const app = stores?.apps?.[appId]
          const icon = app?.ios?.icon ?? app?.android?.icon
          return icon ? [[cardId, icon]] : []
        })
      )
    },
    { default: () => ({}) }
  )
  return data
}
