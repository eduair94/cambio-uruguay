import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { isDuplicateKeyError, retryUpsertRace } from '../../server/utils/upsertRace'

/** A collection with a unique `uid`, whose upsert finds and inserts in two steps like mongod's. */
function uniqueCollection() {
  const docs = new Map<string, Record<string, unknown>>()
  let inserts = 0
  return {
    docs,
    get inserts() {
      return inserts
    },
    async upsert(uid: string, set: Record<string, unknown>) {
      const found = docs.get(uid)
      await new Promise(resolve => setTimeout(resolve, 5)) // both requests read before either writes
      if (found || docs.has(uid)) {
        if (!found) {
          // The other request inserted between our find and our insert.
          throw Object.assign(new Error('E11000 duplicate key error'), {
            name: 'MongoServerError',
            code: 11000,
          })
        }
        Object.assign(found, set)
        return found
      }
      inserts += 1
      const doc = { uid, ...set }
      docs.set(uid, doc)
      return doc
    },
  }
}

describe('per-account upserts survive two concurrent first saves', () => {
  it('without the retry, the second request fails with E11000 (CAMBIO-URUGUAY-BACKEND-25)', async () => {
    const collection = uniqueCollection()
    const results = await Promise.allSettled([
      collection.upsert('u1', { favorites: ['a'] }),
      collection.upsert('u1', { favorites: ['a', 'b'] }),
    ])
    expect(results.map(result => result.status)).toEqual(['fulfilled', 'rejected'])
  })

  it('with the retry, both succeed, one document exists and the last write is kept', async () => {
    const collection = uniqueCollection()
    const results = await Promise.all([
      retryUpsertRace(() => collection.upsert('u1', { favorites: ['a'] })),
      retryUpsertRace(() => collection.upsert('u1', { favorites: ['a', 'b'] })),
    ])
    expect(results).toHaveLength(2)
    expect(collection.inserts).toBe(1)
    expect(collection.docs.get('u1')).toEqual({ uid: 'u1', favorites: ['a', 'b'] })
  })

  it('retries only a duplicate key, and only once', async () => {
    let calls = 0
    const timeout = Object.assign(new Error('operation exceeded time limit'), { code: 50 })
    await expect(
      retryUpsertRace(async () => {
        calls += 1
        throw timeout
      })
    ).rejects.toBe(timeout)
    expect(calls).toBe(1)

    calls = 0
    const duplicate = Object.assign(new Error('E11000'), { code: 11000 })
    await expect(
      retryUpsertRace(async () => {
        calls += 1
        throw duplicate
      })
    ).rejects.toBe(duplicate)
    expect(calls).toBe(2)

    expect(isDuplicateKeyError({ code: 11001 })).toBe(true)
    expect(isDuplicateKeyError(null)).toBe(false)
  })

  it('every per-account PUT that upserts by uid goes through the retry', () => {
    for (const route of ['bankos-cards', 'bankos-favorites', 'cart', 'monitor', 'watchlist']) {
      const source = readFileSync(
        resolve(__dirname, `../../server/api/me/${route}/index.put.ts`),
        'utf8'
      )
      expect(source, route).toMatch(/retryUpsertRace\(\(\) =>\s+\w+Model\.findOneAndUpdate\(/)
    }
  })
})
