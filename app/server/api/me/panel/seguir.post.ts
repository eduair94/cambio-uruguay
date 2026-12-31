// Follows an advert (its link or its id), an agency or part of it, or a home not published yet.
import { panelAdvertIds, type PanelAdvertLink } from '../../../../utils/propertyPanel'
import { PanelRowModel, type StoredPanelRow } from '../../../models/PropertyPanelData'
import { connectDb } from '../../../utils/db'
import { agenciesByNode } from '../../../utils/propertyPanel'
import { followRequestOf } from '../../../utils/propertyPanelFollowBody'
import { addFollow, panelSession } from '../../../utils/propertyPanelFollows'

const refuse = (statusCode: number, statusMessage: string) =>
  createError({ statusCode, statusMessage })

/** The advert of a link. A page of ours may gather several: the first one stands for the home. */
function findAdvert(advert: PanelAdvertLink | { id: string }): Promise<StoredPanelRow | null> {
  const where =
    'id' in advert
      ? { id: advert.id }
      : 'page' in advert
        ? { page: advert.page, operation: advert.operation }
        : { id: { $in: panelAdvertIds(advert.listingId) } }
  return PanelRowModel.findOne(where)
    .sort({ lead: -1, id: 1 })
    .select({ _id: 0, id: 1, title: 1 })
    .maxTimeMS(5_000)
    .lean<StoredPanelRow>()
    .exec()
}

export default defineEventHandler(async event => {
  const session = await panelSession(event)
  const request = followRequestOf(await readBody(event).catch(() => null))
  if (!request) {
    throw refuse(
      400,
      'No reconocemos ese enlace. Pegá el de un aviso de InfoCasas, Mercado Libre, El País, Casasweb o Facebook.'
    )
  }
  await connectDb()
  const addedAt = new Date()
  if (request.kind === 'property') {
    const row = await findAdvert(request.advert)
    if (!row) {
      throw refuse(
        404,
        'Todavía no tenemos ese aviso. Leemos casas y apartamentos una vez por día: probá mañana. Las ventas las leemos sólo de InfoCasas y Casasweb.'
      )
    }
    const title = String(row.title ?? '').slice(0, 200)
    await addFollow(session, 'properties', { id: row.id }, { id: row.id, title, addedAt })
    return { ok: true, id: row.id }
  }
  if (request.kind === 'agency') {
    const agency = (await agenciesByNode([request.node])).get(request.node)
    if (!agency) throw refuse(404, 'No encontramos esa inmobiliaria.')
    // Whatever name was picked, the first one is kept: the same agency is never followed twice.
    const same = { node: agency.names[0]!.node, ...request.scope }
    await addFollow(session, 'agencies', same, { ...same, name: agency.name, addedAt })
    return { ok: true, node: same.node }
  }
  const { key, params } = request
  await addFollow(session, 'drafts', { key }, { key, params, addedAt })
  return { ok: true, key }
})
