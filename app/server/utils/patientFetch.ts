/**
 * `fetch` that does not let one lost connection decide. Each attempt gets `headersMs` to answer with
 * headers; the body then takes the time it needs. A second failure throws as `fetch` would.
 *
 * For small GETs a visitor waits on. /__/auth/iframe, the page Google sign-in runs through, failed
 * whole every time one TCP connection to Firebase Hosting did not open in ten seconds
 * (CAMBIO-URUGUAY-BACKEND-34).
 */
export async function patientFetch(
  input: string | URL | Request,
  init: RequestInit = {},
  { headersMs = [4_000, 8_000] }: { headersMs?: readonly number[] } = {}
): Promise<Response> {
  let failure: unknown
  for (const limit of headersMs) {
    const controller = new AbortController()
    const timer = setTimeout(
      () => controller.abort(new DOMException('No headers in time', 'TimeoutError')),
      limit
    )
    try {
      return await fetch(input, { ...init, signal: controller.signal })
    } catch (error) {
      failure = error
    } finally {
      clearTimeout(timer)
    }
  }
  throw failure
}
