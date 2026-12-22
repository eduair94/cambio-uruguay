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

  it('reaches the tables of the assistant', () => {
    const html = renderChatMarkdown('| Casa | Venta |\n|---|---:|\n| BROU | 42 |')
    expect(html).toContain('data-label="Venta"')
  })
})
