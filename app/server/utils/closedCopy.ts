// La copia de UN aviso que ya no se ofrece, para que su ficha siga abriendo después de venderse.
import { closedCopyKey, closedCopyModel } from '../models/ClosedCopies'
import type { ClosedRubro } from '../../utils/closedListings'
import { closedInfo, type ClosedInfo } from '../../utils/closedScope'

type Row = Record<string, unknown>

/**
 * La fila que publicaba el directorio y qué le pasó; null si no hay copia. `projection` es la de la
 * ficha: con la misma lista de campos, una copia no puede mostrar nada que el aviso no mostraba.
 */
export async function findClosedCopy(
  rubro: ClosedRubro,
  key: string,
  projection: Readonly<Record<string, 0 | 1>>
): Promise<{ row: Row; closed: ClosedInfo } | null> {
  const picksFields = Object.values(projection).includes(1)
  const copy = (await closedCopyModel(rubro)
    .findOne({ [closedCopyKey(rubro)]: key })
    .select({ ...projection, ...(picksFields && { closed: 1 }) })
    .maxTimeMS(5_000)
    .lean()) as Row | null
  if (!copy) return null
  const { closed: block, ...row } = copy
  const closed = closedInfo(block)
  return closed && { row, closed }
}
