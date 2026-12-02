// Módulo PURO (sin Vue/Nuxt/Nitro): lo importan las rutas `server/routes/feeds/*` y sus tests.
//
// Un escritor de RSS 2.0 y de OPML 2.0, nada más. Qué feeds existen y de dónde sale cada ítem vive
// en `utils/publicFeeds.ts`; acá sólo está el formato, para que los cuatro feeds públicos (y el
// que venga) escriban el mismo XML válido sin copiarse el código. Ver `docs/app/RSS_FEEDS.md`.
//
// Los tres feeds de IFTTT (`/feeds/x.xml`, `/feeds/linkedin.xml`, `/feeds/videos.xml`) NO usan
// este módulo y no deben migrarse a ciegas: cada `guid` suyo dispara un post en una red social, así
// que un cambio de forma ahí publica de nuevo todo lo que ya salió.

/** Escapa texto para un nodo o atributo XML. */
export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Saca los caracteres que XML 1.0 no admite ni escapados: los controles C0 salvo tab, LF y CR, los
 * sustitutos sueltos (mitad de un par) y U+FFFE/U+FFFF. Un solo carácter así en un título generado
 * por IA vuelve inválido el feed entero, y la mayoría de los lectores lo descarta sin decir por qué.
 * Se recorre por código de carácter a propósito: el fuente no lleva caracteres de control crudos.
 */
export function stripInvalidXmlChars(s: string): string {
  let out = ''
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    if (c < 0x20 && c !== 0x09 && c !== 0x0a && c !== 0x0d) continue
    if (c === 0xfffe || c === 0xffff) continue
    if (c >= 0xd800 && c <= 0xdbff) {
      const next = s.charCodeAt(i + 1)
      if (next >= 0xdc00 && next <= 0xdfff) {
        out += s[i]! + s[i + 1]!
        i++
      }
      continue
    }
    if (c >= 0xdc00 && c <= 0xdfff) continue
    out += s[i]!
  }
  return out
}

/** Envuelve en CDATA partiendo cualquier `]]>` del texto (que cerraría la sección antes de tiempo). */
export function cdata(s: string): string {
  return `<![CDATA[${s.split(']]>').join(']]]]><![CDATA[>')}]]>`
}

/** Texto seguro para un nodo: sin caracteres inválidos y escapado. */
const text = (s: string) => escapeXml(stripInvalidXmlChars(s))

/** Un ítem del feed. Todas las URLs son ABSOLUTAS: un lector no resuelve rutas relativas. */
export interface RssItem {
  /** Título en texto plano. */
  title: string
  /** URL absoluta de la página del ítem. */
  link: string
  /**
   * Identificador ESTABLE del ítem. Un lector decide "esto es nuevo" por el `guid`: si cambia, el
   * ítem vuelve a aparecer como no leído en todos los suscriptores. Nunca derivarlo de un texto
   * que se pueda corregir (el título, el resumen).
   */
  guid: string
  /** `true` cuando el `guid` es además la URL permanente del ítem. */
  guidIsPermaLink?: boolean
  /** Fecha de publicación del ítem. */
  pubDate: Date
  /** Resumen en texto plano (`<description>`): lo que muestra un lector en la lista. */
  description: string
  /** Cuerpo completo en HTML (`<content:encoded>`), YA SANEADO por quien lo arma. */
  contentHtml?: string
  /** Categorías del ítem (`<category>`), en texto plano. */
  categories?: readonly string[]
}

/** El canal entero. */
export interface RssChannel {
  /** Título del feed, como lo muestra el lector en la lista de suscripciones. */
  title: string
  /** URL absoluta de la página HTML equivalente. */
  link: string
  /** URL absoluta del propio feed (`atom:link rel="self"`, que exige el validador de la W3C). */
  selfUrl: string
  /** Una o dos oraciones: qué trae y cada cuánto. */
  description: string
  /** Etiqueta de idioma (RFC 5646). */
  language: string
  /** Sugerencia a los lectores de cada cuántos minutos volver a pedirlo. */
  ttlMinutes: number
  /** URL absoluta de un ícono cuadrado para el canal (`<image>`). */
  imageUrl?: string
  /** Ítems, del más nuevo al más viejo. */
  items: readonly RssItem[]
}

/**
 * La fecha que el canal declara como última modificación: la del ítem más nuevo, o `null` si no
 * hay ítems. Es también la que va en la cabecera `Last-Modified`, así que NO es "ahora": un feed
 * que no cambió no tiene por qué parecer nuevo en cada pedido.
 */
export function latestItemDate(items: readonly RssItem[]): Date | null {
  let latest: Date | null = null
  for (const item of items) {
    const t = item.pubDate.getTime()
    if (Number.isFinite(t) && (!latest || t > latest.getTime())) latest = item.pubDate
  }
  return latest
}

/** RSS 2.0 (https://www.rssboard.org/rss-specification) con `atom:link` y `content:encoded`. */
export function renderRss(channel: RssChannel): string {
  const lastBuild = latestItemDate(channel.items)
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">',
    '<channel>',
    `<title>${text(channel.title)}</title>`,
    `<link>${text(channel.link)}</link>`,
    `<atom:link href="${text(channel.selfUrl)}" rel="self" type="application/rss+xml"/>`,
    `<description>${text(channel.description)}</description>`,
    `<language>${text(channel.language)}</language>`,
    ...(lastBuild ? [`<lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>`] : []),
    '<generator>cambio-uruguay.com</generator>',
    '<docs>https://www.rssboard.org/rss-specification</docs>',
    `<ttl>${Math.max(1, Math.round(channel.ttlMinutes))}</ttl>`,
  ]
  if (channel.imageUrl) {
    lines.push(
      '<image>',
      `<url>${text(channel.imageUrl)}</url>`,
      `<title>${text(channel.title)}</title>`,
      `<link>${text(channel.link)}</link>`,
      '</image>'
    )
  }
  for (const item of channel.items) {
    lines.push(
      '<item>',
      `<title>${text(item.title)}</title>`,
      `<link>${text(item.link)}</link>`,
      `<guid isPermaLink="${item.guidIsPermaLink ? 'true' : 'false'}">${text(item.guid)}</guid>`,
      `<pubDate>${item.pubDate.toUTCString()}</pubDate>`,
      `<description>${text(item.description)}</description>`,
      ...(item.categories ?? []).map(c => `<category>${text(c)}</category>`),
      ...(item.contentHtml
        ? [`<content:encoded>${cdata(stripInvalidXmlChars(item.contentHtml))}</content:encoded>`]
        : []),
      '</item>'
    )
  }
  lines.push('</channel>', '</rss>', '')
  return lines.join('\n')
}

/** Una suscripción dentro de un OPML. */
export interface OpmlOutline {
  title: string
  /** URL absoluta del feed. */
  xmlUrl: string
  /** URL absoluta de la página HTML equivalente. */
  htmlUrl: string
  description?: string
}

/**
 * OPML 2.0 (http://opml.org/spec2.opml): la lista de suscripciones que un lector importa de una
 * vez (Feedly, Inoreader, NetNewsWire, Thunderbird…), en lugar de pegar las URLs una por una.
 */
export function renderOpml(title: string, outlines: readonly OpmlOutline[], created: Date): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    '<head>',
    `<title>${text(title)}</title>`,
    `<dateCreated>${created.toUTCString()}</dateCreated>`,
    '<docs>http://opml.org/spec2.opml</docs>',
    '</head>',
    '<body>',
    ...outlines.map(
      o =>
        `<outline type="rss" version="RSS2" text="${text(o.title)}" title="${text(o.title)}"` +
        `${o.description ? ` description="${text(o.description)}"` : ''}` +
        ` xmlUrl="${text(o.xmlUrl)}" htmlUrl="${text(o.htmlUrl)}"/>`
    ),
    '</body>',
    '</opml>',
    '',
  ].join('\n')
}
