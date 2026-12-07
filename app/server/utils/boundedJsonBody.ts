import { getHeader, getRequestWebStream, type H3Event } from 'h3'

/**
 * A JSON request body read with a hard byte cap and a deadline. h3's `readBody` has no limit: it
 * buffers whatever arrives, so an endpoint that takes user input bounds it here instead — the
 * declared Content-Length is checked first and the bytes that actually stream in are counted too
 * (a chunked request has no Content-Length), and reading stops at the cap.
 *
 * `fail` builds the error to throw: 413 for a body over the cap, 400 for anything else (not JSON,
 * a broken stream, the deadline). Callers that answer every failure the same way ignore the status.
 */
export interface BoundedJsonBodyOptions {
  maxBytes: number
  timeoutMs?: number
  fail: (status: 400 | 413) => Error
}

export async function readBoundedJsonBody(
  event: H3Event,
  { maxBytes, timeoutMs = 5000, fail }: BoundedJsonBodyOptions
): Promise<unknown> {
  if (!/^application\/json(?:\s*;|$)/i.test(getHeader(event, 'content-type') || '')) throw fail(400)
  const length = getHeader(event, 'content-length')
  if (length && (!/^\d+$/.test(length) || Number(length) > maxBytes)) throw fail(413)
  const chunks: Buffer[] = []
  let bytes = 0
  const add = (chunk: Buffer | Uint8Array | string) => {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    bytes += buffer.byteLength
    if (bytes > maxBytes) throw fail(413)
    chunks.push(buffer)
  }
  // Web/unenv requests already own a stream or supplied body; real Node requests need a
  // bounded data listener because h3's generic web adapter eagerly queues the entire body.
  if (event.web?.request || '__unenv__' in event.node.req) {
    const reader = getRequestWebStream(event)?.getReader()
    if (!reader) throw fail(400)
    let timeout: ReturnType<typeof setTimeout>
    const deadline = new Promise<never>((_resolve, reject) => {
      timeout = setTimeout(() => reject(fail(400)), timeoutMs)
    })
    try {
      await Promise.race([
        (async () => {
          while (true) {
            const { done, value } = await reader.read()
            if (done) break
            add(value)
          }
        })(),
        deadline,
      ])
    } finally {
      clearTimeout(timeout!)
      // An underlying cancel implementation must not hold the request after the deadline.
      void reader.cancel().catch(() => undefined)
      reader.releaseLock()
    }
  } else {
    await new Promise<void>((resolve, reject) => {
      const req = event.node.req
      const finish = (error?: Error) => {
        clearTimeout(timeout)
        req.off('data', data).off('end', end).off('error', failure).off('aborted', failure)
        if (error) {
          req.resume()
          reject(error)
        } else resolve()
      }
      const data = (chunk: Buffer) => {
        try {
          add(chunk)
        } catch (error) {
          finish(error as Error)
        }
      }
      const end = () => finish()
      const failure = () => finish(fail(400))
      const timeout = setTimeout(failure, timeoutMs)
      req.on('data', data).once('end', end).once('error', failure).once('aborted', failure)
    })
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw fail(400)
  }
}
