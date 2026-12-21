// /descuentos-con-tarjeta-uruguay/cerca-de-mi sin ubicación: el campo «por nombre» filtraba la lista
// cercana, que sin ubicación está vacía, así que nunca mostraba nada. Ahora lleva al mapa con ?q=.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const src = readFileSync(
  join(__dirname, '..', '..', 'pages', 'descuentos-con-tarjeta-uruguay', 'cerca-de-mi.vue'),
  'utf8'
)

describe('cerca-de-mi: buscar por nombre sin ubicación', () => {
  it('el formulario sin ubicación busca en el mapa', () => {
    expect(src).toMatch(/<form v-if="state === 'denied'"[^>]*@submit\.prevent="searchByName"/)
    expect(src).toMatch(
      /navigateTo\(\{ path: localePath\('\/descuentos-con-tarjeta-uruguay'\), query: \{ q \} \}\)/
    )
  })

  it('el filtro de la lista cercana sólo aparece cuando hay lista', () => {
    expect(src).not.toContain(`v-if="state === 'denied' || state === 'ready'"`)
  })
})

describe('cerca-de-mi: el botón dice qué está haciendo', () => {
  it('mientras consulta el catálogo no repite «Ver si tengo descuento acá»', () => {
    // El botón con `loading` oculta el texto a la vista, no al lector de pantalla.
    expect(src).toMatch(/state === 'loading'\s*\?\s*'Buscando comercios cerca…'/)
  })
})
