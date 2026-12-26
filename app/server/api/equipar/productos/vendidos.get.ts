import { REMOVED_LISTING } from '../../../../utils/closedRemoved'
import { closedDirectory } from '../../../utils/closedDirectory'
import { CLOSED_MATCH } from '../../../utils/closedMatch'
import { equiparProductosMeta } from '../../../utils/retailMeta'
import { retailProductosResponse } from '../../../utils/retailProductos'

/**
 * /equipar-casa-uruguay/productos/vendidos: el cuerpo de
 * `/api/equipar/productos` sobre los avisos que dejaron de ofrecerse (server/utils/closedDirectory.ts).
 */
export default defineEventHandler(event =>
  closedDirectory(event, 'equipar', {
    match: CLOSED_MATCH.equipar,
    respond: (raw, source) =>
      retailProductosResponse(event, raw, {
        ...source,
        vertical: 'equipar',
        loadMeta: equiparProductosMeta,
      }),
    removed: REMOVED_LISTING,
  })
)
