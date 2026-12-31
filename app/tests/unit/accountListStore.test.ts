import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AccountListDoc } from '../../server/models/AccountList'

const { docs, model } = vi.hoisted(() => {
  const docs: AccountListDoc[] = []
  const answer = (value: unknown) => {
    const query = {
      limit: () => query,
      lean: () => query,
      exec: async () => structuredClone(value),
    }
    return query
  }
  const model = {
    find: ({ uid }: { uid: string }) => answer(docs.filter(doc => doc.uid === uid)),
    findOne: ({ uid, list }: AccountListDoc) =>
      answer(docs.find(doc => doc.uid === uid && doc.list === list) ?? null),
    countDocuments: async ({ uid }: { uid: string }) => docs.filter(doc => doc.uid === uid).length,
    create: async (doc: AccountListDoc) => docs.push(structuredClone(doc)),
    updateOne: async (
      { uid, list, rev }: AccountListDoc,
      { $set }: { $set: Pick<AccountListDoc, 'entries'> }
    ) => {
      const doc = docs.find(one => one.uid === uid && one.list === list && one.rev === rev)
      if (doc) Object.assign(doc, structuredClone($set), { rev: rev + 1 })
      return { matchedCount: doc ? 1 : 0 }
    },
  }
  return { docs, model }
})
vi.mock('../../server/models/AccountList', () => ({ AccountListModel: model }))
vi.mock('../../server/utils/db', () => ({ connectDb: async () => {} }))

const { readAccountLists, saveAccountList } = await import('../../server/utils/accountListStore')

beforeEach(() => {
  docs.length = 0
  vi.stubGlobal('createError', (error: object) => Object.assign(new Error('http'), error))
})

describe('the lists of an account', () => {
  it('keep the adverts with the page of each one', async () => {
    const at = Date.now() - 1000
    const key = 'infocasas-1'
    expect(await saveAccountList('ana', 'ventas', [{ key, at, item: key }])).toEqual({
      entries: [{ key, at, item: key }],
      rev: 1,
    })
    const car = { key: 'mlu-9', at, title: 'Auto', price: '', picture: null, meta: '' }
    await saveAccountList('ana', 'autos', [{ key: 'mlu-9', at, item: car }])
    const { lists, revs } = await readAccountLists('ana')
    expect(lists.ventas![0]!.link).toBe(
      'https://cambio-uruguay.com/venta-viviendas-uruguay/infocasas-1'
    )
    expect(lists.autos![0]!.link).toMatch(/^https:\/\/cambio-uruguay\.com\/autos-usados-uruguay\//)
    expect(revs).toEqual({ ventas: 1, autos: 1 })
    expect(await readAccountLists('beto')).toEqual({ lists: {}, revs: {} })
  })

  it('count each change, and refuse a list that does not exist', async () => {
    const key = 'infocasas-1'
    await saveAccountList('ana', 'ventas', [{ key, at: 10, item: key }])
    const { entries, rev } = await saveAccountList('ana', 'ventas', [{ key, at: Date.now() }])
    expect(rev).toBe(2)
    expect(entries.filter(({ item }) => item !== undefined)).toEqual([])
    await expect(saveAccountList('ana', '../otra', [])).rejects.toMatchObject({ statusCode: 404 })
  })
})
