import { describe, expect, it, vi } from 'vitest'
import { createStaleWhileRefresh } from '../../server/utils/staleWhileRefresh'

const MIN = 60_000

function setup() {
  let clock = 0
  const errors: unknown[] = []
  const get = createStaleWhileRefresh<string>({
    freshMs: 5 * MIN,
    staleMs: 60 * MIN,
    now: () => clock,
    onRefreshError: error => errors.push(error),
  })
  return {
    get,
    errors,
    advance: (ms: number) => {
      clock += ms
    },
  }
}

/** A build the test resolves by hand, so "while it is running" can be asserted. */
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const flush = () => new Promise<void>(resolve => setTimeout(resolve, 0))

describe('createStaleWhileRefresh', () => {
  it('builds once and answers from memory while the value is fresh', async () => {
    const { get, advance } = setup()
    const build = vi.fn(async () => 'a')
    expect(await get('s1', build)).toBe('a')
    advance(4 * MIN)
    expect(await get('s1', build)).toBe('a')
    expect(build).toHaveBeenCalledTimes(1)
  })

  it('shares one build between everyone who arrives while it runs', async () => {
    const { get } = setup()
    const slow = deferred<string>()
    const build = vi.fn(() => slow.promise)
    const first = get('s1', build)
    const second = get('s1', build)
    slow.resolve('a')
    expect(await first).toBe('a')
    expect(await second).toBe('a')
    expect(build).toHaveBeenCalledTimes(1)
  })

  it('answers with the old value at once and rebuilds once in the background when it is stale', async () => {
    const { get, advance } = setup()
    await get('s1', async () => 'old')
    advance(10 * MIN)
    const slow = deferred<string>()
    const rebuild = vi.fn(() => slow.promise)
    // Nobody waits for the rebuild, and three visitors start only one.
    expect(await get('s1', rebuild)).toBe('old')
    expect(await get('s1', rebuild)).toBe('old')
    expect(await get('s1', rebuild)).toBe('old')
    expect(rebuild).toHaveBeenCalledTimes(1)
    slow.resolve('new')
    await flush()
    expect(await get('s1', rebuild)).toBe('new')
    expect(rebuild).toHaveBeenCalledTimes(1)
  })

  it('treats a new signature as stale: the old value stands in while the new one is built', async () => {
    const { get } = setup()
    await get('s1', async () => 'first harvest')
    const slow = deferred<string>()
    const rebuild = vi.fn(() => slow.promise)
    expect(await get('s2', rebuild)).toBe('first harvest')
    slow.resolve('second harvest')
    await flush()
    expect(await get('s2', rebuild)).toBe('second harvest')
    expect(rebuild).toHaveBeenCalledTimes(1)
  })

  it('keeps the old value when a background rebuild fails, reports it and retries on the next request', async () => {
    const { get, advance, errors } = setup()
    await get('s1', async () => 'old')
    advance(10 * MIN)
    const failure = new Error('database busy')
    expect(await get('s1', () => Promise.reject(failure))).toBe('old')
    await flush()
    expect(errors).toEqual([failure])
    const retry = vi.fn(async () => 'new')
    expect(await get('s1', retry)).toBe('old')
    await flush()
    expect(retry).toHaveBeenCalledTimes(1)
    expect(await get('s1', retry)).toBe('new')
  })

  it('makes the caller wait once the old value is too old to stand in', async () => {
    const { get, advance } = setup()
    await get('s1', async () => 'old')
    advance(61 * MIN)
    const slow = deferred<string>()
    let answered = false
    const pending = get('s1', () => slow.promise).then(value => {
      answered = true
      return value
    })
    await flush()
    expect(answered).toBe(false)
    slow.resolve('new')
    expect(await pending).toBe('new')
  })

  it('hands the failure to the caller when there is nothing to fall back on', async () => {
    const { get, errors } = setup()
    await expect(get('s1', () => Promise.reject(new Error('down')))).rejects.toThrow('down')
    // Not a background failure: the caller already got it.
    expect(errors).toEqual([])
    // And a failed build does not block the next attempt.
    expect(await get('s1', async () => 'a')).toBe('a')
  })
})
