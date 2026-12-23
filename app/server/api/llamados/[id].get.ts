import { callDetail, type CallDetail } from '../../../utils/publicCalls'
import { cacheCalls, loadCall } from '../../utils/publicCalls'

/** Un llamado entero, con las frases que prueban cada dato, para el popup de la lista. */
export default defineEventHandler(async (event): Promise<CallDetail> => {
  const id = getRouterParam(event, 'id') ?? ''
  const doc = /^\d{1,9}$/.test(id) ? await loadCall(id) : null
  if (!doc) throw createError({ statusCode: 404, statusMessage: 'Llamado no encontrado' })
  cacheCalls(event)
  return callDetail(doc)
})
