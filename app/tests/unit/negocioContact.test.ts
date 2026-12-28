import { describe, expect, it } from 'vitest'
import { carContactHash } from '../../server/utils/carContacts'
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
  hash: carContactHash('+59899123456'),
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
  const onSite = (status: 'yes' | 'no') => ({
    siteWhatsapp: { number: '+59899123456', status, checkedAt: '2026-12-28' },
  })
  it('un fijo sin WhatsApp escribe al número comprobado de su sitio, y dice cuál es', () => {
    const landline = { ...google, internationalPhone: '+598 2604 7480' }
    const no = { ...checked, status: 'no' as const, hash: carContactHash('+59826047480') }
    const detail = negocioContact('Clínica', landline, { whatsapp: no, ...onSite('yes') })
    expect(detail).toMatchObject({ status: 'no', place: { siteWhatsapp: '+59899123456' } })
    expect(detail.waUrl).toContain('wa.me/59899123456')
    expect(negocioContact('Clínica', landline, { whatsapp: no, ...onSite('no') })).toMatchObject({
      waUrl: null,
      place: { siteWhatsapp: null },
    })
  })
  it('si su sitio enlaza el mismo número, un «no» no deja botón para escribir', () => {
    const no = { ...checked, status: 'no' as const }
    expect(negocioContact('Clínica', google, { whatsapp: no, ...onSite('yes') })).toMatchObject({
      status: 'no',
      waUrl: null,
      place: { siteWhatsapp: null },
    })
    expect(negocioContact('Clínica', google, onSite('yes'))).toMatchObject({
      status: 'yes',
      waUrl: expect.stringContaining('wa.me/59899123456'),
      place: { siteWhatsapp: null },
    })
  })
  it('un número con baja pedida no se muestra ni se ofrece', () => {
    const optedOut = new Set([checked.hash])
    expect(negocioContact('Clínica', google, { whatsapp: checked }, optedOut)).toMatchObject({
      phone: '',
      status: null,
      waUrl: null,
    })
    const other = { ...google, internationalPhone: '+598 2604 7480' }
    expect(negocioContact('Clínica', other, onSite('yes'), optedOut)).toMatchObject({
      phone: '+598 2604 7480',
      waUrl: null,
      place: { siteWhatsapp: null },
    })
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
