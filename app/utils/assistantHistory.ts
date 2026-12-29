// What the model reads of the turns before: built from the saved chat each time, so a conversation
// goes on after a reload, on another device, or with the other provider than the one it started with.
//
// The saved form is OpenAI's (Puter speaks it); Gemini's is converted from it and back.
import type { ChatTurn } from './assistantChats'
import { askedText } from './assistantImages'
import { formatSiteDateTime } from './format'
import { geminiUserParts, type GeminiContent, type GeminiPart } from './geminiChat'
import {
  PLACEHOLDER_SIGNATURE,
  messageText,
  parseArgs,
  userMessage,
  type OpenAiMessage,
  type OpenAiToolCall,
} from './puterChat'

/**
 * About 40,000 tokens. The models take more, but the visitor pays for the whole history on every
 * question, and past this a search result is older than useful.
 */
export const HISTORY_CHARS = 120_000

/** What a picture costs the visitor, in characters of text: about 1,500 tokens. */
const IMAGE_CHARS = 6_000

const chars = (messages: OpenAiMessage[]) =>
  JSON.stringify(messages, (name, value) =>
    name === 'image_url' ? 'x'.repeat(IMAGE_CHARS) : value
  ).length

/** The model's side of an answer, ending in what the visitor read. */
function traceOf({ answer }: ChatTurn, model: string): OpenAiMessage[] {
  if (!answer?.trace?.length) return [{ role: 'assistant', content: answer?.text ?? '' }]
  // A thought signature only means something to the model that wrote it.
  const trace =
    answer.model === model
      ? answer.trace
      : answer.trace.map(message =>
          message.tool_calls
            ? {
                ...message,
                tool_calls: message.tool_calls.map(({ extra_content: _, ...call }) => call),
              }
            : message
        )
  const last = trace[trace.length - 1]!
  // A turn that ran out of rounds stops at a tool result.
  return last.role === 'assistant' && !last.tool_calls
    ? trace
    : [...trace, { role: 'assistant', content: answer.text }]
}

/**
 * The answered turns, oldest first. The latest go whole; further back they are question and answer
 * without the search results, and past the limit they are left out. A question that got no answer is
 * skipped: two questions in a row confuse the model, and the visitor asks it again if it matters.
 *
 * `pictures` are the ones that go again (utils/assistantImages.ts); the question says it had the others.
 */
export function modelHistory(
  turns: ChatTurn[],
  model: string,
  pictures: ReadonlyMap<string, string> = new Map(),
  limit = HISTORY_CHARS
) {
  const groups: OpenAiMessage[][] = []
  let used = 0
  for (const turn of [...turns].reverse()) {
    if (!turn.answer) continue
    const sent = (turn.images ?? []).flatMap(image => pictures.get(image.id) ?? [])
    const question = userMessage(askedText(turn, sent.length), sent)
    let group = [question, ...traceOf(turn, model)]
    // Two thirds of the room for whole turns, the rest for what was said before them.
    if (used + chars(group) > (limit * 2) / 3)
      group = [question, { role: 'assistant', content: turn.answer.text }]
    used += chars(group)
    if (used > limit) break
    groups.unshift(group)
  }
  return groups.flat()
}

/** What a turn added to a Gemini conversation, after its question, in the saved form. */
export function geminiTrace(contents: GeminiContent[], before: number): OpenAiMessage[] {
  const messages: OpenAiMessage[] = []
  let open: OpenAiToolCall[] = []
  let count = 0
  for (const content of contents.slice(before)) {
    if (content.role === 'model') {
      const said = content.parts
        .filter(part => part.text && !part.thought)
        .map(part => part.text)
        .join('')
      open = content.parts.flatMap(part =>
        part.functionCall
          ? [
              {
                id: part.functionCall.id || `call_${before}_${count++}`,
                type: 'function' as const,
                function: {
                  name: part.functionCall.name,
                  arguments: JSON.stringify(part.functionCall.args ?? {}),
                },
                ...(part.thoughtSignature
                  ? { extra_content: { google: { thought_signature: part.thoughtSignature } } }
                  : {}),
              },
            ]
          : []
      )
      messages.push({
        role: 'assistant',
        content: said || null,
        ...(open.length ? { tool_calls: open } : {}),
      })
      continue
    }
    const responses = content.parts.filter(part => part.functionResponse)
    responses.forEach((part, index) => {
      const { output, error } = part.functionResponse!.response
      messages.push({
        role: 'tool',
        tool_call_id: open[index]?.id ?? '',
        content: error === undefined ? String(output ?? '') : `Error: ${String(error)}`,
      })
    })
  }
  return messages
}

/**
 * The saved form as Gemini reads it: the results of a batch of calls in one turn, each under its
 * function's name. Gemini 3 wants a signature on the first call of a batch; when the real one is gone
 * (another session, another model) it takes the placeholder Google documents.
 */
export function toGemini(messages: OpenAiMessage[]): GeminiContent[] {
  const contents: GeminiContent[] = []
  let names = new Map<string, string>()
  for (const message of messages) {
    const said = messageText(message)
    if (message.role === 'tool') {
      const part: GeminiPart = {
        functionResponse: {
          name: names.get(message.tool_call_id ?? '') ?? '',
          response: { output: said },
        },
      }
      const last = contents[contents.length - 1]
      if (last?.parts[0]?.functionResponse) last.parts.push(part)
      else contents.push({ role: 'user', parts: [part] })
      continue
    }
    if (message.role !== 'assistant') {
      const images = Array.isArray(message.content)
        ? message.content.flatMap(part => part.image_url?.url ?? [])
        : []
      contents.push({ role: 'user', parts: geminiUserParts(said, images) })
      continue
    }
    names = new Map(message.tool_calls?.map(call => [call.id, call.function.name]))
    const calls = (message.tool_calls ?? []).map((call, index): GeminiPart => {
      const signature =
        call.extra_content?.google?.thought_signature ??
        (index === 0 ? PLACEHOLDER_SIGNATURE : undefined)
      return {
        functionCall: { name: call.function.name, args: parseArgs(call.function.arguments) },
        ...(signature ? { thoughtSignature: signature } : {}),
      }
    })
    contents.push({ role: 'model', parts: [...(said ? [{ text: said }] : []), ...calls] })
  }
  return contents
}

const moment = (at: number) =>
  formatSiteDateTime(at, 'es-UY', { day: 'numeric', month: 'long', year: 'numeric' })

/** A model does not know the date: "descuentos de hoy" or "¿abre ahora?" need the day, its name and the time. */
export const todayNote = (now: number): string =>
  `Ahora es ${formatSiteDateTime(now, 'es-UY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} en Uruguay.`

/** A price read an hour ago can be quoted; yesterday's has to be read again. */
const STALE_MS = 60 * 60_000

/** Tells the model that what it read before is no longer today's. '' while it is. */
export function staleNote(turns: ChatTurn[], now: number): string {
  const read = turns.filter(turn => turn.answer?.trace || turn.answer?.blocks).pop()?.answer?.at
  if (!read || now - read < STALE_MS) return ''
  return `Esta conversación sigue de antes: los resultados de los turnos anteriores se leyeron el ${moment(read)} y ahora es ${moment(now)}. Si la pregunta depende de precios, cotizaciones o avisos, volvé a buscar antes de contestar.`
}
