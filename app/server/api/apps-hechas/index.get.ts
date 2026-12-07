// La lista de /apps-hechas-en-uruguay: las fichas publicadas de `hechasenuyapps`, campo por campo.
// Sin base: el último snapshot del proceso o `{ items: [], unavailable: true }`, nunca un 500.
import { AppUyModel } from '../../models/AppUy'
import { connectDb } from '../../utils/db'
import { APPS_HECHAS_PROJECTION, loadPublishedApps } from '../../utils/appsHechas'
import type { AppUyDoc, HechaEnUyPublic } from '../../../utils/appsHechasEnUruguay'

export default defineEventHandler(
  async (event): Promise<{ items: HechaEnUyPublic[]; unavailable: boolean }> => {
    const result = await loadPublishedApps(async () => {
      await connectDb()
      return AppUyModel.find({ status: 'published' }, APPS_HECHAS_PROJECTION)
        .maxTimeMS(5000)
        .lean<AppUyDoc[]>()
    })
    setResponseHeader(
      event,
      'cache-control',
      result.unavailable
        ? 'no-store'
        : 'public, max-age=300, s-maxage=600, stale-while-revalidate=86400'
    )
    return result
  }
)
