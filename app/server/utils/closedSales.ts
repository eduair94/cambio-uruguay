import { closedScopeOf } from '../../utils/closedScope'
import { closedCopyModel } from '../models/ClosedCopies'
import { closedClauses, scopedModel } from './closedDirectory'

/** Lo que se vacía en una vivienda cuyo aviso fue retirado: queda qué pedía y qué pasó. */
export const SALE_REMOVED = { image: null, url: '' }

/** Las viviendas que ya no se ofrecen, con los filtros propios de su página: su mapa y sus tarjetas. */
export const closedSalesModel = (raw: Record<string, unknown>) =>
  scopedModel(closedCopyModel('viviendas'), closedClauses(closedScopeOf(raw), Date.now()))
