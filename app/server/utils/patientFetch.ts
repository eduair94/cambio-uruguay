/**
 * `fetch` that does not let one lost connection decide. Each attempt gets `headersMs` to answer with
 * headers; the body then takes the time it needs. A second failure throws as `fetch` would.
 *
 * For small GETs a visitor waits on. /__/auth/iframe, the page Google sign-in runs through, failed
 * whole every time one TCP connection to Firebase Hosting did not open in ten seconds
 * (CAMBIO-URUGUAY-BACKEND-34).
 *
 * `fetch` gives a socket ten seconds to open, more than any attempt here waits. So a connect timeout
 * is the end of a socket opened for an earlier request, not of this attempt: it is repeated once.
 */
export async function patientFetch(
  input: string | URL | Request,
  init: RequestInit = {},
  { headersMs = [4_000, 8_000] }: { headersMs?: readonly number[] } = {}
): Promise<Response> {
  let failure: unknown
  let repeated = false
  for (let i = 0; i < headersMs.length; i++) {
    const controller = new AbortController()
    const timer = setTimeout(
      () => controller.abort(new DOMException('No headers in time', 'TimeoutError')),
      headersMs[i]
    )
    try {
      return await fetch(input, { ...init, signal: controller.signal })
    } catch (error) {
      failure = error
      const cause = (error as { cause?: { code?: unknown } } | null)?.cause
      if (!repeated && cause?.code === 'UND_ERR_CONNECT_TIMEOUT') {
        repeated = true
        i--
      }
    } finally {
      clearTimeout(timer)
    }
  }
  throw failure
}
