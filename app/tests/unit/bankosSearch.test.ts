import { describe, expect, it } from 'vitest'
import { foldSearchText, matchesSearch, searchHaystack, searchTokens } from '~/utils/bankosSearch'

const find = (fields: string[], query: string) =>
  matchesSearch(searchHaystack(fields), searchTokens(query))

describe('bankosSearch', () => {
  it('pliega tildes, mayúsculas, apóstrofos y signos', () => {
    expect(foldSearchText('McDonald’s  Piriápolis!')).toBe('mcdonalds piriapolis')
    expect(foldSearchText('Guapa!')).toBe('guapa')
  })

  it('encuentra una marca escrita sin apóstrofo, separada o pegada', () => {
    const mc = ["McDonald's", 'Restaurantes']
    expect(find(mc, 'mcdonalds')).toBe(true)
    expect(find(mc, 'mc donalds')).toBe(true)
    expect(find(mc, "McDonald's")).toBe(true)
    expect(find(['Tienda Inglesa', 'Supermercados'], 'tiendainglesa')).toBe(true)
    expect(find(['TiendaInglesa'], 'tienda inglesa')).toBe(true)
  })

  it('cada palabra puede estar en otro campo', () => {
    const farmacia = ['Farmacia Pocitos', 'Farmacias']
    expect(find(farmacia, 'farmacia pocitos')).toBe(true)
    expect(find(['Farmashop', 'Farmacias', 'Montevideo'], 'farmacias montevideo')).toBe(true)
    expect(find(['Farmashop', 'Farmacias'], 'farmacia salto')).toBe(false)
  })

  it('encuentra por el emisor', () => {
    expect(find(['Grido', 'Heladerías', 'BROU'], 'brou')).toBe(true)
  })

  it('una palabra corta sólo cuenta al comienzo de una palabra', () => {
    expect(find(['La Despensa', 'el mejor local de la zona'], 'oca')).toBe(false)
    expect(find(['Wikimusculos', 'OCA'], 'oca')).toBe(true)
    expect(find(['Ocaso Bar'], 'oca')).toBe(true)
  })

  it('las palabras largas siguen encontrando dentro de otra', () => {
    expect(find(['Hamburguesería Rudy'], 'hamburgues')).toBe(true)
    expect(find(['Pizzería Flama'], 'pizza')).toBe(false)
    expect(find(['Pizzería Flama'], 'pizzeria')).toBe(true)
  })

  it('una búsqueda vacía o de signos no filtra; basura no encuentra', () => {
    expect(searchTokens('   ')).toEqual([])
    expect(searchTokens('.*')).toEqual([])
    expect(find(['Grido'], '')).toBe(true)
    expect(find(['Grido'], 'zzzzqq')).toBe(false)
  })
})
