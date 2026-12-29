/** What the server itself says when nobody wrote a message: English, and no help to a reader. */
const TECHNICAL =
  /^(?:internal )?server error$|^bad gateway$|^service unavailable$|^gateway time-?out$|^retry later$/i

/** The sentence our API wrote for the reader, or `fallback` when the failure carries none. */
export function serverMessage(error: unknown, fallback: string): string {
  const e = error as {
    statusCode?: number
    statusMessage?: string
    data?: { statusCode?: number; statusMessage?: string; message?: string }
  } | null
  const status = e?.data?.statusCode ?? e?.statusCode
  // A 500 is a failure nobody foresaw: whatever it says was not written for a reader.
  if (status === 500) return fallback
  const said = e?.data?.statusMessage || e?.data?.message || e?.statusMessage || ''
  return !said || TECHNICAL.test(said) ? fallback : said
}
