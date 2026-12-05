import { describe, expect, it } from 'vitest'
import {
  FIRST_PARTY_AUTH_HOSTS,
  firebaseAuthDomainFor,
  firebaseAuthUpstream,
} from '../../utils/firebaseAuthDomain'

describe('firebaseAuthDomainFor', () => {
  it('signs in first-party on the production host', () => {
    expect(firebaseAuthDomainFor('proj.firebaseapp.com', 'cambio-uruguay.com')).toBe(
      'cambio-uruguay.com'
    )
    expect(firebaseAuthDomainFor('proj.firebaseapp.com', 'Cambio-Uruguay.com')).toBe(
      'cambio-uruguay.com'
    )
  })

  it('keeps the configured domain anywhere else (dev, previews, other hosts)', () => {
    for (const host of ['127.0.0.1:3311', 'localhost:3000', 'www.cambio-uruguay.com', 'evil.com'])
      expect(firebaseAuthDomainFor('proj.firebaseapp.com', host)).toBe('proj.firebaseapp.com')
  })

  it('only lists hosts with a port-less name (the OAuth client registers exact handler URLs)', () => {
    for (const host of FIRST_PARTY_AUTH_HOSTS) expect(host).toMatch(/^[a-z0-9.-]+$/)
  })
})

describe('firebaseAuthUpstream', () => {
  it('proxies only to a Firebase Hosting domain', () => {
    expect(firebaseAuthUpstream('cambiouruguay-d69e9.firebaseapp.com')).toBe(
      'cambiouruguay-d69e9.firebaseapp.com'
    )
    expect(firebaseAuthUpstream('proj.web.app')).toBe('proj.web.app')
  })

  it('refuses anything that would turn the route into an open proxy or a loop', () => {
    for (const bad of [
      '',
      undefined,
      'cambio-uruguay.com',
      'evil.com',
      'evil.com/x.firebaseapp.com',
      'a.firebaseapp.com.evil.com',
      'a.firebaseapp.com:8080',
    ])
      expect(firebaseAuthUpstream(bad)).toBeNull()
  })
})
