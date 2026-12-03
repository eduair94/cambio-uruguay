import { describe, expect, it } from 'vitest'

import { CARD_PROGRAMS } from '../../utils/cardRewards'
import { growthEntryMessages } from '../../utils/growthEntryMessages'

/**
 * Que el «23» de la descripción de `/tarjetas-de-credito-uruguay` sea el número de tarjetas que la
 * página de verdad compara.
 *
 * POR QUÉ HACE FALTA. La descripción se acortó el 2026-11-30 para que sus tres cifras entraran
 * enteras en el SERP (170/181/178 → 148/152/151), y la primera de las cuatro es un conteo: «23
 * tarjetas». Las otras tres son importes de cartilla —Santander UI 895–1.560, PassCard $ 133,75 +
 * IVA al mes, OCA 1 Metro cada $ 120— y envejecen cuando el emisor cambia su tarifario, que es un
 * hecho del mundo que ningún test puede ver. El conteo no: vive en este repo, en
 * `CARD_PROGRAMS`, y el día que alguien agregue o saque una tarjeta del catálogo la descripción
 * pasa a publicar un número falso **en el único renglón que el SERP imprime**, sin que nada se
 * ponga rojo. Es el modo de fallar de siempre —una cifra correcta el día que se escribió— y acá
 * tiene un ancla local, así que se ata.
 *
 * El `lead` de la pantalla ya lo tenía resuelto por otra vía: lo interpola con `{count}` desde
 * `ranked.length`. La descripción no puede hacer eso (es la meta, y un parámetro la dejaría fuera
 * del presupuesto de `seoMessageSnippetBudget.test.ts`, que saltea los valores con `{`), así que
 * el número va escrito y este test es lo que lo sostiene.
 *
 * Se miran los TRES idiomas: el español, el inglés y el portugués publican el mismo conteo.
 */
describe('la descripción de tarjetas de crédito publica el conteo real del catálogo', () => {
  const CODES = ['es', 'en', 'pt'] as const

  it.each(CODES)('%s nombra las %i tarjetas de CARD_PROGRAMS', code => {
    const description = growthEntryMessages[code].cards.description
    expect(description).toContain(`${CARD_PROGRAMS.length} `)
  })

  // Si el conteo cambiara, el `toContain` de arriba podría seguir pasando por casualidad (un «23»
  // dentro de otro número, por ejemplo), así que se exige además que NO quede ningún otro conteo
  // de tarjetas escrito: el patrón es el conteo seguido de la palabra, en los tres idiomas.
  it.each(CODES)('%s no publica otro conteo de tarjetas', code => {
    const description = growthEntryMessages[code].cards.description
    const counts = [
      ...description.matchAll(/(\d+)\s+(?:tarjetas|cart[õo]es|credit cards|Uruguayan)/g),
    ]
    expect(counts.map(match => Number(match[1]))).toEqual([CARD_PROGRAMS.length])
  })
})
