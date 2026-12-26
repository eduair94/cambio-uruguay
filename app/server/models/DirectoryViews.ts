import mongoose, { Schema, type Model } from 'mongoose'

/**
 * Las visitas de cada elemento de un directorio por día (`directoryviewdays`), la huella de dos días que
 * evita contar dos veces a la misma persona (`directoryviewseen`) y los rankings que arma
 * `sync_directory_views.ts` (`directoryviewsnapshots`), que también crea los índices.
 * docs/app/MAS_VISTOS.md.
 */
const loose = (name: string, collection: string): Model<any> =>
  (mongoose.models[name] as Model<any>) ||
  mongoose.model<any>(
    name,
    new Schema({}, { strict: false, autoCreate: false, autoIndex: false, versionKey: false }),
    collection
  )

export const DirectoryViewDayModel = loose('DirectoryViewDay', 'directoryviewdays')
export const DirectoryViewSnapshotModel = loose('DirectoryViewSnapshot', 'directoryviewsnapshots')
export const DirectoryViewSeenModel = loose('DirectoryViewSeen', 'directoryviewseen')
