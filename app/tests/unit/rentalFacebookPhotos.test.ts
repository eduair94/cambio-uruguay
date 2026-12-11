import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Un aviso de Facebook Marketplace llega a alquileres con la foto de su tarjeta: UNA, recortada a
// 261 px. Las copiadas de su ficha (960 px, todas: docs/app/FB_FOTOS.md) las tienen que mostrar la
// ficha de la propiedad y la vista rápida, igual que las fichas de autos, motos y computadoras; y
// pedirlas es lo que pone el aviso primero en la cola del job. La regla vive en
// `withFacebookPhotos` (tests en facebookItem.test.ts); acá, que las dos vistas la usen.

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8')

describe('alquileres: fotos copiadas de Facebook', () => {
  for (const [name, path] of [
    ['la ficha (galería)', '../../components/rentals/PropertyGallery.vue'],
    ['la vista rápida', '../../components/rentals/QuickView.vue'],
  ] as const) {
    it(`${name} pide las fichas y reemplaza el recorte`, () => {
      const source = read(path)
      expect(source).toMatch(/useFacebookItems\(/)
      expect(source).toMatch(/withFacebookPhotos\(/)
    })
  }
})
