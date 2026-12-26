import { equiparProductosNormalize } from '../../../../utils/equiparProductos'
import { closedDirectory } from '../../../utils/closedDirectory'
import { equiparProductosMatch } from '../../../utils/equiparProductos'
import { movilidadProductosMeta } from '../../../utils/retailMeta'
import { retailProductosResponse } from '../../../utils/retailProductos'

/**
 * /monopatines-electricos-uruguay/vendidos y /bicicletas-electricas-uruguay/vendidas: el cuerpo de
 * `/api/movilidad/productos` sobre los avisos que dejaron de ofrecerse (server/utils/closedDirectory.ts).
 */
export default defineEventHandler(event =>
  closedDirectory(event, 'movilidad', {
    match: raw => equiparProductosMatch(equiparProductosNormalize(raw, 'movilidad'), ''),
    respond: (raw, source) =>
      retailProductosResponse(event, raw, {
        ...source,
        vertical: 'movilidad',
        loadMeta: movilidadProductosMeta,
      }),
  })
)
