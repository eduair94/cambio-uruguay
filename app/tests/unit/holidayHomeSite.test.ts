import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getGuide } from '../../utils/guides'
import {
  HOLIDAY_HOME_SITE_EXAMPLE,
  HOLIDAY_HOME_SITE_PAGE,
  holidayHomeSiteRequestOf,
} from '../../utils/holidayHomeSite'
import {
  HOLIDAY_OFFER_GUIDES,
  showsHolidayOffer,
  type HolidayOfferContext,
} from '../../utils/holidayHomeSiteOffer'

describe('/web-para-tu-casa-uruguay', () => {
  it('shows pictures that exist, each one going to the example over https', () => {
    for (const tile of HOLIDAY_HOME_SITE_EXAMPLE) {
      expect(existsSync(resolve(__dirname, '../../public', `.${tile.photo}`))).toBe(true)
      expect(tile.href).toMatch(/^https:\/\/casaallegra\.uy\//)
      expect(tile.alt).toBeTruthy()
    }
  })

  it('says the same price everywhere', () => {
    const { description, lead, faqs } = HOLIDAY_HOME_SITE_PAGE
    for (const text of [description, lead, faqs![0]!.question]) expect(text).toContain('US$ 250')
  })
})

describe('the request for a website', () => {
  const body = { name: ' Ana  Pérez ', contact: '099 123 456', place: 'La Barra', link: '' }

  it('takes a phone of any country or an email, and cleans the spaces', () => {
    expect(holidayHomeSiteRequestOf(body)).toEqual({
      request: { name: 'Ana Pérez', contact: '099 123 456', place: 'La Barra', link: '' },
    })
    for (const contact of ['+54 9 11 5555-4444', '+1 (305) 555-0101', 'ana@example.com'])
      expect(holidayHomeSiteRequestOf({ ...body, contact })).toMatchObject({ request: { contact } })
  })

  it('names the first field that is wrong', () => {
    const wrong = (over: Record<string, unknown>) => holidayHomeSiteRequestOf({ ...body, ...over })
    expect(wrong({ name: 'A' })).toEqual({ error: 'name' })
    for (const contact of ['', '1234', 'ana@', 'llamame', '0'.repeat(16), { $gt: '' }])
      expect(wrong({ contact })).toEqual({ error: 'contact' })
    expect(wrong({ place: '  ' })).toEqual({ error: 'place' })
    for (const link of [
      'no es un enlace',
      'javascript:alert(1)',
      '1234',
      'https://user@airbnb.com/rooms/1',
    ])
      expect(wrong({ link })).toEqual({ error: 'link' })
  })

  it('completes a link written without its protocol', () => {
    expect(holidayHomeSiteRequestOf({ ...body, link: 'airbnb.com/rooms/12' })).toMatchObject({
      request: { link: 'https://airbnb.com/rooms/12' },
    })
    expect(holidayHomeSiteRequestOf({ ...body, link: '@casa.allegra' })).toMatchObject({
      request: { link: 'https://www.instagram.com/casa.allegra/' },
    })
  })
})

describe('the band that offers it', () => {
  const context: HolidayOfferContext = {
    audience: 'owners',
    path: '/registro-alquiler-turistico-uruguay',
    ownerSeen: false,
    dismissed: false,
    shownOn: null,
  }

  it('shows to an owner, and to somebody on a mixed page only after reading one for owners', () => {
    expect(showsHolidayOffer(context)).toBe(true)
    expect(showsHolidayOffer({ ...context, audience: 'mixed' })).toBe(false)
    expect(showsHolidayOffer({ ...context, audience: 'mixed', ownerSeen: true })).toBe(true)
  })

  it('never comes back after a no', () => {
    expect(showsHolidayOffer({ ...context, ownerSeen: true, dismissed: true })).toBe(false)
  })

  it('shows on one page per visit, and stays there on a reload', () => {
    expect(showsHolidayOffer({ ...context, shownOn: '/otra' })).toBe(false)
    expect(showsHolidayOffer({ ...context, shownOn: context.path })).toBe(true)
  })

  it('names guides that exist', () => {
    for (const slug of Object.keys(HOLIDAY_OFFER_GUIDES)) expect(getGuide(slug)).toBeTruthy()
  })
})
