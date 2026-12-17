import { describe, expect, it } from 'vitest'
import { safeHeadlines, safeHref } from '../../utils/safeHref'

// MoveExplanation.vue (the /por-que-sube-el-dolar timeline and the /historico picked move) renders each stored headline's `link` as `href`. Vue escapes the attribute but
// not the scheme: a `javascript:` link written through /api/analysis/backfill was stored XSS.

describe('safeHref', () => {
  it('keeps absolute http(s) URLs', () => {
    expect(safeHref('https://www.elpais.com.uy/nota')).toBe('https://www.elpais.com.uy/nota')
    expect(safeHref(' http://example.com/a?b=1 ')).toBe('http://example.com/a?b=1')
  })

  it.each([
    'javascript:alert(1)',
    'JavaScript:alert(1)',
    ' javascript:alert(1)',
    'java\nscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    '//evil.example/x',
    '/relative/path',
    'not a url',
    '',
    '   ',
  ])('drops %j', value => {
    expect(safeHref(value)).toBeUndefined()
  })

  it.each([undefined, null, 42, {}, ['https://x.com']])('drops non-strings (%j)', value => {
    expect(safeHref(value)).toBeUndefined()
  })
})

describe('safeHeadlines', () => {
  it('keeps the headline and drops only an unsafe link', () => {
    expect(
      safeHeadlines([
        { title: 'Sube el dólar', source: 'El País', link: 'https://elpais.com.uy/a' },
        { title: 'Trampa', source: 'X', link: 'javascript:alert(document.cookie)' },
      ])
    ).toEqual([
      { title: 'Sube el dólar', source: 'El País', link: 'https://elpais.com.uy/a' },
      { title: 'Trampa', source: 'X', link: '' },
    ])
  })

  it('drops malformed entries and coerces source', () => {
    expect(safeHeadlines('nope')).toEqual([])
    expect(safeHeadlines([null, 'x', { title: '' }, { title: 'T', source: 5 }])).toEqual([
      { title: 'T', source: '', link: '' },
    ])
  })
})
