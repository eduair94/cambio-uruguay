import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import postcss from 'postcss'
import { describe, expect, it } from 'vitest'

// The listing card of the classified directories lives in ONE sheet, assets/css/listing-cards.css.
// Until 2026-12-05 autos, motos, computadoras and cortadoras each carried an identical copy of it in
// their scoped style, and copies drift: motos' body had lost its `flex-grow`, so its source line did
// not reach the foot of the card like the other three. Equipar and movilidad (scooters, e-bikes) drew
// a fifth and a sixth look of the same card, two of them on the same page; they are its product
// shape now (`--product`). docs/app/ESTILOS.md, «Tarjeta de aviso».

const appRoot = resolve(__dirname, '../..')
const read = (path: string) => readFileSync(resolve(appRoot, path), 'utf8')
const SHEET = 'assets/css/listing-cards.css'
const CARDS = [
  'components/cars/ListingCard.vue',
  'components/motos/ListingCard.vue',
  'components/computadoras/ListingCard.vue',
  'components/cortacesped/ListingCard.vue',
  'components/solar/EquipmentCard.vue',
  'components/repuestos/ListingCard.vue',
  'components/equipar/ListingCard.vue',
  'components/movilidad/MovilidadOfferCard.vue',
]

describe('listing-cards.css', () => {
  const root = postcss.parse(read(SHEET))

  it('is unlayered, with one breakpoint and only .cu-listing-card selectors', () => {
    const atRules: string[] = []
    root.walkAtRules(at => {
      atRules.push(`@${at.name} ${at.params}`)
    })
    // Unlayered like the scoped rules it replaced, so it keeps their place in the cascade.
    expect([...new Set(atRules)]).toEqual(['@media (min-width: 600px)'])

    const strays: string[] = []
    root.walkRules(rule => {
      for (const selector of rule.selectors)
        if (
          !/^\.cu-listing-card(?:--[a-z]+|__[a-z]+(?:--[a-z]+)?)?(?: a)?(?::hover)?$/.test(selector)
        )
          strays.push(selector)
    })
    expect(strays).toEqual([])
  })

  it('loads after the primitives', () => {
    const config = read('nuxt.config.ts')
    const at = (path: string) => config.indexOf(`'~/assets/${path}'`)
    expect(at('css/listing-cards.css')).toBeGreaterThan(at('css/primitives.css'))
  })

  it('is the only stylesheet that styles a .cu-listing-card class', async () => {
    // A card adds what sets it apart under its OWN class (car-card__title, pc-card__price…); a scoped
    // `.cu-listing-card…` rule would fork the shared one again, one card at a time.
    const { glob } = await import('glob')
    const files = await glob('{assets,components,pages,layouts}/**/*.{css,scss,vue}', {
      cwd: appRoot,
      ignore: [SHEET],
    })
    const forks = files.filter(file => /\.cu-listing-card\b/.test(read(file)))
    expect(forks).toEqual([])
  })

  it.each(CARDS)('%s draws its frame with the shared card', card => {
    const source = read(card)
    expect(source).toMatch(/<article\s[^>]*class="[^"]*\bcu-listing-card\b/)
    // The frame (border, radius, surface, grid) is not copied back into the card's own style.
    const style = source.slice(source.indexOf('<style'))
    expect(style).not.toMatch(/grid-template-columns:\s*116px/)
  })
})
