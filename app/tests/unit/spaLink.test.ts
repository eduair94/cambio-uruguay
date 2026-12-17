import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { spaTarget, type SpaClick } from '../../utils/spaLink'

const here = 'https://cambio-uruguay.com/guias?tema=deudas'
const click = (over: Partial<SpaClick>): SpaClick => ({
  href: '/dolar-hoy',
  button: 0,
  modified: false,
  defaultPrevented: false,
  ...over,
})

describe('spaTarget: a plain link to a page of the site navigates in the app', () => {
  it('takes relative, absolute same-origin and locale paths, with query and hash', () => {
    expect(spaTarget(click({}), here)).toBe('/dolar-hoy')
    expect(spaTarget(click({ href: 'https://cambio-uruguay.com/historico?m=usd#t' }), here)).toBe(
      '/historico?m=usd#t'
    )
    expect(spaTarget(click({ href: '/en/dolar-hoy' }), here)).toBe('/en/dolar-hoy')
    expect(spaTarget(click({ href: '/guias?tema=salud' }), here)).toBe('/guias?tema=salud')
  })

  it('leaves the browser alone for new tabs, modifiers, other buttons and handled clicks', () => {
    expect(spaTarget(click({ target: '_blank' }), here)).toBeNull()
    expect(spaTarget(click({ modified: true }), here)).toBeNull()
    expect(spaTarget(click({ button: 1 }), here)).toBeNull()
    expect(spaTarget(click({ defaultPrevented: true }), here)).toBeNull()
    expect(spaTarget(click({ download: true }), here)).toBeNull()
    expect(spaTarget(click({ rel: 'nofollow external' }), here)).toBeNull()
    expect(spaTarget(click({ optOut: true }), here)).toBeNull()
  })

  it('never takes other origins, server routes, files or a jump inside the same page', () => {
    expect(spaTarget(click({ href: 'https://mcp.cambio-uruguay.com/mcp' }), here)).toBeNull()
    expect(spaTarget(click({ href: 'mailto:admin@cambio-uruguay.com' }), here)).toBeNull()
    expect(spaTarget(click({ href: '/api/rentals/videos' }), here)).toBeNull()
    expect(spaTarget(click({ href: '/feeds/blog.xml' }), here)).toBeNull()
    expect(spaTarget(click({ href: '/sitemap.xml' }), here)).toBeNull()
    expect(spaTarget(click({ href: '/descargas/skill.zip' }), here)).toBeNull()
    expect(spaTarget(click({ href: '#faq' }), here)).toBeNull()
    expect(spaTarget(click({ href: '/guias?tema=deudas#faq' }), here)).toBeNull()
    expect(spaTarget(click({ href: '' }), here)).toBeNull()
  })

  it('is wired in the bubble phase and asks the router before taking the click', () => {
    const plugin = readFileSync(resolve(__dirname, '../../plugins/spa-links.client.ts'), 'utf8')
    expect(plugin).toMatch(/document\.addEventListener\('click', event =>/)
    expect(plugin).not.toMatch(/capture: true/)
    expect(plugin).toMatch(/router\.resolve\(to\)[\s\S]*matched\.length[\s\S]*preventDefault/)
  })
})
