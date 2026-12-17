// app/utils/ownSitePromos.ts
// Bandas que llevan a otros sitios del dueño (Con la tuya, Antojo): a dónde va cada una, con qué
// atribución, y el texto de Antojo según la página que la muestra. La banda en sí es
// components/OwnSitePromo.vue.
//
// Módulo PURO (sin Vue/Nuxt).

import { withUtm } from './outboundUtm'

/** Con la tuya, en la portada después de las cotizaciones (components/ConLaTuyaBanner.vue). */
export const CONLATUYA_HREF = withUtm('https://conlatuya.checkleaked.cc/', {
  medium: 'banner',
  campaign: 'conlatuya',
  content: 'home-after-rates',
})

/**
 * Dónde aparece Antojo (directorio de precios de platos, antojo.cambio-uruguay.com). Una página
 * nueva entra acá con su texto: la banda habla de lo que el lector estaba haciendo.
 */
export const ANTOJO_PLACEMENTS = {
  /** /precios-de-supermercado-uruguay, después del buscador de productos. */
  supermercado: {
    path: '/',
    title: '¿Hoy no cocinás? Mirá cuánto sale cada plato',
    description:
      'Antojo junta las cartas de delivery de Uruguay: buscás milanesa, pizza o sushi y ves dónde está más barato cerca tuyo.',
    cta: 'Comparar platos',
  },
  /** /descuentos-con-tarjeta-uruguay/rubro/restaurantes, después de la tabla del rubro. */
  restaurantes: {
    path: '/restaurantes',
    title: 'Antes de elegir dónde comer, mirá el precio del plato',
    description:
      'Antojo junta las cartas de los restaurantes de Uruguay: buscás un plato y ves cuánto lo cobra cada local, cerca tuyo.',
    cta: 'Buscar un plato',
  },
  /** Cafeterías y heladerías: el mismo texto, al buscador de platos. */
  gastronomia: {
    path: '/',
    title: 'Antes de elegir dónde comer, mirá el precio del plato',
    description:
      'Antojo junta las cartas de los locales de Uruguay: buscás un plato y ves cuánto lo cobra cada uno, cerca tuyo.',
    cta: 'Buscar un plato',
  },
} as const

export type AntojoPlacement = keyof typeof ANTOJO_PLACEMENTS

/** Rubros de /descuentos-con-tarjeta-uruguay/rubro/* que llevan la banda de Antojo. */
export const ANTOJO_RUBROS: Readonly<Record<string, AntojoPlacement>> = {
  restaurantes: 'restaurantes',
  cafeterias: 'gastronomia',
  heladerias: 'gastronomia',
}

/** La URL de Antojo para una ubicación, con `utm_content` = la página que la muestra. */
export function antojoHref(placement: AntojoPlacement, content: string): string {
  return withUtm(`https://antojo.cambio-uruguay.com${ANTOJO_PLACEMENTS[placement].path}`, {
    medium: 'banner',
    campaign: 'antojo',
    content,
  })
}
