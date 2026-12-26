import { createHash } from 'node:crypto'
import type { ContentCatalog } from '../../utils/contentCatalog'

/** One value for the whole catalogue: the app and `scripts/publish-content.mjs` compare it to know
 *  whether what is being served is what the repository says. */
export function contentHash(catalog: ContentCatalog): string {
  return createHash('sha256').update(JSON.stringify(catalog)).digest('hex')
}
