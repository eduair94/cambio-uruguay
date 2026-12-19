// GET /api/me/bankos-alerts — the account's discount alert channels, its departments (empty = all
// of Uruguay) and what it can enable.
import { readBankosAlertPrefs } from '../../../utils/bankosAlertPrefs'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  return readBankosAlertPrefs(event)
})
