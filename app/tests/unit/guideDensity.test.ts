import { describe, expect, it } from 'vitest'
import { blockTexts } from '../../utils/contentBlocks'
import { guides } from '../../utils/guides'

// The owner, 27/12/2026: «Veo mucho texto muy denso». 703 of the 1.153 sections of the guides were one
// paragraph of more than 600 characters. A section opens with its answer in a sentence or two (`body`)
// and tells the rest in blocks: a list, steps, a table, figures, a note. docs/app/CONTENIDO_SIN_BUILD.md.
const MAX_BODY = 420
const MAX_PIECE = 420

describe('a guide is read in small pieces', () => {
  it('opens each section with a short answer', () => {
    const long = guides.flatMap(guide =>
      guide.sections
        .filter(section => section.body.length > MAX_BODY)
        .map(section => `${guide.slug} › ${section.heading}: ${section.body.length}`)
    )
    expect(long, 'partí el texto en `blocks`; `body` es sólo la respuesta').toEqual([])
  })

  it('has no long paragraph inside a block either', () => {
    const long = guides.flatMap(guide =>
      guide.sections.flatMap(section =>
        blockTexts(section.blocks ?? [])
          .flatMap(text => text.split(/\n{2,}/))
          .filter(text => text.length > MAX_PIECE)
          .map(text => `${guide.slug} › ${section.heading}: ${text.slice(0, 60)}… (${text.length})`)
      )
    )
    expect(long).toEqual([])
  })
})
