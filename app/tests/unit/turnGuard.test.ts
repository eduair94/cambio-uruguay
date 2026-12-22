import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  CONNECTION_LOST,
  RESUME_GRACE_MS,
  TurnStopped,
  TurnTimeout,
  guardCall,
  isConnectionError,
  toolTimeout,
  type PageLife,
} from '../../utils/turnGuard'

/** A page the test sends to the background and brings back. */
function fakePage() {
  let hidden = false
  const listeners = new Set<() => void>()
  const page: PageLife = {
    hidden: () => hidden,
    onReturn(callback) {
      listeners.add(callback)
      return () => listeners.delete(callback)
    },
  }
  return {
    page,
    listeners,
    leave: () => (hidden = true),
    comeBack: () => {
      hidden = false
      for (const callback of [...listeners]) callback()
    },
  }
}

const never = () => new Promise<string>(() => {})
const LIMIT = { timeoutMs: 90_000, timeoutMessage: 'La IA no contestó.' }

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('toda llamada del turno termina', () => {
  it('devuelve la respuesta, y no deja escuchas colgadas', async () => {
    const { page, listeners } = fakePage()
    await expect(guardCall(async () => 'listo', { ...LIMIT, page })).resolves.toBe('listo')
    expect(listeners.size).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('una que no contesta nunca falla con el mensaje del límite, y se cancela', async () => {
    let signal: AbortSignal | undefined
    const run = vi.fn((given: AbortSignal) => {
      signal = given
      return never()
    })
    const result = guardCall(run, LIMIT).catch(error => error)
    await vi.advanceTimersByTimeAsync(89_999)
    expect(signal?.aborted).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    const error = await result
    expect(error).toBeInstanceOf(TurnTimeout)
    expect(error.message).toBe('La IA no contestó.')
    expect(signal?.aborted).toBe(true)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('«Detener» la corta al instante, aunque la llamada ignore la señal', async () => {
    const turn = new AbortController()
    const result = guardCall(never, { ...LIMIT, signal: turn.signal }).catch(error => error)
    turn.abort(new TurnStopped())
    expect(await result).toBeInstanceOf(TurnStopped)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('un turno ya detenido no llega a llamar', async () => {
    const turn = new AbortController()
    turn.abort(new TurnStopped())
    const run = vi.fn(never)
    await expect(guardCall(run, { ...LIMIT, signal: turn.signal })).rejects.toBeInstanceOf(
      TurnStopped
    )
    expect(run).not.toHaveBeenCalled()
  })

  it('un error del servidor pasa tal cual, sin reintentos', async () => {
    const run = vi.fn(async () => {
      throw new Error('cupo agotado')
    })
    await expect(guardCall(run, { ...LIMIT, page: fakePage().page })).rejects.toThrow(
      'cupo agotado'
    )
    expect(run).toHaveBeenCalledTimes(1)
  })
})

describe('la vuelta del segundo plano', () => {
  it('un pedido viejo que no da señales se repite una vez, sin esperar el límite entero', async () => {
    const { page, leave, comeBack } = fakePage()
    const run = vi.fn<() => Promise<string>>().mockImplementationOnce(never)
    run.mockResolvedValueOnce('la respuesta')
    const result = guardCall(run, { ...LIMIT, page })
    leave()
    // The phone freezes timers in the background: the clock moves, nothing fires.
    vi.setSystemTime(Date.now() + 60_000)
    comeBack()
    await vi.advanceTimersByTimeAsync(RESUME_GRACE_MS)
    await expect(result).resolves.toBe('la respuesta')
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('un pedido recién salido conserva una espera normal al volver', async () => {
    const { page, leave, comeBack } = fakePage()
    const run = vi.fn(never)
    void guardCall(run, { ...LIMIT, page }).catch(() => {})
    leave()
    await vi.advanceTimersByTimeAsync(2_000)
    comeBack()
    await vi.advanceTimersByTimeAsync(RESUME_GRACE_MS + 1_000)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('la conexión que se corta en segundo plano espera a que la página vuelva', async () => {
    const { page, leave, comeBack } = fakePage()
    let drop: (error: unknown) => void = () => {}
    const run = vi
      .fn<() => Promise<string>>()
      .mockImplementationOnce(() => new Promise((_, reject) => (drop = reject)))
      .mockResolvedValueOnce('la respuesta')
    const result = guardCall(run, { ...LIMIT, page })
    leave()
    drop(new TypeError('Failed to fetch'))
    await vi.advanceTimersByTimeAsync(30_000)
    expect(run).toHaveBeenCalledTimes(1)
    comeBack()
    await expect(result).resolves.toBe('la respuesta')
  })

  it('se repite UNA vez: si vuelve a fallar, lo dice', async () => {
    const { page, leave, comeBack } = fakePage()
    const run = vi.fn(never)
    const result = guardCall(run, { ...LIMIT, page }).catch(error => error)
    leave()
    vi.setSystemTime(Date.now() + 60_000)
    comeBack()
    await vi.advanceTimersByTimeAsync(RESUME_GRACE_MS + 90_000)
    expect(await result).toBeInstanceOf(TurnTimeout)
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('se puede detener mientras espera a que la página vuelva', async () => {
    const { page, leave } = fakePage()
    const turn = new AbortController()
    leave()
    const run = vi.fn(async (): Promise<string> => {
      throw new TypeError('Failed to fetch')
    })
    const result = guardCall(run, { ...LIMIT, page, signal: turn.signal }).catch(error => error)
    await vi.advanceTimersByTimeAsync(10)
    turn.abort(new TurnStopped())
    expect(await result).toBeInstanceOf(TurnStopped)
  })
})

describe('una conexión caída, con la página a la vista', () => {
  it('se informa como corte de conexión y no se repite sola', async () => {
    const run = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    const error = await guardCall(run, { ...LIMIT, page: fakePage().page }).catch(e => e)
    expect(error).toBeInstanceOf(TurnTimeout)
    expect(error.message).toBe(CONNECTION_LOST)
    expect(error.connection).toBe(true)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('reconoce las tres formas en que llega', () => {
    expect(isConnectionError(new TypeError('Failed to fetch'))).toBe(true)
    // Puter.js rejects with the XMLHttpRequest that failed.
    expect(isConnectionError({ status: 0, readyState: 4 })).toBe(true)
    expect(isConnectionError({ code: 'request_timeout', message: 'Request timed out.' })).toBe(true)
    expect(isConnectionError({ status: 401, message: 'Unauthorized' })).toBe(false)
    expect(isConnectionError(new Error('otra cosa'))).toBe(false)
  })
})

it('el ranking para un hogar tiene más tiempo que una búsqueda', () => {
  expect(toolTimeout('rank_rentals_for_household')).toBeGreaterThan(toolTimeout('search_used_cars'))
})
