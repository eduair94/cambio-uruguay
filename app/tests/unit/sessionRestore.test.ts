import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useAuthStore } from '../../stores/auth'

// While a saved session loads, the header offered «Iniciar sesión» to a reader already signed in
// (reported 2026-12-29). plugins/firebase.client.ts says when that wait starts and ends.
const h = vi.hoisted(() => ({
  hasSession: null as unknown as Promise<boolean>,
  load: null as unknown as () => Promise<unknown>,
}))
vi.mock('~/services/firebaseLazy', () => ({
  hasStoredFirebaseSession: () => h.hasSession,
  isAuthHandoffUrl: () => false,
  loadFirebaseAuth: () => h.load(),
  loadedFirebaseAuth: () => null,
  setFirebaseStarter: vi.fn(),
}))

async function boot(apiKey = 'key') {
  vi.stubGlobal('defineNuxtPlugin', (plugin: unknown) => plugin)
  vi.stubGlobal('useRuntimeConfig', () => ({ public: { firebase: { apiKey } } }))
  vi.stubGlobal('window', { location: { href: 'https://cambio-uruguay.com/' } })
  vi.resetModules()
  const plugin = (await import('../../plugins/firebase.client')).default as unknown as {
    setup: (app: unknown) => void
  }
  // The plugin gets its own copy of the store module after resetModules, on the same pinia.
  plugin.setup({})
  await vi.advanceTimersByTimeAsync(0)
  return useAuthStore()
}

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  h.load = () => new Promise(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('restoring a saved session', () => {
  it('is pending while Firebase loads, for a limited time', async () => {
    h.hasSession = Promise.resolve(true)
    const store = await boot()
    expect(store.sessionPending).toBe(true)
    await vi.advanceTimersByTimeAsync(15_000)
    expect(store.sessionPending).toBe(false)
  })

  it('never blocks a visitor without a saved session', async () => {
    h.hasSession = Promise.resolve(false)
    const store = await boot()
    expect(store.sessionPending).toBe(false)
    expect(store.ready).toBe(true)
  })

  it('ends when the SDK does not load', async () => {
    h.hasSession = Promise.resolve(true)
    h.load = () => Promise.reject(new Error('chunk'))
    const store = await boot()
    expect(store.sessionPending).toBe(false)
    expect(store.ready).toBe(true)
  })

  it('never starts where Firebase is not configured', async () => {
    h.hasSession = Promise.resolve(true)
    const store = await boot('')
    expect(store.sessionPending).toBe(false)
  })
})

describe('what the reader sees meanwhile', () => {
  const read = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')

  it('the header button spins and does not open the dialog', () => {
    const menu = read('components/AccountMenu.vue')
    expect(menu).toContain(':loading="sessionPending"')
    expect(menu).toContain('if (!sessionPending.value) store.openDialog()')
    // The server does not know: the first client render must match its HTML.
    expect(menu).toContain('mounted.value && store.sessionPending')
  })

  it('the dialog shows the wait instead of the form', () => {
    expect(read('components/AuthDialog.vue')).toContain('v-else-if="store.sessionPending"')
  })
})
