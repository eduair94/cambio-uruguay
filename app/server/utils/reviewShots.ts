// The screenshots of /opinion-detallada, checked before they are stored (server/api/site-review.post.ts).
//
// The browser already shrank and re-encoded them (which also drops EXIF and GPS), but the server
// trusts none of that: the declared type of a data URL is ignored and the bytes themselves must
// open as PNG, JPEG or WebP, each within the size cap, and at most three. What a picture carries
// besides pixels — JPEG APPn segments and comments, PNG text/eXIf/time chunks, WebP EXIF/XMP — is
// removed here too, so a file uploaded straight to the endpoint cannot keep a location either —
// including whatever a JPEG carries after its end of image (the second picture of a
// Multi-Picture file brings its own EXIF). And a picture whose declared size is out of proportion
// (a "pixel bomb": a small file that opens as a gigantic canvas) is refused before the owner's
// browser ever opens it.
//
// Pure (Buffer only): the tests call it directly.
import {
  SITE_REVIEW_SHOT_MAX_BYTES,
  SITE_REVIEW_SHOT_MAX_PIXELS,
  SITE_REVIEW_SHOT_MAX_SIDE,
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
 * (JFIF) and APP2 (the colour profile) stay: they describe the pixels, not the person. The
 * entropy-coded data after each start of scan is copied as is, and the file ends at its end of
 * image: nothing after it is kept. Null if the segment structure does not hold.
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
      // The scan runs to the next real marker: 0xFF00 is an escaped byte, 0xFFD0–D7 a restart.
      const scanEnd = entropyEnd(bytes, end)
      if (scanEnd === null) return null
      out.push(bytes.subarray(at, scanEnd))
      at = scanEnd
      continue
    }
    const metadata = (marker >= 0xe1 && marker <= 0xef && marker !== 0xe2) || marker === 0xfe
    if (!metadata) out.push(bytes.subarray(at, end))
    at = end
  }
  return null
}

/** Where a JPEG's entropy-coded data starting at `from` ends: the next marker, or null if none. */
function entropyEnd(bytes: Buffer, from: number): number | null {
  let at = from
  while (at < bytes.length) {
    if (bytes[at] !== 0xff) {
      at++
      continue
    }
    const next = bytes[at + 1]
    if (next === undefined) return null
    if (next === 0xff) at++
    else if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) at += 2
    else return at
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

/** JPEG start-of-frame markers (C0–CF except DHT C4, JPG C8 and DAC CC): they carry the size. */
const isStartOfFrame = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc

/**
 * The width and height a picture declares in its header (PNG IHDR, JPEG start of frame, WebP
 * VP8X canvas or the VP8/VP8L frame), or null if it declares none. Read on the stripped bytes,
 * whose structure has already been checked.
 */
export function imageSize(bytes: Buffer, mime: ShotMime): { width: number; height: number } | null {
  try {
    if (mime === 'image/png') {
      if (bytes.toString('latin1', 12, 16) !== 'IHDR') return null
      return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
    }
    if (mime === 'image/jpeg') {
      let at = 2
      while (at + 4 <= bytes.length && bytes[at] === 0xff) {
        const marker = bytes[at + 1]!
        if (marker === 0xda || marker === 0xd9) return null
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
          at += 2
          continue
        }
        if (isStartOfFrame(marker)) {
          if (at + 9 > bytes.length) return null
          return { width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) }
        }
        at += 2 + bytes.readUInt16BE(at + 2)
      }
      return null
    }
    let at = 12
    while (at + 8 <= bytes.length) {
      const type = bytes.toString('latin1', at, at + 4)
      const size = bytes.readUInt32LE(at + 4)
      const data = at + 8
      if (type === 'VP8X' && size >= 10)
        return {
          width: bytes.readUIntLE(data + 4, 3) + 1,
          height: bytes.readUIntLE(data + 7, 3) + 1,
        }
      if (type === 'VP8 ' && size >= 10)
        return {
          width: bytes.readUInt16LE(data + 6) & 0x3fff,
          height: bytes.readUInt16LE(data + 8) & 0x3fff,
        }
      if (type === 'VP8L' && size >= 5 && bytes[data] === 0x2f) {
        const bits = bytes.readUInt32LE(data + 1)
        return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
      }
      at = data + size + (size % 2)
    }
    return null
  } catch {
    return null
  }
}

/** One picture sent as a data URL, checked by its bytes and stripped of metadata, or why not. */
export function validateReviewShot(value: unknown): ReviewShot | { error: ShotError } {
  if (typeof value !== 'string' || !value.startsWith('data:')) return { error: 'format' }
  const bytes = decodeDataUrl(value)
  if (!bytes) {
    const tooBig = value.length > Math.ceil((SITE_REVIEW_SHOT_MAX_BYTES * 4) / 3) + 64
    return { error: tooBig ? 'size' : 'format' }
  }
  if (bytes.length > SITE_REVIEW_SHOT_MAX_BYTES) return { error: 'size' }
  const mime = sniffImage(bytes)
  if (!mime) return { error: 'type' }
  const data = stripImageMetadata(bytes, mime)
  if (!data) return { error: 'corrupt' }
  const size = imageSize(data, mime)
  if (!size) return { error: 'corrupt' }
  if (
    Math.max(size.width, size.height) > SITE_REVIEW_SHOT_MAX_SIDE ||
    size.width * size.height > SITE_REVIEW_SHOT_MAX_PIXELS
  )
    return { error: 'size' }
  return { mime, data }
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
    const shot = validateReviewShot(value)
    if ('error' in shot) return { error: shot.error, index }
    shots.push(shot)
  }
  return { shots }
}
