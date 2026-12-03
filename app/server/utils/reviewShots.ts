// The screenshots of /opinion-detallada, checked before they are stored (server/api/site-review.post.ts).
//
// The browser already shrank and re-encoded them (which also drops EXIF and GPS), but the server
// trusts none of that: the declared type of a data URL is ignored and the bytes themselves must
// open as PNG, JPEG or WebP, each within the size cap, and at most three. What a picture carries
// besides pixels — JPEG APPn segments and comments, PNG text/eXIf/time chunks, WebP EXIF/XMP — is
// removed here too, so a file uploaded straight to the endpoint cannot keep a location either.
//
// Pure (Buffer only): the tests call it directly.
import {
  SITE_REVIEW_SHOT_MAX_BYTES,
  SITE_REVIEW_SHOTS_MAX,
  type SITE_REVIEW_SHOT_TYPES,
} from '../../utils/siteReview'

export type ShotMime = (typeof SITE_REVIEW_SHOT_TYPES)[number]

export interface ReviewShot {
  mime: ShotMime
  data: Buffer
}

export type ShotError = 'count' | 'format' | 'type' | 'size' | 'corrupt'

const DATA_URL = /^data:(?:[a-z]+\/[a-z0-9.+-]+)?;base64,([A-Za-z0-9+/]+={0,2})$/

/** The bytes a data URL carries, or null. The declared type is not trusted and not returned. */
export function decodeDataUrl(
  value: unknown,
  maxBytes = SITE_REVIEW_SHOT_MAX_BYTES
): Buffer | null {
  if (typeof value !== 'string') return null
  // Base64 grows 4/3: refuse before decoding anything bigger than the cap allows.
  if (value.length > Math.ceil((maxBytes * 4) / 3) + 64) return null
  const match = DATA_URL.exec(value)
  if (!match || match[1]!.length % 4 !== 0) return null
  return Buffer.from(match[1]!, 'base64')
}

/** What the bytes are, read from their signature. */
export function sniffImage(bytes: Buffer): ShotMime | null {
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes.toString('latin1', 1, 4) === 'PNG' &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  )
    return 'image/png'
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return 'image/jpeg'
  if (
    bytes.length >= 16 &&
    bytes.toString('latin1', 0, 4) === 'RIFF' &&
    bytes.toString('latin1', 8, 12) === 'WEBP'
  )
    return 'image/webp'
  return null
}

/**
 * A JPEG without its APP1–APP15 segments (EXIF, XMP, maker notes, Photoshop) and comments. APP0
 * (JFIF) and APP2 (the colour profile) stay: they describe the pixels, not the person. Everything
 * from the start of scan on is copied as is. Null if the segment structure does not hold.
 */
export function stripJpeg(bytes: Buffer): Buffer | null {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  const out: Buffer[] = [bytes.subarray(0, 2)]
  let at = 2
  while (at < bytes.length) {
    if (bytes[at] !== 0xff) return null
    let marker = bytes[at + 1]
    // Fill bytes (0xFF repeated) are allowed before a marker.
    while (marker === 0xff) marker = bytes[++at + 1]
    if (marker === undefined) return null
    // Markers without a length.
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      out.push(bytes.subarray(at, at + 2))
      at += 2
      continue
    }
    if (marker === 0xd9) {
      out.push(bytes.subarray(at, at + 2))
      return Buffer.concat(out)
    }
    if (at + 4 > bytes.length) return null
    const length = bytes.readUInt16BE(at + 2)
    if (length < 2 || at + 2 + length > bytes.length) return null
    const end = at + 2 + length
    if (marker === 0xda) {
      out.push(bytes.subarray(at))
      return Buffer.concat(out)
    }
    const metadata = (marker >= 0xe1 && marker <= 0xef && marker !== 0xe2) || marker === 0xfe
    if (!metadata) out.push(bytes.subarray(at, end))
    at = end
  }
  return null
}

const PNG_DROP = new Set(['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'])

/** A PNG without its text, EXIF and time chunks. Null if the chunk structure does not hold. */
export function stripPng(bytes: Buffer): Buffer | null {
  const out: Buffer[] = [bytes.subarray(0, 8)]
  let at = 8
  while (at + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(at)
    const end = at + 12 + length
    if (end > bytes.length) return null
    const type = bytes.toString('latin1', at + 4, at + 8)
    if (!/^[a-z]{4}$/i.test(type)) return null
    if (!PNG_DROP.has(type)) out.push(bytes.subarray(at, end))
    at = end
    if (type === 'IEND') return Buffer.concat(out)
  }
  return null
}

/**
 * A WebP without its EXIF and XMP chunks, with the extended header's flags and the RIFF size
 * corrected to match. Null if the chunk structure does not hold.
 */
export function stripWebp(bytes: Buffer): Buffer | null {
  const declared = bytes.readUInt32LE(4) + 8
  if (declared > bytes.length || declared < 20) return null
  const chunks: Buffer[] = []
  let at = 12
  while (at + 8 <= declared) {
    const type = bytes.toString('latin1', at, at + 4)
    const size = bytes.readUInt32LE(at + 4)
    const end = at + 8 + size + (size % 2)
    if (at + 8 + size > declared) return null
    if (type !== 'EXIF' && type !== 'XMP ') {
      const chunk = Buffer.from(bytes.subarray(at, Math.min(end, declared)))
      // VP8X flags: bit 3 = EXIF present, bit 2 = XMP present.
      if (type === 'VP8X' && chunk.length > 8) chunk[8] = chunk[8]! & ~0x0c
      chunks.push(chunk)
    }
    at = end
  }
  if (!chunks.length) return null
  const body = Buffer.concat(chunks)
  const header = Buffer.alloc(12)
  header.write('RIFF', 0, 'latin1')
  header.writeUInt32LE(body.length + 4, 4)
  header.write('WEBP', 8, 'latin1')
  return Buffer.concat([header, body])
}

export function stripImageMetadata(bytes: Buffer, mime: ShotMime): Buffer | null {
  try {
    if (mime === 'image/jpeg') return stripJpeg(bytes)
    if (mime === 'image/png') return stripPng(bytes)
    return stripWebp(bytes)
  } catch {
    return null
  }
}

/**
 * The screenshots of a request, validated and stripped, or the first reason one is refused. No
 * screenshots is fine; a refused one refuses the review (the person is told which and why, so a
 * partial save would hide a picture they think was sent).
 */
export function validateReviewShots(
  input: unknown
): { shots: ReviewShot[] } | { error: ShotError; index: number } {
  if (input === undefined || input === null) return { shots: [] }
  if (!Array.isArray(input)) return { error: 'format', index: 0 }
  if (input.length > SITE_REVIEW_SHOTS_MAX) return { error: 'count', index: SITE_REVIEW_SHOTS_MAX }
  const shots: ReviewShot[] = []
  for (const [index, value] of input.entries()) {
    if (typeof value !== 'string' || !value.startsWith('data:')) return { error: 'format', index }
    const bytes = decodeDataUrl(value)
    if (!bytes) {
      const tooBig = value.length > Math.ceil((SITE_REVIEW_SHOT_MAX_BYTES * 4) / 3) + 64
      return { error: tooBig ? 'size' : 'format', index }
    }
    if (bytes.length > SITE_REVIEW_SHOT_MAX_BYTES) return { error: 'size', index }
    const mime = sniffImage(bytes)
    if (!mime) return { error: 'type', index }
    const data = stripImageMetadata(bytes, mime)
    if (!data) return { error: 'corrupt', index }
    shots.push({ mime, data })
  }
  return { shots }
}
