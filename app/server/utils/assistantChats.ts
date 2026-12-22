// The conversations of /asistente-ia in the account. Every query carries the uid of the verified
// token, never one the client sent, and the record is the one of utils/assistantChats.ts, read with
// the same limits as in the browser. Nothing here logs what a conversation says.
import { createError, getHeader, setHeader, type H3Event } from 'h3'
import {
  CHAT_MAX_AGE_MS,
  MAX_CHATS,
  isChatId,
  mergeChats,
  readChat,
  sameChat,
  type AssistantChat,
} from '../../utils/assistantChats'
import { MAX_IMAGE_BYTES, imageIds, keptImages } from '../../utils/assistantImages'
import { AssistantChatModel, type AssistantChatDoc } from '../models/AssistantChat'
import { AssistantImageModel } from '../models/AssistantImage'
import { requireUser } from './auth'
import { connectDb } from './db'
import { createIpRateLimit } from './ipRateLimit'
import { validateReviewShot } from './reviewShots'
import { isDuplicateKeyError } from './upsertRace'

/** Kept and deleted together: the deleted ones are empty and leave on their own (`expiresAt`). */
const MAX_ROWS = 500
/** A turn writes once and coming back to the page reads once; this is a stuck loop or an abuse. */
const allow = createIpRateLimit({ max: 120, windowMs: 60_000 })

/**
 * Whose conversations the request is about. `x-chat-owner` is the account the page believes it is in:
 * if the session changed while the request was leaving, it must not land in the other account.
 */
export async function chatOwner(event: H3Event): Promise<string> {
  const { uid, anonymous } = await requireUser(event)
  if (anonymous) throw createError({ statusCode: 403, statusMessage: 'An account is required' })
  if (getHeader(event, 'x-chat-owner') !== uid)
    throw createError({ statusCode: 409, statusMessage: 'The session changed' })
  if (!allow(uid, Date.now()))
    throw createError({ statusCode: 429, statusMessage: 'Too many requests' })
  setHeader(event, 'cache-control', 'private, no-store')
  await connectDb()
  return uid
}

export function chatIdParam(raw: unknown): string {
  if (!isChatId(raw)) throw createError({ statusCode: 400, statusMessage: 'Invalid chat id' })
  return raw
}

const expiry = (from: number) => new Date(from + CHAT_MAX_AGE_MS)

const columns = (chat: AssistantChat) => ({
  title: chat.title,
  renamedAt: chat.renamedAt,
  startedAt: chat.createdAt,
  activityAt: chat.updatedAt,
  body: JSON.stringify(chat),
  images: imageIds(chat),
  expiresAt: expiry(chat.updatedAt),
})

export async function listChats(uid: string) {
  const rows = await AssistantChatModel.find({ uid, deletedAt: null })
    .select('-_id chatId title renamedAt startedAt activityAt rev')
    .sort({ activityAt: -1 })
    .limit(MAX_CHATS)
    .lean()
    .exec()
  return rows.map(row => ({
    id: row.chatId,
    title: row.title,
    renamedAt: row.renamedAt,
    createdAt: row.startedAt,
    updatedAt: row.activityAt,
    rev: row.rev,
  }))
}

const storedChat = (row: Pick<AssistantChatDoc, 'body'>, now: number) => {
  try {
    return readChat(JSON.parse(row.body), now)
  } catch {
    return null
  }
}

export async function readAccountChat(uid: string, chatId: string) {
  const row = await AssistantChatModel.findOne({ uid, chatId, deletedAt: null }).lean().exec()
  const chat = row && storedChat(row, Date.now())
  return row && chat ? { chat, rev: row.rev } : null
}

/**
 * Makes room for a new conversation in a full account by dropping the one unused for longest. False
 * when that is the new one itself: an old chat this account had already let go.
 */
async function makeRoom(uid: string, chat: AssistantChat): Promise<boolean> {
  const over = await AssistantChatModel.find({ uid, deletedAt: null })
    .select('-_id chatId activityAt')
    .sort({ activityAt: -1 })
    .skip(MAX_CHATS - 1)
    .lean()
    .exec()
  if (!over.length) return true
  if (chat.updatedAt <= over[0]!.activityAt) return false
  await AssistantChatModel.deleteMany({
    uid,
    deletedAt: null,
    chatId: { $in: over.map(row => row.chatId) },
  })
  await sweepImages(uid)
  return true
}

// ── The pictures ──

/** The ones the account keeps: named by a live conversation, the newest first. */
async function namedImages(uid: string): Promise<Set<string>> {
  const rows = await AssistantChatModel.find({ uid, deletedAt: null })
    .select('-_id images activityAt')
    .lean()
    .exec()
  return keptImages(rows.map(row => ({ images: row.images, usedAt: row.activityAt })))
}

async function sweepImages(uid: string): Promise<void> {
  await AssistantImageModel.deleteMany({ uid, imageId: { $nin: [...(await namedImages(uid))] } })
}

/** After a conversation with pictures changed: they last as long as it does. */
async function followImages(uid: string, chat: AssistantChat, before: string[]) {
  const images = imageIds(chat)
  if (images.length)
    await AssistantImageModel.updateMany(
      { uid, imageId: { $in: images } },
      { $set: { expiresAt: expiry(chat.updatedAt) } }
    )
  if (before.some(id => !images.includes(id))) await sweepImages(uid)
}

export async function readImage(uid: string, imageId: string): Promise<string | null> {
  const row = await AssistantImageModel.findOne({ uid, imageId }).exec()
  return row && `data:${row.mime};base64,${row.data.toString('base64')}`
}

/** Keeps a picture one of the account's conversations names; any other has no way in. */
export async function writeImage(uid: string, imageId: string, data: unknown): Promise<void> {
  const picture = validateReviewShot(data)
  if ('error' in picture)
    throw createError({ statusCode: 400, statusMessage: 'Not a valid picture' })
  if (picture.data.length > MAX_IMAGE_BYTES)
    throw createError({ statusCode: 413, statusMessage: 'The picture is too big' })
  if (!(await namedImages(uid)).has(imageId))
    throw createError({ statusCode: 404, statusMessage: 'No conversation has this picture' })
  const { mime, data: bytes } = picture
  try {
    await AssistantImageModel.create({
      uid,
      imageId,
      mime,
      data: bytes,
      expiresAt: expiry(Date.now()),
    })
  } catch (error) {
    // Sent twice (another tab, a retry): a picture never changes under its id.
    if (!isDuplicateKeyError(error)) throw error
  }
  // Deleted, or pushed out by newer ones, while it was arriving.
  await sweepImages(uid)
}

export type ChatWrite = { goneAt: number } | { rev: number; chat?: AssistantChat }

/**
 * Joins a device's copy with the account's. The write only lands on the revision that was read, so
 * two devices saving at once are two merges, one after the other.
 */
export async function writeChat(uid: string, chat: AssistantChat): Promise<ChatWrite> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const row = await AssistantChatModel.findOne({ uid, chatId: chat.id }).lean().exec()
    if (row?.deletedAt) return { goneAt: row.deletedAt }
    if (!row) {
      if ((await AssistantChatModel.countDocuments({ uid })) >= MAX_ROWS)
        throw createError({ statusCode: 429, statusMessage: 'Too many conversations' })
      if (!(await makeRoom(uid, chat))) return { goneAt: Date.now() }
      try {
        await AssistantChatModel.create({ uid, chatId: chat.id, rev: 1, ...columns(chat) })
        return { rev: 1 }
      } catch (error) {
        if (isDuplicateKeyError(error)) continue
        throw error
      }
    }
    const stored = storedChat(row, Date.now())
    const merged = stored ? mergeChats(stored, chat) : chat
    const back = sameChat(merged, chat) ? {} : { chat: merged }
    if (stored && sameChat(merged, stored)) return { rev: row.rev, ...back }
    const { modifiedCount } = await AssistantChatModel.updateOne(
      { uid, chatId: chat.id, rev: row.rev, deletedAt: null },
      { $set: { ...columns(merged), rev: row.rev + 1 } }
    )
    if (modifiedCount) {
      await followImages(uid, merged, row.images ?? [])
      return { rev: row.rev + 1, ...back }
    }
  }
  throw createError({ statusCode: 503, statusMessage: 'The conversation is being saved elsewhere' })
}

const emptied = () => {
  const now = Date.now()
  return { $set: { deletedAt: now, body: '', title: '', images: [], expiresAt: expiry(now) } }
}

export async function deleteChat(uid: string, chatId: string): Promise<void> {
  await AssistantChatModel.updateOne({ uid, chatId, deletedAt: null }, emptied())
  await sweepImages(uid)
}

export async function deleteAllChats(uid: string): Promise<void> {
  await AssistantChatModel.updateMany({ uid, deletedAt: null }, emptied())
  await sweepImages(uid)
}
