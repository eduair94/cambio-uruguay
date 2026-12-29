// La memoria de una lectura cara: nadie espera la relectura, y una base caída no borra lo que había.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { keptFresh } from '../../server/utils/keptFresh'

const settle = () => new Promise(resolve => setTimeout(resolve, 0))
function setup() {
  let at = 0
  const pending: { resolve: (value: string) => void; reject: (error: Error) => void }[] = []
  const read = vi.fn(
    () => new Promise<string>((resolve, reject) => pending.push({ resolve, reject }))
  )
  const get = keptFresh(read, { freshMs: 10, keepMs: 100 }, () => at)
  return { read, get, pending, go: (to: number) => (at = to) }
}
afterEach(() => vi.restoreAllMocks())

describe('keptFresh', () => {
  it('los primeros esperan una sola lectura; después, nadie espera', async () => {
    const { read, get, pending, go } = setup()
    const first = Promise.all([get(), get()])
    pending[0]!.resolve('a')
    expect(await first).toEqual(['a', 'a'])
    go(50)
    // La relectura sigue abierta y ya hay respuesta.
    expect(await get()).toBe('a')
    expect(await get()).toBe('a')
    expect(read).toHaveBeenCalledTimes(2)
    pending[1]!.resolve('b')
    await settle()
    expect(await get()).toBe('b')
    expect(read).toHaveBeenCalledTimes(2)
  })
  it('la base caída conserva lo último un tiempo, y después se ve', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { get, pending, go } = setup()
    const first = get()
    pending[0]!.resolve('a')
    await first
    go(50)
    expect(await Promise.all([get(), get(), get()])).toEqual(['a', 'a', 'a'])
    pending[1]!.reject(new Error('mongo'))
    await settle()
    expect(warn).toHaveBeenCalledTimes(1)
    go(150)
    const late = get()
    pending[2]!.reject(new Error('mongo'))
    await expect(late).rejects.toThrow('mongo')
  })
  it('una primera lectura que falla no queda guardada', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { get, pending } = setup()
    const first = get()
    pending[0]!.reject(new Error('mongo'))
    await expect(first).rejects.toThrow('mongo')
    const second = get()
    pending[1]!.resolve('a')
    expect(await second).toBe('a')
  })
})
