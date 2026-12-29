import { describe, expect, it } from 'vitest'
import { languageRule, questionLanguage } from '~/utils/assistantLanguage'

describe('questionLanguage', () => {
  it.each([
    ['Hola, estoy buscando un auto eléctrico hasta 17 mil dólares', 'Spanish'],
    ['autos a menos de 500 dolares, cual me recomendás? quiero el mas barato', 'Spanish'],
    ['I need a cheap used laptop for college, around 300 dollars', 'English'],
    ['Which exchange house gives the best rate to sell 500 euros today?', 'English'],
    ['Quero alugar um apartamento de 2 quartos em Pocitos até 45000 pesos', 'Portuguese'],
    ['Je cherche une voiture électrique à moins de 17000 dollars', 'French'],
    ['Ich suche eine Wohnung mit zwei Zimmern in Pocitos', 'German'],
    ['Cerco una casa in affitto per la mia famiglia, fino a 1000 dollari', 'Italian'],
    // Words that Spanish shares with the others ("me", "a", "do", "una", "di").
    ['¿Me conviene cambiar a dólares?', 'Spanish'],
    ['me conviene cambiar a dolares', 'Spanish'],
    ['me podés mostrar autos a nafta', 'Spanish'],
    ['¿Me ayudás a elegir auto?', 'Spanish'],
    ['Dame alquileres a menos de 25000 que me acepten mascotas', 'Spanish'],
    ['casa a la venta a 5 cuadras de playa', 'Spanish'],
    ['di una casa a buen precio', 'Spanish'],
    ['Gracias, mostrame otros en Pocitos', 'Spanish'],
    ['autos a gas a menos de 5000', 'Spanish'],
    ['show me cheap houses in Pocitos', 'English'],
    ['where can I change dollars', 'English'],
    ['onde posso trocar reais em Rivera', 'Portuguese'],
  ])('%s → %s', (question, language) => {
    expect(questionLanguage(question)).toBe(language)
  })

  it.each(['', '🍕🍕 ???', 'JMEV EV3', 'ok', 'https://example.com/the/best/is/what'])(
    'does not guess: «%s»',
    question => {
      expect(questionLanguage(question)).toBeNull()
    }
  )
})

describe('languageRule', () => {
  it('names the language it could tell', () => {
    expect(languageRule('What is the best rate for my euros?')).toContain(
      'Write the whole answer in English'
    )
    expect(languageRule('¿Cuál es el mejor precio y dónde está?')).toContain('español rioplatense')
  })
  it('follows the conversation when the question says little', () => {
    const before = ['¿Cuál es el mejor precio y dónde está?', 'Now in English, please: what is it?']
    expect(languageRule('Pocitos?', before)).toContain('in English')
  })
  it('keeps the general rule otherwise', () => {
    expect(languageRule('JMEV EV3')).toContain('the language of the last question')
  })
})
