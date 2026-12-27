import { describe, expect, it } from 'vitest'
import { parseProse } from '../../utils/prose'

describe('parseProse', () => {
  it('keeps a text of one line as it is', () => {
    expect(parseProse('Sí, hasta 12 cuotas.')).toEqual([
      { type: 'text', text: 'Sí, hasta 12 cuotas.' },
    ])
  })

  it('draws a number or a missing value instead of taking the page down', () => {
    expect(parseProse(8 as unknown as string)).toEqual([{ type: 'text', text: '8' }])
    expect(parseProse(undefined as unknown as string)).toEqual([])
  })

  it('makes a list of the lines with a dash and a paragraph of the rest', () => {
    expect(
      parseProse('Sí.\n- Mora: la fija el BCU.\n- Sin recibo no corre.\nEl contrato manda.')
    ).toEqual([
      { type: 'text', text: 'Sí.' },
      {
        type: 'list',
        items: [{ label: 'Mora:', text: 'la fija el BCU.' }, { text: 'Sin recibo no corre.' }],
      },
      { type: 'text', text: 'El contrato manda.' },
    ])
  })

  it('does not take a sentence, a quote nor an hour for a label', () => {
    const [list] = parseProse(
      '- El BPS lo dice así. En su página: no corre.\n- «Artículo 5: vigencia».\n- Abre 9:30 a 17:00.'
    )
    expect(list).toEqual({
      type: 'list',
      items: [
        { text: 'El BPS lo dice así. En su página: no corre.' },
        { text: '«Artículo 5: vigencia».' },
        { text: 'Abre 9:30 a 17:00.' },
      ],
    })
  })

  it('splits two lists with a paragraph between them', () => {
    expect(parseProse('- a\n- b\nY además:\n- c').map(piece => piece.type)).toEqual([
      'list',
      'text',
      'list',
    ])
  })
})
