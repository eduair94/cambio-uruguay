import { describe, expect, it } from 'vitest'
import { labelTableCells } from '../../utils/markdownTables'
import { renderChatMarkdown } from '../../utils/chatMarkdown'

describe('labelTableCells', () => {
  it('names every cell after its column, except the row name', () => {
    const html = labelTableCells(
      '<table><thead><tr><th>Casa</th><th align="right">Precio <b>"hoy"</b></th></tr></thead>' +
        '<tbody><tr><td>BROU</td><td align="right">42</td></tr></tbody></table><p>fin</p>'
    )
    expect(html).toContain('<td data-label="">BROU</td>')
    expect(html).toContain('<td align="right" data-label="Precio &quot;hoy&quot;">42</td>')
    expect(html).toContain('<p>fin</p>')
  })

  it('does not take <thead> for a header cell', () => {
    expect(labelTableCells('<table><thead></thead><tr><td>x</td></tr></table>')).toContain(
      '<td data-label="">x</td>'
    )
  })

  // Browsers before 2025 write the attributes of a sanitised table without `&lt;` and `&gt;`.
  it.each(['a>b', '<td>', '<td><td>', '</tr><td>', '<table>'])(
    'adds nothing but the label when a quoted value holds %s',
    value => {
      const row = (label = '') =>
        `<tr class="${value}"><td class="${value}"${label && ' data-label=""'}>BROU<p class="${value}">x</p></td>` +
        `<td class="${value}"${label}>42</td></tr></table>`
      const head = `<table class="${value}"><tr class="${value}"><th>Casa</th><th class="${value}">onmouseover=alert(1) x=</th></tr>`
      const escaped = value.replace(/</g, '&lt;').replace(/>/g, '&gt;')
      expect(labelTableCells(head + row())).toBe(
        (head + row(' data-label="onmouseover=alert(1) x="')).replaceAll(value, escaped)
      )
    }
  )

  it('reaches the tables of the assistant', () => {
    const html = renderChatMarkdown('| Casa | Venta |\n|---|---:|\n| BROU | 42 |')
    expect(html).toContain('data-label="Venta"')
  })
})
