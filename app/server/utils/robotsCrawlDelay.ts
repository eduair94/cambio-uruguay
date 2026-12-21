/**
 * `Crawl-delay` por rastreador en robots.txt. @nuxtjs/robots no tiene la directiva, así que se
 * agrega al texto ya generado (server/plugins/robots-crawl-delay.ts).
 *
 * ClaudeBot, 2026-12-21: hasta las 15:30 UTC pedía menos de 1 página por segundo; desde ahí,
 * ~6 por segundo sostenidos y ráfagas de 25, casi todas en páginas traducidas sin caché. Los cuatro
 * workers pasaron de ~65 % a 120–145 % de CPU y la portada tardó hasta 5,5 s. Cerrarle una familia
 * de URLs (#1033, #1036) sólo lo mudaba a la siguiente. Anthropic documenta que respeta la directiva.
 * Con 1 segundo le quedan ~86.000 páginas por día y ninguna cerrada.
 */
export const CRAWL_DELAY_SECONDS: Readonly<Record<string, number>> = { ClaudeBot: 1 }

/**
 * Pone la línea debajo del `User-agent` de cada rastreador, dentro de su propio grupo: un segundo
 * grupo con el mismo nombre podría hacerle ignorar los `Disallow` del primero. Un rastreador que
 * comparte grupo se saltea, porque la demora alcanzaría a los demás.
 */
export function withCrawlDelay(
  robotsTxt: string,
  delays: Readonly<Record<string, number>> = CRAWL_DELAY_SECONDS
): string {
  const lines = robotsTxt.split('\n')
  const isAgent = (line: string | undefined) => /^user-agent:/i.test(line ?? '')
  return lines
    .flatMap((line, i) => {
      if (!isAgent(line) || isAgent(lines[i - 1]) || isAgent(lines[i + 1])) return [line]
      const seconds = delays[line.slice(line.indexOf(':') + 1).trim()]
      return seconds ? [line, `Crawl-delay: ${seconds}`] : [line]
    })
    .join('\n')
}
