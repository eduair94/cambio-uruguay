import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'

it('la rebaja en rutas nacionales aclara el inicio del plazo y la reincidencia', () => {
  const page = readFileSync(
    resolve(__dirname, '../../pages/multas-de-transito-y-patente-uruguay.vue'),
    'utf8'
  )
  const block = page.split('id="rutas-nacionales"')[1]!.split('</section>')[0]!.replace(/\s+/g, ' ')
  expect(block).toContain('180 días desde la notificación')
  expect(block).toContain('tres o más infracciones')
  expect(block).toContain('año calendario')
})
