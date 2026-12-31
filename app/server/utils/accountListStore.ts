import { AccountListModel } from '../models/AccountList'
import {
  accountListKind,
  accountListSent,
  MAX_ACCOUNT_LISTS,
  mergeAccountList,
  type AccountListEntry,
} from '../../utils/accountLists'
import { SITE_URL } from '../../utils/authorEntity'
import { carPath } from '../../utils/cars'
import { computerAvisoPath } from '../../utils/computadoras'
import { landPath } from '../../utils/land'
import { motoAvisoPath } from '../../utils/motos'
import { connectDb } from './db'
import { isDuplicateKeyError } from './upsertRace'

/** The page of a saved advert that does not carry its own link. */
const PAGES: Readonly<Record<string, (key: string) => string>> = {
  alquileres: key => `/alquileres/${encodeURIComponent(key)}`,
  ventas: key => `/venta-viviendas-uruguay/${key}`,
  autos: carPath,
  'autos-0km': carPath,
  computadoras: computerAvisoPath,
  motos: motoAvisoPath,
  terrenos: landPath,
}
function linkOf(list: string, { key, item }: AccountListEntry): string | null {
  const own = (item as { href?: unknown; url?: unknown }) ?? {}
  const direct = own.href ?? own.url
  if (typeof direct === 'string') return direct
  const rubro = /^negocios-(.+)$/.exec(list)?.[1]
  const path = rubro
    ? `/negocios-uruguay/${rubro}/local/${encodeURIComponent(key)}`
    : PAGES[list]?.(key)
  return path ? SITE_URL + path : null
}

export interface AccountListRow extends AccountListEntry {
  link?: string | null
}

/** Every list of the account, with the page of each advert and the number of its last change. */
export async function readAccountLists(
  uid: string
): Promise<{ lists: Record<string, AccountListRow[]>; revs: Record<string, number> }> {
  await connectDb()
  const docs = await AccountListModel.find({ uid }, { _id: 0, list: 1, entries: 1, rev: 1 })
    .limit(MAX_ACCOUNT_LISTS)
    .lean()
    .exec()
  return {
    lists: Object.fromEntries(
      docs.map(({ list, entries }) => [
        list,
        entries.map(entry =>
          entry.item === undefined ? entry : { ...entry, link: linkOf(list, entry) }
        ),
      ])
    ),
    revs: Object.fromEntries(docs.map(({ list, rev }) => [list, rev])),
  }
}

const TRIES = 4

/** Adds the changes of a device to a list and gives back the whole list. */
export async function saveAccountList(
  uid: string,
  list: string,
  sent: unknown
): Promise<{ entries: AccountListEntry[]; rev: number }> {
  const kind = accountListKind(list)
  if (!kind) throw createError({ statusCode: 404, statusMessage: 'Unknown list' })
  const changes = accountListSent(kind, sent)
  await connectDb()
  for (let i = 0; i < TRIES; i++) {
    const doc = await AccountListModel.findOne({ uid, list }).lean().exec()
    const entries = mergeAccountList(doc?.entries ?? [], changes, kind.limit, Date.now())
    if (!doc) {
      if ((await AccountListModel.countDocuments({ uid })) >= MAX_ACCOUNT_LISTS)
        throw createError({ statusCode: 409, statusMessage: 'Too many lists' })
      try {
        await AccountListModel.create({ uid, list, entries, rev: 1 })
        return { entries, rev: 1 }
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error
        continue
      }
    }
    const { matchedCount } = await AccountListModel.updateOne(
      { uid, list, rev: doc.rev },
      { $set: { entries }, $inc: { rev: 1 } }
    )
    if (matchedCount) return { entries, rev: doc.rev + 1 }
  }
  throw createError({ statusCode: 409, statusMessage: 'The list is changing, try again' })
}
