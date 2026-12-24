import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  REPLY_TOKEN_LABEL,
  checkReply,
  linkify,
  parseReplyCopies,
  replyEmail,
  replyTokenMatches,
  wasNotSent,
} from '../../server/utils/feedbackReply'
import { ingestToken } from '../../server/utils/tiktokDemandIngest'

const OK =
  'Gracias por escribir. Ya sumamos Tally al directorio: https://cambio-uruguay.com/apps-hechas-en-uruguay/tally\n\nEduardo / Cambio Uruguay'

describe('reply token', () => {
  it('is the admin token HMAC with its own label, distinct from the TikTok one', () => {
    const expected = createHmac('sha256', 'admin').update(REPLY_TOKEN_LABEL).digest('hex')
    expect(replyTokenMatches('admin', expected)).toBe(true)
    expect(replyTokenMatches('admin', ingestToken('admin'))).toBe(false)
    expect(replyTokenMatches('admin', 'admin')).toBe(false)
    expect(replyTokenMatches('', expected)).toBe(false)
  })
})

describe('checkReply', () => {
  it('accepts plain text with site links', () => {
    expect(checkReply(OK)).toEqual({ text: OK })
  })
  it('refuses short, long, HTML and outside links', () => {
    expect(checkReply('Gracias')).toEqual({ error: 'length' })
    expect(checkReply('x'.repeat(1501))).toEqual({ error: 'length' })
    expect(checkReply(`${OK} <a href="https://cambio-uruguay.com">x</a>`)).toEqual({
      error: 'html',
    })
    expect(checkReply(`${OK} https://ejemplo.com/premio`)).toEqual({ error: 'link' })
    expect(checkReply(`${OK} https://cambio-uruguay.com.ejemplo.com/x`)).toEqual({
      error: 'link',
    })
    expect(checkReply(`${OK} http://cambio-uruguay.com/x`)).toEqual({ error: 'link' })
    expect(checkReply(`${OK} visitá www.ejemplo.com`)).toEqual({ error: 'link' })
    expect(checkReply(42)).toEqual({ error: 'text' })
  })
})

describe('replyEmail', () => {
  const record = {
    kind: 'suggestion' as const,
    message: 'Sumen <b>Tally</b>, es uruguaya',
    createdAt: new Date('2026-12-14T04:18:00Z'),
  }
  it('links the site, escapes the person message and quotes it back', () => {
    const mail = replyEmail(record, OK)
    expect(mail.subject).toBe('Re: tu sugerencia en Cambio Uruguay')
    expect(mail.html).toContain('href="https://cambio-uruguay.com/apps-hechas-en-uruguay/tally"')
    expect(mail.html).toContain('&lt;b&gt;Tally&lt;/b&gt;')
    expect(mail.html).not.toContain('<b>Tally</b>')
    expect(mail.text).toContain('Sumen <b>Tally</b>, es uruguaya')
    expect(mail.text).toContain('14 de diciembre')
  })
  it('does not carry the message in an answer no person read', () => {
    const mail = replyEmail(record, OK, { quote: false })
    expect(mail.html + mail.text).not.toContain('Sumen')
    expect(mail.text).toContain('14 de diciembre')
  })
  it('keeps trailing punctuation out of a link', () => {
    expect(linkify('Mirá https://cambio-uruguay.com/x.')).toEqual([
      'Mirá ',
      { text: 'https://cambio-uruguay.com/x', href: 'https://cambio-uruguay.com/x' },
      '.',
    ])
  })
})

describe('wasNotSent', () => {
  it.each([
    [{ responseCode: 550, code: 'EENVELOPE' }, true],
    [{ code: 'EAUTH' }, true],
    [{ code: 'ESOCKET', syscall: 'connect' }, true],
    [{ code: 'ETIMEDOUT', message: 'Connection timeout' }, true],
    [{ code: 'ETIMEDOUT', message: 'Timeout' }, false],
    [{ code: 'ECONNECTION', message: 'Connection closed unexpectedly' }, false],
    [new Error('?'), false],
  ])('%o → %s', (error, expected) => {
    expect(wasNotSent(error)).toBe(expected)
  })
})

describe('parseReplyCopies', () => {
  it('keeps up to three valid addresses, once, lowercased', () => {
    expect(parseReplyCopies(' A@Example.com,b@example.com\n')).toEqual([
      'a@example.com',
      'b@example.com',
    ])
    expect(parseReplyCopies('a@example.com,a@example.com,nada,x@y')).toEqual(['a@example.com'])
    expect(parseReplyCopies('a@e.com,b@e.com,c@e.com,d@e.com')).toHaveLength(3)
    expect(parseReplyCopies('')).toEqual([])
  })
})
