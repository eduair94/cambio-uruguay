import { describe, expect, it } from 'vitest'
import { serverMessage } from '~/utils/serverMessage'

const fallback = 'No pudimos abrir el pago. Probá de nuevo.'

describe('serverMessage', () => {
  it('keeps the sentence our API wrote', () => {
    const said = 'Demasiados intentos seguidos. Probá de nuevo en una hora.'
    expect(serverMessage({ statusCode: 429, data: { statusMessage: said } }, fallback)).toBe(said)
    expect(serverMessage({ statusCode: 502, data: { statusMessage: said } }, fallback)).toBe(said)
    expect(serverMessage({ statusCode: 409, statusMessage: said }, fallback)).toBe(said)
  })

  it('never shows the text of a failure nobody wrote for a reader', () => {
    for (const error of [
      { statusCode: 500, data: { statusCode: 500, statusMessage: 'Server Error' } },
      { statusCode: 500, data: { statusMessage: 'E11000 duplicate' } },
      { data: { statusMessage: 'Internal Server Error' } },
      { statusCode: 502, statusMessage: 'Bad Gateway', data: '<html>' },
      { statusCode: 504, statusMessage: 'Gateway Time-out' },
      new TypeError('Failed to fetch'),
      null,
    ])
      expect(serverMessage(error, fallback)).toBe(fallback)
  })
})
