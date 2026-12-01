// PUT /api/me/bankos-alerts — body { email?: boolean, push?: boolean }. Answers with what was stored.
import { writeBankosAlertPrefs } from '../../../utils/bankosAlertPrefs'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  return writeBankosAlertPrefs(event)
})
