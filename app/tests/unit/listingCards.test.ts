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
  'components/contenedores/ListingCard.vue',
  'components/tecnologia/ListingCard.vue',
  'components/depositos/ListingCard.vue',
  'components/solar/EquipmentCard.vue',
  'components/repuestos/ListingCard.vue',
  'components/equipar/ListingCard.vue',
  'components/movilidad/MovilidadOfferCard.vue',
]

describe('listing-cards.css', () => {
  const root = postcss.parse(read(SHEET))

  it('is unlayered, with the phone and card breakpoints and only listing selectors', () => {
    const atRules: string[] = []
    root.walkAtRules(at => {
      atRules.push(`@${at.name} ${at.params}`)
    })
    // Unlayered like the scoped rules it replaced, so it keeps their place in the cascade.
    expect([...new Set(atRules)]).toEqual([
      '@media (min-width: 360px) and (max-width: 599px)',
      '@media (min-width: 600px)',
    ])

    // `.closed-page`: the same cards on the pages of what is no longer on offer.
    const strays: string[] = []
    root.walkRules(rule => {
      for (const selector of rule.selectors)
        if (
          !/^(?:\.closed-page (?=\.cu-listing-grid))?(?:\.cu-listing-grid(?:--[a-z]+)?|(?:\.cu-listing-grid )?\.cu-listing-card(?:--[a-z]+|__[a-z]+(?:--[a-z]+)?)?(?: a| > \.v-btn)?(?::hover|:only-child|(?::not\(:last-child\))?::after|:has\(\.cu-listing-card__nophoto\))?)$/.test(
            selector
          )
        )
          strays.push(selector)
    })
    expect(strays).toEqual([])
  })

  it('lets the photo lead on a phone, in every directory list and only there', async () => {
    const phone = root.nodes.find(
      node => node.type === 'atrule' && node.params.includes('max-width: 599px')
    ) as postcss.AtRule
    const photo = phone.nodes!.find(
      node => node.type === 'rule' && node.selector.endsWith('__photo')
    ) as postcss.Rule
    expect(photo.selector).toBe('.cu-listing-grid .cu-listing-card__photo')
    expect(photo.toString()).toContain('aspect-ratio: 4 / 3')
    // The box is what separates one advert from the next (owner, 2026-12-27): between 22/12 and that
    // day the phone had none, and its text floated between two photos.
    const card = phone.nodes!.find(
      node => node.type === 'rule' && node.selector === '.cu-listing-grid .cu-listing-card'
    ) as postcss.Rule
    expect(card.toString()).not.toMatch(/border(?:-width)?:\s*0|border:\s*none|background|overflow/)

    // The lists that scroll through a directory (they carry the feed) all sit on the one grid.
    const { glob } = await import('glob')
    const files = await glob('{components,pages}/**/*.vue', { cwd: appRoot })
    const lists = files.filter(file => {
      const source = read(file)
      return (
        /ref="resultsList"/.test(source) &&
        /<(?:Cars|Motos|Computadoras|Cortacesped|Equipar|Repuestos|Solar|Tecnologia|PropertySales)?(?:ListingCard|EquipmentCard|OpportunityCard|RiskCard)\b/.test(
          source
        )
      )
    })
    expect(lists.length).toBeGreaterThanOrEqual(12)
    const offGrid = lists.filter(
      file => !/ref="resultsList"\s+class="[^"]*\bcu-listing-grid\b/.test(read(file))
    )
    expect(offGrid).toEqual([])
  })

  it('groups short facts, and the place with its button, only on a phone', () => {
    const wrappers = root.nodes.find(
      node => node.type === 'rule' && node.selector.includes('__specs')
    ) as postcss.Rule
    // On a row or a desktop card the wrappers draw nothing: their children flow as before.
    expect(wrappers.selectors).toEqual([
      '.cu-listing-card__specs',
      '.cu-listing-card__foot',
      '.cu-listing-card__where',
    ])
    expect(wrappers.toString()).toContain('display: contents')
    for (const card of CARDS.filter(file => !file.includes('MovilidadOfferCard')))
      expect(read(card), card).toMatch(
        /class="cu-listing-card__foot">\s*<div class="cu-listing-card__where">/
      )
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
