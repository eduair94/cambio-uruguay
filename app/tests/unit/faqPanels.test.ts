import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// Vuetify draws the text of a closed panel only once it opens. Without `eager` the server HTML has
// the questions and not one answer: measured on /alquilar-estando-en-clearing (2026-11-19), whose six
// answers existed only in the JSON-LD. Every accordion of questions goes through these two files.
const FAQ = resolve(__dirname, '../../components/Faq')
const read = (name: string) => readFileSync(resolve(FAQ, name), 'utf8')

describe('FaqPanels', () => {
  it('sirve cada respuesta en el HTML aunque su panel empiece cerrado', () => {
    expect(read('FaqPanels.vue')).toMatch(/<VExpansionPanel\s[^>]*\bv-for=[^>]*\seager[\s>]/)
  })

  it('es el acordeón que usa FaqSection', () => {
    expect(read('FaqSection.vue')).toContain('<FaqPanels')
    expect(read('FaqSection.vue')).not.toContain('<VExpansionPanel')
  })
})
