import { describe, expect, it } from 'vitest'
import {
  SEASONAL_DECREE_IN_FORCE_AT,
  SEASONAL_TRANSITION_DAYS,
  SEASONAL_TRANSITION_ENDS_AT,
} from '../../utils/seasonalRental'
import {
  REGISTRY_SERVICE_OPTIONS,
  REGISTRY_VERDICTS,
  TOURIST_RENTAL_REGISTRY_PAGE,
  registryVerdict,
} from '../../utils/touristRentalRegistry'

// The object of the page (title, links, sources…) is already checked by contentPages.test.ts. Here
// goes what only this topic knows: the deadline's arithmetic and who the decree reaches.
const excluded = REGISTRY_SERVICE_OPTIONS.filter(option => !option.counts).map(option => option.id)
const host = { shortStay: true, services: ['ropa'], alreadyHosting: true }

describe('the deadline', () => {
  it('is the last of the 180 days in a row that follow the publication', () => {
    const end = new Date(`${SEASONAL_DECREE_IN_FORCE_AT}T00:00:00Z`)
    end.setUTCDate(end.getUTCDate() + SEASONAL_TRANSITION_DAYS)
    expect(end.toISOString().slice(0, 10)).toBe(SEASONAL_TRANSITION_ENDS_AT)
  })

  it('is the one the description and the verdict print', () => {
    expect(TOURIST_RENTAL_REGISTRY_PAGE.description).toContain('21 de junio de 2027')
    expect(REGISTRY_VERDICTS.deadline.title).toContain('21 de junio de 2027')
  })
})

describe('registryVerdict', () => {
  it('leaves out who only cleans before and after and hands over the key (art. 3, c)', () => {
    expect(excluded).toHaveLength(2)
    expect(registryVerdict({ ...host, services: excluded })).toBe('no-service')
    expect(registryVerdict({ ...host, services: [] })).toBe('no-service')
  })

  it.each(REGISTRY_SERVICE_OPTIONS.filter(option => option.counts).map(option => option.id))(
    'one additional service is enough: %s',
    id => {
      expect(registryVerdict({ ...host, services: [...excluded, id] })).toBe('deadline')
    }
  )

  it('gives the 180 days only to who was already hosting (arts. 4 and 12)', () => {
    expect(registryVerdict({ ...host, alreadyHosting: false })).toBe('before-first-guest')
  })

  it('does not reach stays over 120 days, whatever the services (art. 3, b)', () => {
    expect(registryVerdict({ ...host, shortStay: false })).toBe('long-stay')
  })
})
