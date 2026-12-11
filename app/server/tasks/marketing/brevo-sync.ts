// Tarea Nitro, cada 30 minutos: la lista de promociones de Brevo sigue a los permisos guardados
// (models/MarketingConsent.ts). Sube SÓLO direcciones con permiso vigente, saca las que lo
// retiraron y aprende las bajas hechas desde el enlace de una campaña de Brevo. Inerte sin la clave
// (el archivo `brevo_api_key` que deja la CI, o BREVO_API_KEY; server/utils/brevo.ts).
//
// Corre en los dos workers: cada cambio es idempotente (agregar dos veces deja el contacto igual,
// sacar dos veces también) y `brevoState` sólo se escribe después de que Brevo contestó.
import { MarketingConsentModel } from '../../models/MarketingConsent'
import {
  brevoAddToList,
  brevoBlocklistedSince,
  brevoConfig,
  brevoEnsureAttributes,
  brevoRemoveFromList,
} from '../../utils/brevo'
import { connectDb } from '../../utils/db'
import { withdrawMarketingConsent } from '../../utils/marketingConsent'

const BATCH = 100

export default defineTask({
  meta: {
    name: 'marketing:brevo-sync',
    description: 'Keep the Brevo promotional list equal to the stored email permissions',
  },
  async run() {
    const cfg = await brevoConfig()
    if (!cfg) return { result: 'brevo-off' }
    await connectDb()

    // 1. Unsubscribed from a campaign's link: withdrawn here too (overlapping window, idempotent).
    const blocked = await brevoBlocklistedSince(cfg, new Date(Date.now() - 2 * 3_600_000))
    let learned = 0
    for (const email of blocked) {
      if (await withdrawMarketingConsent({ email }, 'brevo')) learned++
      await MarketingConsentModel.updateOne({ email }, { $set: { brevoState: 'out' } })
    }

    // 2. Withdrawn here, still on the list there: out first, it is the one that cannot wait.
    const leaving = await MarketingConsentModel.find(
      { status: { $ne: 'granted' }, brevoState: 'in' },
      { email: 1 }
    )
      .limit(BATCH)
      .lean()
    await brevoRemoveFromList(
      cfg,
      leaving.map(d => d.email)
    )
    if (leaving.length) {
      await MarketingConsentModel.updateMany(
        { _id: { $in: leaving.map(d => d._id) }, status: { $ne: 'granted' } },
        { $set: { brevoState: 'out', brevoSyncedAt: new Date() } }
      )
    }

    // 3. Granted here, not on the list yet.
    const joining = await MarketingConsentModel.find(
      { status: 'granted', brevoState: { $ne: 'in' } },
      { email: 1, lang: 1, source: 1, textVersion: 1 }
    )
      .limit(BATCH)
      .lean()
    let added = 0
    if (joining.length) await brevoEnsureAttributes(cfg)
    for (const d of joining) {
      try {
        await brevoAddToList(cfg, d.email, {
          IDIOMA: d.lang,
          ORIGEN: d.source,
          PERMISO: d.textVersion,
        })
        // Only if it is still granted: a withdrawal during the call must not be marked «in».
        const marked = await MarketingConsentModel.updateOne(
          { _id: d._id, status: 'granted' },
          { $set: { brevoState: 'in', brevoSyncedAt: new Date() } }
        )
        if (marked.modifiedCount !== 1) await brevoRemoveFromList(cfg, [d.email])
        else added++
      } catch (error) {
        console.warn('[brevo] add failed', error instanceof Error ? error.message : error)
      }
    }
    return { result: { learned, removed: leaving.length, added } }
  },
})
