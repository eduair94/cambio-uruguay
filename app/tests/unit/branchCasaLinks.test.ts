// La página de una sucursal no enlaza páginas que no existen.
//
// `/casa/<origen>`, `/historico/<origen>` y `/sucursales/<origen>` sólo existen para las casas cuya
// pizarra lee el sitio (`directory.casas`). El registro del BCU trae sucursales de otras (Aspen,
// Cambio Velso, Cambio Vexel…), y sus páginas enlazaban las tres: tres 404 por sucursal, en todos los
// idiomas (GA4, título «Página no encontrada», 14 días al 2026-12-25).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parse } from 'vue/compiler-sfc'
import { describe, expect, it } from 'vitest'

interface Node {
  type: number
  tag?: string
  props?: Array<{
    type: number
    name: string
    arg?: { content?: string }
    exp?: { content?: string; loc?: { source: string } }
  }>
  children?: Node[]
}

const source = readFileSync(join(__dirname, '..', '..', 'pages', 'sucursal', '[slug].vue'), 'utf8')
const root = parse(source).descriptor.template!.ast as unknown as Node

/** Cada enlace armado con el origen de la casa, y si él o un ancestro exige `v-if="casa"`. */
function casaLinks(node: Node, guarded = false): Array<{ to: string; guarded: boolean }> {
  const directive = (name: string, arg?: string) =>
    node.props?.find(p => p.type === 7 && p.name === name && (!arg || p.arg?.content === arg))?.exp
      ?.loc?.source ?? ''
  const isGuarded = guarded || directive('if') === 'casa'
  const to = directive('bind', 'to')
  const own = to.includes('${branch.origin}') ? [{ to, guarded: isGuarded }] : []
  return [...own, ...(node.children ?? []).flatMap(child => casaLinks(child, isGuarded))]
}

describe('enlaces de la sucursal a su casa', () => {
  const links = casaLinks(root)

  it('la ficha, el histórico y la lista de sucursales siguen enlazados', () => {
    for (const path of ['/casa/', '/historico/', '/sucursales/']) {
      expect(links.some(link => link.to.includes(path))).toBe(true)
    }
  })

  it('ninguno sale para una casa sin ficha en el sitio', () => {
    expect(links.filter(link => !link.guarded)).toEqual([])
  })
})
