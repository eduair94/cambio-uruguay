import { beforeEach, describe, expect, it, vi } from 'vitest'

const apiAdminFetch = vi.fn()
const adFreeSummary = vi.fn()
const grants = new Map<string, { uid: string }>()
vi.mock('../../server/utils/apiAdmin', () => ({ apiAdminFetch }))
vi.mock('../../server/utils/adFreeStore', () => ({ adFreeSummary }))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn().mockResolvedValue(null) }))
vi.mock('../../server/models/ApiKeyPlanGrant', () => ({
  ApiKeyPlanGrantModel: {
    find: (filter: { uid: string }) => ({
      lean: async () =>
        [...grants].filter(([, g]) => g.uid === filter.uid).map(([id]) => ({ _id: id })),
    }),
    updateOne: vi.fn(async (filter: { _id: string }, update: any) => {
      if (!grants.has(filter._id)) grants.set(filter._id, { uid: update.$setOnInsert.uid })
    }),
    deleteMany: vi.fn(async (filter: { _id: { $in: string[] } }) => {
      for (const id of filter._id.$in) grants.delete(id)
    }),
    distinct: vi.fn(async () => [...new Set([...grants.values()].map(g => g.uid))]),
  },
}))

const { planSyncActions, syncApiKeyPlans, syncAllGrantedApiKeyPlans } =
  await import('../../server/utils/apiKeyPlanSync')

const key = (id: string, plan: string, status = 'active') => ({ id, plan, status }) as any

describe('planSyncActions', () => {
  it('moves active free keys up for empresa, never a revoked or hand-set one', () => {
    const out = planSyncActions(
      'empresa',
      [key('a', 'free'), key('b', 'business'), key('c', 'free', 'revoked'), key('d', 'internal')],
      []
    )
    expect(out).toEqual({ upgrade: ['a'], downgrade: [], forget: [] })
  })

  it('forgets a remembered key the site owner moved elsewhere', () => {
    const out = planSyncActions('empresa', [key('a', 'internal'), key('b', 'business')], ['a', 'b'])
    expect(out.forget).toEqual(['a'])
  })

  it('moves back only remembered keys when the tier ends', () => {
    const out = planSyncActions(
      'aporte',
      [key('a', 'business'), key('b', 'business'), key('c', 'free')],
      ['a', 'c', 'gone']
    )
    expect(out).toEqual({ upgrade: [], downgrade: ['a'], forget: ['a', 'c', 'gone'] })
  })

  it('never moves back a key that was revoked', () => {
    expect(planSyncActions('none', [key('a', 'business', 'revoked')], ['a']).downgrade).toEqual([])
  })
})

describe('syncApiKeyPlans', () => {
  beforeEach(() => {
    grants.clear()
    apiAdminFetch.mockReset()
    adFreeSummary.mockReset()
  })

  it('upgrades and remembers, then moves back when the tier ends', async () => {
    let plan = 'free'
    apiAdminFetch.mockImplementation(async (path: string, opts?: any) => {
      if (opts?.method === 'PATCH') {
        plan = opts.body.plan
        return {}
      }
      return { keys: [key('k1', plan)] }
    })
    adFreeSummary.mockResolvedValue({ tier: 'empresa' })
    await syncApiKeyPlans('u1')
    expect(plan).toBe('business')
    expect(grants.get('k1')).toEqual({ uid: 'u1' })
    expect(apiAdminFetch).toHaveBeenCalledWith('/admin/api-keys/k1', {
      method: 'PATCH',
      body: { plan: 'business' },
    })

    adFreeSummary.mockResolvedValue({ tier: 'aporte' })
    expect(await syncAllGrantedApiKeyPlans()).toBe(1)
    expect(plan).toBe('free')
    expect(grants.size).toBe(0)
  })

  it('never throws when the key service is down', async () => {
    apiAdminFetch.mockRejectedValue(new Error('502'))
    adFreeSummary.mockResolvedValue({ tier: 'empresa' })
    await expect(syncApiKeyPlans('u1')).resolves.toBeUndefined()
  })

  it('uses the tier it is given without reading the donations', async () => {
    apiAdminFetch.mockResolvedValue({ keys: [] })
    await syncApiKeyPlans('u1', 'none')
    expect(adFreeSummary).not.toHaveBeenCalled()
  })
})
