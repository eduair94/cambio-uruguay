import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = (file: string) => readFileSync(resolve(__dirname, '../..', file), 'utf8')
const desk = source('components/LeadDesk.vue')
const whatsapp = source('components/LeadWhatsappDialog.vue')

describe('Oferta de las mesas de contactos', () => {
  it('ofrece Completo en el HTML inicial, incluso antes de cargar los contactos', () => {
    for (const vertical of ['inmobiliarios', 'autos', 'productos']) {
      expect(source(`pages/contactos-${vertical}-uruguay.vue`)).toContain(
        '/cuenta/sin-publicidad?plan=completo'
      )
    }
  })

  it('abre Completo tanto al hacer clic como al abrir el enlace en otra pestaña', () => {
    // El enlace genérico abre Lector. El panel, el candado y WhatsApp necesitan Completo.
    for (const [component, count] of [
      [desk, 2],
      [whatsapp, 1],
    ] as const) {
      const links = component.match(/<VBtn[^>]*:href="offerUrl\('completo'\)"[^>]*>/g)
      expect(links).toHaveLength(count)
      for (const link of links ?? []) expect(link).toContain('@click.exact.prevent')
    }
    expect(desk).toContain(`start(slot, { content_path: route.path }, 'completo')`)
    expect(whatsapp).toContain(
      `start('lead-desk-whatsapp', { content_path: route.path }, 'completo')`
    )
    expect(desk).toContain(`unlock('lead-desk-alert')`)
    expect(desk).toContain(`unlock('lead-desk-download')`)
  })

  it('separa la suscripción mensual del pago único y enlaza Empresa para los límites mayores', () => {
    expect(desk).toContain('priceText(AD_FREE_COMPLETO_MIN)')
    expect(desk).toContain('priceText(AD_FREE_MONTHLY_PRICE.completo)')
    expect(desk).toMatch(/offerUrl\('completo'\)\}&periodo=mes/)
    expect(desk).toContain(`:to="offerUrl('empresa')"`)
    expect(desk).not.toContain('no es una suscripción')
  })
})
