// What the weekly job `currency-useful-apps` read from the Google Play and App Store listings of
// the apps in /apps-utiles-uruguay: icon, rating, last version, availability in Uruguay.
//
// Public and unauthenticated: every field comes from a public store listing. Compacted to what
// the page shows (usefulAppsCompactStores), so the SSR payload carries no descriptions and no
// developer-change audit. A missing document returns null and the page renders without icons and
// ratings — a 500 would turn "the job has not run yet" into a broken page.
import { readUsefulAppsStores } from '../../utils/usefulAppsStoresRead'

export default defineEventHandler(event => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400'
  )
  return readUsefulAppsStores()
})
