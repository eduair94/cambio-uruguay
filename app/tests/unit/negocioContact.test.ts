import { describe, expect, it } from 'vitest'
import { negocioContact } from '../../server/utils/negocioContact'
import { imageType, isUnknownReference } from '../../server/utils/negocioPhoto'

const google = {
  ok: true,
  phone: '099 123 456',
  internationalPhone: '+598 99 123 456',
  website: 'https://clinica.uy/',
  mapsUrl: null,
  hours: ['lunes: 9:00–18:00'],
}
const checked = {
  status: 'yes' as const,
  lineType: 'MOBILE',
  checkedAt: '2026-12-28',
  ends: '3456',
  profile: null,
  profileAt: null,
}

describe('«Contactar» de un negocio', () => {
  it('junta lo que da Google con lo que se sabe de su WhatsApp', () => {
    const detail = negocioContact('Clínica', google, { whatsapp: checked })
    expect(detail).toMatchObject({
      phone: '+598 99 123 456',
      status: 'yes',
      lineType: 'MOBILE',
      place: {
        name: 'Clínica',
        hours: ['lunes: 9:00–18:00'],
        website: 'https://clinica.uy/',
        siteWhatsapp: null,
      },
    })
    expect(detail.waUrl).toMatch(/^https:\/\/wa\.me\/59899123456\?text=Hola/)
  })
  it('si Google cambió el teléfono, lo averiguado del anterior no vale', () => {
    const detail = negocioContact(
      'Clínica',
      { ...google, internationalPhone: '+598 99 777 888' },
      { whatsapp: checked }
    )
    expect(detail).toMatchObject({ status: null, waUrl: null, profile: null })
  })
  it('un fijo sin WhatsApp escribe al número que publica en su sitio, y dice cuál es', () => {
    const detail = negocioContact(
      'Clínica',
      { ...google, internationalPhone: '+598 2604 7480' },
      { whatsapp: { ...checked, status: 'no', ends: '7480' }, site: { whatsapp: '+59899123456' } }
    )
    expect(detail).toMatchObject({ status: 'no', place: { siteWhatsapp: '+59899123456' } })
    expect(detail.waUrl).toContain('wa.me/59899123456')
    const same = negocioContact('Clínica', google, {
      whatsapp: checked,
      site: { whatsapp: '+59899123456' },
    })
    expect(same.place!.siteWhatsapp).toBeNull()
  })
  it('sin teléfono o sin la base, contesta lo que tiene', () => {
    expect(
      negocioContact('Clínica', { ...google, phone: null, internationalPhone: null }, null)
    ).toMatchObject({ phone: '', status: null, waUrl: null, place: { name: 'Clínica' } })
  })
})

describe('la foto de Google', () => {
  it('sólo se sirve lo que un navegador dibuja como foto', () => {
    expect(imageType(Uint8Array.of(0xff, 0xd8, 0xff))).toBe('image/jpeg')
    expect(imageType(Uint8Array.of(0x89, 0x50, 0x4e, 0x47))).toBe('image/png')
    expect(imageType(new TextEncoder().encode('RIFF1234WEBPVP8 '))).toBe('image/webp')
    expect(imageType(new TextEncoder().encode('<html>'))).toBeNull()
    expect(imageType(new Uint8Array())).toBeNull()
  })
  it('distingue una referencia que ya no existe de Google caído', () => {
    const answer = '{"error":"Request failed with status code 400"}'
    expect(isUnknownReference({ data: new TextEncoder().encode(answer).buffer })).toBe(true)
    expect(isUnknownReference({ data: { error: 'Request failed with status code 400' } })).toBe(
      true
    )
    expect(isUnknownReference({ data: { error: 'Request failed with status code 503' } })).toBe(
      false
    )
    expect(isUnknownReference(new Error('timeout'))).toBe(false)
  })
})
