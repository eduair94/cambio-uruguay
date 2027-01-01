// Twice an hour: the emails of the «Botón de arrepentimiento» that did not go out the first time
// (server/utils/withdrawalDelivery.ts). Almost always one indexed query and nothing to do.
import { connectDb } from '../../utils/db'
import { retryWithdrawals } from '../../utils/withdrawalDelivery'

export default defineTask({
  meta: {
    name: 'withdrawal:notices',
    description: 'Retry the receipts and owner notices of the withdrawal requests',
  },
  async run() {
    await connectDb()
    return { result: { tried: await retryWithdrawals() } }
  },
})
