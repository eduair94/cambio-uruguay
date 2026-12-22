import { openChatStore } from '~/utils/assistantChatDb'
import {
  createAssistantChats,
  type AssistantChats,
  type ChatApi,
  type ChatHome,
} from '~/utils/assistantChatSync'
import type { AssistantChat, ChatSummary } from '~/utils/assistantChats'
import type { ChatPicture } from '~/utils/assistantImages'

const ENDPOINT = '/api/me/chats'
const CHANNEL = 'cu-assistant-chats'
/** Coming back to the page asks the account again, but not on every switch of tab. */
const SYNC_EVERY_MS = 30_000

/**
 * The visitor's saved conversations with the assistant (utils/assistantChatSync.ts), wired to this
 * browser: its database, its other tabs and the session. Client only.
 *
 * `account` is null until the session is known, '' without one: a guest session is a browser, not a
 * person, so it counts as none.
 */
export function useAssistantChats() {
  const auth = useAuthStore()
  const { authFetch } = useAuthFetch()

  const as = (owner: string) => ({ headers: { 'x-chat-owner': owner }, timeout: 20_000 })
  const api: ChatApi = {
    list: async owner => (await authFetch<{ chats: never[] }>(ENDPOINT, as(owner))).chats,
    get: (owner, id) =>
      authFetch<{ chat: unknown; rev: number }>(`${ENDPOINT}/${id}`, as(owner)).catch(error => {
        if (error?.statusCode === 404) return null
        throw error
      }),
    put: (owner, chat) =>
      authFetch(`${ENDPOINT}/${chat.id}`, { ...as(owner), method: 'PUT', body: chat }),
    remove: (owner, id) => authFetch(`${ENDPOINT}/${id}`, { ...as(owner), method: 'DELETE' }),
    clear: owner => authFetch(ENDPOINT, { ...as(owner), method: 'DELETE' }),
    image: async (owner, id) =>
      (await authFetch<{ data: string }>(`${ENDPOINT}/images/${id}`, as(owner))).data,
    putImage: (owner, id, data) =>
      authFetch(`${ENDPOINT}/images/${id}`, {
        ...as(owner),
        method: 'PUT',
        body: { data },
      }),
  }

  const list = ref<ChatSummary[]>([])
  const home = ref<ChatHome>('browser')
  const noRoom = ref(false)
  const account = computed(() => {
    if (!auth.ready) return null
    return auth.user && !auth.user.isAnonymous ? auth.user.uid : ''
  })

  let channel: BroadcastChannel | null = null
  try {
    channel = new BroadcastChannel(CHANNEL)
  } catch {
    /* an old browser: its tabs meet when they save */
  }

  const engine: Promise<AssistantChats> = openChatStore().then(async store => {
    const chats = createAssistantChats({
      store,
      api,
      announce: () => {
        try {
          channel?.postMessage('')
        } catch {
          /* closed with the page */
        }
      },
    })
    watch(chats.chats, value => (list.value = value), { flush: 'sync' })
    watch(chats.home, value => (home.value = value), { immediate: true, flush: 'sync' })
    watch(chats.noRoom, value => (noRoom.value = value))
    await chats.refresh()
    return chats
  })
  if (channel) channel.onmessage = () => void engine.then(chats => chats.refresh())

  watch(
    account,
    uid => {
      if (uid !== null) void engine.then(chats => chats.setOwner(uid)).catch(() => {})
    },
    { immediate: true }
  )

  let syncedAt = Date.now()
  const onReturn = () => {
    if (document.visibilityState !== 'visible' || Date.now() - syncedAt < SYNC_EVERY_MS) return
    syncedAt = Date.now()
    void engine.then(chats => chats.sync()).catch(() => {})
  }
  onMounted(() => {
    document.addEventListener('visibilitychange', onReturn)
    window.addEventListener('online', onReturn)
  })
  onScopeDispose(() => {
    document.removeEventListener('visibilitychange', onReturn)
    window.removeEventListener('online', onReturn)
    channel?.close()
  })

  return {
    list,
    home,
    noRoom,
    account,
    open: async (id: string) => (await engine).open(id),
    save: async (chat: AssistantChat) => (await engine).save(chat),
    upload: async (id: string) => (await engine).upload(id),
    rename: async (id: string, name: string) => (await engine).rename(id, name),
    remove: async (id: string) => (await engine).remove(id),
    clear: async () => (await engine).clear(),
    attach: async (pictures: ChatPicture[]) => (await engine).attach(pictures),
    image: async (id: string) => (await engine).image(id),
  }
}
