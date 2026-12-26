import { equiparProductosNormalize } from '../../../../utils/equiparProductos'
import { closedDirectory } from '../../../utils/closedDirectory'
import { equiparProductosMatch } from '../../../utils/equiparProductos'
import { equiparProductosMeta } from '../../../utils/retailMeta'
import { retailProductosResponse } from '../../../utils/retailProductos'

/**
 * /equipar-casa-uruguay/productos/vendidos: el cuerpo de
 * `/api/equipar/productos` sobre los avisos que dejaron de ofrecerse (server/utils/closedDirectory.ts).
 */
export default defineEventHandler(event =>
  closedDirectory(event, 'equipar', {
    match: raw => equiparProductosMatch(equiparProductosNormalize(raw, 'equipar'), ''),
    respond: (raw, source) =>
      retailProductosResponse(event, raw, {
        ...source,
        vertical: 'equipar',
        loadMeta: equiparProductosMeta,
      }),
  })
)
