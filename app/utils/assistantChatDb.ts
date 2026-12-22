// Where the conversations of /asistente-ia live in this browser: IndexedDB, because one of them can
// weigh half a megabyte and localStorage gives the whole site five.
//
// Any access can fail (private mode, a full disk, blocked site data, a database from a newer
// version). The chat never depends on it: without a database it keeps the conversations in memory and
// `persistent` says so.
import type { AssistantChat, ChatSummary } from './assistantChats'
import { keptImages } from './assistantImages'

/** What the list needs, without reading every conversation. */
export interface ChatHead {
  id: string
  /** The account it belongs to; '' for a chat of whoever uses this browser. */
  owner: string
  /** The account's revision this copy was last level with; 0 when it never was. */
  rev: number
  /** Something here has not reached the account yet. */
  dirty: boolean
  /** Deleted here: kept without its text until the account knows, and so another tab does not revive it. */
  deletedAt?: number
  summary: ChatSummary
  /** The pictures its questions name; a chat saved before there were any has none. */
  images?: string[]
  /** Which of them the account already has. */
  sentImages?: string[]
}

export interface ChatRecord extends ChatHead {
  chat?: AssistantChat
}

export interface ChatStore {
  readonly persistent: boolean
  heads(): Promise<ChatHead[]>
  get(id: string): Promise<ChatRecord | undefined>
  /**
   * Reads, changes and writes one chat in a single step, so two tabs never write over each other.
   * `change` returns the new record, null to delete it, or undefined to leave it.
   */
  update(
    id: string,
    change: (current: ChatRecord | undefined) => ChatRecord | null | undefined
  ): Promise<ChatRecord | undefined>
  /** The pictures, as data URLs, apart from the conversations that name them. */
  image(id: string): Promise<string | undefined>
  putImage(id: string, data: string): Promise<void>
  /** Drops every picture that is not one of these. */
  sweepImages(kept: ReadonlySet<string>): Promise<void>
}

/** Longer than the notice of useUndo (six seconds). */
export const UNDO_WINDOW_MS = 15_000

/** Sweeps the pictures no conversation names. A deleted one still does while it can be undone. */
export async function sweepImages(store: ChatStore, now = Date.now()): Promise<void> {
  const live = (await store.heads()).filter(
    head => !head.deletedAt || now - head.deletedAt < UNDO_WINDOW_MS
  )
  const kept = keptImages(
    live.map(head => ({ images: head.images, usedAt: head.summary.updatedAt }))
  )
  // What is not swept today is swept with the next conversation.
  await store.sweepImages(kept).catch(() => {})
}

export function memoryChatStore(): ChatStore {
  const records = new Map<string, ChatRecord>()
  const images = new Map<string, string>()
  const copy = <T>(value: T): T => (value === undefined ? value : JSON.parse(JSON.stringify(value)))
  return {
    persistent: false,
    heads: async () => [...records.values()].map(({ chat: _, ...head }) => copy(head)),
    get: async id => copy(records.get(id)),
    async update(id, change) {
      const next = change(copy(records.get(id)))
      if (next === null) records.delete(id)
      else if (next) records.set(id, copy(next))
      return copy(records.get(id))
    },
    image: async id => images.get(id),
    async putImage(id, data) {
      images.set(id, data)
    },
    async sweepImages(kept) {
      for (const id of images.keys()) if (!kept.has(id)) images.delete(id)
    },
  }
}

const DB_NAME = 'cu-assistant'
/** Raise it with a migration in `onupgradeneeded`; an older tab closes itself (`onversionchange`). */
const DB_VERSION = 2
const HEADS = 'heads'
const BODIES = 'bodies'
const IMAGES = 'images'
const OPEN_TIMEOUT_MS = 4_000

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    // Safari has left an open request unanswered after a crash: the chat does not wait for it.
    const timer = setTimeout(() => reject(new Error('IndexedDB did not open')), OPEN_TIMEOUT_MS)
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) {
        request.result.createObjectStore(HEADS, { keyPath: 'id' })
        request.result.createObjectStore(BODIES, { keyPath: 'id' })
      }
      if (oldVersion < 2) request.result.createObjectStore(IMAGES)
    }
    request.onsuccess = () => {
      clearTimeout(timer)
      resolve(request.result)
    }
    request.onerror = () => {
      clearTimeout(timer)
      reject(request.error)
    }
  })
}

/** The browser's database, or memory when there is none to use. */
export async function openChatStore(): Promise<ChatStore> {
  let db: IDBDatabase | null
  try {
    db = await openDb()
  } catch {
    return memoryChatStore()
  }
  const connection = async () => {
    if (db) return db
    db = await openDb()
    return watched(db)
  }
  const watched = (opened: IDBDatabase) => {
    opened.onversionchange = () => {
      opened.close()
      db = null
    }
    opened.onclose = () => {
      db = null
    }
    return opened
  }
  watched(db)

  /** A change is done when it is on disk, not when it was asked for: a full disk fails at the commit. */
  const committed = (tx: IDBTransaction) =>
    new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'))
    })

  return {
    persistent: true,
    async heads() {
      const tx = (await connection()).transaction(HEADS)
      return done<ChatHead[]>(tx.objectStore(HEADS).getAll())
    },
    async get(id) {
      const tx = (await connection()).transaction([HEADS, BODIES])
      const [head, body] = await Promise.all([
        done<ChatHead | undefined>(tx.objectStore(HEADS).get(id)),
        done<AssistantChat | undefined>(tx.objectStore(BODIES).get(id)),
      ])
      return head && { ...head, chat: body }
    },
    async update(id, change) {
      const tx = (await connection()).transaction([HEADS, BODIES], 'readwrite')
      const heads = tx.objectStore(HEADS)
      const bodies = tx.objectStore(BODIES)
      const head = heads.get(id)
      const body = bodies.get(id)
      let result: ChatRecord | undefined
      body.onsuccess = () => {
        const current: ChatRecord | undefined = head.result && {
          ...head.result,
          chat: body.result,
        }
        const next = change(current)
        result = next === undefined ? current : (next ?? undefined)
        if (next === undefined) return
        if (next === null) {
          heads.delete(id)
          bodies.delete(id)
          return
        }
        const { chat, ...rest } = next
        heads.put(rest)
        if (chat) bodies.put(chat)
        else bodies.delete(id)
      }
      await committed(tx)
      return result
    },
    async image(id) {
      const tx = (await connection()).transaction(IMAGES)
      return done<string | undefined>(tx.objectStore(IMAGES).get(id))
    },
    async putImage(id, data) {
      const tx = (await connection()).transaction(IMAGES, 'readwrite')
      tx.objectStore(IMAGES).put(data, id)
      await committed(tx)
    },
    async sweepImages(kept) {
      const tx = (await connection()).transaction(IMAGES, 'readwrite')
      const images = tx.objectStore(IMAGES)
      const keys = images.getAllKeys()
      keys.onsuccess = () => {
        for (const id of keys.result) if (!kept.has(String(id))) images.delete(id)
      }
      await committed(tx)
    },
  }
}

/**
 * Signing out: this browser forgets the account's conversations. One that never reached the account
 * stays, unlisted, until the same person signs in again: deleting it would lose the only copy.
 */
export async function forgetAccountChats(store: ChatStore, keep = ''): Promise<void> {
  for (const head of await store.heads())
    if (head.owner && head.owner !== keep)
      await store.update(head.id, current => (current?.dirty ? undefined : null))
  await sweepImages(store)
}
