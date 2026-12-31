import { ACCOUNT_LIST_EVENT } from '~/utils/accountListEvent'
import {
  accountListAck,
  accountListKind,
  accountListOfStorage,
  localEntries,
  reconcile,
  type AccountListAck,
  type AccountListEntry,
} from '~/utils/accountLists'

// The saved adverts of a signed-in reader, the same in every device (docs/app/LISTAS_EN_LA_CUENTA.md).
// The pages keep reading and writing `localStorage`: this takes the changes to the account and brings
// back those of the other devices. Loaded only after signing in.

type AuthFetch = <T>(url: string, opts?: Record<string, unknown>) => Promise<T>

/** What the account confirmed, and whose it is. */
export const ACCOUNT_LISTS_STORAGE = 'cu_account_lists_v1'
const WAIT_MS = 800

interface Memory {
  uid: string
  lists: Record<string, AccountListAck>
}

function readMemory(uid: string): { memory: Memory; other: Memory | null } {
  try {
    const saved = JSON.parse(localStorage.getItem(ACCOUNT_LISTS_STORAGE) || 'null') as Memory | null
    if (saved?.uid && saved.lists && typeof saved.lists === 'object')
      return saved.uid === uid
        ? { memory: saved, other: null }
        : { memory: { uid, lists: {} }, other: saved }
  } catch {
    /* Unreadable: as if this browser had never shared its lists. */
  }
  return { memory: { uid, lists: {} }, other: null }
}

export function startAccountListSync(uid: string, authFetch: AuthFetch) {
  let stopped = false
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  /** One request at a time for each list. */
  const busy = new Set<string>()

  function remember(list: string, ack: AccountListAck) {
    const { memory } = readMemory(uid)
    memory.lists[list] = ack
    localStorage.setItem(ACCOUNT_LISTS_STORAGE, JSON.stringify(memory))
  }

  /** Writes the list and tells the page. False: this browser could not keep it. */
  function store(storage: string, value: string | null): boolean {
    try {
      if (localStorage.getItem(storage) === value) return true
      if (value === null) localStorage.removeItem(storage)
      else localStorage.setItem(storage, value)
    } catch {
      return false
    }
    window.dispatchEvent(new StorageEvent('storage', { key: storage, storageArea: localStorage }))
    return true
  }

  /** Joins what the account answered with what is in the browser now. */
  function join(list: string, remote: AccountListEntry[], sent: readonly AccountListEntry[] = []) {
    const kind = accountListKind(list)
    if (!kind || stopped) return
    const raw = localStorage.getItem(kind.storage)
    const items = kind.read(raw)
    if (!items) return
    const before = readMemory(uid).memory.lists[list]
    const answered = accountListAck(remote)
    const ack = { ...before }
    for (const [key, at] of Object.entries(accountListAck(sent))) ack[key] = answered[key] ?? at
    const local = localEntries(items, ack, Boolean(before), Date.now())
    const { live, push } = reconcile(local, remote, ack, kind.limit)
    const same =
      live.length === items.length && live.every(({ key }) => items.some(item => item.key === key))
    // Without the list in the browser, remembering it would read as the reader taking everything out.
    if (!same && !store(kind.storage, kind.write(live, raw))) return
    remember(list, answered)
    if (push.length) schedule(list)
  }

  async function send(list: string) {
    const kind = accountListKind(list)
    if (!kind || stopped) return
    if (busy.has(list)) return schedule(list)
    const items = kind.read(localStorage.getItem(kind.storage))
    if (!items) return
    const ack = readMemory(uid).memory.lists[list]
    const changed = localEntries(items, ack ?? {}, Boolean(ack), Date.now()).filter(
      ({ key, at, item }) => ack?.[key] !== (item === undefined ? -at : at)
    )
    if (!changed.length) return
    busy.add(list)
    try {
      const answer = await authFetch<{ entries: AccountListEntry[] }>(`/api/me/lists/${list}`, {
        method: 'PUT',
        body: { entries: changed },
      })
      join(list, answer.entries, changed)
    } catch {
      /* Offline: the next change, or the next visit, sends it. */
    } finally {
      busy.delete(list)
    }
  }

  function schedule(list: string) {
    if (stopped) return
    clearTimeout(timers.get(list))
    timers.set(
      list,
      setTimeout(() => void send(list), WAIT_MS)
    )
  }

  const onChange = (event: Event) => {
    const list = accountListOfStorage(String((event as CustomEvent).detail))
    if (list) schedule(list)
  }

  /** Somebody else was signed in here: what they shared is in their account, not for this one. */
  function leaveTheirs(other: Memory) {
    for (const [list, ack] of Object.entries(other.lists)) {
      const kind = accountListKind(list)
      if (!kind) continue
      const raw = localStorage.getItem(kind.storage)
      const items = kind.read(raw)
      const mine = items?.filter(({ key }) => !((ack[key] ?? 0) > 0))
      if (mine && mine.length !== items!.length) store(kind.storage, kind.write(mine, raw))
    }
    localStorage.setItem(ACCOUNT_LISTS_STORAGE, JSON.stringify({ uid, lists: {} }))
  }

  async function start() {
    try {
      const { lists } = await authFetch<{ lists: Record<string, AccountListEntry[]> }>(
        '/api/me/lists'
      )
      if (stopped) return
      const { other } = readMemory(uid)
      if (other) leaveTheirs(other)
      const here = Object.keys(localStorage)
        .map(accountListOfStorage)
        .filter((list): list is string => list !== null)
      // The account answers with every list it ever had, also an empty one. One that is missing there is
      // sent again: to read it as «everything was taken out» would empty this browser.
      const { memory } = readMemory(uid)
      memory.lists = Object.fromEntries(
        Object.entries(memory.lists).filter(([list]) => lists[list])
      )
      localStorage.setItem(ACCOUNT_LISTS_STORAGE, JSON.stringify(memory))
      window.addEventListener(ACCOUNT_LIST_EVENT, onChange)
      for (const list of new Set([...Object.keys(lists), ...here])) join(list, lists[list] ?? [])
    } catch {
      /* Offline or without storage: the lists stay in this browser, as before signing in. */
    }
  }

  return {
    ready: start(),
    stop() {
      stopped = true
      for (const timer of timers.values()) clearTimeout(timer)
      window.removeEventListener(ACCOUNT_LIST_EVENT, onChange)
    },
  }
}
