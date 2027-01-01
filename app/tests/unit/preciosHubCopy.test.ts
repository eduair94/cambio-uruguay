import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// Tres frases que la página publicó y que la fuente oficial o su propio dato desmienten
// (verificado el 2026-11-20):
// - "el histórico, una cosa que el Estado no guarda": el SIPC guarda precios desde 2007 y los
//   publica como datos abiertos (precios.uy/datos-del-sipc, catalogodatos.gub.uy).
// - "el sistema oficial no obliga a actualizar todos los días": su FAQ dice que los
//   establecimientos "deben informar diariamente" y que el envío "es obligatorio".
// - "los precios que las 373 bocas declaran": 373 son los locales con canasta comparable; un
//   artículo solo lo declaraban 763.
const PAGE = readFileSync(
  join(__dirname, '..', '..', 'pages', 'precios-de-supermercado-uruguay.vue'),
  'utf8'
)

// A 390 px «La canasta» subía de fila y se corría 216 px cuando llegaba Open Sans.
it('en el celular caben dos acciones por fila, sin depender del ancho de la letra', () => {
  const hero = PAGE.match(/<header\b[\s\S]*?<\/header>/)?.[0] ?? ''
  expect(hero).toContain('cu-actions')
  expect(hero.match(/<VBtn\b/g)).toHaveLength(4)
  const phone = PAGE.split('@media (max-width: 599px)')[1] ?? ''
  const actions = phone.match(/\.hero \.cu-actions > \.v-btn\s*\{([^}]+)\}/)?.[1] ?? ''
  expect(actions).toContain('flex-basis: calc(50% - 4px)')
  expect(actions).toContain('min-width: 0')
})

describe('/precios-de-supermercado-uruguay: el texto', () => {
  it('no vuelve a publicar lo que la fuente oficial desmiente', () => {
    expect(PAGE).not.toMatch(/no guarda/i)
    expect(PAGE).not.toMatch(/no obliga a actualizar/i)
    expect(PAGE).not.toMatch(/bocas<\/strong>\s*declaran|bocas declaran/i)
  })

  it('la respuesta va antes que el buscador', () => {
    const resumen = PAGE.indexOf('id="resumen"')
    const buscador = PAGE.indexOf('id="buscador"')
    expect(resumen).toBeGreaterThan(-1)
    expect(buscador).toBeGreaterThan(resumen)
  })

  it('las anclas del resumen existen', () => {
    for (const id of ['cadenas', 'departamentos', 'canasta-articulos']) {
      expect(PAGE).toContain(`id="${id}"`)
      expect(PAGE).toContain(`href="#${id}"`)
    }
  })

  it('una sola H1 y el asistente sigue', () => {
    expect(PAGE.match(/<h1\b/g)).toHaveLength(1)
    expect(PAGE).toContain('<AssistantCta topic="super"')
  })
})
