// GET /api/me/bankos-alerts — the account's "new discount" alert channels and what it can enable.
import { readBankosAlertPrefs } from '../../../utils/bankosAlertPrefs'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  return readBankosAlertPrefs(event)
})
