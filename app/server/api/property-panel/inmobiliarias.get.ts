// Agencies by name, on any portal; with `node`, where one of them publishes.
import {
  isPanelNode,
  type PanelAgencyFound,
  type PanelOperation,
} from '../../../utils/propertyPanel'
import {
  PanelAgencyModel,
  PanelRowModel,
  type StoredPanelAgency,
} from '../../models/PropertyPanelData'
import { connectDb } from '../../utils/db'
import { agenciesByNode } from '../../utils/propertyPanel'

const MOST = 10
const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

// A thousand names that change once a day.
let names: { at: number; list: (StoredPanelAgency & { folded: string[] })[] } | null = null
async function allAgencies() {
  if (names && Date.now() - names.at < 600_000) return names.list
  const found = await PanelAgencyModel.find({})
    .select({ _id: 0 })
    .maxTimeMS(5_000)
    .lean<StoredPanelAgency[]>()
    .exec()
  const list = found.map(agency => ({
    ...agency,
    folded: [...new Set([agency.name, ...agency.names.map(({ name }) => name)].map(fold))],
  }))
  // An empty answer is a collection being rewritten, not a country without agencies.
  if (list.length) names = { at: Date.now(), list }
  return list
}

const found = (agency: StoredPanelAgency): PanelAgencyFound => ({
  node: agency.names[0]!.node,
  name: agency.name,
  portals: [...new Set(agency.names.map(({ source }) => source))],
  adverts: agency.adverts,
  place: agency.place
    ? [...new Set([agency.place.neighborhood, agency.place.department])].filter(Boolean).join(', ')
    : '',
})

export default defineEventHandler(async (event): Promise<PanelAgencyFound[]> => {
  const { q, node } = getQuery(event)
  await connectDb()
  setResponseHeader(event, 'cache-control', 'public, max-age=300')
  if (isPanelNode(node)) {
    const agency = (await agenciesByNode([node])).get(node)
    if (!agency) return []
    const places = await PanelRowModel.aggregate<{
      _id: { operation: PanelOperation; department: string; neighborhood: string }
      homes: number
    }>([
      { $match: { agencyId: agency.id, lead: true } },
      {
        $group: {
          _id: {
            operation: '$operation',
            department: '$department',
            neighborhood: '$neighborhood',
          },
          homes: { $sum: 1 },
        },
      },
      { $sort: { homes: -1, _id: 1 } },
      { $limit: 1_000 },
    ]).option({ maxTimeMS: 5_000 })
    return [{ ...found(agency), places: places.map(({ _id, homes }) => ({ ..._id, homes })) }]
  }
  const wanted = fold(typeof q === 'string' ? q.slice(0, 80) : '')
  if (wanted.length < 2) return []
  // «remax» is written «RE/MAX».
  const joined = (text: string) => text.replaceAll(' ', '')
  const starts = (agency: { folded: string[] }) =>
    agency.folded.some(name => joined(name).startsWith(joined(wanted)))
  return (await allAgencies())
    .filter(
      agency => starts(agency) || agency.folded.some(name => ` ${name}`.includes(` ${wanted}`))
    )
    .sort((a, b) => Number(starts(b)) - Number(starts(a)) || b.adverts - a.adverts)
    .slice(0, MOST)
    .map(found)
})
