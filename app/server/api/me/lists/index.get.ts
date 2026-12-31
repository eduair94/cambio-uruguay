import { requireUser } from '../../../utils/auth'
import { readAccountLists } from '../../../utils/accountListStore'

/** The adverts the reader saved in any device: `{ lists: { autos: [...] }, revs: { autos: 3 } }`. */
export default defineEventHandler(async event => {
  const { uid } = await requireUser(event)
  return readAccountLists(uid)
})
