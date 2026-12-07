import { afterEach, describe, expect, it, vi } from 'vitest'
import { PERIOD_STORAGE_KEY, readSavedPeriod, writeSavedPeriod } from '~/utils/periodStorage'

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
  }
}

describe('periodStorage (/historico)', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('guarda y lee el período elegido', () => {
    const storage = memoryStorage()
    vi.stubGlobal('window', { localStorage: storage })
    writeSavedPeriod(12)
    expect(storage.getItem(PERIOD_STORAGE_KEY)).toBe('12')
    expect(readSavedPeriod()).toBe('12')
  })

  it('no tira cuando el getter de localStorage tira SecurityError (datos del sitio bloqueados)', () => {
    const blocked = {}
    Object.defineProperty(blocked, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError')
      },
    })
    vi.stubGlobal('window', blocked)
    expect(() => readSavedPeriod()).not.toThrow()
    expect(readSavedPeriod()).toBeNull()
    expect(() => writeSavedPeriod(6)).not.toThrow()
  })

  it('en el servidor no hay período guardado', () => {
    expect(readSavedPeriod()).toBeNull()
    expect(() => writeSavedPeriod(3)).not.toThrow()
  })
})
