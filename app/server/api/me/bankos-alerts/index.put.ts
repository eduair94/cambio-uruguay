// PUT /api/me/bankos-alerts — body { email?: boolean, push?: boolean, alertDepartments?: string[] }.
// Answers with what was stored (alertDepartments: empty = all of Uruguay).
import { writeBankosAlertPrefs } from '../../../utils/bankosAlertPrefs'

export default defineEventHandler(async event => {
  setResponseHeader(event, 'cache-control', 'private, no-store')
  return writeBankosAlertPrefs(event)
})
