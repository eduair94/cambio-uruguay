// «Cambiar mis tarjetas» en la ficha de una marca llevaba al tope del mapa, con el panel de
// tarjetas plegado unos mil píxeles más abajo (20/12/2026). El enlace entra con un ancla y el mapa,
// al verla, abre el panel. Las dos puntas viven en archivos distintos: este test las ata.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { BANKOS_CARDS_ANCHOR } from '../../utils/bankosShareQuery'

const page = (rel: string) =>
  readFileSync(resolve(__dirname, '../../pages/descuentos-con-tarjeta-uruguay', rel), 'utf8')

describe('ancla del panel de tarjetas', () => {
  it('es un id válido de HTML', () => {
    expect(BANKOS_CARDS_ANCHOR).toMatch(/^[a-z][a-z-]*$/)
  })

  it('el mapa pone el ancla en el panel y lo abre al entrar con ella', () => {
    const hub = page('index.vue')
    expect(hub).toMatch(
      /<CollapsibleSection\s+:id="BANKOS_CARDS_ANCHOR"[^>]*v-model:open="pickerOpen"/
    )
    expect(hub).toContain('route.hash === `#${BANKOS_CARDS_ANCHOR}`')
  })

  it('los enlaces de la ficha de una marca para cambiar tarjetas llevan el ancla', () => {
    const brand = page('marca/[marca].vue')
    expect(brand).toContain('hash: `#${BANKOS_CARDS_ANCHOR}`')
    const cardLinks = brand.match(/<NuxtLink :to="cardsHref"/g) ?? []
    expect(cardLinks).toHaveLength(2)
  })
})
