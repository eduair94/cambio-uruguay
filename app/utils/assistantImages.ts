// The pictures a visitor sends to /asistente-ia: what is accepted, which ones are kept and which go
// back to the model. The browser and the account (server/utils/assistantChats.ts) use the same rules.
//
// A picture lives as long as a saved conversation names it: nobody deletes one by hand, the ones no
// conversation names are swept.
import type { ChatImage, ChatTurn } from './assistantChats'
import type { ShotSteps } from './screenshotPrep'

/** A picture ready to send: its bytes as a data URL. */
export interface ChatPicture extends ChatImage {
  data: string
}

/** What can be chosen. Always sent and kept redrawn as WebP or JPEG: a GIF, by its first frame. */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const
/** The long side the models read without shrinking it themselves, then whatever fits. */
export const IMAGE_STEPS: ShotSteps = [
  [1568, 0.8],
  [1568, 0.65],
  [1280, 0.65],
  [1024, 0.55],
]
/** A photo of a phone weighs 150–400 KB once redrawn. */
export const MAX_IMAGE_BYTES = 600_000
/** The ones of the conversations used last: 36 MB at most, in the browser and in the account. */
export const MAX_KEPT_IMAGES = 60
/** Per question, its own included: the visitor pays for every picture again on every call. */
export const MODEL_IMAGES = 4

/** Nothing else is drawn as a picture, wherever it was read from. */
export const isImageData = (value: unknown): value is string =>
  typeof value === 'string' && /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(value)

export const imageIds = (chat: { turns: ChatTurn[] } | undefined): string[] =>
  chat?.turns.flatMap(turn => turn.images?.map(image => image.id) ?? []) ?? []

/** The pictures that stay: the newest of the conversations used last. */
export function keptImages(chats: { images?: string[]; usedAt: number }[]): Set<string> {
  const newestFirst = [...chats]
    .sort((a, b) => b.usedAt - a.usedAt)
    .flatMap(chat => [...(chat.images ?? [])].reverse())
  return new Set(newestFirst.slice(0, MAX_KEPT_IMAGES))
}

/** Which pictures of the turns before go again with a question that brings `own`. */
export const imagesToResend = (turns: ChatTurn[], own: number): string[] =>
  imageIds({ turns: turns.filter(turn => turn.answer) })
    .reverse()
    .slice(0, Math.max(0, MODEL_IMAGES - own))

/** The question as the model reads it, saying how many of its pictures are not there. */
export function askedText({ question, images = [] }: ChatTurn, sent: number): string {
  const missing = images.length - sent
  const text = question || 'Mirá la imagen y decime qué encontrás en el sitio sobre eso.'
  if (!missing) return text
  return `${text}\n\n[Acá había ${missing === 1 ? 'una imagen' : `${missing} imágenes`} de antes; si hace falta verla, pedila de nuevo.]`
}
