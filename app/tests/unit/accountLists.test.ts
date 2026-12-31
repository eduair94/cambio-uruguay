import { describe, expect, it } from 'vitest'
import {
  accountListAck,
  accountListKind,
  accountListOfStorage,
  accountListSent,
  localEntries,
  mergeAccountList,
  reconcile,
  type AccountListAck,
  type AccountListEntry,
} from '../../utils/accountLists'

const NOW = Date.parse('2026-12-31T12:00:00Z')
const mark = (key: string, at: number) => ({
  key,
  at,
  title: key,
  price: 'US$ 1',
  picture: null,
  meta: '',
})
const saved = (key: string, at: number): Required<AccountListEntry> => ({
  key,
  at,
  item: mark(key, at),
})
const keysOf = (entries: readonly AccountListEntry[]) =>
  entries.filter(entry => entry.item !== undefined).map(entry => entry.key)

/** A device: what it shows, what the account confirmed, and one exchange with the account. */
function device() {
  let items: Required<AccountListEntry>[] = []
  let ack: AccountListAck | undefined
  return {
    keys: () => items.map(item => item.key),
    save: (key: string, at: number) => (items = [saved(key, at), ...items]),
    remove: (key: string) => (items = items.filter(item => item.key !== key)),
    sync(account: { entries: AccountListEntry[] }, now: number, limit = 60) {
      const local = localEntries(items, ack ?? {}, Boolean(ack), now)
      const { live, push } = reconcile(local, account.entries, ack ?? {}, limit)
      account.entries = mergeAccountList(account.entries, push, limit, now)
      items = live as Required<AccountListEntry>[]
      ack = accountListAck(account.entries)
    },
  }
}

describe('a list in two devices', () => {
  it('joins both the first time and then follows what each one does', () => {
    const account = { entries: [] as AccountListEntry[] }
    const [phone, laptop] = [device(), device()]
    phone.save('a', NOW - 5000)
    laptop.save('b', NOW - 4000)
    phone.sync(account, NOW)
    laptop.sync(account, NOW)
    phone.sync(account, NOW)
    expect(phone.keys()).toEqual(['b', 'a'])
    expect(laptop.keys()).toEqual(['b', 'a'])

    phone.remove('a')
    phone.sync(account, NOW + 1000)
    laptop.sync(account, NOW + 2000)
    expect(laptop.keys()).toEqual(['b'])

    laptop.save('a', NOW + 3000)
    laptop.sync(account, NOW + 3000)
    phone.sync(account, NOW + 4000)
    expect(phone.keys()).toEqual(['a', 'b'])
  })

  it('takes «undo» back to the account, although the advert keeps its old date', () => {
    const account = { entries: [] as AccountListEntry[] }
    const phone = device()
    phone.save('a', NOW - 5000)
    phone.sync(account, NOW)
    phone.remove('a')
    phone.sync(account, NOW + 1000)
    phone.save('a', NOW - 5000)
    phone.sync(account, NOW + 2000)
    expect(phone.keys()).toEqual(['a'])
    expect(keysOf(account.entries)).toEqual(['a'])
  })

  it('takes one out from a device with its clock behind', () => {
    const account = { entries: [] as AccountListEntry[] }
    const [phone, late] = [device(), device()]
    phone.save('a', NOW)
    phone.sync(account, NOW)
    late.sync(account, NOW)
    late.remove('a')
    const { entries } = account
    const local = localEntries([], accountListAck(entries), true, NOW - 600_000)
    account.entries = mergeAccountList(entries, local, 60, NOW + 5)
    phone.sync(account, NOW + 10)
    expect(phone.keys()).toEqual([])
  })

  it('does not send again what the limit of the account left out', () => {
    const account = { entries: [] as AccountListEntry[] }
    const [phone, laptop] = [device(), device()]
    phone.save('old', NOW - 9000)
    phone.sync(account, NOW, 2)
    laptop.save('b', NOW - 2000)
    laptop.save('c', NOW - 1000)
    laptop.sync(account, NOW, 2)
    phone.sync(account, NOW, 2)
    expect(phone.keys()).toEqual(['c', 'b'])
    expect(keysOf(account.entries)).toEqual(['c', 'b'])
  })
})

describe('what the account keeps', () => {
  it('trusts no clock ahead of its own and forgets old removals', () => {
    const [entry] = mergeAccountList([], [saved('a', NOW + 9e9)], 60, NOW)
    expect(entry!.at).toBe(NOW)
    const old = { key: 'b', at: NOW - 200 * 24 * 3600 * 1000 }
    expect(mergeAccountList([old], [], 60, NOW)).toEqual([])
  })

  it('stores only what each list knows how to draw', () => {
    const marks = accountListKind('motos')!
    const sent = accountListSent(marks, [
      { key: 'a', at: 1, item: { ...mark('a', 5), href: 'javascript:alert(1)', extra: 'x' } },
      { key: 'other', at: 1, item: mark('a', 5) },
      { key: 'gone', at: 7 },
      { key: 'bad', at: 'x', item: mark('bad', 5) },
      null,
    ])
    expect(sent).toEqual([
      { key: 'a', at: 1, item: { ...mark('a', 5), href: null } },
      { key: 'gone', at: 7 },
    ])
    expect(accountListSent(accountListKind('ventas')!, [{ key: 'x', at: 1, item: 'x' }])).toEqual(
      []
    )
  })
})

describe('where each list lives', () => {
  it('names the list of each place, and no other', () => {
    expect(accountListOfStorage('cu_rentals_saved_v1')).toBe('alquileres')
    expect(accountListOfStorage('cu_property_sale_favorites')).toBe('ventas')
    expect(accountListOfStorage('cu_equipar_lista')).toBe('mi-lista-hogar')
    expect(accountListOfStorage('cu_saved_v1:autos')).toBe('autos')
    for (const other of ['cu_hidden_v1:autos', 'cu_saved_v1:ventas', 'cu_saved_v1:../x', 'token'])
      expect(accountListOfStorage(other)).toBeNull()
    expect(accountListKind('__proto__')).toBeNull()
  })

  it('tells an empty list from one it cannot read', () => {
    for (const list of ['alquileres', 'ventas', 'mi-lista-hogar', 'autos']) {
      const { read, write } = accountListKind(list)!
      expect(read(null)).toEqual([])
      expect(read(write([], null))).toEqual([])
      for (const broken of ['{roto', '{"version":9}', '[{"other":"shape"}]'])
        expect(read(broken), `${list} ${broken}`).toBeNull()
    }
  })
})
