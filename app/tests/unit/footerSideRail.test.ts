import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(resolve(__dirname, '../..', path), 'utf8')

describe('el pie y el riel lateral de Auto Ads', () => {
  it('el contenedor centrado del pie le pide al riel que no lo tape', () => {
    // support.google.com/adsense/answer/16531757: el atributo va en el elemento que contiene la
    // sección. En el <footer> a todo el ancho el riel parpadea al llegar al pie; va en el centrado.
    expect(read('components/Footer.vue')).toMatch(
      /<div class="cu-footer__inner" google-side-rail-overlap="false">/
    )
  })

  it('la invitación final deja aire antes del pie', () => {
    // Sin anuncio de cierre es lo último de la página: la tarjeta quedaba pegada al pie (1/12/2026).
    expect(read('components/ReaderFollowUp.vue')).toMatch(
      /\.reader-followup \{\s*margin-block: 32px 40px;/
    )
  })
})
