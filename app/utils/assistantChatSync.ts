// The visitor's conversations as the chat sees them: the list, and every way it changes. The browser
// always has a copy; with an account they are also there, so another device shows the same list.
//
// The account decides what exists (a chat this copy was level with and the account no longer lists was
// deleted elsewhere) and merges what it receives turn by turn, so no device writes over another. All
// the dependencies come from outside: the rules are tested without a browser or a server.
import { ref, type Ref } from 'vue'
import type { ChatHead, ChatRecord, ChatStore } from './assistantChatDb'
import { UNDO_WINDOW_MS, forgetAccountChats, sweepImages } from './assistantChatDb'
import { imageIds, isImageData, type ChatPicture } from './assistantImages'
import {
  MAX_CHATS,
  blankChat,
  byActivity,
  cleanTitle,
  isExpired,
  mergeChats,
  newChatId,
  readChat,
  summaryOf,
  toStored,
  type AssistantChat,
  type ChatSummary,
} from './assistantChats'

export interface RemoteSummary extends ChatSummary {
  rev: number
}

/** The account's side (server/api/me/chats). `owner` travels so a request never lands in another account. */
export interface ChatApi {
  list(owner: string): Promise<RemoteSummary[]>
  get(owner: string, id: string): Promise<{ chat: unknown; rev: number } | null>
  /** `goneAt`: deleted then from another device, or older than everything a full account keeps. */
  put(
    owner: string,
    chat: AssistantChat
  ): Promise<{ goneAt: number } | { rev: number; chat?: unknown }>
  remove(owner: string, id: string): Promise<unknown>
  clear(owner: string): Promise<unknown>
  image(owner: string, id: string): Promise<string | null>
  putImage(owner: string, id: string, data: string): Promise<unknown>
}

export interface AssistantChatsOptions {
  store: ChatStore
  api: ChatApi
  now?: () => number
  /** Another tab has to look again. */
  announce?: () => void
}

export interface RemovedChat {
  undo: () => Promise<void>
  commit: () => Promise<void>
}

export type ChatHome = 'account' | 'browser' | 'nowhere'

export function createAssistantChats({
  store,
  api,
  now = Date.now,
  announce = () => {},
}: AssistantChatsOptions) {
  const chats: Ref<ChatSummary[]> = ref([])
  /** Where a conversation goes when it is saved: the line under the list says it. */
  const homeOf = (uid: string): ChatHome =>
    uid ? 'account' : store.persistent ? 'browser' : 'nowhere'
  const home: Ref<ChatHome> = ref(homeOf(''))
  let owner = ''
  /** False until the session is known: until then nobody's account is on screen. */
  let settled = false
  /** What the account listed last: the chats of another device, before they are opened here. */
  let remote = new Map<string, RemoteSummary>()
  /** The pictures of this visit, on disk or not. */
  const pictures = new Map<string, string>()
  const onDisk = new Set<string>()
  /** This browser had no room for a picture, and there is no account to keep it. */
  const noRoom = ref(false)

  const withChat = (
    record: ChatRecord,
    chat: AssistantChat,
    rest: Partial<ChatRecord>
  ): ChatRecord => ({
    ...record,
    ...rest,
    chat,
    summary: summaryOf(chat),
    images: imageIds(chat),
  })

  const listed = (head: ChatHead) => head.owner === owner && !head.deletedAt

  /** The list again, from what is stored here and what the account said. */
  async function refresh() {
    const heads = await store.heads().catch(() => [] as ChatHead[])
    const rows = new Map<string, ChatSummary>()
    const hidden = new Set(heads.filter(head => head.deletedAt).map(head => head.id))
    for (const [id, row] of remote) if (!hidden.has(id)) rows.set(id, summaryOf(row))
    for (const head of heads) {
      if (!listed(head)) continue
      const theirs = remote.get(head.id)
      if (!theirs || head.dirty || head.rev === theirs.rev) rows.set(head.id, head.summary)
    }
    chats.value = [...rows.values()].sort(byActivity)
  }
  async function changed() {
    await refresh()
    announce()
  }

  /** Old conversations leave by themselves, and so do the ones over the limit. */
  async function prune() {
    const heads = await store.heads()
    const live = heads.filter(listed).sort((a, b) => byActivity(a.summary, b.summary))
    const extra = new Set(live.slice(MAX_CHATS).map(head => head.id))
    for (const head of heads)
      if (
        isExpired({ updatedAt: head.deletedAt ?? head.summary.updatedAt }, now()) ||
        extra.has(head.id)
      )
        await store.update(head.id, () => null)
    await sweepImages(store, now())
  }

  // ── The pictures ──

  /** They reach the disk after the conversation that names them, so a full disk only loses the picture. */
  async function saveImages(chat: AssistantChat) {
    for (const id of imageIds(chat)) {
      const data = pictures.get(id)
      if (!data || onDisk.has(id)) continue
      try {
        await store.putImage(id, data)
        onDisk.add(id)
      } catch {
        noRoom.value = !owner
      }
    }
  }

  /** Sends the ones the account does not have, after their conversation. Returns the ones it has. */
  async function pushImages(account: string, chat: AssistantChat, already: string[] = []) {
    const sent = new Set(already)
    for (const id of imageIds(chat)) {
      if (sent.has(id)) continue
      const data = pictures.get(id) ?? (await store.image(id).catch(() => undefined))
      // Not here: it is another device's, which sends it itself.
      if (!data) continue
      if (owner !== account) break
      await api.putImage(account, id, data).catch(error => {
        // Pushed out by newer ones, or not a picture for the server: trying again changes nothing.
        if (![400, 404, 413].includes(error?.statusCode)) throw error
      })
      sent.add(id)
    }
    return [...sent]
  }

  /** The bytes of a picture, from this visit, the disk or the account; null when nobody has it. */
  async function image(id: string): Promise<string | null> {
    const mine = pictures.get(id) ?? (await store.image(id).catch(() => undefined))
    if (isImageData(mine)) {
      pictures.set(id, mine)
      return mine
    }
    const account = owner
    const theirs = account ? await api.image(account, id).catch(() => null) : null
    if (owner !== account || !isImageData(theirs)) return null
    pictures.set(id, theirs)
    await store.putImage(id, theirs).then(
      () => onDisk.add(id),
      () => {}
    )
    return theirs
  }

  /** Takes in the pictures of a question about to be saved. */
  function attach(added: ChatPicture[]) {
    for (const { id, data } of added) pictures.set(id, data)
  }

  // ── The account ──

  /**
   * What was asked in a conversation after it was deleted somewhere else, as a new one: the deleted
   * part does not come back, and the visitor who kept writing loses nothing.
   */
  const afterDeletion = (chat: AssistantChat, deletedAt: number): AssistantChat | null => {
    const turns = chat.turns.filter(turn => turn.at > deletedAt)
    if (!turns.length) return null
    return { ...chat, id: newChatId(), title: '', renamedAt: 0, createdAt: deletedAt, turns }
  }

  /** Sends one chat and keeps what came back. Returns its id, which changes if it was deleted; '' if it is gone. */
  async function push(id: string): Promise<string> {
    const account = owner
    const sent = await store.get(id)
    if (!account || !sent?.chat || sent.owner !== account || !sent.dirty) return id
    const answer = await api.put(account, sent.chat)
    if (owner !== account) return id
    if ('goneAt' in answer) {
      await store.update(id, () => null)
      remote.delete(id)
      const rest = afterDeletion(sent.chat, answer.goneAt)
      return (rest && (await save(rest))?.id) || ''
    }
    const merged = answer.chat ? readChat(answer.chat, now()) : null
    // A picture that did not get there leaves the chat owing it: the next time tries again.
    const sentImages = await pushImages(account, sent.chat, sent.sentImages).catch(() => null)
    if (owner !== account) return id
    const saved = await store.update(id, current => {
      if (!current?.chat || current.deletedAt) return undefined
      const chat = merged ? mergeChats(current.chat, merged) : current.chat
      // Written again while this was travelling: it still owes that to the account.
      const behind =
        current.summary.updatedAt !== sent.summary.updatedAt ||
        current.summary.renamedAt !== sent.summary.renamedAt
      return withChat(current, chat, {
        rev: answer.rev,
        dirty: behind || !sentImages,
        ...(sentImages ? { sentImages } : {}),
      })
    })
    if (saved) remote.set(id, { ...saved.summary, rev: answer.rev })
    return id
  }

  /**
   * One conversation with the account at a time. A chat uploaded while the list was on its way would
   * be missing from it, and look like one deleted from another device.
   */
  let line: Promise<unknown> = Promise.resolve()
  function inLine<T>(task: () => Promise<T>): Promise<T> {
    const turn = line.then(task)
    line = turn.catch(() => {})
    return turn
  }

  /** Levels this browser with the account. A failure changes nothing: the next one starts over. */
  const sync = () => inLine(level)
  async function level() {
    const account = owner
    if (!account) return
    const rows = await api.list(account)
    if (owner !== account) return
    remote = new Map(rows.map(row => [row.id, row]))
    for (const head of await store.heads()) {
      if (head.owner !== account) continue
      if (head.deletedAt) {
        // Still on screen, with its «Deshacer».
        if (now() - head.deletedAt < UNDO_WINDOW_MS) continue
        if (remote.has(head.id)) await api.remove(account, head.id)
        remote.delete(head.id)
        await store.update(head.id, () => null)
      } else if (head.dirty) await push(head.id)
      else if (!remote.has(head.id)) await store.update(head.id, () => null)
      if (owner !== account) return
    }
    await sweepImages(store, now())
    await changed()
  }

  /**
   * Signed in: what was asked in this browser joins the account. Signed out: the account's
   * conversations leave this browser.
   */
  async function setOwner(uid: string) {
    if (settled && owner === uid) return
    settled = true
    // The account's pictures leave with it; the guest's join the account that comes in.
    if (owner) pictures.clear()
    owner = uid
    remote = new Map()
    home.value = homeOf(uid)
    noRoom.value = false
    await forgetAccountChats(store, uid)
    if (uid)
      for (const head of await store.heads())
        if (!head.owner && owner === uid)
          await store.update(head.id, current =>
            !current || current.deletedAt
              ? null
              : { ...current, owner: uid, rev: 0, dirty: true, sentImages: [] }
          )
    await prune()
    await changed()
    await sync().catch(() => {})
  }

  // ── One chat ──

  /** The conversation, brought from the account when this browser has no copy or an older one. */
  async function open(id: string): Promise<AssistantChat | null> {
    const mine = await store.get(id).catch(() => undefined)
    if (mine && !listed(mine)) return null
    let latest = mine?.chat
    const theirs = remote.get(id)
    if (owner && theirs && theirs.rev !== mine?.rev) {
      const account = owner
      const answer = await api.get(account, id).catch(error => {
        if (latest) return null
        throw error
      })
      const chat = answer && readChat(answer.chat, now())
      if (owner !== account) return null
      if (chat) {
        latest = latest ? mergeChats(latest, chat) : chat
        await store
          .update(id, current => {
            if (current?.deletedAt) return undefined
            const merged = current?.chat ? mergeChats(current.chat, chat) : chat
            const head = { id, owner: account, rev: 0, dirty: false, summary: summaryOf(merged) }
            return withChat(current ?? head, merged, { rev: answer.rev })
          })
          .catch(() => {})
      }
    }
    // What is on disk may be from another version of the site, or damaged.
    return latest ? readChat(latest, now()) : null
  }

  /**
   * Saves the conversation on screen, joined with whatever another tab wrote in it meanwhile. One that
   * was deleted meanwhile is not revived: what was asked after that goes on in a new one.
   */
  async function save(chat: AssistantChat): Promise<AssistantChat | null> {
    const mine = toStored(chat, now())
    if (!mine) return null
    let deletedAt = 0
    let saved: ChatRecord | undefined
    try {
      saved = await store.update(mine.id, current => {
        deletedAt = current?.deletedAt ?? 0
        if (deletedAt) return undefined
        const merged = current?.chat ? mergeChats(current.chat, mine) : mine
        const head = { id: mine.id, owner, rev: 0, dirty: true, summary: summaryOf(merged) }
        return withChat(current ?? head, merged, { dirty: true })
      })
    } catch {
      // A full disk, or a browser that took the permission back: the account can still keep it.
      const kept = owner ? await api.put(owner, mine).catch(() => null) : null
      if (kept) await pushImages(owner, mine).catch(() => {})
      home.value = kept ? 'account' : 'nowhere'
      return mine
    }
    if (deletedAt) {
      const rest = afterDeletion(mine, deletedAt)
      return rest && save(rest)
    }
    home.value = homeOf(owner)
    if (saved?.chat) await saveImages(saved.chat)
    await prune()
    await changed()
    return saved?.chat ?? null
  }

  /** Tells the account, when there is one; a failure waits for the next `sync`. See `push`. */
  async function upload(id: string): Promise<string> {
    if (!owner) return id
    const kept = await inLine(() => push(id)).catch(() => id)
    await changed()
    return kept
  }

  async function rename(id: string, name: string) {
    const title = cleanTitle(name)
    if (!title || !(await open(id))) return
    await store.update(id, current =>
      current?.chat
        ? withChat(current, { ...current.chat, title, renamedAt: now() }, { dirty: true })
        : undefined
    )
    await changed()
    await upload(id)
  }

  /** Gone from here at once; from the account when the notice with «Deshacer» closes. */
  async function remove(id: string): Promise<RemovedChat> {
    const account = owner
    const row = chats.value.find(item => item.id === id)
    let before: ChatRecord | undefined
    await store.update(id, current => {
      before = current
      return {
        id,
        owner: account,
        rev: current?.rev ?? 0,
        dirty: true,
        deletedAt: now(),
        images: current?.images,
        summary: { ...(row ?? current?.summary ?? blankChat(now(), id)), title: '' },
      }
    })
    await changed()
    return {
      async undo() {
        await store.update(id, () => before ?? null)
        await changed()
      },
      async commit() {
        // Its pictures go now that it cannot be undone.
        await store.update(id, current =>
          current?.deletedAt ? { ...current, images: [] } : undefined
        )
        await sweepImages(store, now())
        if (!account || owner !== account) return
        await inLine(() => api.remove(account, id))
        remote.delete(id)
        await store.update(id, current => (current?.deletedAt ? null : undefined))
      },
    }
  }

  /** All of them, here and in the account. */
  async function clear() {
    if (owner) await inLine(() => api.clear(owner))
    remote = new Map()
    // Marked, not erased: a tab with one of them open must not write it back whole.
    for (const head of await store.heads())
      if (head.owner === owner)
        await store.update(head.id, ({ chat: _, ...current } = { ...head }) => ({
          ...current,
          dirty: true,
          deletedAt: now(),
          images: [],
        }))
    pictures.clear()
    await sweepImages(store, now())
    await changed()
  }

  return {
    chats,
    home,
    noRoom,
    refresh,
    sync,
    setOwner,
    open,
    save,
    upload,
    rename,
    remove,
    clear,
    attach,
    image,
  }
}

export type AssistantChats = ReturnType<typeof createAssistantChats>
