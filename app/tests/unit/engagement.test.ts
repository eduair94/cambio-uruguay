import { describe, expect, it } from 'vitest'
import { readerFollowUpMessages } from '../../i18n/locales/readerFollowUp'
import {
  ENGAGEMENT_DISMISS_DAYS,
  followUpForPath,
  mayShowFollowUp,
  shareAudienceFor,
  shareInviteAllowed,
} from '../../utils/engagement'
import { normalizeSharePath } from '../../utils/sharedLinks'

describe('contextual invitations', () => {
  it('offers accounts on rate pages and newsletters after long reads', () => {
    for (const path of [
      '/',
      '/dolar-hoy',
      '/cotizacion/dolar',
      '/historico/brou',
      '/en/casa/abitab',
    ])
      expect(followUpForPath(path), path).toBe('account')
    expect(followUpForPath('/tarjetas-de-credito-uruguay')).toBe('newsletter')
    expect(followUpForPath('/pt/tarjetas-de-credito-uruguay?utm_source=test')).toBe('newsletter')
  })
  it('leaves account, signup, legal, private and embedded flows alone', () => {
    for (const path of [
      '/cuenta',
      '/en/cuenta',
      '/newsletter',
      '/newsletter/archivo',
      '/privacidad',
      '/terminos',
      '/contacto',
      '/pizarra',
      '/widget',
      '/estadisticas-de-busqueda',
      '/estadisticas-de-uso',
      '/herramientas/calculadora-aguinaldo',
    ])
      expect(followUpForPath(path), path).toBeNull()
  })
  it('shares a one-per-session budget across prompt types', () => {
    expect(mayShowFollowUp({ seen: true, dismissedAt: null, now: 1_800_000_000_000 })).toBe(false)
    expect(mayShowFollowUp({ seen: false, dismissedAt: null, now: 1_800_000_000_000 })).toBe(true)
  })
  it('honours refusal for 60 days, including clock changes', () => {
    const dismissed = 1_800_000_000_000
    const delay = ENGAGEMENT_DISMISS_DAYS * 86_400_000
    const allowed = (now: number) =>
      mayShowFollowUp({ seen: false, dismissedAt: String(dismissed), now })
    expect(allowed(dismissed - 1000)).toBe(false)
    expect(allowed(dismissed + delay - 1)).toBe(false)
    expect(allowed(dismissed + delay)).toBe(true)
    expect(mayShowFollowUp({ seen: false, dismissedAt: 'broken', now: dismissed })).toBe(true)
  })
})

describe('end-of-page share invitation', () => {
  it('goes on every public page, directories and calculators included', () => {
    for (const path of [
      '/',
      '/alquileres-uruguay',
      '/autos-usados-uruguay',
      '/mapa',
      '/herramientas/calculadora-aguinaldo',
      '/guias/aumento-de-jubilaciones-uruguay',
      '/pt/cotizacion/usd',
    ])
      expect(shareInviteAllowed(path), path).toBe(true)
  })
  it('stays off forms, private dashboards, embeds and quoted Reddit text', () => {
    for (const path of [
      '/cuenta',
      '/contacto',
      '/privacidad',
      '/newsletter',
      '/pizarra',
      '/en/widget',
      '/estadisticas-de-busqueda',
      '/oportunidades-reddit',
      '/s/abc123',
    ])
      expect(shareInviteAllowed(path), path).toBe(false)
  })
  it('never asks to share where the share button cannot appear', () => {
    // The button hides on a path normalizeSharePath rejects; the invitation followed another
    // rule and asked "Mandale el enlace" over nothing (/cerca-de-mi, 20/12/2026).
    for (const path of [
      '/descuentos-con-tarjeta-uruguay/cerca-de-mi',
      '/mi-lista',
      '/cuenta/sin-publicidad',
    ]) {
      expect(normalizeSharePath(path), path).toBeNull()
      expect(shareInviteAllowed(path), path).toBe(false)
    }
  })
  it('names who the page would help, by topic', () => {
    expect(shareAudienceFor('/alquileres-uruguay')).toBe('rent')
    expect(shareAudienceFor('/alquileres/abc-123')).toBe('rent')
    expect(shareAudienceFor('/alquiler-de-temporada-uruguay')).toBe('rent')
    expect(shareAudienceFor('/venta-viviendas-uruguay/infocasas-1')).toBe('home')
    expect(shareAudienceFor('/terrenos-en-venta-uruguay')).toBe('home')
    expect(shareAudienceFor('/oportunidades-terrenos-uruguay')).toBe('home')
    expect(shareAudienceFor('/oportunidades-compra-para-alquilar-uruguay')).toBe('home')
    expect(shareAudienceFor('/apartamentos-en-pozo-uruguay')).toBe('home')
    expect(shareAudienceFor('/autos-usados-uruguay/precios/toyota-hilux')).toBe('vehicle')
    expect(shareAudienceFor('/motos-usadas-uruguay')).toBe('vehicle')
    expect(shareAudienceFor('/')).toBe('rates')
    expect(shareAudienceFor('/dolar-hoy')).toBe('rates')
    expect(shareAudienceFor('/en/cotizacion/usd')).toBe('rates')
    expect(shareAudienceFor('/casa/brou')).toBe('rates')
    expect(shareAudienceFor('/computadoras-usadas-uruguay')).toBe('product')
    expect(shareAudienceFor('/descuentos-con-tarjeta-uruguay')).toBe('discounts')
    expect(shareAudienceFor('/guias/aumento-de-jubilaciones-uruguay')).toBeNull()
    expect(shareAudienceFor('/casamiento')).toBeNull()
  })
  it('has a title for every audience', () => {
    const audiences = ['rent', 'home', 'vehicle', 'rates', 'product', 'discounts']
    for (const locale of ['es', 'en', 'pt'] as const)
      for (const audience of audiences)
        expect(
          (readerFollowUpMessages[locale] as Record<string, string>)[`shareTitle_${audience}`],
          `${locale}.${audience}`
        ).toBeTruthy()
  })
})
