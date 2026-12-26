import { REMOVED_LISTING } from '../../../../utils/closedRemoved'
import { closedDirectory } from '../../../utils/closedDirectory'
import { CLOSED_MATCH } from '../../../utils/closedMatch'
import { movilidadProductosMeta } from '../../../utils/retailMeta'
import { retailProductosResponse } from '../../../utils/retailProductos'

/**
 * /monopatines-electricos-uruguay/vendidos y /bicicletas-electricas-uruguay/vendidas: el cuerpo de
 * `/api/movilidad/productos` sobre los avisos que dejaron de ofrecerse (server/utils/closedDirectory.ts).
 */
export default defineEventHandler(event =>
  closedDirectory(event, 'movilidad', {
    match: raw =>
      (raw.categoria === 'bicicleta-electrica'
        ? CLOSED_MATCH.bicicletas
        : CLOSED_MATCH.monopatines)(raw),
    respond: (raw, source) =>
      retailProductosResponse(event, raw, {
        ...source,
        vertical: 'movilidad',
        loadMeta: movilidadProductosMeta,
      }),
    removed: REMOVED_LISTING,
  })
)
