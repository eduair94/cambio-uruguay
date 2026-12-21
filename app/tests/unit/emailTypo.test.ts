import { describe, expect, it } from 'vitest'
import { emailDomainSuggestion } from '../../utils/emailTypo'

describe('emailDomainSuggestion', () => {
  it.each([
    ['juan@gmail.con', 'juan@gmail.com'],
    ['juan@gmial.com', 'juan@gmail.com'],
    ['juan@gmai.com', 'juan@gmail.com'],
    ['juan@gmail.cm', 'juan@gmail.com'],
    ['ana@hotmial.com', 'ana@hotmail.com'],
    ['ana@hotmail.co', 'ana@hotmail.com'],
    ['ana@outlok.com', 'ana@outlook.com'],
    ['ana@live.co', 'ana@live.com'],
    ['ana@adinet.com.uyy', 'ana@adinet.com.uy'],
    ['Ana.Perez@GMAIL.CON', 'Ana.Perez@gmail.com'],
    [' juan@gmail.con ', 'juan@gmail.com'],
  ])('%s → %s', (raw, expected) => {
    expect(emailDomainSuggestion(raw)).toBe(expected)
  })

  it('«gmail.com.uy» no existe', () => {
    expect(emailDomainSuggestion('juan@gmail.com.uy')).toBe('juan@gmail.com')
  })

  it.each([
    'juan@gmail.com',
    'juan@mail.com',
    'juan@me.com',
    'juan@gmx.com',
    'juan@yahoo.com.ar',
    'juan@yahoo.com.uy',
    'juan@empresa.com.uy',
    'juan@fing.edu.uy',
    'juan@antel.com.uy',
    'juan@adinet.com',
    'juan@ail.com',
    'juan',
    'juan@',
    '@gmail.con',
    '',
  ])('no sugiere nada para %s', raw => {
    expect(emailDomainSuggestion(raw)).toBeNull()
  })
})

describe('el aviso de descuentos sin cuenta', () => {
  it('sugiere el dominio debajo del correo y deja usarlo con un toque', async () => {
    const { readFileSync } = await import('node:fs')
    const { resolve } = await import('node:path')
    const sfc = readFileSync(
      resolve(__dirname, '../../components/bankos/DiscountAlertsDialog.vue'),
      'utf8'
    )
    expect(sfc).toContain('emailDomainSuggestion(guestEmail.value)')
    expect(sfc).toContain('data-testid="bankos-guest-email-suggestion"')
    expect(sfc).toMatch(/@click="useSuggestion"/)
  })
})
