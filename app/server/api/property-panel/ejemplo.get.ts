// What the panel looks like, for whoever has not followed anything yet: real adverts of one zone, with
// no agency named.
import { priceStateOf, type PanelHome } from '../../../utils/propertyPanel'
import { PanelRowModel, type StoredPanelRow } from '../../models/PropertyPanelData'
import { connectDb } from '../../utils/db'
import { panelMeta } from '../../utils/propertyPanel'
import { homesOfRows } from '../../utils/propertyPanelReply'

const PICKED = [
  ['above', 3],
  ['price', 3],
  ['below', 2],
] as const

export default defineEventHandler(
  async (event): Promise<{ homes: PanelHome[]; usdUyu: number | null }> => {
    await connectDb()
    const [meta, rows] = await Promise.all([
      panelMeta(),
      PanelRowModel.find({
        zone: 'rent|montevideo|pocitos',
        propertyType: 'apartamento',
        bedrooms: { $in: [1, 2] },
        'estimate.n': { $gte: 15 },
        // Past half as much again there is a story behind the price: a bad example.
        'estimate.gapPct': { $gt: -40, $lt: 50 },
        'time.fromWeeks': { $type: 'number' },
        $expr: { $eq: ['$id', '$home'] },
      })
        .select({ _id: 0 })
        .sort({ id: 1 })
        .limit(300)
        .maxTimeMS(5_000)
        .lean<StoredPanelRow[]>()
        .exec(),
    ])
    const homes = await homesOfRows(rows)
    const shown = PICKED.flatMap(([state, most]) =>
      homes
        .filter(home => home.photo && priceStateOf(home.estimate!.gapPct) === state)
        .slice(0, most)
        // The address of an advert may carry the name of its agency.
        .map(home => ({ ...home, url: '' }))
    ).sort((a, b) => b.estimate!.gapPct - a.estimate!.gapPct)
    setResponseHeader(
      event,
      'cache-control',
      shown.length ? 'public, max-age=600, s-maxage=3600' : 'no-store'
    )
    return { homes: shown, usdUyu: meta?.usdUyu ?? null }
  }
)
