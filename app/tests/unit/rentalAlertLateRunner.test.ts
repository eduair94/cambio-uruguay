import { beforeEach, describe, expect, it, vi } from 'vitest'
import { withoutSentLate } from '../../server/utils/rentalAlertRunner'
import type { RentalAlertCandidate } from '../../utils/rentalAlerts'

const h = vi.hoisted(() => ({ aggregate: vi.fn() }))
vi.mock('../../server/utils/db', () => ({ connectDb: vi.fn() }))
vi.mock('../../server/utils/rentalAlertDelivery', () => ({ deliverRentalAlertChannel: vi.fn() }))
vi.mock('../../server/models/RentalAlertOutbox', () => ({
  RentalAlertOutboxModel: { aggregate: h.aggregate },
}))

const item = (id: string, late?: true) => ({ id, ...(late && { late }) }) as RentalAlertCandidate

describe('an advert already sent is not sent again when a fact of it is learned late', () => {
  beforeEach(() => vi.clearAllMocks())

  it('drops the late one that an earlier digest of the alert had, and keeps the rest', async () => {
    h.aggregate.mockReturnValue({ option: async () => [{ _id: 'home:ml:1' }] })
    const kept = await withoutSentLate('alert1', [
      item('home:ml:1~mark~ficha.values.noFrost', true),
      item('home:ml:2~mark~ficha.values.noFrost', true),
      // A price drop of a sent advert is news.
      item('home:ml:1~drop~UYU~1~2'),
    ])
    expect(kept.map(row => row.id)).toEqual([
      'home:ml:2~mark~ficha.values.noFrost',
      'home:ml:1~drop~UYU~1~2',
    ])
    const [first] = h.aggregate.mock.calls[0]![0]
    expect(first).toMatchObject({ $match: { alertId: 'alert1', state: { $ne: 'cancelled' } } })
  })
  it('asks nothing when no advert is late', async () => {
    expect(await withoutSentLate('alert1', [item('home:ml:1')])).toHaveLength(1)
    expect(h.aggregate).not.toHaveBeenCalled()
  })
})
