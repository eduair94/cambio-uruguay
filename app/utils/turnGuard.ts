// Every call of an assistant turn (the model, a tool, the sign-in) ends: it answers, it runs out of
// time, or the visitor stops it. Puter.js gives a chat request fifteen minutes without a byte before
// it gives up (`IDLE_TIMEOUT_MS` in its networkUtils.js, read 2026-12-22) and `fetch` has no limit at
// all, so a phone that lost its connection in the background left the chat waiting on a dead socket.
//
// No Vue and no DOM beyond the injected `PageLife`, so the clock is testable.

/** The visitor pressed «Detener». */
export class TurnStopped extends Error {
  constructor(message = 'Detuviste la respuesta.') {
    super(message)
    this.name = 'TurnStopped'
  }
}

/** A call that never answered. The message is what the visitor reads. */
export class TurnTimeout extends Error {
  constructor(
    message: string,
    /** The connection dropped, as opposed to a server that took too long. */
    readonly connection = false,
    options?: ErrorOptions
  ) {
    super(message, options)
    this.name = 'TurnTimeout'
  }
}

/** Runs one call of the turn with its limit. The runners take it ready-made (see `guardCall`). */
export type CallGuard = <T>(run: (signal: AbortSignal) => Promise<T>) => Promise<T>

/** Without limits: a runner used outside the chat, or in a test. */
export const unguarded: CallGuard = run => run(new AbortController().signal)

/** The visitor stopped the turn, or a call never answered: neither is an answer from a server. */
export const isTurnError = (error: unknown): error is TurnStopped | TurnTimeout =>
  error instanceof TurnStopped || error instanceof TurnTimeout

/** A model answers in seconds; a thinking one with a long search to read can take most of a minute. */
export const MODEL_TIMEOUT_MS = 90_000
/** The site's own tools answer in about a second. */
export const TOOL_TIMEOUT_MS = 45_000
/** The ranking for a household geocodes and scores: it says itself that it can take a minute. */
export const SLOW_TOOL_TIMEOUT_MS = 90_000
/** Opening the chat: the tool list, the account's name. */
export const CONNECT_TIMEOUT_MS = 25_000
/** The sign-in window waits for a person, who may have to find a password. */
export const SIGN_IN_TIMEOUT_MS = 4 * 60_000

/**
 * Back from the background, a request that was already old gets this long to show it is alive. The
 * phone may have dropped its socket without telling the page, and the full limit would be a minute
 * and a half of waiting for nothing.
 */
export const RESUME_GRACE_MS = 15_000
/** …but a request sent a moment before the visitor switched apps keeps a normal wait. */
export const RESUME_MIN_AGE_MS = 40_000

/** The ranking, and a search or a page read by another model, take longer than one request. */
const SLOW_TOOLS = new Set(['rank_rentals_for_household', 'web_search', 'read_link'])

export function toolTimeout(name: string): number {
  return SLOW_TOOLS.has(name) ? SLOW_TOOL_TIMEOUT_MS : TOOL_TIMEOUT_MS
}

/** Whether the page is on screen, and a call when it comes back to it (or the network does). */
export interface PageLife {
  hidden(): boolean
  /** Returns the function that stops listening. */
  onReturn(callback: () => void): () => void
}

export function browserPageLife(): PageLife {
  return {
    hidden: () => document.visibilityState === 'hidden',
    onReturn(callback) {
      const visible = () => {
        if (document.visibilityState === 'visible') callback()
      }
      document.addEventListener('visibilitychange', visible)
      window.addEventListener('pageshow', visible)
      window.addEventListener('online', visible)
      return () => {
        document.removeEventListener('visibilitychange', visible)
        window.removeEventListener('pageshow', visible)
        window.removeEventListener('online', visible)
      }
    },
  }
}

/**
 * The connection failed, as opposed to a server that answered with an error. `fetch` throws a
 * TypeError; puter.js rejects with the failed XMLHttpRequest itself (status 0), or with a code.
 */
export function isConnectionError(error: unknown): boolean {
  if (error instanceof TypeError) return true
  if (!error || typeof error !== 'object') return false
  const { code, status, readyState } = error as Record<string, unknown>
  if (code === 'network_error' || code === 'request_timeout') return true
  return status === 0 && readyState === 4
}

export const CONNECTION_LOST = 'Se cortó la conexión antes de terminar la respuesta.'

export interface GuardOptions {
  timeoutMs: number
  timeoutMessage: string
  /** The turn's own signal: aborted when the visitor stops it. */
  signal?: AbortSignal
  page?: PageLife
  now?: () => number
}

type Attempt<T> = { ok: true; value: T } | { ok: false; error: unknown; interrupted: boolean }

function attempt<T>(
  run: (signal: AbortSignal) => Promise<T>,
  { timeoutMs, timeoutMessage, signal, page, now = Date.now }: GuardOptions
): Promise<Attempt<T>> {
  return new Promise(resolve => {
    const controller = new AbortController()
    const startedAt = now()
    let deadline = startedAt + timeoutMs
    let interrupted = page?.hidden() ?? false
    let settled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const finish = (result: Attempt<T>) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      stopListening?.()
      signal?.removeEventListener('abort', onStop)
      resolve(result)
      // After the verdict: the caller's own abort error must not win over the reason we give.
      if (!result.ok) controller.abort(result.error)
    }
    const onStop = () =>
      finish({ ok: false, error: signal?.reason ?? new TurnStopped(), interrupted: false })
    // Read against the clock on every wake-up: a phone freezes timers in the background.
    const arm = () => {
      clearTimeout(timer)
      timer = setTimeout(
        () => {
          if (now() < deadline) return arm()
          finish({
            ok: false,
            error: new TurnTimeout(timeoutMessage),
            interrupted: interrupted || (page?.hidden() ?? false),
          })
        },
        Math.max(0, deadline - now())
      )
    }

    const stopListening = page?.onReturn(() => {
      interrupted = true
      deadline = Math.min(
        deadline,
        Math.max(now() + RESUME_GRACE_MS, startedAt + RESUME_MIN_AGE_MS)
      )
      arm()
    })
    if (signal?.aborted) return onStop()
    signal?.addEventListener('abort', onStop)
    arm()
    // The async wrapper turns a synchronous throw into a rejection without delaying the call: the
    // sign-in window has to open inside the click.
    ;(async () => run(controller.signal))().then(
      value => finish({ ok: true, value }),
      error => {
        const lost = isConnectionError(error)
        finish({
          ok: false,
          error: lost ? new TurnTimeout(CONNECTION_LOST, true, { cause: error }) : error,
          interrupted: lost && (interrupted || (page?.hidden() ?? false)),
        })
      }
    )
  })
}

/** Resolves once the page is on screen again; rejects if the visitor stops the turn first. */
function untilVisible(page: PageLife, signal?: AbortSignal): Promise<void> {
  if (!page.hidden()) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const stop = page.onReturn(() => {
      stop()
      signal?.removeEventListener('abort', aborted)
      resolve()
    })
    const aborted = () => {
      stop()
      reject(signal?.reason ?? new TurnStopped())
    }
    signal?.addEventListener('abort', aborted, { once: true })
  })
}

/**
 * Runs one call with a limit. A call lost to the background (the visitor switched apps and the phone
 * cut the connection) is asked once more when the page is back: every call here only reads, and the
 * turn keeps the searches it had already done. Anything else is reported, not retried.
 */
export async function guardCall<T>(
  run: (signal: AbortSignal) => Promise<T>,
  options: GuardOptions
): Promise<T> {
  const first = await attempt(run, options)
  if (first.ok) return first.value
  if (!first.interrupted || !options.page) throw first.error
  await untilVisible(options.page, options.signal)
  const second = await attempt(run, options)
  if (second.ok) return second.value
  throw second.error
}
