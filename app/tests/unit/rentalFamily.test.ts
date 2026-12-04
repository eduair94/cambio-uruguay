import { describe, expect, it } from 'vitest'
import { rentalCrumbsSchema, rentalFamilyCrumbs } from '~/utils/rentalFamily'

const labels = { home: 'Inicio', hub: 'Alquileres en Uruguay' }
const en = (path: string) => (path === '/' ? '/en' : `/en${path}`)

describe('rentalFamilyCrumbs', () => {
  it('opens every page of the family with the same root and disables the current page', () => {
    expect(rentalFamilyCrumbs(labels, p => p, [{ title: 'Garantía de alquiler' }])).toEqual([
      { title: 'Inicio', to: '/' },
      { title: 'Alquileres en Uruguay', to: '/alquileres-uruguay' },
      { title: 'Garantía de alquiler', disabled: true },
    ])
  })

  it('localizes the root links and keeps the links of the middle crumbs', () => {
    const items = rentalFamilyCrumbs(labels, en, [
      { title: 'Pocitos', to: '/en/alquiler/montevideo/pocitos' },
      { title: 'Apartamento' },
    ])
    expect(items.map(item => item.to)).toEqual([
      '/en',
      '/en/alquileres-uruguay',
      '/en/alquiler/montevideo/pocitos',
      undefined,
    ])
  })

  it('a crumb that arrives last never keeps its link', () => {
    const items = rentalFamilyCrumbs(labels, p => p, [{ title: 'Barrio', to: '/x' }])
    expect(items.at(-1)).toEqual({ title: 'Barrio', disabled: true })
  })
})

describe('rentalCrumbsSchema', () => {
  it('mirrors the visible crumbs, with the current URL on the last one', () => {
    const items = rentalFamilyCrumbs(labels, p => p, [{ title: 'Garantía' }])
    expect(rentalCrumbsSchema(items, 'https://cambio-uruguay.com/garantia')).toEqual({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Inicio', item: 'https://cambio-uruguay.com/' },
        {
          '@type': 'ListItem',
          position: 2,
          name: 'Alquileres en Uruguay',
          item: 'https://cambio-uruguay.com/alquileres-uruguay',
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: 'Garantía',
          item: 'https://cambio-uruguay.com/garantia',
        },
      ],
    })
  })
})
