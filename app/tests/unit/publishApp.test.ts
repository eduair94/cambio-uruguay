import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { pastedLink } from '../../utils/pastedLink'
import { PUBLISH_APP_LINES, publishAppExamples } from '../../utils/publishApp'
import {
  MESSAGE_MAX,
  feedbackEmail,
  freeTextMax,
  lineMax,
  messageWithLines,
  sanitizeFeedback,
} from '../../utils/siteFeedback'

const NAME = 'Nombre de la app, web o juego'
const LINK = 'Enlace a su web o a su tienda'
const written = (values: Record<string, string>, text = 'Avisa cuando viene el ómnibus.') =>
  messageWithLines(PUBLISH_APP_LINES, values, text)

describe('the form of /publicar-app-uruguaya', () => {
  it('puts the name and the whole link on top of the message', () => {
    expect(written({ name: ' Ómnibus  Ya ', link: 'omnibusya.uy' })).toEqual({
      message: `${NAME}: Ómnibus Ya\n${LINK}: https://omnibusya.uy/\n\nAvisa cuando viene el ómnibus.`,
    })
  })

  it('asks for the first line that is missing or wrong', () => {
    expect(written({})).toEqual({ error: 'name' })
    expect(written({ name: '  ', link: 'omnibusya.uy' })).toEqual({ error: 'name' })
    for (const link of ['', 'no tengo', 'javascript:alert(1)', 'https://user@omnibusya.uy'])
      expect(written({ name: 'Ómnibus Ya', link })).toEqual({ error: 'link' })
  })

  it('leaves a form without lines as it was', () => {
    expect(messageWithLines([], {}, ' Falta un filtro ')).toEqual({ message: 'Falta un filtro' })
    expect(freeTextMax([])).toBe(MESSAGE_MAX)
  })

  it('never loses the end of the text, however long the lines are', () => {
    const text = 'x'.repeat(freeTextMax(PUBLISH_APP_LINES))
    const [name, link] = PUBLISH_APP_LINES.map(lineMax) as [number, number]
    const path = 'https://a.uy/'
    const result = written(
      { name: 'n'.repeat(name), link: path + 'b'.repeat(link - path.length) },
      text
    )
    const message = 'message' in result ? result.message : ''
    expect(message.endsWith(text)).toBe(true)
    expect(message.length).toBeLessThanOrEqual(MESSAGE_MAX)
    // Every «ñ» of an address takes six characters: counted as sent, not as typed.
    expect(written({ name: 'Ñandú', link: path + 'ñ'.repeat(400) })).toEqual({ error: 'link' })
  })

  it('names the app in the subject of the notice', () => {
    const result = written({ name: 'Ómnibus Ya', link: 'omnibusya.uy' })
    const message = 'message' in result ? result.message : ''
    const clean = sanitizeFeedback({ kind: 'suggestion', message, path: '/publicar-app-uruguaya' })
    if ('error' in clean) throw new Error(clean.error)
    const { subject, text } = feedbackEmail(clean.record, { siteUrl: 'https://cambio-uruguay.com' })
    expect(subject).toContain('Ómnibus Ya')
    expect(text).toContain('https://omnibusya.uy/')
  })

  it('shows every line the page asks for, with its own error', () => {
    const form = readFileSync(
      resolve(__dirname, '../../components/feedback/FeedbackForm.vue'),
      'utf8'
    )
    expect(form).toContain('v-for="line in lines"')
    expect(form).toContain('errorField === line.key ? [line.error] : []')
    expect(form).toContain('message: written.message')
  })
})

describe('a link typed by a person', () => {
  it('is completed, kept empty or refused', () => {
    expect(pastedLink('  play.google.com/store/apps/details?id=uy.app  ')).toBe(
      'https://play.google.com/store/apps/details?id=uy.app'
    )
    expect(pastedLink('@mi.app')).toBe('https://www.instagram.com/mi.app/')
    expect(pastedLink('')).toBe('')
    expect(pastedLink('localhost')).toBeNull()
  })
})

describe('the examples', () => {
  const image = { src: '/api/apps-hechas/shot/a/desktop-1.webp', w: 1280, h: 800 }

  it('are the first ones with a picture, each going to its page', () => {
    const items = [
      { id: 'sin-foto', name: 'Sin foto', image: null },
      ...['a', 'b', 'c', 'd', 'e'].map(id => ({ id, name: id, image })),
    ]
    const tiles = publishAppExamples(items, path => `/en${path}`)
    expect(tiles.map(tile => tile.key)).toEqual(['a', 'b', 'c', 'd'])
    expect(tiles[0]!.href).toBe('/en/apps-hechas-en-uruguay/a')
  })
})
