// La baja de un número, igual la pida quien la pida (la ficha de un auto o una vivienda, la mesa de
// productos): se guarda su hash en la única lista de bajas (`carcontactoptouts`), que los jobs leen
// antes de guardar un contacto, y el número se borra ya mismo de las colecciones de las mesas.
// `carcontacts` no se toca acá: se rehace cada hora sin los números dados de baja, y la ruta de
// autos borra el aviso desde el que se pidió.
import { AdvertContactModel } from '../models/AdvertContact'
import { CarContactOptOutModel } from '../models/CarContactOptOut'
import { PropertyContactModel } from '../models/PropertyContact'
import { carContactHash } from './carContacts'

/** Los hashes dados de baja entre esos números: lo que ninguna página puede mostrar. */
export async function loadOptedOutPhones(phones: readonly string[]): Promise<Set<string>> {
  if (!phones.length) return new Set()
  const rows = await CarContactOptOutModel.find({ _id: { $in: phones.map(carContactHash) } })
    .select({ _id: 1 })
    .maxTimeMS(3_000)
    .lean()
  return new Set(rows.map(row => String(row._id)))
}

export async function optOutPhones(phones: readonly string[], key: string): Promise<void> {
  const values = [...new Set(phones)]
  if (!values.length) return
  const createdAt = new Date().toISOString()
  await CarContactOptOutModel.bulkWrite(
    values.map(value => ({
      updateOne: {
        filter: { _id: carContactHash(value) },
        update: { $setOnInsert: { createdAt, key } },
        upsert: true,
      },
    })),
    { ordered: false }
  )
  await Promise.all([
    PropertyContactModel.deleteMany({ phone: { $in: values } }),
    AdvertContactModel.deleteMany({ phones: { $in: values } }),
  ])
}
