import { describe, expect, it } from 'vitest'
import {
  decodeDataUrl,
  imageSize,
  sniffImage,
  stripImageMetadata,
  validateReviewShots,
} from '../../server/utils/reviewShots'
import { SITE_REVIEW_SHOT_MAX_BYTES } from '../../utils/siteReview'

// The screenshots of /opinion-detallada as the server checks them: the type comes from the bytes,
// never from the data URL, and what a picture carries besides pixels (EXIF, GPS, text) is dropped.

const latin = (text: string) => Buffer.from(text, 'latin1')

const seg = (marker: number, payload: Buffer) => {
  const head = Buffer.alloc(4)
  head[0] = 0xff
  head[1] = marker
  head.writeUInt16BE(payload.length + 2, 2)
  return Buffer.concat([head, payload])
}

/** A start of frame (baseline): precision, height, width, one component. */
const sof = (width: number, height: number) => {
  const payload = Buffer.alloc(9)
  payload[0] = 8
  payload.writeUInt16BE(height, 1)
  payload.writeUInt16BE(width, 3)
  payload[5] = 1
  return seg(0xc0, payload)
}

function jpeg(width = 1200, height = 900): Buffer {
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    seg(0xe0, latin('JFIF-header')),
    seg(0xe1, latin('Exif--GPS-LATITUDE-34.9')),
    seg(0xe2, latin('ICC_PROFILE-')),
    seg(0xfe, latin('comentario de la camara')),
    seg(0xdb, Buffer.from([0, 1, 2])),
    sof(width, height),
    seg(0xda, Buffer.from([1, 2, 3])),
    Buffer.from([0x11, 0x22, 0xff, 0x00, 0x33, 0xff, 0xd9]),
  ])
}

const chunk = (type: string, data: Buffer) => {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  return Buffer.concat([length, latin(type), data, Buffer.alloc(4)])
}

function png(width = 1200, height = 900): Buffer {
  const ihdr = Buffer.alloc(13, 1)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('tEXt', latin('Author-Fulano')),
    chunk('eXIf', latin('MM-GPS')),
    chunk('IDAT', Buffer.from([9, 9, 9])),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const riffChunk = (type: string, data: Buffer) => {
  const head = Buffer.alloc(8)
  head.write(type, 0, 'latin1')
  head.writeUInt32LE(data.length, 4)
  return Buffer.concat([head, data, data.length % 2 ? Buffer.alloc(1) : Buffer.alloc(0)])
}

function webp(width = 1200, height = 900): Buffer {
  const vp8x = Buffer.alloc(10)
  vp8x[0] = 0x10 | 0x08 | 0x04 // alpha + EXIF + XMP
  vp8x.writeUIntLE(width - 1, 4, 3)
  vp8x.writeUIntLE(height - 1, 7, 3)
  const body = Buffer.concat([
    latin('WEBP'),
    riffChunk('VP8X', vp8x),
    riffChunk('VP8L', Buffer.from([1, 2, 3, 4, 5])),
    riffChunk('EXIF', latin('GPS!')),
    riffChunk('XMP ', latin('<x>')),
  ])
  const head = Buffer.alloc(8)
  head.write('RIFF', 0, 'latin1')
  head.writeUInt32LE(body.length, 4)
  return Buffer.concat([head, body])
}

const dataUrl = (bytes: Buffer, type = 'image/png') =>
  `data:${type};base64,${bytes.toString('base64')}`

describe('sniffImage', () => {
  it('reads the format from the bytes', () => {
    expect(sniffImage(png())).toBe('image/png')
    expect(sniffImage(jpeg())).toBe('image/jpeg')
    expect(sniffImage(webp())).toBe('image/webp')
  })

  it('refuses what is not PNG, JPEG or WebP', () => {
    expect(sniffImage(latin('GIF89a......'))).toBeNull()
    expect(sniffImage(latin('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull()
    expect(sniffImage(latin('%PDF-1.7 ....'))).toBeNull()
    expect(sniffImage(Buffer.alloc(0))).toBeNull()
  })
})

describe('stripImageMetadata', () => {
  it('drops EXIF and comments from a JPEG, keeps JFIF, the profile and the scan', () => {
    const out = stripImageMetadata(jpeg(), 'image/jpeg')!
    const text = out.toString('latin1')
    expect(text).not.toContain('Exif')
    expect(text).not.toContain('GPS')
    expect(text).not.toContain('comentario')
    expect(text).toContain('JFIF')
    expect(text).toContain('ICC_PROFILE')
    expect(out.subarray(-7)).toEqual(Buffer.from([0x11, 0x22, 0xff, 0x00, 0x33, 0xff, 0xd9]))
  })

  it('drops text and EXIF chunks from a PNG', () => {
    const out = stripImageMetadata(png(), 'image/png')!
    const text = out.toString('latin1')
    expect(text).not.toContain('Fulano')
    expect(text).not.toContain('eXIf')
    expect(text).toContain('IHDR')
    expect(text).toContain('IDAT')
    expect(out.subarray(-8, -4).toString('latin1')).toBe('IEND')
  })

  it('drops EXIF and XMP from a WebP and fixes its header', () => {
    const out = stripImageMetadata(webp(), 'image/webp')!
    const text = out.toString('latin1')
    expect(text).not.toContain('GPS')
    expect(text).not.toContain('XMP')
    expect(out.readUInt32LE(4)).toBe(out.length - 8)
    // VP8X flags at 12 (RIFF header) + 8 (chunk head): alpha stays, EXIF and XMP are cleared.
    expect(out[20]).toBe(0x10)
    expect(sniffImage(out)).toBe('image/webp')
  })

  it('cuts a JPEG at its end of image: a second picture after it keeps no EXIF', () => {
    // Multi-Picture JPEGs (many phones) append a second image, with its own EXIF, after the EOI.
    const trailing = Buffer.concat([
      Buffer.from([0xff, 0xd8]),
      seg(0xe1, latin('Exif--GPS-SECRET')),
      Buffer.from([0xff, 0xd9]),
    ])
    const out = stripImageMetadata(Buffer.concat([jpeg(), trailing]), 'image/jpeg')!
    expect(out.toString('latin1')).not.toContain('GPS')
    expect(out.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]))
  })

  it('keeps every scan of a progressive JPEG, with restarts and escaped bytes', () => {
    const progressive = Buffer.concat([
      Buffer.from([0xff, 0xd8]),
      sof(640, 480),
      seg(0xda, Buffer.from([1, 2, 3])),
      Buffer.from([0x10, 0xff, 0x00, 0x20, 0xff, 0xd0, 0x30]),
      seg(0xc4, Buffer.from([7, 7])),
      seg(0xe1, latin('Exif--entre-scans')),
      seg(0xda, Buffer.from([4, 5, 6])),
      Buffer.from([0x40, 0x50, 0xff, 0xd9]),
    ])
    const out = stripImageMetadata(progressive, 'image/jpeg')!
    expect(out.toString('latin1')).not.toContain('Exif')
    expect(out.includes(Buffer.from([0x10, 0xff, 0x00, 0x20, 0xff, 0xd0, 0x30]))).toBe(true)
    expect(out.includes(Buffer.from([0x40, 0x50, 0xff, 0xd9]))).toBe(true)
  })

  it('refuses a JPEG whose scan never ends', () => {
    const open = jpeg().subarray(0, -2)
    expect(stripImageMetadata(open, 'image/jpeg')).toBeNull()
  })

  it('refuses a broken structure', () => {
    expect(stripImageMetadata(png().subarray(0, 30), 'image/png')).toBeNull()
    expect(stripImageMetadata(Buffer.from([0xff, 0xd8, 0x00, 0x00]), 'image/jpeg')).toBeNull()
    const lying = webp()
    lying.writeUInt32LE(9999, 4)
    expect(stripImageMetadata(lying, 'image/webp')).toBeNull()
  })
})

describe('validateReviewShots', () => {
  it('accepts no screenshots', () => {
    expect(validateReviewShots(undefined)).toEqual({ shots: [] })
    expect(validateReviewShots([])).toEqual({ shots: [] })
  })

  it('reads the real type and ignores the declared one', () => {
    const result = validateReviewShots([dataUrl(jpeg(), 'image/png')])
    expect('shots' in result && result.shots[0]!.mime).toBe('image/jpeg')
  })

  it('refuses a non-image dressed as one', () => {
    const svg = latin('<svg onload="alert(1)"/>')
    expect(validateReviewShots([dataUrl(svg, 'image/png')])).toEqual({ error: 'type', index: 0 })
  })

  it('refuses more than three', () => {
    const one = dataUrl(png())
    expect(validateReviewShots([one, one, one, one])).toEqual({ error: 'count', index: 3 })
    expect('shots' in validateReviewShots([one, one, one])).toBe(true)
  })

  it('refuses one over the size cap and names which', () => {
    const big = Buffer.concat([png().subarray(0, 8), Buffer.alloc(SITE_REVIEW_SHOT_MAX_BYTES)])
    expect(validateReviewShots([dataUrl(png()), dataUrl(big)])).toEqual({
      error: 'size',
      index: 1,
    })
  })

  it('refuses what is not a base64 data URL', () => {
    expect(validateReviewShots('data:x')).toEqual({ error: 'format', index: 0 })
    expect(validateReviewShots(['https://example.com/a.png'])).toEqual({
      error: 'format',
      index: 0,
    })
    expect(validateReviewShots(['data:image/png;base64,abc'])).toEqual({
      error: 'format',
      index: 0,
    })
    expect(decodeDataUrl('data:image/png;base64,QUJD')).toEqual(Buffer.from('ABC'))
  })

  it('refuses a truncated image', () => {
    expect(validateReviewShots([dataUrl(png().subarray(0, 40))])).toEqual({
      error: 'corrupt',
      index: 0,
    })
  })

  it('reads the declared size of each format', () => {
    expect(imageSize(png(800, 600), 'image/png')).toEqual({ width: 800, height: 600 })
    expect(imageSize(jpeg(800, 600), 'image/jpeg')).toEqual({ width: 800, height: 600 })
    expect(imageSize(webp(800, 600), 'image/webp')).toEqual({ width: 800, height: 600 })
  })

  it('refuses a picture that declares a gigantic canvas (a pixel bomb)', () => {
    for (const [bytes, type] of [
      [png(20_000, 20_000), 'image/png'],
      [jpeg(5000, 100), 'image/jpeg'],
      [webp(4096, 4096), 'image/webp'],
    ] as const)
      expect(validateReviewShots([dataUrl(bytes, type)]), type).toEqual({ error: 'size', index: 0 })
    expect('shots' in validateReviewShots([dataUrl(png(4000, 3000))])).toBe(true)
  })

  it('refuses a picture that declares no size', () => {
    const noFrame = Buffer.concat([
      Buffer.from([0xff, 0xd8]),
      seg(0xda, Buffer.from([1, 2, 3])),
      Buffer.from([0x11, 0xff, 0xd9]),
    ])
    expect(validateReviewShots([dataUrl(noFrame, 'image/jpeg')])).toEqual({
      error: 'corrupt',
      index: 0,
    })
  })

  it('returns the stripped bytes', () => {
    const result = validateReviewShots([dataUrl(png())])
    expect('shots' in result && result.shots[0]!.data.toString('latin1')).not.toContain('Fulano')
  })
})
