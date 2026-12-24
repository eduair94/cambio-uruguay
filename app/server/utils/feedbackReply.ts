// The answer to someone who left a message in the suggestion box (utils/siteFeedback.ts) and an
// address to be answered at, sent from the site's own domain by /api/site-feedback-reply.
//
// Who calls it: the owner's daily task on the OMEN 15, after it reads the suggestion, acts on it
// and writes the answer. That box holds a token derived from the admin token (derivedToken.ts)
// that can do exactly this: answer, once, a message that is already stored, at the address the
// person left. It cannot choose the recipient, write HTML or link outside the site, so a stolen
// token sends at most one short plain note to each person who asked for an answer.
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { renderEmail, type EmailInline } from '../../utils/emailTemplate'
import type { FeedbackKind } from '../../utils/siteFeedback'
import type { H3Event } from 'h3'
import { derivedTokenMatches } from './derivedToken'

export const REPLY_TOKEN_LABEL = 'cambio-uruguay/feedback-reply/v1'
export const REPLY_MIN = 40
export const REPLY_MAX = 1500
/** An answer after two months reads as spam; past it the message is closed without one. */
export const REPLY_MAX_AGE_DAYS = 60
export const REPLYABLE_KINDS: readonly FeedbackKind[] = ['suggestion', 'bug', 'praise']

export const replyTokenMatches = (adminToken: string, sent: unknown): boolean =>
  derivedTokenMatches(adminToken, REPLY_TOKEN_LABEL, sent)

/** Anything but the derived token gets a 404: the route does not say it exists. */
export function requireReplyToken(event: H3Event): void {
  const adminToken = String(useRuntimeConfig(event).apiAdminToken || '')
  if (!replyTokenMatches(adminToken, getRequestHeader(event, 'x-reply-token'))) {
    throw createError({ statusCode: 404 })
  }
}

/** The day a message was left: how both routes find it (the "Fecha" row of the owner's email). */
export function messageDate(raw: unknown): Date {
  const at = typeof raw === 'string' ? new Date(raw) : null
  if (!at || Number.isNaN(at.getTime())) throw createError({ statusCode: 400, statusMessage: 'at' })
  return at
}

/** Written by CI next to app/ (GitHub secret FEEDBACK_REPLY_COPY → scripts/deploy-backend.sh): who
 *  else gets a hidden copy of each answer, to follow the thread from another inbox. Not in the repo,
 *  which is public. No file = only the box itself (`feedback.to`) gets the copy. */
export const REPLY_COPY_FILE = 'feedback_reply_copy'
const COPY_TTL_MS = 10 * 60_000
const EMAIL = /^[^@\s,]+@[^@\s,.]+(?:\.[^@\s,.]+)+$/
let copyCache: { value: string[]; at: number } | null = null

/** The addresses of the copy file: valid ones only, lowercased, at most three. */
export function parseReplyCopies(raw: string): string[] {
  return [
    ...new Set(
      raw
        .split(/[,\s]+/)
        .map(v => v.trim().toLowerCase())
        .filter(v => EMAIL.test(v))
    ),
  ].slice(0, 3)
}

export async function replyCopies(now = Date.now()): Promise<string[]> {
  if (copyCache && now - copyCache.at < COPY_TTL_MS) return copyCache.value
  let raw = ''
  try {
    raw = await readFile(resolve(process.cwd(), '..', REPLY_COPY_FILE), 'utf8')
  } catch {
    // No file: only the box gets the copy.
  }
  copyCache = { value: parseReplyCopies(raw), at: now }
  return copyCache.value
}

const URL_RE = /https?:\/\/[^\s<>()"']+/gi
const SITE_HOST = /^(?:[a-z0-9-]+\.)*cambio-uruguay\.com$/i

function siteUrl(raw: string): boolean {
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' && SITE_HOST.test(url.hostname)
  } catch {
    return false
  }
}

/** The answer as written, or why it cannot be sent. */
export function checkReply(raw: unknown): { text: string } | { error: string } {
  if (typeof raw !== 'string') return { error: 'text' }
  const text = raw.replace(/\r\n?/g, '\n').trim()
  if (text.length < REPLY_MIN || text.length > REPLY_MAX) return { error: 'length' }
  if (/<\/?[a-z!]/i.test(text)) return { error: 'html' }
  if ((text.match(URL_RE) ?? []).some(url => !siteUrl(url))) return { error: 'link' }
  // A bare domain ("visitá ejemplo.com") is a link in most mail clients too.
  if (/\bwww\.(?!cambio-uruguay\.com)/i.test(text)) return { error: 'link' }
  return { text }
}

/** Plain text with its site links made clickable; everything else stays text (and is escaped). */
export function linkify(text: string): EmailInline[] {
  const parts: EmailInline[] = []
  let last = 0
  for (const match of text.matchAll(URL_RE)) {
    const url = match[0].replace(/[.,;:!?]+$/, '')
    const at = match.index ?? 0
    if (at > last) parts.push(text.slice(last, at))
    parts.push(siteUrl(url) ? { text: url, href: url } : url)
    last = at + url.length
  }
  if (last < text.length) parts.push(text.slice(last))
  return parts
}

const WHAT: Record<string, string> = {
  suggestion: 'tu sugerencia',
  bug: 'el error que nos avisaste',
  praise: 'tu comentario',
}

/** The mail server refused it, or was never reached. Anything else may have been delivered. */
export function wasNotSent(error: unknown): boolean {
  const { responseCode, code, syscall, message } = error as {
    responseCode?: number
    code?: string
    syscall?: string
    message?: string
  }
  return (
    (responseCode ?? 0) >= 400 ||
    code === 'EAUTH' ||
    code === 'EDNS' ||
    syscall === 'connect' ||
    /^(?:Connection timeout|Greeting never received)$/.test(message ?? '')
  )
}

export function replyEmail(
  record: { kind: FeedbackKind; message: string; createdAt: Date },
  reply: string,
  { quote = true }: { quote?: boolean } = {}
): { subject: string; text: string; html: string } {
  const what = WHAT[record.kind] ?? 'tu mensaje'
  const day = record.createdAt.toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    timeZone: 'America/Montevideo',
  })
  const subject = `Re: ${what} en Cambio Uruguay`
  const { html, text } = renderEmail({
    lang: 'es',
    preheader: reply.replace(/\s+/g, ' ').slice(0, 140),
    title: `Sobre ${what}`,
    blocks: [
      { type: 'paragraph', content: linkify(reply), preserveLines: true },
      { type: 'divider' },
      ...(quote
        ? [
            {
              type: 'paragraph' as const,
              tone: 'muted' as const,
              content: `Lo que nos escribiste el ${day}:`,
            },
            {
              type: 'paragraph' as const,
              tone: 'muted' as const,
              content: record.message,
              preserveLines: true,
            },
          ]
        : [
            {
              type: 'paragraph' as const,
              tone: 'muted' as const,
              content: `Es la respuesta a lo que nos escribiste el ${day}.`,
            },
          ]),
    ],
    footer: {
      reason:
        'Te escribimos porque dejaste tu correo en el buzón de opiniones de cambio-uruguay.com para que te respondiéramos. Si contestás este correo, nos llega.',
    },
  })
  return { subject, text, html }
}
