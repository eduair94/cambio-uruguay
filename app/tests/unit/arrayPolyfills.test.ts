import { describe, expect, it } from 'vitest'
import { installArrayPolyfills } from '~/utils/arrayPolyfills'

describe('array polyfills for old Safari (CAMBIO-URUGUAY-BACKEND-3X)', () => {
  it('adds the methods a browser lacks and behaves like the native ones', () => {
    const proto: Record<string, unknown> = {}
    installArrayPolyfills(proto)
    const call = (name: string, list: unknown[], ...args: unknown[]) =>
      (proto[name] as (...a: unknown[]) => unknown).apply(list, args)
    const list = [3, 1, 2]
    expect(call('at', list, -1)).toBe(2)
    expect(call('at', list, 0)).toBe(3)
    expect(call('at', list, 5)).toBeUndefined()
    expect(call('toSorted', list, (a: number, b: number) => a - b)).toEqual([1, 2, 3])
    expect(list).toEqual([3, 1, 2])
    expect(call('toReversed', list)).toEqual([2, 1, 3])
    expect(call('findLast', list, (v: number) => v > 1)).toBe(2)
    expect(Object.keys(proto)).toEqual([])
  })

  it('never replaces a native method', () => {
    const own = () => 'native'
    const proto: Record<string, unknown> = { toSorted: own }
    installArrayPolyfills(proto)
    expect(proto.toSorted).toBe(own)
  })
})
