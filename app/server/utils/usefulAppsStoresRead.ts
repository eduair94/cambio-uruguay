// The weekly reading of the Google Play and App Store listings (job `currency-useful-apps`), compact
// and dated. Two routes serve it: the whole directory and the page of one app.
import { UsefulAppsSnapshotModel } from '../models/UsefulAppsSnapshot'
import {
  usefulAppsCompactStores,
  usefulAppsIsoDay,
  type UsefulAppsStoresPayload,
} from '../../utils/usefulAppsStores'
import { connectDb } from './db'

/** `null` without a reading or without a database: the page renders without icons and ratings. */
export async function readUsefulAppsStores(): Promise<UsefulAppsStoresPayload | null> {
  try {
    await connectDb()
    const doc = await UsefulAppsSnapshotModel.findOne({ key: 'uy' })
      .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0, developerChanges: 0, counts: 0 })
      .lean()
    // El día de hoy en Uruguay, no el del reloj UTC del servidor.
    const now = new Date()
    return usefulAppsCompactStores(doc, usefulAppsIsoDay(now) ?? now.toISOString().slice(0, 10))
  } catch {
    return null
  }
}
