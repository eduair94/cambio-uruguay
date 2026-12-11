// Qué grabados tiene que dibujar `currency-social-images` (raíz: `classes/socialcards/backgrounds.ts`).
// Lo sirve `GET /api/social/backgrounds`; el job dibuja lo que falta o lo que cambió.
//
// Un grabado por post de contenido (cada guía de X, cada post de LinkedIn), uno por tema de video y
// `DATA_VARIANTS` por tipo de dato. Los de contenido mandan el TEXTO del post: Claude lo lee y decide
// qué dibujar. Los de dato mandan la escena escrita acá, porque "el dólar del día" no cambia de tema
// y seis escenas distintas rinden más que seis lecturas del mismo tuit.
//
// Las escenas se escriben en inglés (el idioma en que mejor responde el modelo de imágenes) y
// describen sólo lo dibujado: el estilo, la composición y lo prohibido (texto, cifras, billetes con
// denominación, banderas) los agrega el job, iguales para todos.
//
// PURO: lo usan la ruta y los tests.

import { LINKEDIN_POSTS, LINKEDIN_SEASONAL } from './linkedinPosts'
import { DATA_KINDS, DATA_VARIANTS, dataBackground, type DataKind } from './socialCards'
import { VIDEO_TWEET_TOPIC } from './videoPosts'
import { X_GUIDES } from './xPosts'
import { FOUNDER_BACKGROUND, FOUNDER_SCENE } from './founderPosts'

export interface BackgroundRequest {
  key: string
  /** El post, para que Claude elija la escena. */
  text?: string
  /** La escena ya escrita (posts de datos). */
  scene?: string
}

export const DATA_SCENES: Readonly<Record<DataKind, readonly string[]>> = Object.freeze({
  dolar: [
    'The wooden counter of an old exchange house in Ciudad Vieja, Montevideo, with a brass bell, a ledger and a small scale, the arched window behind it opening onto the street.',
    'A row of exchange-house storefronts along the main avenue of downtown Montevideo in the morning, awnings rolled out, the Palacio Salvo tower rising at the end of the street.',
    'The glass partition of an exchange-house window, a small coin tray beneath it and a brass desk lamp, the street reflected in the glass.',
    'Two hands exchanging a folded envelope across a counter, with a stack of plain coins and a pocket calculator beside them, seen from the side.',
    'The Rambla of Montevideo at dawn with a lone person walking toward the city, a briefcase in hand, the river calm and the buildings catching the first light.',
    'A balance scale on a desk weighing two small stacks of plain coins, a fountain pen and a pair of reading glasses beside it, a window with Montevideo rooftops behind.',
  ],
  cierre: [
    'The Montevideo skyline at dusk from the port, the Palacio Salvo silhouetted, a few lit windows and a ship moored at the quay.',
    'An exchange-house counter at closing time, the shutter half lowered, a desk lamp lit over a closed ledger and a cup of coffee.',
    'A street clock on a cast-iron post in Ciudad Vieja at late afternoon, long shadows across the cobblestones.',
    'A trader’s desk at the end of the day: a telephone, papers stacked and squared, reading glasses folded on top, a window with the evening light.',
    'The Plaza Independencia in the evening with the stone gate of the Puerta de la Ciudadela, streetlamps just turned on.',
    'A rolled-down metal shutter of a small shop in Montevideo, a padlock and a bicycle leaning against the wall at sunset.',
  ],
  semana: [
    'A desk by a window on a Sunday morning with a closed ledger, a mate gourd and a thermos, a potted plant on the sill and the light coming in low.',
    'The Rambla of Montevideo on a quiet Sunday morning, a couple of cyclists, fishermen at the rocks and the long curve of the coast.',
    'A Sunday street market (feria) in a Montevideo neighborhood, stalls with fruit and crates, awnings and a church tower behind.',
    'An open ledger with a ribbon bookmark, a magnifying glass and a pocket watch resting on its pages, on a wooden table.',
    'A plane tree and an empty bench on a quiet Montevideo corner on a Sunday morning, shutters closed and a dog asleep on the sidewalk.',
    'A spiral staircase climbing a tall old building in Ciudad Vieja, seen from below, light pouring from a skylight.',
  ],
  real: [
    'The border crossing between Rivera and Santana do Livramento: the Plaza Internacional with its trees and benches and shops on both sides.',
    'A long-distance bus parked at a terminal ready to leave for Brazil, a suitcase on the curb and a traveler with a backpack.',
    'A beach in the south of Brazil with palm trees and a wooden fishing boat pulled up on the sand, seen from a dune path.',
    'A passport, a folded road map and sunglasses on a café table at a border town, a cup of coffee beside them.',
    'A two-lane road running north through the Uruguayan countryside, eucalyptus trees on both sides and a car heading toward the horizon.',
    'A small duty-free shopping street at the border with awnings and shopping bags, seen from the end of the sidewalk.',
  ],
})

/** Todo lo que tiene que tener grabado, en el orden en que conviene dibujarlo (lo diario primero). */
export function socialBackgroundRequests(): BackgroundRequest[] {
  const out: BackgroundRequest[] = []
  for (const kind of DATA_KINDS) {
    for (let n = 0; n < DATA_VARIANTS; n++) {
      out.push({ key: dataBackground(kind, n), scene: DATA_SCENES[kind][n]! })
    }
  }
  // The «socio fundador» announcement goes out first: its launch tweet is the soonest post.
  out.push({ key: FOUNDER_BACKGROUND, scene: FOUNDER_SCENE })
  for (const g of X_GUIDES) out.push({ key: `x-guia:${g.id}`, text: g.text })
  for (const p of [...LINKEDIN_POSTS, ...Object.values(LINKEDIN_SEASONAL)]) {
    out.push({ key: `li:${p.id}`, text: p.text })
  }
  for (const [slug, topic] of [...Object.entries(VIDEO_TWEET_TOPIC), ['economia', 'economía']]) {
    out.push({
      key: `video:${slug}`,
      text: `Un canal uruguayo de YouTube publicó un video sobre ${topic}, y lo compartimos con enlace a la página de videos de ese tema.`,
    })
  }
  return out
}
