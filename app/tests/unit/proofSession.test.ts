import { afterEach, describe, expect, it, vi } from 'vitest'
import { createChallenge, powKey } from '../../server/utils/proofOfWork'
import {
  createProofSession,
  isBotCheckError,
  requestErrorReasons,
  type PowSolution,
} from '../../utils/proofOfWork'

// The client half every form guarded by the proof of work shares (GuestRateAlert, /opinion-detallada).

const key = powKey('k')!
const challenge = () => Promise.resolve(createChallenge(key, Date.now(), 300))

afterEach(() => vi.restoreAllMocks())

/** The minimum age has passed for every proof: the session never sleeps in these tests. */
function oldClock() {
  let calls = 0
  const base = Date.now()
  vi.spyOn(Date, 'now').mockImplementation(() => base + calls++ * 10_000)
}

describe('createProofSession', () => {
  it('sends with a solved proof', async () => {
    oldClock()
    const fetchChallenge = vi.fn(challenge)
    const session = createProofSession(fetchChallenge)
    const post = vi.fn(async (pow: PowSolution) => pow.number)
    const number = await session.send(post)
    expect(post).toHaveBeenCalledOnce()
    expect(typeof number).toBe('number')
    expect(fetchChallenge).toHaveBeenCalledOnce()
  })

  it('asks for a new proof once when the server refuses it', async () => {
    oldClock()
    const fetchChallenge = vi.fn(challenge)
    const session = createProofSession(fetchChallenge)
    const post = vi
      .fn()
      .mockRejectedValueOnce({ statusCode: 403, data: { statusMessage: 'bot-check:reused' } })
      .mockResolvedValueOnce('ok')
    await expect(session.send(post)).resolves.toBe('ok')
    expect(fetchChallenge).toHaveBeenCalledTimes(2)
    expect(post).toHaveBeenCalledTimes(2)
  })

  it('does not retry any other failure', async () => {
    oldClock()
    const session = createProofSession(vi.fn(challenge))
    const post = vi.fn().mockRejectedValue({ statusCode: 500 })
    await expect(session.send(post)).rejects.toEqual({ statusCode: 500 })
    expect(post).toHaveBeenCalledOnce()
  })

  it('prepare starts one proof, reset forgets it', async () => {
    oldClock()
    const fetchChallenge = vi.fn(challenge)
    const session = createProofSession(fetchChallenge)
    session.prepare()
    session.prepare()
    expect(fetchChallenge).toHaveBeenCalledOnce()
    session.reset()
    await session.send(async () => 'ok')
    expect(fetchChallenge).toHaveBeenCalledTimes(2)
  })
})

describe('reading a failed request', () => {
  it('finds the reason in the status text or in the JSON body (HTTP/2 has no status text)', () => {
    expect(isBotCheckError({ statusMessage: 'bot-check:expired' })).toBe(true)
    expect(isBotCheckError({ statusMessage: '', data: { statusMessage: 'bot-check:wrong' } })).toBe(
      true
    )
    expect(isBotCheckError({ statusMessage: 'Forbidden' })).toBe(false)
    expect(isBotCheckError(null)).toBe(false)
    expect(requestErrorReasons({ data: { message: 'shot:size:1' } })).toEqual(['shot:size:1'])
  })
})
