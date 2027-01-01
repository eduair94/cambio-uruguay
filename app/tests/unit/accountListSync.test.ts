import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ACCOUNT_LISTS_STORAGE,
  flushAccountLists,
  startAccountListSync,
} from '../../services/accountListSync'
import { announceSavedList } from '../../utils/accountListEvent'
import {
  accountListKind,
  accountListSent,
  mergeAccountList,
  type AccountListEntry,
} from '../../utils/accountLists'

const SALES = 'cu_property_sale_favorites'
const MOTOS = 'cu_saved_v1:motos'
const [A, B, C] = ['infocasas-1', 'infocasas-2', 'infocasas-3']

/** The account of each person, with the rules of the server. */
const accounts = new Map<string, Record<string, AccountListEntry[]>>()
const revs = new Map<string, Record<string, number>>()
let online = true
/** The account writes the change and the browser never gets the answer. */
let cut = false
/** Holds the next read of the account, already answered. */
let held: Promise<void> | null = null
const live = (uid: string, list = 'ventas') =>
  (accounts.get(uid)?.[list] ?? []).filter(({ item }) => item !== undefined).map(({ key }) => key)
const server = (uid: string) =>
  vi.fn(async (url: string, opts?: Record<string, any>) => {
    if (!online) throw new Error('offline')
    const lists = accounts.get(uid) ?? {}
    const known = revs.get(uid) ?? {}
    if (!opts) {
      const answer = structuredClone({ lists, revs: known })
      await held
      return answer
    }
    const list = url.split('/').pop()!
    const sent = accountListSent(accountListKind(list)!, structuredClone(opts.body.entries))
    lists[list] = mergeAccountList(
      lists[list] ?? [],
      sent,
      accountListKind(list)!.limit,
      Date.now()
    )
    accounts.set(uid, lists)
    known[list] = (known[list] ?? 0) + 1
    revs.set(uid, known)
    if (cut) throw new Error('cut')
    const answer = structuredClone({ entries: lists[list], rev: known[list] })
    await held
    return answer
  }) as any

class FakeStorage {
  full = false
  getItem(key: string) {
    return Object.hasOwn(this, key) ? (this as any)[key] : null
  }
  setItem(key: string, value: string) {
    if (this.full) throw new Error('QuotaExceededError')
    ;(this as any)[key] = value
  }
  removeItem(key: string) {
    Reflect.deleteProperty(this, key)
  }
}
let storage: FakeStorage
/** Another device of the same person, or the same one with another account. */
const device = (next = new FakeStorage()) => {
  Object.defineProperty(next, 'full', { enumerable: false, writable: true, value: false })
  storage = next
  vi.stubGlobal('localStorage', next)
  return next
}
const sales = () => JSON.parse(storage.getItem(SALES) ?? '[]')
const save = (keys: string[]) => {
  storage.setItem(SALES, JSON.stringify(keys))
  announceSavedList(SALES)
}
const settle = () => vi.advanceTimersByTimeAsync(5000)

let running: ReturnType<typeof startAccountListSync>[] = []
async function signIn(uid = 'ana') {
  const fetch = server(uid)
  const sync = startAccountListSync(uid, fetch)
  running.push(sync)
  await sync.ready
  await settle()
  return { sync, fetch }
}

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse('2026-12-31T12:00:00Z') })
  const target = new EventTarget()
  vi.stubGlobal('window', target)
  vi.stubGlobal(
    'StorageEvent',
    class extends Event {
      key: string | null
      constructor(type: string, init: { key: string }) {
        super(type)
        this.key = init.key
      }
    }
  )
  accounts.clear()
  revs.clear()
  online = true
  cut = false
  held = null
  running = []
  device()
})
afterEach(() => {
  for (const sync of running) sync.stop()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('the saved adverts of an account', () => {
  it('reach the other device, and so does taking one out', async () => {
    const phone = storage
    storage.setItem(SALES, JSON.stringify([A, B]))
    const first = await signIn()
    first.sync.stop()

    const laptop = device()
    laptop.setItem(SALES, JSON.stringify([C]))
    const second = await signIn()
    expect(sales().sort()).toEqual([A, B, C])
    save(sales().filter((key: string) => key !== A))
    await settle()
    second.sync.stop()

    device(phone)
    await signIn()
    expect(sales().sort()).toEqual([B, C])
  })

  it('tell the page when the list changed', async () => {
    accounts.set('ana', { ventas: [{ key: A, at: 5, item: A }] })
    const seen = vi.fn()
    window.addEventListener('storage', event => seen((event as StorageEvent).key))
    await signIn()
    expect(seen).toHaveBeenCalledWith(SALES)
    expect(sales()).toEqual([A])
  })

  it('ask nothing again when nothing changed', async () => {
    storage.setItem(SALES, JSON.stringify([A]))
    const { fetch } = await signIn()
    const calls = fetch.mock.calls.length
    announceSavedList(SALES)
    announceSavedList('cu_hidden_v1:motos')
    await settle()
    expect(fetch).toHaveBeenCalledTimes(calls)
  })

  it('retry a failed write when connectivity returns without another sign-in', async () => {
    await signIn()
    online = false
    save([A])
    await settle()
    expect(live('ana')).toEqual([])
    online = true
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(live('ana')).toEqual([A])
    online = false
    save([])
    await settle()
    online = true
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(live('ana')).toEqual([])
  })

  it('finish the first read if the connection returned before the failure arrived', async () => {
    const rentals = accountListKind('alquileres')!
    const savedAt = new Date().toISOString()
    const searches = [{ label: 'Casas', params: { type: 'casa' }, savedAt }]
    const offers = Array.from({ length: 8 }, (_, i) => ({
      source: 'infocasas',
      url: `https://www.infocasas.com.uy/${i}/${'a'.repeat(1700)}`,
      price: 20000,
      priceUyu: 20000,
      currency: 'UYU',
    }))
    const list = (prefix: string) =>
      JSON.stringify({
        version: 1,
        favorites: Array.from({ length: 30 }, (_, i) => ({
          key: `${prefix}-${i}`,
          title: 'Apartamento',
          savedAt,
          offers,
        })),
        searches,
      })
    const raw = list('local')
    const remote = rentals.read(list('remote'))!
    expect(remote).toHaveLength(30)
    expect(rentals.read(raw)).toHaveLength(30)
    storage.setItem(rentals.storage, raw)
    accounts.set('ana', { ventas: [{ key: A, at: 5, item: A }], alquileres: remote })
    const fetch = server('ana')
    let fail!: (error: Error) => void
    fetch.mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)))
    const sync = startAccountListSync('ana', fetch)
    running.push(sync)
    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('online'))
    fail(new Error('disconnected'))
    await sync.ready
    await settle()
    expect(sales()).toEqual([A])
    expect(storage.getItem(rentals.storage) === raw).toBe(true)
    expect(live('ana', 'alquileres')).toHaveLength(30)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('send once if the connection returns while a write is failing', async () => {
    const { fetch } = await signIn()
    let fail!: (error: Error) => void
    fetch.mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)))
    save([A])
    await settle()
    window.dispatchEvent(new Event('online'))
    window.dispatchEvent(new Event('online'))
    fail(new Error('disconnected'))
    await settle()
    expect(live('ana')).toEqual([A])
    expect(fetch).toHaveBeenCalledTimes(3)
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('respect a newer removal on the other device after a lost answer', async () => {
    await signIn()
    cut = true
    save([A])
    await settle()
    expect(live('ana')).toEqual([A])
    cut = false
    await server('ana')('/api/me/lists/ventas', {
      body: { entries: [{ key: A, at: Date.now() }] },
    })
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(sales()).toEqual([])
    expect(live('ana')).toEqual([])
  })

  it('respect a newer save on the other device after a lost removal answer', async () => {
    await signIn()
    save([A])
    await settle()
    cut = true
    save([])
    await settle()
    expect(live('ana')).toEqual([])
    cut = false
    await server('ana')('/api/me/lists/ventas', {
      body: { entries: [{ key: A, at: Date.now(), item: A }] },
    })
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(sales()).toEqual([A])
    expect(live('ana')).toEqual([A])
  })

  it('leave a different account alone if another tab switched before reconnection', async () => {
    const { fetch } = await signIn()
    online = false
    save([A])
    await settle()
    online = true
    const other = await signIn('beto')
    save([B])
    await other.sync.flush()
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(live('ana')).toEqual([])
    expect(live('beto')).toEqual([B])
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(JSON.parse(storage.getItem(ACCOUNT_LISTS_STORAGE)!).uid).toBe('beto')
  })

  it('send later what was changed without connection', async () => {
    const { sync } = await signIn()
    online = false
    save([A])
    await settle()
    sync.stop()
    online = true
    await signIn()
    expect(accounts.get('ana')!.ventas).toMatchObject([{ key: A, item: A }])
  })

  it('stay whole in the account when this browser cannot read or keep its list', async () => {
    accounts.set('ana', { ventas: [{ key: A, at: 5, item: A }] })
    storage.setItem(SALES, JSON.stringify([]))
    storage.full = true
    const full = await signIn()
    full.sync.stop()
    storage.full = false
    await signIn()
    expect(sales()).toEqual([A])

    storage.setItem(SALES, '{broken')
    announceSavedList(SALES)
    await settle()
    expect(accounts.get('ana')!.ventas![0]).toMatchObject({ key: A, item: A })
  })

  it('come back when the account lost them, instead of emptying the browser', async () => {
    storage.setItem(SALES, JSON.stringify([A]))
    const { sync } = await signIn()
    sync.stop()
    accounts.clear()
    await signIn()
    expect(sales()).toEqual([A])
    expect(accounts.get('ana')!.ventas).toMatchObject([{ key: A }])
  })

  it('do not pass to the next person who signs in here', async () => {
    const mark = { key: 'm1', at: 10, title: 'Moto', price: '', picture: null, meta: '' }
    storage.setItem(MOTOS, JSON.stringify([mark]))
    const { sync } = await signIn('ana')
    sync.stop()
    // Saved after Ana left: of whoever signs in next.
    storage.setItem(SALES, JSON.stringify([B]))
    await signIn('beto')
    expect(storage.getItem(MOTOS)).toBeNull()
    expect(accounts.get('beto')!.motos).toBeUndefined()
    expect(accounts.get('beto')!.ventas).toMatchObject([{ key: B }])
    expect(accounts.get('ana')!.motos).toMatchObject([{ key: 'm1' }])
    expect(JSON.parse(storage.getItem(ACCOUNT_LISTS_STORAGE)!).uid).toBe('beto')
  })

  it('go to the account before signing out, and never to the next person', async () => {
    const ana = await signIn('ana')
    save([A])
    await flushAccountLists()
    ana.sync.stop()
    expect(live('ana')).toEqual([A])
    await signIn('beto')
    expect(sales()).toEqual([])

    online = false
    save([C])
    await flushAccountLists()
    for (const sync of running) sync.stop()
    online = true
    await signIn('ana')
    expect(live('ana')).toEqual([A])
    expect(sales()).toEqual([A])
  })

  it('go with the next change when the account did not answer at first', async () => {
    online = false
    await signIn()
    online = true
    save([A])
    await settle()
    expect(live('ana')).toEqual([A])

    online = false
    device()
    await signIn()
    online = true
    window.dispatchEvent(new Event('online'))
    await settle()
    expect(sales()).toEqual([A])
  })

  it('stay on the screen when an older answer arrives late', async () => {
    await signIn()
    save([A])
    await settle()
    let answer = () => {}
    held = new Promise(resolve => {
      answer = resolve
    })
    const tab = startAccountListSync('ana', server('ana'))
    running.push(tab)
    await vi.advanceTimersByTimeAsync(1)
    save([A, B])
    await settle()
    answer()
    await tab.ready
    await settle()
    expect(sales().sort()).toEqual([A, B])
    expect(live('ana').sort()).toEqual([A, B])
  })

  it('stay in the account when this version of the site cannot read one', async () => {
    accounts.set('ana', {
      ventas: [
        { key: A, at: 5, item: A },
        { key: 'nuevoportal-9', at: 5, item: 'nuevoportal-9' },
      ],
    })
    await signIn()
    save([A, B])
    await settle()
    expect(live('ana').sort()).toEqual([A, B, 'nuevoportal-9'])
  })

  it('do not come back after being taken out without an answer', async () => {
    // Offline, and the page is closed.
    const first = await signIn()
    save([A, B])
    await settle()
    online = false
    save([B])
    await settle()
    first.sync.stop()
    online = true
    const second = await signIn()
    expect(sales()).toEqual([B])
    expect(live('ana')).toEqual([B])

    // Closed before it was sent.
    save([])
    second.sync.stop()
    await signIn()
    expect(sales()).toEqual([])
    expect(live('ana')).toEqual([])
  })

  it('do not come back when taken out while the account is answering', async () => {
    // During the first read of a visit.
    const first = await signIn()
    save([A, B])
    await settle()
    first.sync.stop()
    let answer = () => {}
    const hold = () => {
      held = new Promise(resolve => {
        answer = resolve
      })
    }
    hold()
    running.push(startAccountListSync('ana', server('ana')))
    await vi.advanceTimersByTimeAsync(1)
    save([B])
    answer()
    held = null
    await settle()
    expect(sales()).toEqual([B])
    expect(live('ana')).toEqual([B])

    // While it is being saved.
    save([B, C])
    hold()
    await vi.advanceTimersByTimeAsync(900)
    save([B])
    answer()
    held = null
    await settle()
    expect(sales()).toEqual([B])
    expect(live('ana')).toEqual([B])
  })

  it('go to the account when signing out during the first read', async () => {
    let answer = () => {}
    held = new Promise(resolve => {
      answer = resolve
    })
    const sync = startAccountListSync('ana', server('ana'))
    running.push(sync)
    save([C])
    await vi.advanceTimersByTimeAsync(900)
    const flushed = flushAccountLists()
    answer()
    held = null
    await flushed
    sync.stop()
    expect(live('ana')).toEqual([C])
  })

  it('follow the last thing the reader did when an answer is cut', async () => {
    const minutes = () => vi.advanceTimersByTimeAsync(10 * 60_000)
    const again = async () => {
      for (const sync of running) sync.stop()
      await signIn()
    }
    await signIn()
    cut = true
    save([A])
    await settle()
    expect(live('ana')).toEqual([A])
    cut = false
    await minutes()
    save([])
    await settle()
    await again()
    expect(sales()).toEqual([])
    expect(live('ana')).toEqual([])

    save([A])
    await settle()
    cut = true
    save([])
    await settle()
    expect(live('ana')).toEqual([])
    cut = false
    await minutes()
    save([A])
    await settle()
    await again()
    expect(sales()).toEqual([A])
    expect(live('ana')).toEqual([A])
  })

  it('are sent once by a device with its clock ahead', async () => {
    const { fetch } = await signIn()
    const now = Date.now
    const account = vi.mocked(fetch).getMockImplementation()!
    vi.mocked(fetch).mockImplementation(async (url: string, opts: any) => {
      // The account does not take a date after its own.
      const real = vi.spyOn(Date, 'now').mockImplementation(() => now() - 3_600_000)
      try {
        return await account(url, opts)
      } finally {
        real.mockRestore()
      }
    })
    save([A])
    await settle()
    await settle()
    expect(vi.mocked(fetch).mock.calls.filter(([, opts]) => opts)).toHaveLength(1)
    save([])
    await settle()
    expect(live('ana')).toEqual([])
  })
})
