// Rentabilidad por zona de /venta-viviendas-uruguay: alquiler y enero estimados contra lo que se
// pide por comprar, y la réplica del informe de InfoCasas. Un documento que escribe el job de
// oportunidades (classes/propertyyield/); se devuelve la proyección de utils/propertyRentability.ts.
// Lo pide el navegador (components/property-sales/YieldZones.vue): no cambia el HTML del directorio.
import mongoose from 'mongoose'
import { connectDb } from '../../utils/db'
import { publicYieldSnapshot } from '../../../utils/propertyRentability'

export default defineEventHandler(async event => {
  setResponseHeaders(event, {
    'cache-control': 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400',
    'x-robots-tag': 'noindex',
  })
  try {
    await connectDb()
    const doc = await mongoose.connection.db
      ?.collection('propertyyieldsnapshots')
      .findOne({ key: 'uy' }, { projection: { _id: 0 }, maxTimeMS: 5000 })
    return publicYieldSnapshot(doc)
  } catch {
    // La sección dibuja su "todavía no hay datos"; un 500 sólo la rompería.
    return null
  }
})
