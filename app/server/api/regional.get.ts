// The regional board, joined with the catalogue of who publishes each number.
//
// `GET /regional` on the public API returns every quote with a `source` id;
// `GET /regional/sources` returns what those ids mean. The page needs both on
// every row ("Dólar blue — Bluelytics"), so they are joined once here rather
// than shipping a second request to every browser.
//
// Anyone integrating should call the public API directly: this route is the
// site's own read path, not a second API.
import type {
  RegionalSnapshot,
  RegionalSourceMeta,
  RegionalSourcesSummary,
} from '../../utils/regional'
import { fetchBackend } from '../utils/fetchAcrossRestart'

export default defineCachedEventHandler(
  async () => {
    const base = useRuntimeConfig().apiBaseServer

    const [snapshot, catalogue] = await Promise.all([
      // Sin tablero se contesta 502, que no entra al caché: el tablero vacío pisaba durante cinco
      // minutos el último bueno, y las páginas decían «sin datos» por un reload del backend.
      fetchBackend(timeout => $fetch<RegionalSnapshot>(`${base}/regional`, { timeout, retry: 0 }), {
        timeoutsMs: [4000, 8000],
      }).catch(() => {
        throw createError({ statusCode: 502, statusMessage: 'Sin respuesta del backend' })
      }),
      $fetch<{ sources: RegionalSourceMeta[]; summary?: RegionalSourcesSummary }>(
        `${base}/regional/sources`,
        { timeout: 9000 }
      ).catch(() => ({ sources: [] as RegionalSourceMeta[], summary: undefined })),
    ])

    return {
      ...snapshot,
      catalogue: catalogue.sources,
      catalogueSummary: catalogue.summary ?? null,
    }
  },
  {
    // The job refreshes every 10 minutes; five is short enough that the page is
    // never more than one cycle behind and long enough to absorb a crawl.
    maxAge: 60 * 5,
    staleMaxAge: 60 * 60 * 3,
    name: 'regional',
    getKey: () => 'all',
  }
)
