<template>
  <!-- Pantalla completa sin perder la conversación: la tarjeta es UNA sola instancia y el Teleport la
       muda entre su lugar en la página y el diálogo. Un `v-if` por modo la remontaría, y con ella se
       irían los mensajes, el historial del modelo y la sesión. El diálogo pone lo estándar: Esc y el
       botón atrás del celular cierran, el scroll de la página queda bloqueado y el foco, adentro. -->
  <div
    :id="homeId"
    v-bind="$attrs"
    :class="['chat-home', { 'is-embedded': workspace }]"
    :style="fullscreen && homeHeight ? { minHeight: `${homeHeight}px` } : undefined"
  />
  <Teleport defer :to="`#${fullscreen ? stageId : homeId}`">
    <VCard
      ref="cardRef"
      variant="flat"
      :class="[
        'chat-card',
        fullscreen || workspace ? 'is-fullscreen' : 'pa-4',
        { 'is-dropping': dropping, 'is-narrow': xs || workspace },
      ]"
      @dragover="onDrag"
      @dragleave="onDragLeave"
      @drop="onDrop"
    >
      <div class="chat">
        <div
          v-if="provider || turns.length || (!workspace && chats.list.value.length)"
          :class="['chat-bar', { docked: turns.length || busy }]"
        >
          <div class="chat-heading">
            <span v-if="!workspace && (fullscreen || turns.length)" class="chat-title">
              <AssistantMark :size="20" />
              <span class="chat-title-text" data-notranslate data-testid="assistant-chat-title">{{
                chat.title || 'Asistente'
              }}</span>
            </span>
            <span v-if="provider" class="chat-status" :title="connectionLabel">
              <span class="chat-status-dot" aria-hidden="true" />
              <span class="chat-status-text">{{ connectionLabel }}</span>
            </span>
          </div>
          <VBtn
            v-for="item in barActions"
            :key="item.label"
            :icon="compact ? item.icon : undefined"
            :prepend-icon="compact ? undefined : item.icon"
            size="small"
            variant="text"
            :disabled="busy"
            :aria-label="item.label"
            :title="item.label"
            @click="item.run"
          >
            <template v-if="!compact" #default>{{ item.label }}</template>
          </VBtn>
          <VBtn
            v-if="!workspace && (provider || turns.length)"
            ref="toggleRef"
            :icon="fullscreen ? 'mdi-fullscreen-exit' : 'mdi-fullscreen'"
            size="small"
            :variant="fullscreen ? 'tonal' : 'text'"
            :aria-label="fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'"
            :aria-pressed="fullscreen"
            :title="fullscreen ? 'Salir de pantalla completa (Esc)' : 'Pantalla completa'"
            data-testid="assistant-fullscreen-toggle"
            @click="fullscreen ? exitFullscreen() : enterFullscreen()"
          />
        </div>

        <div ref="scrollerRef" class="chat-scroll">
          <!-- Primera vez: qué puede hacer, con una pregunta lista por cada parte del sitio -->
          <div v-if="(provider || workspace) && !turns.length && !busy" class="welcome">
            <div class="welcome-mark">
              <AssistantMark :size="28" />
            </div>
            <component :is="workspace ? 'h3' : 'h2'" class="cu-block-title welcome-title">
              {{ workspace?.title ?? '¿Qué querés resolver?' }}
            </component>
            <p class="welcome-lead">
              {{
                workspace?.lead ??
                'Busca en los avisos, las cotizaciones y las guías del sitio, y te muestra lo que encontró.'
              }}
            </p>
            <ul class="ideas">
              <li v-for="idea in suggestions" :key="idea.text">
                <button type="button" class="idea" :disabled="starting" @click="ask(idea.text)">
                  <span class="idea-kicker">
                    <VIcon :icon="idea.icon" size="16" />
                    {{ idea.kicker }}
                  </span>
                  <span class="idea-text">{{ idea.text }}</span>
                </button>
              </li>
            </ul>
          </div>

          <!-- Announced: the answer's text, not its carousels — a screen reader would otherwise read every
           card of every carousel the moment it lands. The cards stay in the reading order below. -->
          <div class="d-sr-only" aria-live="polite">{{ announcement }}</div>
          <div class="log">
            <template v-for="(item, i) in turns" :key="item.id">
              <div class="turn user">
                <AssistantImages v-if="item.images" :images="item.images" :load="chats.image" />
                <div v-if="item.question" class="bubble" data-notranslate>{{ item.question }}</div>
                <!-- The question stays where it was asked, with what happened and a way to ask again. -->
                <VAlert
                  v-if="item.unanswered"
                  type="warning"
                  variant="tonal"
                  density="compact"
                  class="unanswered"
                  data-testid="assistant-unanswered"
                >
                  <p class="text-body-2 mb-2">{{ item.unanswered }}</p>
                  <VBtn
                    size="small"
                    variant="outlined"
                    prepend-icon="mdi-refresh"
                    :disabled="busy || !provider"
                    @click="send(item.question, item.id)"
                  >
                    Reintentar
                  </VBtn>
                </VAlert>
              </div>
              <div v-if="item.answer" :ref="el => setTurnRef(el, item.id)" class="turn assistant">
                <div class="avatar" aria-hidden="true">
                  <AssistantMark :size="18" />
                </div>
                <AssistantAnswer
                  :answer="item.answer"
                  :saved="!fresh.has(item.id)"
                  :can-follow="i === turns.length - 1 && !busy && !!provider"
                  @ask="send"
                  @error="error = $event"
                />
              </div>
            </template>
            <div v-if="busy" ref="busyRow" class="turn assistant">
              <div class="avatar working" aria-hidden="true">
                <AssistantMark :size="18" />
              </div>
              <div class="turn-body">
                <AssistantSteps :steps="steps" />
              </div>
            </div>
          </div>
        </div>

        <VAlert
          v-if="error"
          type="warning"
          variant="tonal"
          density="compact"
          class="chat-error"
          closable
          @click:close="error = ''"
        >
          {{ error }}
        </VAlert>

        <AssistantConnect
          v-if="!provider"
          :pending-prompt="pendingPrompt"
          :resuming="turns.length > 0 && !pendingPrompt"
          :starting="starting"
          :connecting-key="connectingKey"
          @start="startPuter"
          @gemini="connectGemini"
        />
        <form
          v-else
          :class="['composer', { docked: turns.length || busy }]"
          @submit.prevent="submit"
          @paste="onPaste"
        >
          <AssistantAttach
            ref="attachRef"
            v-model="pictures"
            v-model:preparing="preparing"
            @emptied="focusChat"
          />
          <div class="composer-row">
            <!-- On a phone «Detener» needs its place. -->
            <VBtn
              v-if="!(busy && xs)"
              icon="mdi-image-plus-outline"
              variant="text"
              aria-label="Adjuntar una imagen"
              title="Adjuntar una imagen"
              @click="attachRef?.pick()"
            />
            <VTextarea
              ref="draftRef"
              v-model="draft"
              label="Contale qué buscás"
              rows="1"
              auto-grow
              max-rows="6"
              density="comfortable"
              variant="outlined"
              hide-details
              @keydown.enter.exact.prevent="submit"
            />
            <VBtn
              v-if="busy"
              variant="tonal"
              color="primary"
              size="large"
              prepend-icon="mdi-stop"
              data-testid="assistant-stop"
              @click="stop"
            >
              Detener
            </VBtn>
            <VBtn
              v-else
              type="submit"
              color="primary"
              icon="mdi-send"
              :disabled="!ready"
              aria-label="Enviar"
            />
          </div>
          <div v-if="!workspace" class="composer-options">
            <VBtn
              size="small"
              :variant="internet ? 'tonal' : 'text'"
              :color="internet ? 'link' : undefined"
              :prepend-icon="internet ? 'mdi-web-check' : 'mdi-web'"
              :aria-pressed="internet"
              :disabled="busy"
              data-testid="assistant-internet"
              @click="internet = !internet"
            >
              Internet
            </VBtn>
            <span class="composer-hint">{{
              internet
                ? 'La IA busca en este sitio y también en internet. Cada respuesta consume más de tu cupo de IA.'
                : 'La IA busca solamente en este sitio. También puede abrir los enlaces que pegues en tu mensaje.'
            }}</span>
          </div>
        </form>
      </div>
    </VCard>
  </Teleport>
  <VDialog
    v-if="!workspace"
    v-model="fullscreen"
    fullscreen
    eager
    :close-on-back="false"
    :transition="xs ? 'dialog-bottom-transition' : 'dialog-transition'"
    aria-label="Asistente con IA, pantalla completa"
  >
    <div :id="stageId" class="chat-stage" />
  </VDialog>
  <AssistantChats
    v-if="!workspace"
    v-model="listOpen"
    :items="chats.list.value"
    :current="turns.length ? chat.id : ''"
    :home="chats.home.value"
    :actions="chats"
    @choose="choose"
    @chosen="focusChat"
  />
</template>

<script setup lang="ts">
import type { ComponentPublicInstance } from 'vue'
import { useDisplay } from 'vuetify'
import { AI_PROMPT_EXAMPLES, type AiPromptExample } from '~/utils/aiSearch'
import { assistantDirectoryContext } from '~/utils/assistantDirectories'
import { assistantCtaMessages } from '~/utils/assistantCtaMessages'
import { readAssistantPrompt, type AssistantTopic } from '~/utils/assistantPrompt'
import {
  INTERRUPTED,
  blankChat,
  newChatId,
  titleFrom,
  type AssistantChat,
  type ChatTurn,
} from '~/utils/assistantChats'
import { geminiTrace, modelHistory, staleNote, todayNote, toGemini } from '~/utils/assistantHistory'
import { askedText, imagesToResend, type ChatPicture } from '~/utils/assistantImages'
import { languageRule } from '~/utils/assistantLanguage'
import { trackStep } from '~/utils/assistantSteps'
import {
  INTERNET_STORAGE,
  LinkBook,
  READ_LINK_TOOL,
  WEB_SEARCH_TOOL,
  createWebTurn,
  geminiWeb,
  puterWeb,
  webInstructions,
} from '~/utils/assistantWeb'
import type { AssistantWorkspace } from '~/utils/assistantWorkspace'
import {
  FAMILY_ICON,
  buildChatBlocks,
  followUps,
  plainAnswer,
  toolFamily,
  type ChatStep,
  type ToolCallRecord,
} from '~/utils/chatResults'
import {
  CHAT_INSTRUCTIONS,
  GEMINI_KEY_STORAGE,
  GeminiError,
  TOOL_STATUS,
  createMcpClient,
  listGeminiModels,
  runChatTurn,
  toFunctionDeclarations,
  type FunctionDeclaration,
  type McpTool,
} from '~/utils/geminiChat'
import { replaceUrlInPlace } from '~/utils/historyQuery'
import {
  PUTER_MODELS,
  PuterChatError,
  loadPuter,
  puterError,
  runPuterTurn,
  toOpenAiTools,
  type OpenAiTool,
  type PuterLike,
} from '~/utils/puterChat'
import {
  CONNECT_TIMEOUT_MS,
  MODEL_TIMEOUT_MS,
  SIGN_IN_TIMEOUT_MS,
  TurnStopped,
  browserPageLife,
  guardCall,
  toolTimeout,
  type CallGuard,
} from '~/utils/turnGuard'

const props = withDefaults(
  defineProps<{
    initialPrompt?: string
    sourceTopic?: AssistantTopic
    /**
     * Inside a page's panel (`AssistantBubble`): the chat fills it, works with the page's own tools
     * and leaves out what belongs to /asistente-ia, the full screen and the list of conversations.
     */
    workspace?: AssistantWorkspace
  }>(),
  { initialPrompt: '', sourceTopic: undefined, workspace: undefined }
)
const { locale } = useI18n()

// The page's `class` goes to the chat's place in the page, which keeps its spacing whichever home the
// card is in.
defineOptions({ inheritAttrs: false })

const { xs, smAndDown } = useDisplay()
/** The buttons of the bar with their icon only. */
const compact = computed(() => smAndDown.value || !!props.workspace)

// ── Full screen ──
const baseId = useId()
const homeId = `${baseId}-home`
const stageId = `${baseId}-stage`
const fullscreen = ref(false)
/** The card's height when it left: its place keeps it, so the page does not jump back on return. */
const homeHeight = ref(0)
const cardRef = ref<ComponentPublicInstance | null>(null)
const toggleRef = ref<ComponentPublicInstance | null>(null)
const draftRef = ref<{ focus: () => void } | null>(null)
const scrollerRef = ref<HTMLElement | null>(null)
/**
 * On a phone a conversation opens in full screen, the way a messaging app does: inline, the answer
 * shares a narrow column with the page around it and the keyboard. Once the visitor leaves it, the
 * chat respects that and stays in the page.
 */
let autoExpand = !props.workspace

/**
 * Full screen is a place in the browser's history, the way a phone's modal views are: Back closes it
 * instead of leaving the site. Vuetify's own close-on-back only catches a navigation inside the app,
 * and a visitor who arrived from Google has none before this page — Back took them to Google and the
 * conversation was gone. The entry keeps vue-router's keys, so the router reads it as its own.
 */
let historyEntry = false
const ENTRY_KEY = 'assistantFullscreen'

function enterFullscreen() {
  homeHeight.value = (cardRef.value?.$el as HTMLElement | undefined)?.offsetHeight ?? 0
  fullscreen.value = true
  try {
    window.history.pushState({ ...window.history.state, [ENTRY_KEY]: true }, '')
    historyEntry = true
  } catch {
    /* without the entry, Back leaves the page, as before */
  }
}

function exitFullscreen() {
  fullscreen.value = false
}

/** Back (or a swipe) on the full-screen entry: close it, and the page stays. */
function onPopState(event: PopStateEvent) {
  if (!historyEntry || (event.state as Record<string, unknown> | null)?.[ENTRY_KEY]) return
  historyEntry = false
  fullscreen.value = false
}

onMounted(() => window.addEventListener('popstate', onPopState))
onBeforeUnmount(() => window.removeEventListener('popstate', onPopState))

watch(fullscreen, (on, was) => {
  // Closed some other way (the button, Esc, leaving): take its entry back off the history, so the
  // next Back does what the visitor expects.
  if (was && !on && historyEntry) {
    historyEntry = false
    window.history.back()
  }
  if (was && !on) autoExpand = false
  nextTick(() => {
    if (on) {
      // Where the conversation is, not its first message.
      const scroller = scrollerRef.value
      if (scroller) scroller.scrollTop = scroller.scrollHeight
      // A phone would open its keyboard over the answer.
      if (!xs.value) draftRef.value?.focus()
    } else {
      // Back to the button that opened it, without scrolling the page: the dialog already put the
      // page back where the visitor left it.
      ;(toggleRef.value?.$el as HTMLElement | undefined)?.focus({ preventScroll: true })
    }
  })
})

// Storage can throw (private mode, blocked site data): every access is guarded.
const readStored = () => {
  try {
    return localStorage.getItem(GEMINI_KEY_STORAGE) || ''
  } catch {
    return ''
  }
}
const writeStored = (value: string | null) => {
  try {
    if (value) localStorage.setItem(GEMINI_KEY_STORAGE, value)
    else localStorage.removeItem(GEMINI_KEY_STORAGE)
  } catch {
    /* storage unavailable: the key simply is not remembered */
  }
}

/** Whether it may search outside the site: the visitor's choice, kept for the next visit. */
const internet = ref(false)
watch(internet, on => {
  try {
    localStorage.setItem(INTERNET_STORAGE, on ? '1' : '0')
  } catch {
    /* storage unavailable: the choice lasts this visit */
  }
})
onMounted(() => {
  try {
    internet.value = localStorage.getItem(INTERNET_STORAGE) === '1'
  } catch {
    /* off, the default */
  }
})

// window.fetch must not be called with another object as `this`; wrap it once.
const browserFetch: typeof fetch = (input, init) => fetch(input, init)
const mcp = createMcpClient(browserFetch, props.workspace?.mcpUrl)
const page = browserPageLife()
/** The turn being answered; aborted by «Detener» or by leaving the page. */
let turn: AbortController | null = null

const provider = ref<'puter' | 'gemini' | null>(null)
const starting = ref(false)
const connectingKey = ref(false)
const busy = ref(false)
const error = ref('')
const draft = ref('')
/** The pictures of the question being written. */
const pictures = ref<ChatPicture[]>([])
const preparing = ref(false)
const ready = computed(() => !preparing.value && !!(draft.value.trim() || pictures.value.length))
const attachRef = ref<{ add: (files: File[]) => Promise<void>; pick: () => void } | null>(null)
/** The tool calls of the turn being answered, as they happen. */
const steps = ref<ChatStep[]>([])
const announcement = ref('')
const busyRow = ref<HTMLElement | null>(null)
const turnRefs = new Map<string, HTMLElement>()
const setTurnRef = (el: unknown, id: string) => {
  if (el instanceof HTMLElement) turnRefs.set(id, el)
  else turnRefs.delete(id)
}
const puterName = ref('')
const model = ref('')
/** A question brought from a directory (?q=): sent once, as soon as the chat is connected. */
const pendingPrompt = ref(props.initialPrompt)
/** The turn it belongs to, when it was already asked and the session had ended. */
let pendingId: string | undefined

let puter: PuterLike | null = null
let apiKey = ''
let geminiModels: string[] = []
let puterModels: string[] = [...PUTER_MODELS]
let instructions = ''
let declarations: FunctionDeclaration[] = []
let openAiTools: OpenAiTool[] = []

// ── The conversation on screen, and the saved ones ──

const chats = useAssistantChats()
const chat = shallowRef<AssistantChat>(blankChat(Date.now()))
const turns = computed(() => chat.value.turns)
/** Answered since the page opened: the rest came from storage, with the prices of another moment. */
const fresh = reactive(new Set<string>())
const listOpen = ref(false)
/** The conversation on screen, once it is a saved one: if it leaves the list, it was deleted. */
let listed = ''

const barActions = computed(() => [
  ...(!props.workspace && (chats.list.value.length || turns.value.length)
    ? [{ label: 'Conversaciones', icon: 'mdi-history', run: () => (listOpen.value = true) }]
    : []),
  ...(turns.value.length
    ? [{ label: 'Nueva conversación', icon: 'mdi-plus', run: () => choose('') }]
    : []),
  ...(provider.value ? [{ label: 'Salir', icon: 'mdi-logout', run: leave }] : []),
])

/** Which conversation this tab had open, for a reload. '' is a new one, on purpose. */
const OPEN_CHAT = ['cu_assistant_chat', props.workspace?.id].filter(Boolean).join(':')
function remembered(): string | null {
  try {
    return sessionStorage.getItem(OPEN_CHAT)
  } catch {
    return null
  }
}
function remember(id: string) {
  try {
    sessionStorage.setItem(OPEN_CHAT, id)
  } catch {
    /* a reload starts a new conversation; this one is in the list */
  }
}

/** Puts a conversation on screen. What this page already had of it stays: it knows more. */
function show(next: AssistantChat) {
  const mine = new Map(turns.value.map(turn => [turn.id, turn]))
  chat.value = {
    ...next,
    turns: next.turns.map(turn => {
      const own = mine.get(turn.id)
      return own?.at === turn.at ? own : turn
    }),
  }
  remember(next.turns.length ? next.id : '')
}
function setTurn(turn: ChatTurn) {
  const rest = turns.value.filter(other => other.id !== turn.id)
  chat.value = {
    ...chat.value,
    title: chat.value.title || titleFrom(turn.question),
    updatedAt: turn.at,
    turns: [...rest, turn],
  }
  remember(chat.value.id)
}

/**
 * Saves the conversation on screen, in this browser and then in the account. The turn being answered
 * is saved too, as cut: if the page closes now, the question is there with its «Reintentar».
 */
async function persist(upload: boolean) {
  const saving = chat.value
  const saved = await chats.save(saving)
  if (!saved) return
  if (chat.value === saving) show(saved)
  if (!upload) return
  const id = await chats.upload(saved.id)
  // Deleted from another device meanwhile: what was asked after that has its own conversation.
  if (id && id !== saved.id && chat.value.id === saved.id) await openChat(id)
}

function newChat() {
  chat.value = blankChat(Date.now())
  turnRefs.clear()
  error.value = ''
  remember('')
}

async function openChat(id: string): Promise<boolean> {
  try {
    const found = await chats.open(id)
    if (!found) return false
    if (chat.value.id !== found.id) turnRefs.clear()
    show(found)
    listed = found.id
    return true
  } catch {
    error.value = 'No se pudo abrir esa conversación. Revisá tu conexión y probá de nuevo.'
    return false
  }
}

/** From the list: a saved conversation, or '' for a new one. The one on screen is already saved. */
async function choose(id: string) {
  restoring = false
  error.value = ''
  if (!id) {
    newChat()
    if (!xs.value) nextTick(focusChat)
    return
  }
  if (id === chat.value.id && turns.value.length) return
  if (!(await openChat(id))) return
  announcement.value = `Conversación abierta: ${chat.value.title}`
  scrollToEnd()
}
/** To the box where one writes; before connecting there is none, and the bar has the chat's buttons. */
function focusChat() {
  if (draftRef.value) draftRef.value.focus()
  else (toggleRef.value?.$el as HTMLElement | undefined)?.focus({ preventScroll: true })
}
function scrollToEnd() {
  const last = turns.value[turns.value.length - 1]
  if (last) scrollTo(() => turnRefs.get(last.id) ?? null, 'start')
}

/**
 * On opening the page: the conversation this tab had, or the last one if it is from today. A question
 * that arrives with the visitor starts its own. It may take a moment (the session, the account), so
 * it gives up as soon as the visitor does anything.
 */
let restoring = !props.initialPrompt
const RESTORE_WITHIN_MS = 6_000
const RESUME_WITHIN_MS = 12 * 60 * 60_000
const openedAt = Date.now()
async function restore() {
  if (!restoring || turns.value.length) return
  // In a page, only the conversation of this tab: the last one may be about anything else.
  const id = remembered() ?? (props.workspace ? '' : null)
  if (id === '' || Date.now() - openedAt > RESTORE_WITHIN_MS || draft.value) {
    restoring = false
    return
  }
  const row = chats.list.value.find(item =>
    id ? item.id === id : openedAt - item.updatedAt < RESUME_WITHIN_MS
  )
  if (!row) return
  restoring = false
  await openChat(row.id)
}

/** What another tab or device did to the conversation on screen: it grew, got a name, was deleted. */
async function followList() {
  const { id, updatedAt, renamedAt } = chat.value
  if (busy.value || !turns.value.length) return
  const row = chats.list.value.find(item => item.id === id)
  if (row) {
    listed = id
    if (row.updatedAt > updatedAt || row.renamedAt > renamedAt) await openChat(id)
  } else if (listed === id) newChat()
}
watch(chats.list, async () => {
  await restore()
  await followList()
})
watch(busy, () => void followList())

/** Signing out, or into another account: its conversation leaves the screen with it. */
watch(chats.account, (_, before) => {
  if (!before) return
  turn?.abort(new TurnStopped())
  newChat()
})

// One question about the site first: it is what the assistant does that a directory filter cannot.
// Then one per directory, and the market the site is named after.
const KICKER: Record<AiPromptExample['vertical'], { kicker: string; icon: string }> = {
  sitio: { kicker: 'Guías', icon: FAMILY_ICON.sitio },
  alquileres: { kicker: 'Alquileres', icon: FAMILY_ICON.alquileres },
  autos: { kicker: 'Autos', icon: FAMILY_ICON.autos },
  computadoras: { kicker: 'Computadoras', icon: FAMILY_ICON.computadoras },
  productos: { kicker: 'Productos', icon: FAMILY_ICON.productos },
}
const baseSuggestions = [
  ...[
    AI_PROMPT_EXAMPLES.find(e => e.vertical === 'sitio'),
    ...AI_PROMPT_EXAMPLES.filter((_, i) => [3, 4, 7].includes(i)),
  ].flatMap(e => (e ? [{ text: e.text, ...KICKER[e.vertical] }] : [])),
  {
    text: '¿Dónde conviene comprar dólares hoy, y cómo vino el dólar este mes?',
    kicker: 'Cotizaciones',
    icon: FAMILY_ICON.cambio,
  },
  // Six, so the grid closes on two full rows of three.
  ...AI_PROMPT_EXAMPLES.filter(e => e.vertical === 'sitio')
    .slice(1, 2)
    .map(e => ({ text: e.text, ...KICKER[e.vertical] })),
]

// Arriving from a directory (`?topic=`), its own question goes first; the grid stays at six.
const suggestions = computed(() => {
  if (props.workspace) return props.workspace.suggestions
  const lang = locale.value === 'en' || locale.value === 'pt' ? locale.value : 'es'
  const contextQuestion = props.sourceTopic
    ? assistantCtaMessages[lang].q[props.sourceTopic]
    : undefined
  if (!contextQuestion) return baseSuggestions
  return [
    { text: contextQuestion, kicker: 'Tu búsqueda', icon: 'mdi-magnify' },
    ...baseSuggestions.filter(s => s.text !== contextQuestion),
  ].slice(0, 6)
})

// A new directory link may reuse this component. Preserve a running answer and let the
// visitor send the new question explicitly when already connected.
watch(
  () => props.initialPrompt,
  value => {
    const question = readAssistantPrompt(value)
    if (!question) return
    restoring = false
    // The question starts its own conversation; the one on screen is in the list.
    if (!busy.value) newChat()
    if (provider.value) draft.value = question
    else pendingPrompt.value = question
  }
)
const connectionLabel = computed(() =>
  provider.value === 'puter'
    ? `Conectado${puterName.value ? ` como ${puterName.value}` : ''} · ${model.value}`
    : `Conectado con tu clave de Gemini · ${model.value}`
)

/** Tools and instructions come from the MCP, whichever model answers. */
async function loadTools() {
  if (declarations.length) return
  const [init, tools] = await guardCall(
    signal => Promise.all([mcp.initialize(signal), mcp.listTools(signal)]),
    {
      timeoutMs: CONNECT_TIMEOUT_MS,
      timeoutMessage: 'El buscador del sitio no respondió. Probá de nuevo en un momento.',
      page,
    }
  )
  instructions = `${CHAT_INSTRUCTIONS}\n\n${init.instructions}`
  const all = [...(props.workspace?.tools ?? []), ...(tools as McpTool[])]
  declarations = toFunctionDeclarations(all)
  openAiTools = toOpenAiTools(all)
}

/**
 * The one-button path. signIn opens a popup, so it runs straight from the click; puter.js is
 * preloaded on mount so there is nothing to wait for before it.
 */
async function startPuter() {
  starting.value = true
  error.value = ''
  // Which step failed decides the message: a closed popup is not "the AI did not answer".
  let phase: 'load' | 'signin' | 'tools' = 'load'
  try {
    const client = (puter ??= await guardCall(loadPuter, {
      timeoutMs: CONNECT_TIMEOUT_MS,
      timeoutMessage: 'Puter tardó demasiado en cargar. Revisá tu conexión y probá de nuevo.',
    }))
    phase = 'signin'
    const signedIn = client.auth.isSignedIn()
    const user = await guardCall(
      () =>
        signedIn ? client.auth.getUser() : client.auth.signIn({ attempt_temp_user_creation: true }),
      {
        timeoutMs: signedIn ? CONNECT_TIMEOUT_MS : SIGN_IN_TIMEOUT_MS,
        timeoutMessage: 'No se completó el ingreso.',
      }
    )
    puterName.value = user?.is_temp ? '' : user?.username || ''
    phase = 'tools'
    await loadTools()
    model.value = puterModels[0] ?? ''
    provider.value = 'puter'
    sendPending()
  } catch (e) {
    error.value =
      phase === 'signin'
        ? 'No se completó el ingreso. Tocá «Empezar» para intentar de nuevo.'
        : e instanceof PuterChatError || phase === 'tools'
          ? (e as Error).message || 'El buscador no respondió; probá de nuevo.'
          : e instanceof Error
            ? e.message
            : puterError(e).message
  } finally {
    starting.value = false
  }
}

async function connectGemini(key: string, keep = false) {
  if (!key) return
  connectingKey.value = true
  error.value = ''
  try {
    const [available] = await Promise.all([listGeminiModels(browserFetch, key), loadTools()])
    if (!available.length)
      throw new Error('Tu clave no tiene acceso a ningún modelo Flash de Gemini.')
    geminiModels = available
    apiKey = key
    model.value = available[0]!
    if (keep) writeStored(key)
    provider.value = 'gemini'
    sendPending()
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
    // A remembered key Google now rejects would fail on every visit; a network hiccup would not.
    if (e instanceof GeminiError && [400, 401, 403].includes(e.status) && key === readStored())
      writeStored(null)
  } finally {
    connectingKey.value = false
  }
}

// ── Pictures ──

/** Text copied from a document may bring a picture of itself along: there the text is what is meant. */
function onPaste(event: ClipboardEvent) {
  const files = [...(event.clipboardData?.files ?? [])]
  if (!files.length || event.clipboardData?.getData('text/plain')) return
  event.preventDefault()
  void attachRef.value?.add(files)
}
const dropping = ref(false)
const bringsFiles = (event: DragEvent) =>
  !!provider.value && !!event.dataTransfer?.types.includes('Files')
function onDrag(event: DragEvent) {
  if (!bringsFiles(event)) return
  event.preventDefault()
  dropping.value = true
}
function onDragLeave(event: DragEvent) {
  const card = cardRef.value?.$el as HTMLElement | undefined
  if (!card?.contains(event.relatedTarget as Node | null)) dropping.value = false
}
function onDrop(event: DragEvent) {
  dropping.value = false
  if (!bringsFiles(event)) return
  event.preventDefault()
  void attachRef.value?.add([...event.dataTransfer!.files])
}
watch(chats.noRoom, full => {
  if (full)
    error.value =
      'Este navegador no tiene lugar para guardar la imagen: la ves ahora, pero no cuando vuelvas.'
})

/** What is written, with its pictures. */
function submit() {
  if (!ready.value || busy.value || !provider.value) return
  const attached = pictures.value
  pictures.value = []
  void send(draft.value, newChatId(), attached)
}

/** A ready question: before connecting, it waits for the sign-in that its own click opens. */
function ask(text: string) {
  if (provider.value) {
    void send(text)
    return
  }
  pendingPrompt.value = text
  void startPuter()
}

/** Asks `text`; with the id of a turn, asks it again with the pictures it had. */
async function send(text: string, id = newChatId(), attached: ChatPicture[] = []) {
  const question = text.trim()
  const images =
    turns.value.find(other => other.id === id)?.images ??
    attached.map(({ data: _, ...image }) => image)
  if (!(question || images.length) || busy.value || !provider.value) return
  restoring = false
  const before = turns.value.filter(other => other.id !== id)
  if (xs.value && autoExpand && !fullscreen.value) enterFullscreen()
  if (question === draft.value.trim()) draft.value = ''
  error.value = ''
  const askedAt = Date.now()
  const asked: ChatTurn = {
    id,
    question,
    ...(images.length ? { images } : {}),
    askedAt,
    at: askedAt,
  }
  void chats.attach(attached)
  setTurn(asked)
  const chatId = chat.value.id
  busy.value = true
  steps.value = []
  void persist(false)
  scrollTo(() => busyRow.value, 'nearest')
  // Every call of the turn is kept twice: as a progress line while it runs, and with its
  // structured result for the cards drawn under the answer.
  const calls: ToolCallRecord[] = []
  const { signal } = (turn = new AbortController())
  const guard: CallGuard = run =>
    guardCall(run, {
      timeoutMs: MODEL_TIMEOUT_MS,
      timeoutMessage: 'La IA no contestó después de un minuto y medio.',
      signal,
      page,
    })
  // Outside the site: the links of the conversation and, if the visitor turned it on, a search engine.
  const links = new LinkBook()
  links.add(question, ...before.map(turn => turn.question))
  links.addFound(before.map(turn => turn.answer?.blocks))
  const web = props.workspace
    ? null
    : createWebTurn({
        engine:
          provider.value === 'puter' && puter
            ? puterWeb(puter)
            : geminiWeb(browserFetch, apiKey, geminiModels),
        internet: internet.value,
        links,
        siteTool: (name, args, callSignal) => mcp.callTool(name, args, callSignal),
      })
  const webTools = web ? [READ_LINK_TOOL, ...(internet.value ? [WEB_SEARCH_TOOL] : [])] : []
  const callTool = async (name: string, args: Record<string, unknown>) => {
    const own = props.workspace?.statuses[name]
    const outside = web?.handles(name)
    const settle = trackStep(steps, name, own ?? TOOL_STATUS[name] ?? `Consultando ${name}`)
    try {
      const result = await guardCall(
        callSignal =>
          own
            ? props.workspace!.call(name, args, callSignal)
            : outside
              ? web!.call(name, args, callSignal)
              : mcp.callTool(name, args, callSignal),
        {
          timeoutMs: toolTimeout(name),
          timeoutMessage: outside
            ? 'La página o el buscador de internet no respondió a tiempo.'
            : 'El buscador del sitio no respondió a tiempo.',
          signal,
          page,
        }
      )
      calls.push({ name, args, data: result.data, isError: result.isError })
      if (!outside && !result.isError) links.addFound(result.data, args)
      settle(result.isError ? 'error' : 'done')
      return result
    } catch (e) {
      settle('error')
      throw e
    }
  }
  const contextualInstructions = [
    instructions,
    assistantDirectoryContext(props.sourceTopic),
    web && webInstructions(internet.value),
    props.workspace?.instructions(),
    todayNote(askedAt),
    staleNote(before, askedAt),
    languageRule(
      question,
      before.map(turn => turn.question)
    ),
  ]
    .filter(Boolean)
    .join('\n\n')
  /** Later than the question even within its millisecond: the newest version of a turn is the one kept. */
  const later = () => Math.max(Date.now(), askedAt + 1)
  /** False when the visitor signed out meanwhile: the answer belongs to a chat that left. */
  const onScreen = () => chat.value.id === chatId
  try {
    const asking = await guard(readPictures)
    const { text: said, trace } =
      provider.value === 'puter' && puter ? await askPuter(asking) : await askGemini(asking)
    if (!onScreen()) return
    const answer = said || 'No tengo una respuesta para eso; probá reformularlo.'
    const blocks = buildChatBlocks(calls, answer)
    const at = later()
    fresh.add(id)
    setTurn({
      ...asked,
      at,
      answer: {
        text: answer,
        at,
        model: `${provider.value}:${model.value}`,
        blocks,
        followUps: followUps(blocks, question),
        families: [...new Set(calls.map(call => toolFamily(call.name)))],
        trace,
      },
    })
    const shown = blocks.length
      ? ` Debajo, ${blocks.length === 1 ? 'un bloque' : `${blocks.length} bloques`} con lo que encontró.`
      : ''
    announcement.value = `${plainAnswer(answer)}${shown}`
    // A long answer with cards is read from its top, not from its last line.
    scrollTo(() => turnRefs.get(id) ?? null, 'start')
  } catch (e) {
    if (!onScreen()) return
    const reason = e instanceof Error ? e.message : String(e)
    if (e instanceof PuterChatError && e.needsSignIn) {
      // Back to the button: the question waits there and is sent as soon as the visitor is in.
      pendingPrompt.value = question
      pendingId = id
      puter?.auth.signOut()
      provider.value = null
    }
    setTurn({ ...asked, at: later(), unanswered: reason })
    announcement.value = `${reason} Tu pregunta quedó sin respuesta; podés reintentar.`
  } finally {
    turn = null
    busy.value = false
    steps.value = []
    if (onScreen()) void persist(true)
  }

  /** What the model gets: the question with its pictures, and the last ones of the turns before. */
  interface Asking {
    userText: string
    images: string[]
    earlier: Map<string, string>
  }
  async function readPictures(): Promise<Asking> {
    const read = async (ids: string[]) =>
      (await Promise.all(ids.map(async picture => [picture, await chats.image(picture)]))).filter(
        (entry): entry is [string, string] => !!entry[1]
      )
    const mine = await read(images.map(image => image.id))
    return {
      userText: askedText(asked, mine.length),
      images: mine.map(([, data]) => data),
      earlier: new Map(await read(imagesToResend(before, mine.length))),
    }
  }
  async function askPuter({ earlier, ...question }: Asking) {
    const history = modelHistory(before, `puter:${puterModels[0]}`, earlier)
    const result = await runPuterTurn({
      puter: puter!,
      models: puterModels,
      messages: history,
      ...question,
      system: contextualInstructions,
      tools: [...openAiTools, ...toOpenAiTools(webTools)],
      callTool,
      guard,
    })
    model.value = result.model
    // The conversation starts with the instructions, and ends the history with the question.
    return { text: result.text, trace: result.messages.slice(history.length + 2) }
  }
  async function askGemini({ earlier, ...question }: Asking) {
    const history = toGemini(modelHistory(before, `gemini:${geminiModels[0]}`, earlier))
    const result = await runChatTurn({
      fetch: browserFetch,
      apiKey,
      models: geminiModels,
      history,
      ...question,
      systemInstruction: contextualInstructions,
      declarations: [...declarations, ...toFunctionDeclarations(webTools)],
      callTool,
      guard,
    })
    model.value = result.model
    return { text: result.text, trace: geminiTrace(result.history, history.length + 1) }
  }
}

/** Ends the turn now. The question stays, marked, with «Reintentar». */
function stop() {
  turn?.abort(new TurnStopped())
  // The button that had the focus is gone: back to the box, except on a phone (its keyboard).
  if (!xs.value) nextTick(() => draftRef.value?.focus())
}

onBeforeUnmount(() => turn?.abort(new TurnStopped(INTERRUPTED)))

function sendPending() {
  const text = pendingPrompt.value
  if (!text && !pendingId) return
  pendingPrompt.value = ''
  void send(text, pendingId)
  pendingId = undefined
  // A reload must not ask again on the visitor's quota. history.replaceState keeps the router's
  // state and does not scroll, unlike router.replace.
  try {
    const url = new URL(window.location.href)
    if (url.searchParams.has('q')) {
      url.searchParams.delete('q')
      replaceUrlInPlace(url.pathname + url.search + url.hash)
    }
  } catch {
    /* the address bar keeps the question; nothing else depends on it */
  }
}

/** Bring a turn into view once it renders; instant when the visitor asked for less motion. */
function scrollTo(target: () => HTMLElement | null, block: ScrollLogicalPosition) {
  nextTick(() => {
    const el = target()
    if (!el) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ block, behavior: reduced ? 'auto' : 'smooth' })
  })
}

function leave() {
  fullscreen.value = false
  if (provider.value === 'puter') puter?.auth.signOut()
  else writeStored(null)
  apiKey = ''
  puterModels = [...PUTER_MODELS]
  provider.value = null
  newChat()
}

onMounted(async () => {
  const stored = readStored()
  if (stored) {
    await connectGemini(stored)
    return
  }
  // Preload puter.js so the click can open the sign-in popup at once; a returning visitor who is
  // still signed in goes straight to the chat.
  try {
    puter = await loadPuter()
    if (puter.auth.isSignedIn()) await startPuter()
  } catch {
    /* the button retries the load and shows the error */
  }
})
</script>
<style scoped>
/* A feature surface (16px). Visible overflow: the composer sticks to the bottom of the viewport,
   and a sticky child of an `overflow: hidden` card never sticks. */
.chat-card {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 16px;
  overflow: visible;
}

/* ── The connected chat ── */
.chat {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.chat-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}
.chat-bar > .v-btn {
  flex-shrink: 0;
}
/* Takes what the buttons leave: a long title is cut, it does not push one of them to a second row. */
.chat-heading {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  min-width: 0;
}
.chat-title {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  max-width: 100%;
  font-size: 1rem;
  font-weight: 700;
  color: rgb(var(--v-theme-on-surface));
}
/* One line, cut: the whole name is in the list. */
.chat-title-text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.chat-title :deep(svg) {
  flex-shrink: 0;
  color: rgb(var(--v-theme-link));
}
/* Stuck under the app bar once there is a conversation to scroll, like the composer at the bottom:
   in a long conversation in the page the full-screen button (and «Nueva conversación») would
   otherwise be a long scroll away. */
.chat-bar.docked {
  position: sticky;
  top: var(--cu-header-offset);
  transition: top var(--cu-header-motion);
  z-index: 2;
  margin-inline: -16px;
  padding: 8px 16px;
  background: rgb(var(--v-theme-surface));
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.chat-status {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.chat-status-dot {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgb(var(--v-theme-success));
}
.chat-status-text {
  min-width: 0;
}

.welcome {
  padding: 8px 0 24px;
}
.welcome-mark,
.avatar {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), 0.12);
  color: rgb(var(--v-theme-link));
}
.welcome-mark {
  width: 48px;
  height: 48px;
  margin-bottom: 16px;
}
.welcome-title {
  margin: 0;
}
.welcome-lead {
  margin: 4px 0 0;
  font-size: 0.95rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.76);
}
.ideas {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
  gap: 8px;
  margin: 24px 0 0;
  padding: 0;
  list-style: none;
}
.ideas li {
  min-width: 0;
}
.idea {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  height: 100%;
  padding: 16px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  text-align: left;
  cursor: pointer;
  transition:
    border-color 160ms ease-out,
    box-shadow 180ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.idea:hover {
  border-color: rgb(var(--v-theme-primary));
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15);
}
.idea-kicker {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.0333em;
  color: rgb(var(--v-theme-link));
}
.idea-text {
  font-size: 0.875rem;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.log {
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
}
.log:empty {
  display: none;
}
.turn {
  display: flex;
  gap: 12px;
  min-width: 0;
  /* Under the app bar and the chat's own (.chat-bar.docked), or an answer starts behind them. */
  scroll-margin-top: calc(var(--cu-header-height) + 80px);
}
.bubble {
  max-width: 85%;
  padding: 12px 16px;
  border-radius: 16px 16px 4px 16px;
  background: rgba(var(--v-theme-primary), 0.12);
  font-size: 0.95rem;
  line-height: 1.5;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.turn.user {
  flex-direction: column;
  align-items: flex-end;
}
.unanswered {
  max-width: 85%;
}
.avatar {
  width: 32px;
  height: 32px;
}
/* Breathing while it works: the only motion in the chat that is not a hover. */
.avatar.working {
  animation: breathe 1.6s ease-in-out infinite;
}
@keyframes breathe {
  50% {
    background: rgba(var(--v-theme-primary), 0.24);
  }
}
.turn-body {
  flex: 1;
  min-width: 0;
  padding-top: 4px;
}
.chat-error {
  margin-top: 16px;
}

/* Docked to the bottom of the viewport once there is a conversation to scroll; before, it sits
   after the suggestions instead of covering them. */
.composer {
  display: flex;
  flex-direction: column;
  margin-top: 24px;
  padding: 12px 0 calc(12px + env(safe-area-inset-bottom, 0px));
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  background: rgb(var(--v-theme-surface));
}
.composer.docked {
  position: sticky;
  bottom: 0;
  z-index: 2;
}
.composer-row {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}
.composer-options {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  margin-top: 4px;
}
.composer-hint {
  flex: 1 1 200px;
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
/* A picture dragged over the chat lands in the question. */
.chat-card.is-dropping {
  outline: 2px dashed rgb(var(--v-theme-primary));
  outline-offset: -4px;
}
/* In a page's panel (`AssistantBubble`) the chat takes the panel's height, laid out as in full
   screen. */
.chat-home.is-embedded {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
}
/* ── Full screen: a bar, a scrolling conversation and the composer, the way a messaging app is laid
   out. The column keeps the page's reading measure (880px) and the bars span the screen; the gutter
   grows instead of the text, so a wide monitor does not turn every answer into one long line. ── */
.chat-stage {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: rgb(var(--v-theme-surface));
}
.chat-card.is-fullscreen {
  --gutter: max(16px, calc((100% - 880px) / 2));
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  border: 0;
  border-radius: 0;
  overflow: hidden;
}
.is-fullscreen .connect {
  flex-shrink: 0;
  max-height: 60%;
  overflow-y: auto;
  padding: 24px var(--gutter);
}
.is-fullscreen .chat {
  flex: 1;
  min-height: 0;
}
.is-fullscreen .chat-bar,
.is-fullscreen .chat-bar.docked {
  position: static;
  flex-shrink: 0;
  margin: 0;
  padding: calc(8px + env(safe-area-inset-top, 0px)) var(--gutter) 8px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.is-fullscreen .chat-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 24px var(--gutter);
}
.is-fullscreen .turn {
  scroll-margin-top: 16px;
}
.is-fullscreen .chat-error {
  flex-shrink: 0;
  margin: 8px var(--gutter) 0;
}
.is-fullscreen .composer,
.is-fullscreen .composer.docked {
  position: static;
  flex-shrink: 0;
  margin: 0;
  padding: 12px var(--gutter) calc(12px + env(safe-area-inset-bottom, 0px));
}

/* A phone, or a panel as narrow as one. */
/* The status keeps one line under the title, cut with an ellipsis; the whole of it is its tooltip. */
.is-narrow .chat-bar {
  gap: 4px;
}
.is-narrow .chat-heading {
  flex-direction: column;
  align-items: flex-start;
  flex-wrap: nowrap;
  gap: 0;
}
.is-narrow .chat-status {
  max-width: 100%;
  gap: 6px;
  font-size: 0.75rem;
}
.is-narrow .chat-status-text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.is-narrow.is-fullscreen .chat-bar,
.is-narrow.is-fullscreen .chat-bar.docked {
  padding-top: calc(4px + env(safe-area-inset-top, 0px));
  padding-bottom: 4px;
}
.is-narrow .bubble,
.is-narrow .unanswered {
  max-width: 92%;
}
/* On a phone the answer and its carousels take the whole width; the mark rides above them. */
.is-narrow .turn.assistant {
  flex-direction: column;
  gap: 8px;
}
.is-narrow .turn.assistant .avatar {
  width: 28px;
  height: 28px;
}
.is-narrow .turn-body {
  padding-top: 0;
}
@media (prefers-reduced-motion: reduce) {
  .avatar.working {
    animation: none;
  }
}
</style>
