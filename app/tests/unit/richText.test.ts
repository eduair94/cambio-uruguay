import { describe, expect, it } from 'vitest'
import { isSafeHref, parseRichText, plainRichText, richTextLinks } from '../../utils/richText'

describe('parseRichText', () => {
  it('separa negrita, enlaces y texto en orden', () => {
    expect(parseRichText('Sube **4,2 %** según [Antel](https://www.antel.com.uy/x) hoy')).toEqual([
      { type: 'text', text: 'Sube ' },
      { type: 'bold', text: '4,2 %' },
      { type: 'text', text: ' según ' },
      { type: 'link', text: 'Antel', href: 'https://www.antel.com.uy/x' },
      { type: 'text', text: ' hoy' },
    ])
  })

  it.each(['javascript:alert(1)', 'http://sin-tls.com', '//otro.com', 'data:text/html,x'])(
    '%s pierde el enlace y conserva las palabras',
    href => {
      expect(isSafeHref(href)).toBe(false)
      expect(parseRichText(`ver [esto](${href})`).every(token => token.type === 'text')).toBe(true)
    }
  )

  it('deja el HTML como texto: quien dibuja lo escapa', () => {
    expect(parseRichText('<b>x</b>')).toEqual([{ type: 'text', text: '<b>x</b>' }])
  })

  it('da el texto limpio y todas las direcciones escritas', () => {
    const source = '**Hola** [guía](/guias) y [mal](ftp://x.y)'
    expect(plainRichText(source)).toBe('Hola guía y mal')
    expect(richTextLinks(source)).toEqual(['/guias', 'ftp://x.y'])
  })
})
