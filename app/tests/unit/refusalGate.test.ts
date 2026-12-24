import { describe, expect, it } from 'vitest'
import { createRefusalGate } from '../../server/utils/refusalGate'

const MINUTE = 60_000

describe('createRefusalGate', () => {
  it('never reports a burst, however dense', () => {
    const gate = createRefusalGate()
    const results = Array.from({ length: 500 }, (_, i) => gate(1_000 * MINUTE + i * 100))
    expect(results).not.toContain(true)
  })

  it('reports once when refusals keep coming, then stays quiet for an hour', () => {
    const gate = createRefusalGate()
    const reported = Array.from({ length: 80 }, (_, i) => (gate(i * MINUTE) ? i : -1)).filter(
      minute => minute >= 0
    )
    expect(reported).toEqual([4, 64])
  })

  it('forgets refusals spread over the day', () => {
    const gate = createRefusalGate()
    for (let hour = 0; hour < 24; hour += 1) expect(gate(hour * 60 * MINUTE)).toBe(false)
  })
})
