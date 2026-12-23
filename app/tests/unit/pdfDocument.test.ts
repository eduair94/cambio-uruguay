import { describe, expect, it } from 'vitest'
import { pdfDocument, pdfPageCount } from '../../utils/pdfDocument'

const line = (text: string) => ({ text, size: 11 })

describe('pdfDocument', () => {
  const file = pdfDocument('Currículum de Ñandú', [line('Años (dos) \\ más'), line('')])

  it('is plain ASCII, so a position in the text is a position in the file', () => {
    expect(/^[\n\x20-\x7E]*$/.test(file)).toBe(true)
  })

  it('points every entry of the table at its object, and the end at the table', () => {
    const start = Number(/startxref\n(\d+)/.exec(file)![1])
    expect(file.slice(start, start + 4)).toBe('xref')
    const positions = [...file.slice(start).matchAll(/(\d{10}) 00000 n /g)].map(match =>
      Number(match[1])
    )
    expect(positions.length).toBeGreaterThan(6)
    positions.forEach((position, index) =>
      expect(file.slice(position)).toMatch(new RegExp(`^${index + 1} 0 obj\\n`))
    )
  })

  it('declares the exact length of each page', () => {
    for (const [, length, content] of file.matchAll(
      /\/Length (\d+) >>\nstream\n([\s\S]*?)\nendstream/g
    ))
      expect(content).toHaveLength(Number(length))
  })

  it('writes accents and escapes its own signs', () => {
    expect(file).toContain('(A\\361os \\(dos\\) \\\\ m\\341s)')
  })

  it('leaves out what Helvetica does not have', () => {
    expect(pdfDocument('x', [line('Hola 👋 mundo')])).toMatch(/\(Hola\s+mundo\)/)
  })

  it('goes on to another page, and never loses an endless word', () => {
    const many = Array.from({ length: 120 }, (_, index) => line(`Línea ${index}`))
    expect(pdfPageCount(many)).toBeGreaterThan(1)
    expect(pdfDocument('x', many)).toContain('119)')
    const word = 'a'.repeat(300)
    const written = [...pdfDocument('x', [line(word)]).matchAll(/\((a+)\) Tj/g)].map(m => m[1])
    expect(written.length).toBeGreaterThan(1)
    expect(written.join('')).toBe(word)
  })
})
