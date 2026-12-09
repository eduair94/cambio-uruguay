// Quién ve el número completo: la sesión con aporte vigente sin anuncios, o una cuenta del equipo.
// Sin sesión (o sin aporte) el teléfono sale censurado y la página ofrece el aporte.
import type { H3Event } from 'h3'
import { optionalUser } from './auth'
import { adFreeSummary, sessionIsComplimentary } from './adFreeStore'
import { connectDb } from './db'
import type { AdFreeTier } from '../../utils/adFree'

export interface LeadAccess {
  full: boolean
  signedIn: boolean
  complimentary: boolean
  active: boolean
  /** `empresa` raises the download limits (server/utils/leadExport.ts `exportLimits`). */
  tier: AdFreeTier
}

export async function leadAccess(event: H3Event): Promise<LeadAccess> {
  const user = await optionalUser(event)
  if (!user) {
    return { full: false, signedIn: false, complimentary: false, active: false, tier: 'none' }
  }
  const complimentary = sessionIsComplimentary(user)
  if (complimentary) {
    return { full: true, signedIn: true, complimentary, active: true, tier: 'empresa' }
  }
  await connectDb()
  const summary = await adFreeSummary(user.uid).catch(() => null)
  const active = summary?.active === true
  return {
    full: active,
    signedIn: true,
    complimentary: false,
    active,
    tier: summary?.tier ?? 'none',
  }
}
