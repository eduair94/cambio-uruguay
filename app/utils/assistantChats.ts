// A saved conversation of /asistente-ia: its shape, its limits and how two copies of it become one.
// The browser (utils/assistantChatDb.ts) and the account (server/api/me/chats) keep this same record
// and use these same functions, so neither can write what the other would refuse to read.
//
// PURE: no Vue, no DOM, no database.
import type { ChatBlock, ToolFamily } from './chatResults'
import type { OpenAiMessage, OpenAiToolCall } from './puterChat'

export const CHAT_VERSION = 1

/** One question and its answer. The unit two copies of a chat are merged by. */
export interface ChatTurn {
  id: string
  /** '' when the visitor sent only pictures. */
  question: string
  images?: ChatImage[]
  askedAt: number
  /** Last change of the turn: asked, answered, cut. The newest of two copies wins. */
  at: number
  /** A question without an answer: why, as the visitor reads it. */
  unanswered?: string
  answer?: ChatAnswer
}

/** A picture the visitor sent. The chat only names it: its bytes are kept apart (utils/assistantImages.ts). */
export interface ChatImage {
  id: string
  width: number
  height: number
}

export interface ChatAnswer {
  text: string
  /** When the site was read: the prices on the cards are from then. */
  at: number
  /** `puter:<model>` or `gemini:<model>`: only the same one gets its thought signatures back. */
  model: string
  /** What the turn's tools returned, drawn as cards (utils/chatResults.ts). */
  blocks?: ChatBlock[]
  followUps?: string[]
  /** The parts of the site it read, in the order it read them. */
  families?: ToolFamily[]
  /** The model's own side of the turn, tool calls and results included (utils/assistantHistory.ts). */
  trace?: OpenAiMessage[]
}

export interface AssistantChat {
  v: typeof CHAT_VERSION
  id: string
  title: string
  /** When the visitor named it; 0 while the title is the first question. */
  renamedAt: number
  createdAt: number
  /** Last question or answer. */
  updatedAt: number
  turns: ChatTurn[]
}

export type ChatSummary = Pick<
  AssistantChat,
  'id' | 'title' | 'renamedAt' | 'createdAt' | 'updatedAt'
>

/**
 * The limits, the same in the browser and in the account. A turn with cards weighs 10–40 KB, so half
 * a megabyte is a conversation of dozens of answers, and fifty of them stay under what a browser
 * gives a site and a Mongo document holds. Six months without a word is a search that ended.
 */
export const MAX_CHATS = 50
export const MAX_CHAT_BYTES = 500_000
export const MAX_TURNS = 200
export const MAX_TURN_IMAGES = 3
export const CHAT_MAX_AGE_MS = 180 * 86_400_000
/** Older turns keep their text and cards; the model reads them as question and answer. */
export const TRACED_TURNS = 6

export const TITLE_MAX = 80
const QUESTION_MAX = 8_000
const ANSWER_MAX = 40_000
const TOOL_TEXT_MAX = 24_000

export const INTERRUPTED =
  'La respuesta se cortó: la página se cerró o se recargó antes de que llegara.'

/** Two devices rarely agree to the second. */
const CLOCK_SLACK_MS = 10 * 60_000

const ID = /^[a-z0-9-]{8,64}$/i
export const isChatId = (value: unknown): value is string =>
  typeof value === 'string' && ID.test(value)

export function newChatId(): string {
  // randomUUID only exists on https and localhost.
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

export function blankChat(now: number, id = newChatId()): AssistantChat {
  return { v: CHAT_VERSION, id, title: '', renamedAt: 0, createdAt: now, updatedAt: now, turns: [] }
}

const oneLine = (text: string) =>
  text
    .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** A name typed by the visitor, or '' when there is nothing in it. */
export const cleanTitle = (raw: unknown): string =>
  typeof raw === 'string' ? oneLine(raw).slice(0, TITLE_MAX).trim() : ''

/** The first question, cut at a word: naming a chat does not cost the visitor a call to the model. */
export function titleFrom(question: string): string {
  const text = oneLine(question) || 'Imagen'
  if (text.length <= 60) return text
  const cut = text.slice(0, 60)
  const space = cut.lastIndexOf(' ')
  return `${(space > 30 ? cut.slice(0, space) : cut).replace(/[\s,;:.¿¡(-]+$/, '')}…`
}

export const summaryOf = ({
  id,
  title,
  renamedAt,
  createdAt,
  updatedAt,
}: ChatSummary): ChatSummary => ({ id, title, renamedAt, createdAt, updatedAt })

/** Newest activity first; the id settles a tie, so two devices list the same order. */
export const byActivity = (a: ChatSummary, b: ChatSummary) =>
  b.updatedAt - a.updatedAt || (a.id < b.id ? -1 : 1)

export const isExpired = (chat: { updatedAt: number }, now: number) =>
  now - chat.updatedAt > CHAT_MAX_AGE_MS

// ── Reading a record nobody can vouch for: another version, a corrupt store, a request body ─────

const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.slice(0, max) : ''
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const record = (value: unknown): Record<string, unknown> | undefined =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined

const LINK_FIELDS = new Set(['url', 'moreUrl', 'image'])
const FORBIDDEN_FIELDS = new Set(['__proto__', 'constructor', 'prototype'])

/** Plain data only: bounded, with ordinary field names and links that open a page. */
function plain(value: unknown, depth = 0): unknown {
  if (typeof value === 'string') return value.slice(0, 2_000)
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'boolean' || value === null) return value
  if (depth > 6) return null
  if (Array.isArray(value)) return value.slice(0, 400).map(item => plain(item, depth + 1))
  const source = record(value)
  if (!source) return null
  const out: Record<string, unknown> = {}
  for (const [name, item] of Object.entries(source)) {
    if (!/^\w{1,40}$/.test(name) || FORBIDDEN_FIELDS.has(name) || item === undefined) continue
    if (LINK_FIELDS.has(name) && !/^(?:https?:\/)?\//i.test(String(item))) continue
    out[name] = plain(item, depth + 1)
  }
  return out
}

/** The list each kind of block draws; without it the component has nothing to loop over. */
const BLOCK_LIST: Record<ChatBlock['kind'], string | null> = {
  cards: 'cards',
  rates: 'houses',
  series: 'points',
  links: 'items',
  searches: 'items',
  quote: null,
}

function readBlock(raw: unknown): ChatBlock[] {
  const block = record(plain(raw))
  if (!block || !Object.hasOwn(BLOCK_LIST, String(block.kind))) return []
  const field = BLOCK_LIST[block.kind as ChatBlock['kind']]
  if (field) {
    const items = list(block[field]).filter(record) as Record<string, unknown>[]
    if (!items.length) return []
    block[field] =
      block.kind === 'cards'
        ? items.map(card => ({ ...card, facts: list(card.facts), badges: list(card.badges) }))
        : block.kind === 'searches'
          ? items.map(item => ({ ...item, filters: list(item.filters) }))
          : items
  }
  return [block as unknown as ChatBlock]
}

function readToolCall(raw: unknown): OpenAiToolCall[] {
  const call = record(raw)
  const fn = record(call?.function)
  const id = text(call?.id, 200)
  const name = text(fn?.name, 100)
  if (!id || !name) return []
  return [{ id, type: 'function', function: { name, arguments: text(fn?.arguments, 8_000) } }]
}

/**
 * The model's side of a turn, or nothing. A provider answers 400 to a tool call without its result
 * (or the reverse), so a damaged trace is dropped and the turn travels as question and answer.
 * Thought signatures are not kept: they only serve the session that got them.
 */
export function readTrace(raw: unknown): OpenAiMessage[] | undefined {
  const messages: OpenAiMessage[] = []
  let open = new Set<string>()
  for (const item of list(raw).slice(0, 80)) {
    const message = record(item)
    if (message?.role === 'assistant' && !open.size) {
      const calls = list(message.tool_calls).slice(0, 20).flatMap(readToolCall)
      open = new Set(calls.map(call => call.id))
      if (open.size !== list(message.tool_calls).length) return undefined
      messages.push({
        role: 'assistant',
        content: text(message.content, ANSWER_MAX) || null,
        ...(calls.length ? { tool_calls: calls } : {}),
      })
    } else if (message?.role === 'tool' && open.delete(String(message.tool_call_id))) {
      messages.push({
        role: 'tool',
        tool_call_id: String(message.tool_call_id),
        content: text(message.content, TOOL_TEXT_MAX),
      })
    } else return undefined
  }
  return messages.length && !open.size ? messages : undefined
}

function readAnswer(raw: unknown, time: (value: unknown) => number): ChatAnswer | undefined {
  const answer = record(raw)
  const said = text(answer?.text, ANSWER_MAX)
  if (!answer || !said) return undefined
  const blocks = list(answer.blocks).slice(0, 12).flatMap(readBlock)
  const followUps = list(answer.followUps)
    .slice(0, 6)
    .map(q => text(q, 300))
    .filter(Boolean)
  const families = list(answer.families)
    .slice(0, 12)
    .map(f => text(f, 40)) as ToolFamily[]
  const trace = readTrace(answer.trace)
  return {
    text: said,
    at: time(answer.at),
    model: text(answer.model, 100),
    ...(blocks.length ? { blocks } : {}),
    ...(followUps.length ? { followUps } : {}),
    ...(families.length ? { families } : {}),
    ...(trace ? { trace } : {}),
  }
}

function readImages(raw: unknown): ChatImage[] {
  const side = (value: unknown) => Math.min(Math.max(Math.round(Number(value)) || 1, 1), 10_000)
  const images = new Map<string, ChatImage>()
  for (const item of list(raw)) {
    const image = record(item)
    if (image && isChatId(image.id))
      images.set(image.id, {
        id: image.id,
        width: side(image.width),
        height: side(image.height),
      })
  }
  return [...images.values()].slice(0, MAX_TURN_IMAGES)
}

/** A chat out of untrusted data, within every limit; null when it is not one. */
export function readChat(raw: unknown, now: number): AssistantChat | null {
  const source = record(raw)
  if (!source || source.v !== CHAT_VERSION || !isChatId(source.id)) return null
  // A clock years ahead must not keep a chat on top of the list, or alive, for years.
  const time = (value: unknown) =>
    typeof value === 'number' && value > 0 && Number.isFinite(value)
      ? Math.min(Math.round(value), now + CLOCK_SLACK_MS)
      : 0
  const turns = new Map<string, ChatTurn>()
  for (const item of list(source.turns).slice(-MAX_TURNS)) {
    const turn = record(item)
    const question = text(turn?.question, QUESTION_MAX).trim()
    const images = readImages(turn?.images)
    if (!turn || !isChatId(turn.id) || (!question && !images.length)) continue
    const answer = readAnswer(turn.answer, time)
    turns.set(turn.id, {
      id: turn.id,
      question,
      ...(images.length ? { images } : {}),
      askedAt: time(turn.askedAt),
      at: time(turn.at),
      ...(answer ? { answer } : { unanswered: text(turn.unanswered, 400) || INTERRUPTED }),
    })
  }
  if (!turns.size) return null
  const ordered = [...turns.values()].sort(byAsked)
  const updatedAt = time(source.updatedAt) || Math.max(...ordered.map(turn => turn.at))
  return fitChat({
    v: CHAT_VERSION,
    id: source.id,
    title: cleanTitle(source.title) || titleFrom(ordered[0]!.question),
    renamedAt: time(source.renamedAt),
    createdAt: time(source.createdAt) || updatedAt,
    updatedAt,
    turns: ordered,
  })
}

const byAsked = (a: ChatTurn, b: ChatTurn) => a.askedAt - b.askedAt || (a.id < b.id ? -1 : 1)

// ── Size ────────────────────────────────────────────────────────────────────────────────────────

const encoder = new TextEncoder()
export const jsonBytes = (value: unknown): number => encoder.encode(JSON.stringify(value)).length

/**
 * Brings a chat under its limit losing the least first: the model's notes on old searches, then the
 * cards of the oldest answers, and only then the oldest turns.
 */
export function fitChat(chat: AssistantChat, maxBytes = MAX_CHAT_BYTES): AssistantChat {
  const turns = chat.turns.slice(-MAX_TURNS).map((turn, index, all) => {
    if (!turn.answer?.trace || index >= all.length - TRACED_TURNS) return turn
    return { ...turn, answer: { ...turn.answer, trace: undefined } }
  })
  const sizes = turns.map(jsonBytes)
  let total = jsonBytes({ ...chat, turns: [] }) + sizes.reduce((sum, size) => sum + size + 1, 0)
  const lighten = (index: number, turn: ChatTurn) => {
    const size = jsonBytes(turn)
    total += size - sizes[index]!
    sizes[index] = size
    turns[index] = turn
  }
  for (const field of ['trace', 'blocks'] as const)
    for (let i = 0; i < turns.length - 1 && total > maxBytes; i++) {
      const turn = turns[i]!
      if (turn.answer?.[field])
        lighten(i, { ...turn, answer: { ...turn.answer, [field]: undefined } })
    }
  let first = 0
  while (total > maxBytes && first < turns.length - 1) total -= sizes[first++]! + 1
  return { ...chat, turns: turns.slice(first) }
}

// ── Two copies ──────────────────────────────────────────────────────────────────────────────────

/** The same turn in two copies: the one that changed last, and an answer over a question left open. */
const newestTurn = (a: ChatTurn, b: ChatTurn) => {
  if (a.at !== b.at) return a.at > b.at ? a : b
  return b.answer && !a.answer ? b : a
}

/**
 * Two copies of one chat (another tab, another device) as one, whatever the order they arrive in:
 * every turn of both, the last name given to it. Nothing either copy had is lost.
 */
export function mergeChats(a: AssistantChat, b: AssistantChat): AssistantChat {
  const turns = new Map(a.turns.map(turn => [turn.id, turn]))
  for (const turn of b.turns) {
    const mine = turns.get(turn.id)
    turns.set(turn.id, mine ? newestTurn(mine, turn) : turn)
  }
  const named = b.renamedAt > a.renamedAt ? b : a
  return fitChat({
    v: CHAT_VERSION,
    id: a.id,
    title: named.title || a.title || b.title,
    renamedAt: named.renamedAt,
    createdAt: Math.min(a.createdAt, b.createdAt),
    updatedAt: Math.max(a.updatedAt, b.updatedAt),
    turns: [...turns.values()].sort(byAsked),
  })
}

/** Whether `a` already holds everything `b` does, so there is nothing to send back. */
export function sameChat(a: AssistantChat, b: AssistantChat): boolean {
  return (
    a.title === b.title &&
    a.renamedAt === b.renamedAt &&
    a.updatedAt === b.updatedAt &&
    a.turns.length === b.turns.length &&
    a.turns.every((turn, i) => {
      const other = b.turns[i]!
      return turn.id === other.id && turn.at === other.at && !turn.answer === !other.answer
    })
  )
}

/** The chat as it is stored: no signatures, and a turn still in progress reads as cut. */
export function toStored(chat: AssistantChat, now: number): AssistantChat | null {
  return readChat(JSON.parse(JSON.stringify(chat)), now)
}
