import type { FilterQuery } from 'mongoose'
import {
  dataPageTile,
  type DataPageDoc,
  type DataPageResponse,
  type DataPageTileSource,
} from '../../utils/dataPage'
import type { PhotoTile } from '../../utils/photoTile'
import { DataPageFamilyModel, DataPageModel } from '../models/DataPage'

/** The jobs write every hour at most; a page five minutes old says the same. */
export const DATA_PAGES_CACHE = 'public, max-age=300, s-maxage=1800, stale-while-revalidate=86400'
/** A list of pages is read, not paged: past this, the directory answers better. */
const MAX_TILES = 48

/** The live pages of a family that share a key, the ones with more adverts first. */
export async function dataPageTiles(
  family: string,
  key: string,
  value: string,
  except = ''
): Promise<PhotoTile[]> {
  const filter: FilterQuery<DataPageDoc> = { family, live: true, [`keys.${key}`]: value }
  const rows = await DataPageModel.find(filter)
    .select({ _id: 0, path: 1, tile: 1 })
    .sort({ weight: -1, path: 1 })
    .limit(MAX_TILES + 1)
    .lean<DataPageTileSource[]>()
  return rows
    .filter(row => row.path !== except)
    .slice(0, MAX_TILES)
    .map(dataPageTile)
}

/** One page with its lists; null when there is no such page. */
export async function readDataPage(path: string): Promise<DataPageResponse | null> {
  const doc = await DataPageModel.findOne({ path })
    .select({ _id: 0, family: 1, keys: 1, live: 1, groups: 1, page: 1, changedOn: 1 })
    .lean<Pick<DataPageDoc, 'family' | 'keys' | 'live' | 'groups' | 'page' | 'changedOn'> | null>()
  if (!doc) return null
  if (!doc.live) return { keys: doc.keys, page: null, groups: [] }
  const [family, ...lists] = await Promise.all([
    DataPageFamilyModel.findOne({ family: doc.family })
      .select({ _id: 0, builtOn: 1 })
      .lean<{ builtOn: string } | null>(),
    ...doc.groups.map(group => dataPageTiles(doc.family, group.key, group.value, path)),
  ])
  return {
    keys: doc.keys,
    page: { ...doc.page, verifiedAt: family?.builtOn ?? doc.changedOn },
    groups: doc.groups
      .map((group, index) => ({ title: group.title, tiles: lists[index] ?? [] }))
      .filter(group => group.tiles.length),
  }
}
