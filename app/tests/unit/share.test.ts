import { describe, expect, it } from 'vitest'
import { buildShareLinks, buildShareMail, SHARE_NETWORKS, shareMessage } from '../../utils/share'

const URL = 'https://cambio-uruguay.com/cotizacion/dolar'
const TEXT = 'Dólar hoy en Uruguay'
const SUMMARY = 'El mejor precio de compra hoy es $ 39,10 en Cambio X.'

describe('shareMessage', () => {
  it('puts title, key fact and link on their own lines', () => {
    expect(shareMessage({ url: URL, text: TEXT, summary: SUMMARY })).toBe(
      `${TEXT}\n${SUMMARY}\n${URL}`
    )
  })

  it('leaves out an empty or repeated summary', () => {
    expect(shareMessage({ url: URL, text: TEXT })).toBe(`${TEXT}\n${URL}`)
    expect(shareMessage({ url: URL, text: TEXT, summary: '  ' })).toBe(`${TEXT}\n${URL}`)
    expect(shareMessage({ url: URL, text: TEXT, summary: TEXT })).toBe(`${TEXT}\n${URL}`)
  })

  it('drops the link line when there is no url (native share adds it)', () => {
    expect(shareMessage({ url: '', text: TEXT, summary: SUMMARY })).toBe(`${TEXT}\n${SUMMARY}`)
  })
})

describe('buildShareLinks', () => {
  const links = buildShareLinks({ url: URL, text: TEXT })

  it('builds a WhatsApp link with text + url in one message', () => {
    expect(links.whatsapp).toBe('https://wa.me/?text=' + encodeURIComponent(`${TEXT}\n${URL}`))
  })

  it('sends the key fact in the chat networks, not in the public ones', () => {
    const l = buildShareLinks({ url: URL, text: TEXT, summary: SUMMARY })
    expect(decodeURIComponent(l.whatsapp)).toContain(SUMMARY)
    expect(decodeURIComponent(l.telegram)).toContain(SUMMARY)
    expect(decodeURIComponent(l.twitter)).not.toContain(SUMMARY)
    expect(decodeURIComponent(l.reddit)).not.toContain(SUMMARY)
  })

  it('builds an X/Twitter intent with separate text and url params', () => {
    expect(links.twitter).toContain('https://twitter.com/intent/tweet?')
    expect(links.twitter).toContain('text=' + encodeURIComponent(TEXT))
    expect(links.twitter).toContain('url=' + encodeURIComponent(URL))
  })

  it('builds a Reddit submit link with the title filled in', () => {
    expect(links.reddit).toBe(
      'https://www.reddit.com/submit?url=' +
        encodeURIComponent(URL) +
        '&title=' +
        encodeURIComponent(TEXT)
    )
  })

  it('builds a Telegram share link', () => {
    expect(links.telegram).toBe(
      'https://t.me/share/url?url=' + encodeURIComponent(URL) + '&text=' + encodeURIComponent(TEXT)
    )
  })

  it('builds Facebook and LinkedIn links (url only)', () => {
    expect(links.facebook).toBe(
      'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(URL)
    )
    expect(links.linkedin).toBe(
      'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(URL)
    )
  })

  it('encodes special characters safely', () => {
    const l = buildShareLinks({ url: 'https://x.com/a?b=1&c=2', text: 'a & b' })
    expect(l.facebook).toBe(
      'https://www.facebook.com/sharer/sharer.php?u=' +
        encodeURIComponent('https://x.com/a?b=1&c=2')
    )
    expect(l.whatsapp).not.toContain(' ') // fully encoded
    expect(l.reddit).not.toContain(' ')
  })
})

describe('buildShareMail', () => {
  it('drafts a mail with the title as subject and the chat message as body', () => {
    expect(buildShareMail({ url: URL, text: TEXT, summary: SUMMARY })).toBe(
      'mailto:?subject=' +
        encodeURIComponent(TEXT) +
        '&body=' +
        encodeURIComponent(`${TEXT}\n${SUMMARY}\n${URL}`)
    )
  })
})

describe('SHARE_NETWORKS', () => {
  it('lists each network once, WhatsApp first, matching the builder keys', () => {
    const ids = SHARE_NETWORKS.map(n => n.id)
    expect(ids).toEqual(['whatsapp', 'facebook', 'twitter', 'reddit', 'telegram', 'linkedin'])
    expect(Object.keys(buildShareLinks({ url: URL, text: TEXT })).sort()).toEqual([...ids].sort())
    for (const n of SHARE_NETWORKS) {
      // `mdi-*` font glyphs OR `$alias` custom SVG icons (telegram/discord were
      // dropped from MDI 7 and re-added as Vuetify aliases).
      expect(n.icon).toMatch(/^(mdi-|\$)/)
      expect(n.name.length).toBeGreaterThan(0)
    }
  })
})
