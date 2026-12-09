// Who may keep a lead desk's saved search (`lead-search`, utils/leadAlerts.ts): the same people who
// see the full numbers, an account on the Completo plan or above, or a site owner's. Asked when the
// search is saved (and how many it may have) and again before each email, so a period that ended
// stops the emails without anyone deleting anything.
import type { AdFreeTier } from '../../utils/adFree'
import { adFreeSummary, sessionIsComplimentary } from './adFreeStore'
import { connectDb } from './db'

export async function leadAlertTier(
  uid: string,
  identity: { email: string | null; emailVerified: boolean }
): Promise<AdFreeTier> {
  if (sessionIsComplimentary({ ...identity, anonymous: false })) return 'empresa'
  await connectDb()
  const summary = await adFreeSummary(uid)
  return summary.tier
}
