// A picture chosen by the visitor (/opinion-detallada, the UTE bill, the assistant), made small enough
// to send: shrunk in the browser to SITE_REVIEW_SHOT_LONG_SIDE on its long side and re-encoded as WebP (JPEG where the browser cannot
// encode WebP — Safari before 17). Drawing it on a canvas and encoding the canvas keeps only the
// pixels, so the EXIF block of a phone photo, GPS included, never leaves the device. The server
// checks everything again (server/utils/reviewShots.ts).
//
// Browser only (canvas, createImageBitmap); the size arithmetic is pure and tested.
import {
  SITE_REVIEW_ORIGINAL_MAX_BYTES,
  SITE_REVIEW_SHOT_LONG_SIDE,
  SITE_REVIEW_SHOT_MAX_BYTES,
  SITE_REVIEW_SHOT_TYPES,
} from './siteReview'

export interface PreparedShot {
  dataUrl: string
  bytes: number
  width: number
  height: number
}

export type ShotPrepError = 'type' | 'too-big' | 'unreadable' | 'still-big'

/** Bytes a base64 data URL decodes to. */
export function dataUrlBytes(dataUrl: string): number {
  const comma = dataUrl.indexOf(',')
  const payload = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl
  const padding = payload.endsWith('==') ? 2 : payload.endsWith('=') ? 1 : 0
  return Math.floor((payload.length * 3) / 4) - padding
}

/** The size to draw at: the long side capped, the aspect ratio kept, never enlarged. */
export function fitWithin(width: number, height: number, longSide: number) {
  const scale = Math.min(1, longSide / Math.max(width, height, 1))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/** Why a picked file is refused before reading it, or null. */
export function checkPickedFile(
  file: { type: string; size: number },
  types: readonly string[] = SITE_REVIEW_SHOT_TYPES
): ShotPrepError | null {
  if (!types.includes(file.type)) return 'type'
  if (file.size > SITE_REVIEW_ORIGINAL_MAX_BYTES) return 'too-big'
  return null
}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; w: number; h: number }> {
  if (typeof createImageBitmap === 'function') {
    // `from-image` applies the EXIF rotation before the EXIF block is dropped.
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    return { source: bitmap, w: bitmap.width, h: bitmap.height }
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return { source: image, w: image.naturalWidth, h: image.naturalHeight }
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Each step: a smaller long side or a lower quality, until it fits the server's cap. */
export type ShotSteps = ReadonlyArray<[longSide: number, quality: number]>

const STEPS: ShotSteps = [
  [SITE_REVIEW_SHOT_LONG_SIDE, 0.82],
  [SITE_REVIEW_SHOT_LONG_SIDE, 0.7],
  [1280, 0.7],
  [1024, 0.6],
]

/** The picked file as a data URL ready to send, or why it cannot be. */
export async function prepareScreenshot(
  file: File,
  steps: ShotSteps = STEPS,
  {
    types,
    // Leave room under the server's cap: a data URL a few bytes over would be refused there.
    maxBytes = SITE_REVIEW_SHOT_MAX_BYTES * 0.9,
  }: { types?: readonly string[]; maxBytes?: number } = {}
): Promise<PreparedShot | ShotPrepError> {
  const refused = checkPickedFile(file, types)
  if (refused) return refused
  let decoded: Awaited<ReturnType<typeof decode>>
  try {
    decoded = await decode(file)
  } catch {
    return 'unreadable'
  }
  try {
    for (const [longSide, quality] of steps) {
      const { width, height } = fitWithin(decoded.w, decoded.h, longSide)
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const context = canvas.getContext('2d')
      if (!context) return 'unreadable'
      context.drawImage(decoded.source, 0, 0, width, height)
      let dataUrl = canvas.toDataURL('image/webp', quality)
      // A browser that cannot encode WebP silently returns PNG: JPEG is far smaller for a screenshot.
      if (!dataUrl.startsWith('data:image/webp')) {
        // JPEG has no transparency and paints it black, over the black text of a cut-out screenshot.
        context.globalCompositeOperation = 'destination-over'
        context.fillStyle = '#fff'
        context.fillRect(0, 0, width, height)
        dataUrl = canvas.toDataURL('image/jpeg', quality)
      }
      const bytes = dataUrlBytes(dataUrl)
      if (bytes <= maxBytes) return { dataUrl, bytes, width, height }
    }
    return 'still-big'
  } finally {
    if ('close' in decoded.source) (decoded.source as ImageBitmap).close()
  }
}
