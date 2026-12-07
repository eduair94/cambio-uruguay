import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { glob } from 'glob'
import { describe, expect, it } from 'vitest'
import { hasRoomFor } from '~/utils/scrollRestore'

/**
 * «Atrás» vuelve a donde estaba la persona (2026-12-07). Medido en producción a 390 px: volver de
 * una ficha de /venta-viviendas-uruguay dejaba la página en el pie (2.407 → 11.046 px), y en motos
 * y computadoras, con la respuesta fría, arriba de todo. Ver `utils/scrollRestore.ts`.
 */

const appRoot = resolve(__dirname, '../..')
const read = (file: string) => readFileSync(resolve(appRoot, file), 'utf8')

describe('room for a saved position', () => {
  it('waits while the page is shorter than the position plus the screen', () => {
    // La ficha de 4.599 px no alcanza para volver a 4.000 en una pantalla de 844.
    expect(hasRoomFor(4000, 4599, 844)).toBe(false)
    // Una lista sin avisos todavía, más baja que la pantalla: el 0 de motos.
    expect(hasRoomFor(2054, 700, 844)).toBe(false)
  })

  it('restores once the page is tall enough, with rounding slack', () => {
    expect(hasRoomFor(2407, 13585, 844)).toBe(true)
    expect(hasRoomFor(2407, 2407 + 844 - 1, 844)).toBe(true)
    expect(hasRoomFor(0, 0, 844)).toBe(true)
  })
})

describe('the router waits for the page before restoring', () => {
  const options = read('router.options.ts')

  it('replaces the default scrollBehavior with the waiting one', () => {
    expect(options).toMatch(/scrollBehavior\(/)
    expect(options).toMatch(/waitForRoom\(/)
    expect(options).toMatch(/holdScrollAnchoring\(/)
  })

  it('keeps a list and its listing as sibling pages', () => {
    // Una ruta padre que dibuja la ficha como hija hace que Nuxt dé «volver» por terminado antes
    // de que exista la lista: el scroll se repone sobre la ficha.
    const parents = glob
      .sync('pages/**/*.vue', { cwd: appRoot, posix: true })
      .filter(file => /<NuxtPage\b/.test(read(file)))
    expect(parents).toEqual([])
  })

  it('makes the generic return anchor wait for the router, not for page:finish', () => {
    // `page:finish` ya pasó cuando una lista se monta tarde, y la corrección no corría nunca.
    const anchor = read('composables/useListReturnAnchor.ts')
    expect(anchor).toMatch(/scrollSettled\(\)/)
    expect(anchor).not.toMatch(/page:finish/)
    expect(read('components/directory/ResultsLoading.vue')).toMatch(/useListReturnAnchor\(/)
  })
})

describe('the first load', () => {
  it('draws the boot veil in the app shell, and it can never stay', () => {
    expect(read('app.vue')).toMatch(/<AppBootVeil\s*\/>/)
    const veil = read('components/AppBootVeil.vue')
    expect(veil).toMatch(/app:suspense:resolve/)
    expect(veil).toMatch(/@media \(scripting: none\)/)
    expect(veil).toMatch(/cu-boot-failsafe/)
  })
})
