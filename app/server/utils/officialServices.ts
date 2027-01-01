// El registro de services oficiales y su última revisión semanal (`officialservicechecks`). Si la base no contesta vale
// la anterior de este proceso, y sin ninguna el registro como se cargó: son talleres que la marca nombraba ese día.
import type { OfficialCheck, OfficialRegistry } from '../../utils/officialServices'
import registry from '../data/servicesOficiales.json'
import { OfficialServiceCheckModel } from '../models/OfficialServiceCheck'
import { connectDb } from './db'

export const OFFICIAL_REGISTRY = registry as OfficialRegistry

const MEMO_MS = 5 * 60_000
let known: { checks: OfficialCheck[]; at: number } = { checks: [], at: 0 }

export async function readOfficialChecks(): Promise<OfficialCheck[]> {
  if (Date.now() - known.at < MEMO_MS) return known.checks
  let checks = known.checks
  try {
    await connectDb()
    const doc = await OfficialServiceCheckModel.findOne({ key: 'uy' })
      .select({ _id: 0, points: 1 })
      .maxTimeMS(3_000)
      .lean()
    checks = doc?.points ?? []
  } catch (error) {
    console.warn('[services-oficiales] no se pudo leer la revisión semanal', error)
  }
  known = { checks, at: Date.now() }
  return checks
}
