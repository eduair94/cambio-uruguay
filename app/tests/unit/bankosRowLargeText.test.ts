// La fila de la lista de /descuentos-con-tarjeta-uruguay con la letra del teléfono al 130 % o más:
// el porcentaje se llevaba 120 px de 230 y el nombre salía partido letra a letra (21/12/2026).
// Desde entonces el nombre no comparte renglón con el porcentaje, que abre el recuadro del
// beneficio; y ese recuadro, angosto para su propia letra, lo pone arriba del texto.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const page = readFileSync(
  fileURLToPath(new URL('../../pages/descuentos-con-tarjeta-uruguay/index.vue', import.meta.url)),
  'utf8'
)

describe('fila de comercio con letra grande', () => {
  it('el porcentaje no está en la cabecera, al lado del nombre', () => {
    const head = page.slice(
      page.indexOf('<div class="comercio-head">'),
      page.indexOf('<div class="comercio-benefit">')
    )
    expect(head).toContain('comercio-name')
    expect(head).not.toContain('comercio-pct')
  })

  it('la fila es un contenedor', () => {
    const row = page.match(/\n\.comercio-row \{[^}]*\}/)?.[0] ?? ''
    expect(row).toContain('container-type: inline-size')
  })

  it('angosta para su letra (en em, no en px), el porcentaje va arriba del texto', () => {
    const query = page.match(/@container \(max-width: ([\d.]+)em\) \{[\s\S]*?\n\}/)
    expect(query, 'falta la container query en em').not.toBeNull()
    expect(query![0]).toMatch(/\.comercio-benefit \{[^}]*grid-template-columns: minmax\(0, 1fr\)/)
  })
})
