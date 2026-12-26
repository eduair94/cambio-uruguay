/**
 * Un destino interno escrito como enlace: `to="/x"`, `:to="localePath('/x')"`, `href="/x"`,
 * `to: '/x'`, `"to": "/x"` y el `[texto](/x)` de los textos de `contenido/`. Lo comparten los dos
 * tests que miden qué páginas no tienen ninguna puerta de entrada (`enlacesDeContexto*.test.ts`).
 *
 * Exige el nombre del atributo a propósito. Un barrido por cadenas que empiezan con `/` cuenta
 * también las rutas que `utils/ads.ts` lista para configurar los avisos o las que `bareRoutes.ts`
 * enumera para servirlas sin layout, que no son enlaces: con ese criterio `/offline` figuraba
 * enlazada por el módulo de publicidad.
 */
const ENLACE =
  /(?::?to|href)["']?\s*[=:]\s*["']?(?:localePath\()?['"](\/[a-z0-9][a-z0-9\-/]*)['"]|\]\((\/[a-z0-9][a-z0-9\-/]*)[)#?]/g

export const enlacesInternos = (texto: string): string[] =>
  [...texto.matchAll(ENLACE)].map(([, atributo, marca]) => (atributo ?? marca)!)
