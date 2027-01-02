import { ACCOUNT_LIST_EVENT } from '~/utils/accountListEvent'
import {
  accountListAck,
  accountListKind,
  accountListOfStorage,
  localEntries,
  reconcile,
  type AccountListAck,
  type AccountListEntry,
  type AccountListKind,
} from '~/utils/accountLists'

// The saved adverts of a signed-in reader, the same in every device (docs/app/LISTAS_EN_LA_CUENTA.md).
// The pages keep reading and writing `localStorage`: this takes the changes to the account and brings
// back those of the other devices. Loaded only after signing in.

type AuthFetch = <T>(url: string, opts?: Record<string, unknown>) => Promise<T>

/** What the account confirmed, and whose it is. */
export const ACCOUNT_LISTS_STORAGE = 'cu_account_lists_v1'
const WAIT_MS = 800
/** How long signing out waits for the last changes. */
const FLUSH_MS = 3000

interface Memory {
  uid: string
  /** The last answer of the account for each list. */
  lists: Record<string, { ack: AccountListAck; rev: number }>
  /** Adverts this person saved here that the account has not confirmed yet. */
  unsent: Record<string, string[]>
  /** What was sent and has no answer yet: the account can have it, although this browser never knew. */
  sending?: Record<string, AccountListAck>
}

function readMemory(): Memory | null {
  try {
    const saved = JSON.parse(localStorage.getItem(ACCOUNT_LISTS_STORAGE) || 'null') as Memory | null
    return saved?.uid && saved.lists && saved.unsent ? saved : null
  } catch {
    /* Unreadable: as if this browser had never shared its lists. */
    return null
  }
}

/** What the account can have of each advert: the newest of what it confirmed and what was sent. */
function possible(ack: AccountListAck, sending: AccountListAck = {}): AccountListAck {
  const newest = { ...ack }
  for (const [key, at] of Object.entries(sending))
    if (Math.abs(at) > Math.abs(newest[key] ?? 0)) newest[key] = at
  return newest
}

let running: { flush: () => Promise<void> } | null = null
/** Sends what is waiting. Signing out calls it while there is still a session. */
export const flushAccountLists = () => running?.flush() ?? Promise.resolve()

export function startAccountListSync(uid: string, authFetch: AuthFetch) {
  let stopped = false
  let loaded = false
  let loading: Promise<void> | null = null
  const timers = new Map<string, ReturnType<typeof setTimeout>>()
  /** One request at a time for each list. */
  const turns = new Map<string, Promise<void>>()
  const failedWrites = new Set<string>()
  let connection = 0

  // Another tab can switch accounts while a request or a reconnect is pending.
  const memoryOf = (): Memory | null => {
    const saved = readMemory()
    if (saved && saved.uid !== uid) return null
    return saved ?? { uid, lists: {}, unsent: {} }
  }
  const keep = (memory: Memory) =>
    localStorage.setItem(ACCOUNT_LISTS_STORAGE, JSON.stringify(memory))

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

  /** What the browser has now, and what of it the account does not know. Null: it cannot be read. */
  function local(kind: AccountListKind, ack: AccountListAck, synced: boolean) {
    const raw = localStorage.getItem(kind.storage)
    const items = kind.read(raw)
    if (!items) return null
    // An advert that is stored and this version cannot read was not taken out.
    const here = (key: string) => raw !== null && raw.includes(JSON.stringify(key))
    return {
      raw,
      items,
      entries: localEntries(items, ack, synced, Date.now(), here),
    }
  }

  /** Joins what the account answered with what is in the browser now. */
  function join(
    list: string,
    answer: { entries: AccountListEntry[]; rev: number },
    sent: readonly AccountListEntry[] = []
  ) {
    const kind = accountListKind(list)
    if (!kind || stopped) return
    const previous = memoryOf()
    if (!previous) return
    const before = previous.lists[list]
    // Another tab already joined a newer answer, which has everything this one has.
    if (before && answer.rev < before.rev) return schedule(list)
    const answered = accountListAck(answer.entries)
    const ack = { ...before?.ack }
    // Use the server's date but the sign we sent. If another device won, the unchanged local
    // copy is not a new edit that should undo its decision.
    const said = accountListAck(sent)
    for (const [key, at] of Object.entries(said))
      ack[key] = Math.sign(at) * Math.abs(answered[key] ?? at)
    const waiting = Object.entries(previous.sending?.[list] ?? {}).filter(
      ([key, at]) => said[key] !== at
    )
    const mine = local(kind, possible(ack, Object.fromEntries(waiting)), Boolean(before))
    if (!mine) return
    const { live, push } = reconcile(mine.entries, answer.entries, ack, kind.limit)
    const same =
      live.length === mine.items.length &&
      live.every(({ key }) => mine.items.some(item => item.key === key))
    // Without the list in the browser, remembering it would read as the reader taking everything out.
    if (!same && !store(kind.storage, kind.write(live, mine.raw))) return
    // For the same reason, only what this browser can read back is remembered. And what is still to be
    // sent: an advert taken out that is forgotten here would come back from the account.
    const known = new Set([
      ...(kind.read(localStorage.getItem(kind.storage)) ?? []).map(({ key }) => key),
      ...push.map(({ key }) => key),
    ])
    const memory = memoryOf()
    if (!memory) return
    memory.lists[list] = {
      rev: answer.rev,
      ack: Object.fromEntries(
        Object.entries(answered).filter(([key, at]) => at < 0 || known.has(key))
      ),
    }
    memory.unsent[list] = (memory.unsent[list] ?? []).filter(key => answered[key] === undefined)
    memory.sending = {
      ...memory.sending,
      [list]: Object.fromEntries(
        waiting.filter(([key, at]) => Math.abs(answered[key] ?? 0) < Math.abs(at))
      ),
    }
    keep(memory)
    if (push.length) schedule(list)
  }

  async function sendNow(list: string) {
    const kind = accountListKind(list)
    if (!kind || stopped) return
    failedWrites.delete(list)
    const attempt = connection
    try {
      const memory = memoryOf()
      if (!memory) return
      const ack = memory.lists[list]?.ack
      const sending = memory.sending?.[list]
      const changed = local(kind, possible(ack ?? {}, sending), Boolean(ack))?.entries.filter(
        ({ key, at, item }) => ack?.[key] !== (item === undefined ? -at : at)
      )
      if (!changed?.length) return
      memory.sending = { ...memory.sending, [list]: { ...sending, ...accountListAck(changed) } }
      try {
        keep(memory)
      } catch {
        /* Without room to remember it, it is sent all the same. */
      }
      const answer = await authFetch<{ entries: AccountListEntry[]; rev: number }>(
        `/api/me/lists/${list}`,
        { method: 'PUT', body: { entries: changed } }
      )
      join(list, answer, changed)
    } catch {
      // A large rental merge can still exceed the browser's limit. Do not trigger one automatically.
      if (list === 'alquileres') return
      // Retry the current local state, never replay a stale request body.
      failedWrites.add(list)
      if (attempt !== connection) schedule(list)
    }
  }
  function send(list: string): Promise<void> {
    clearTimeout(timers.get(list))
    timers.delete(list)
    if (!loaded) return load()
    const turn = (turns.get(list) ?? Promise.resolve()).then(() => sendNow(list))
    turns.set(list, turn)
    return turn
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
    const kind = list && accountListKind(list)
    if (!kind) return
    try {
      const memory = memoryOf()
      if (!memory) return
      const ack = memory.lists[list]?.ack ?? {}
      const keys = kind.read(localStorage.getItem(kind.storage))?.map(({ key }) => key)
      if (keys) memory.unsent[list] = keys.filter(key => !((ack[key] ?? 0) > 0))
      keep(memory)
    } catch {
      /* Without room to remember whose it is, it is sent all the same. */
    }
    schedule(list)
  }
  const onOnline = () => {
    // The failed request may still be waiting for its error when the network comes back.
    connection++
    if (!loaded) void load()
    else for (const list of failedWrites) schedule(list)
  }

  /** Somebody else was signed in here: what they saved is theirs, not for this account. */
  function leaveTheirs(other: Memory) {
    for (const list of new Set([...Object.keys(other.lists), ...Object.keys(other.unsent)])) {
      const kind = accountListKind(list)
      if (!kind) continue
      const theirs = new Set(other.unsent[list])
      for (const [key, at] of Object.entries(other.lists[list]?.ack ?? {}))
        if (at > 0) theirs.add(key)
      const raw = localStorage.getItem(kind.storage)
      const items = kind.read(raw)
      const mine = items?.filter(({ key }) => !theirs.has(key))
      if (mine && mine.length !== items!.length) store(kind.storage, kind.write(mine, raw))
    }
  }

  async function loadNow(reconnecting: boolean) {
    try {
      const { lists, revs } = await authFetch<{
        lists: Record<string, AccountListEntry[]>
        revs: Record<string, number>
      }>('/api/me/lists')
      if (stopped) return
      const here = Object.keys(localStorage)
        .map(accountListOfStorage)
        .filter((list): list is string => list !== null)
      // The account answers with every list it ever had, also an empty one. One that is missing there is
      // sent again: to read it as «everything was taken out» would empty this browser.
      const memory = memoryOf()
      if (!memory) return
      memory.lists = Object.fromEntries(
        Object.entries(memory.lists).filter(([list]) => lists[list])
      )
      keep(memory)
      loaded = true
      for (const list of new Set([...Object.keys(lists), ...here])) {
        if (reconnecting && list === 'alquileres' && here.includes(list)) continue
        join(list, { entries: lists[list] ?? [], rev: revs[list] ?? 0 })
      }
    } catch {
      /* Offline or without room: the lists stay in this browser. The next change asks again. */
    }
  }
  function load(reconnecting = false): Promise<void> {
    const attempt = connection
    loading ??= loadNow(reconnecting).then(() => {
      loading = null
      if (!stopped && !loaded && attempt !== connection) return load(true)
    })
    return loading
  }

  function start(): Promise<void> {
    try {
      const saved = readMemory()
      if (saved && saved.uid !== uid) leaveTheirs(saved)
      keep(saved?.uid === uid ? saved : { uid, lists: {}, unsent: {} })
    } catch {
      // Without storage there are no lists to share.
      return Promise.resolve()
    }
    window.addEventListener(ACCOUNT_LIST_EVENT, onChange)
    window.addEventListener('online', onOnline)
    return load()
  }

  const sync = {
    ready: start(),
    async flush() {
      const all = async () => {
        await loading
        // Twice: joining the first answer can find something else to send.
        for (let i = 0; i < 2; i++)
          await Promise.all([...[...timers.keys()].map(send), ...turns.values()])
      }
      const late = new Promise<void>(resolve => {
        setTimeout(resolve, FLUSH_MS)
      })
      await Promise.race([all(), late])
    },
    stop() {
      stopped = true
      if (running === sync) running = null
      for (const timer of timers.values()) clearTimeout(timer)
      window.removeEventListener(ACCOUNT_LIST_EVENT, onChange)
      window.removeEventListener('online', onOnline)
    },
  }
  running = sync
  return sync
}
