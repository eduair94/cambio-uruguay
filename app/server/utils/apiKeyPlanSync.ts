// The Empresa tier of the ad-free donation (utils/adFree.ts) includes the API's `business` plan.
// The plan lives in the backend's `api_keys` (classes/apikeys/), the donations in this app's DB,
// so this app moves the plan through the admin route and remembers which keys it moved
// (`apikeyplangrants`): only those go back to `free` when the tier ends. A key the site owner set
// to `business` by hand, or with custom limits, is never touched.
//
// Runs when a payment changes (adFreeStore.applyProviderPayment), when the account creates or
// lists its keys or opens the competitor monitor, and once a day for every account with a grant
// (server/tasks/adfree/empresa.ts). Every step is idempotent: the two workers can run it at once.
import type { ApiKeyRecord } from '../../utils/apiKeys'
import type { AdFreeTier } from '../../utils/adFree'
import { ApiKeyPlanGrantModel } from '../models/ApiKeyPlanGrant'
import { apiAdminFetch } from './apiAdmin'
import { adFreeSummary } from './adFreeStore'
import { connectDb } from './db'

type KeyLike = Pick<ApiKeyRecord, 'id' | 'plan' | 'status'>

export interface PlanSyncActions {
  /** Active `free` keys to move to `business` (and remember). */
  upgrade: string[]
  /** Remembered keys still on `business` to move back to `free`. */
  downgrade: string[]
  /** Remembered keys to forget (moved back, revoked, gone or changed by the site owner). */
  forget: string[]
}

/** Pure: what to do with an account's keys for its tier. */
export function planSyncActions(
  tier: AdFreeTier,
  keys: KeyLike[],
  granted: string[]
): PlanSyncActions {
  const grantedSet = new Set(granted)
  const byId = new Map(keys.map(k => [k.id, k]))
  if (tier === 'empresa') {
    return {
      upgrade: keys.filter(k => k.status === 'active' && k.plan === 'free').map(k => k.id),
      downgrade: [],
      // A remembered key the site owner moved elsewhere (internal, free) is no longer ours.
      forget: granted.filter(id => {
        const key = byId.get(id)
        return !key || key.status !== 'active' || key.plan !== 'business'
      }),
    }
  }
  const downgrade = granted.filter(id => {
    const key = byId.get(id)
    return key?.status === 'active' && key.plan === 'business'
  })
  return { upgrade: [], downgrade, forget: [...grantedSet] }
}

/** Bring the account's keys in line with its tier. Never throws: the caller's request goes on. */
export async function syncApiKeyPlans(uid: string, tier?: AdFreeTier): Promise<void> {
  try {
    await connectDb()
    const [summaryTier, { keys }, grants] = await Promise.all([
      tier ? Promise.resolve(tier) : adFreeSummary(uid).then(s => s.tier),
      apiAdminFetch<{ keys: ApiKeyRecord[] }>('/admin/api-keys', { query: { ownerUid: uid } }),
      ApiKeyPlanGrantModel.find({ uid }, { _id: 1 }).lean(),
    ])
    const actions = planSyncActions(
      summaryTier,
      keys,
      grants.map(g => g._id)
    )
    for (const id of actions.upgrade) {
      // Remember first: a key moved but not remembered would keep `business` forever.
      await ApiKeyPlanGrantModel.updateOne(
        { _id: id },
        { $setOnInsert: { uid, grantedAt: new Date() } },
        { upsert: true }
      )
      await apiAdminFetch(`/admin/api-keys/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: { plan: 'business' },
      })
    }
    for (const id of actions.downgrade) {
      await apiAdminFetch(`/admin/api-keys/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: { plan: 'free' },
      })
    }
    if (actions.forget.length) {
      await ApiKeyPlanGrantModel.deleteMany({ uid, _id: { $in: actions.forget } })
    }
  } catch (error) {
    console.warn(
      '[api-key-plans] sync failed',
      error instanceof Error ? error.message : String(error)
    )
  }
}

/** Every account with a remembered key: the daily pass that ends an expired tier. */
export async function syncAllGrantedApiKeyPlans(): Promise<number> {
  await connectDb()
  const uids: string[] = await ApiKeyPlanGrantModel.distinct('uid')
  for (const uid of uids) await syncApiKeyPlans(uid)
  return uids.length
}
