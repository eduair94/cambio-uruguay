import { requireUser } from '../../../utils/auth'
import { readAccountLists } from '../../../utils/accountListStore'

/** The adverts the reader saved in any device: `{ lists: { alquileres: [...], autos: [...] } }`. */
export default defineEventHandler(async event => {
  const { uid } = await requireUser(event)
  return { lists: await readAccountLists(uid) }
})
