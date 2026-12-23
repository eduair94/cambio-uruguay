const EL_PAIS_HOSTS = new Set(['elpais.com.uy', 'www.elpais.com.uy'])
const NON_ARTICLE_PATH = /^\/(?:search|juegos|clima|user|noticias\/premium)(?:\/|$)/i
const pathSegments = url => url.pathname.split('/').filter(Boolean).length

function decodeEntities(value) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
  return String(value ?? '')
    .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (whole, entity) => {
      if (entity[0] !== '#') return named[entity.toLowerCase()] ?? whole
      const hex = entity[1].toLowerCase() === 'x'
      const code = Number.parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10)
      return Number.isFinite(code) ? String.fromCodePoint(code) : whole
    })
}

function cleanText(value) {
  const raw = Array.isArray(value) ? value.join('\n') : String(value ?? '')
  return decodeEntities(raw
    .replace(/<\/p\s*>/gi, '\n\n')
    .replace(/<(?:br\s*\/?|\/div|\/li|\/h[1-6])\s*>/gi, '\n')
    .replace(/<[^>]*>/g, ''))
    .replace(/\r\n?/g, '\n')
    .split('\n').map(line => line.replace(/[\t \u00a0]+/g, ' ').trim()).join('\n')
    .replace(/\n{3,}/g, '\n\n').trim()
}

export function validateArticleUrl(raw) {
  const input = String(raw ?? '').trim()
  if (!input) throw new Error('URL de nota inválida')
  let url
  try { url = new URL(input, 'https://www.elpais.com.uy') } catch { throw new Error('URL de nota inválida') }
  if (url.protocol !== 'https:' || !EL_PAIS_HOSTS.has(url.hostname.toLowerCase()) || url.username || url.password || pathSegments(url) < 2 || NON_ARTICLE_PATH.test(url.pathname))
    throw new Error('URL inválida: tiene que ser una nota HTTPS de El País')
  url.hash = ''
  return url.toString()
}

function xmlField(block, tag) {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'))
  return match ? cleanText(match[1].replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, '')) : ''
}

export function parseRss(xml) {
  const items = []
  for (const match of String(xml ?? '').matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const block = match[1]
    const title = xmlField(block, 'title')
    const rawUrl = xmlField(block, 'link')
    if (!title || !rawUrl) continue
    try {
      items.push({
        title,
        url: validateArticleUrl(rawUrl),
        publishedAt: xmlField(block, 'pubDate'),
        category: xmlField(block, 'category'),
        paywallType: xmlField(block, 'paywallType'),
      })
    } catch { /* a link that is not an El País article is not news for this tool */ }
  }
  return items.slice(0, 20)
}

export function parseSearchItems(items) {
  if (!Array.isArray(items)) return []
  const found = new Map()
  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const title = cleanText(item.title ?? item.text)
    const rawUrl = item.url ?? item.href
    if (!title || typeof rawUrl !== 'string') continue
    try {
      const url = validateArticleUrl(rawUrl)
      if (pathSegments(new URL(url)) >= 3 && !found.has(url)) found.set(url, { title, url })
    } catch { /* navigation, search and outbound links are ignored */ }
    if (found.size >= 20) break
  }
  return [...found.values()]
}

export function isLoginPage(html, url) {
  try {
    const parsed = new URL(url)
    if (parsed.hostname === 'sso.elpais.com.uy' || /\/cas\/login/i.test(parsed.pathname)) return true
  } catch { /* the HTML can still identify the login */ }
  return /ingres[áa] a tu cuenta|iniciar sesi[óo]n|RegCondiciones|<form[^>]+(?:login|signin)/i.test(String(html ?? ''))
}

function* objects(value) {
  if (!value || typeof value !== 'object') return
  if (Array.isArray(value)) {
    for (const item of value) yield* objects(item)
    return
  }
  yield value
  for (const nested of Object.values(value)) yield* objects(nested)
}

function isArticle(value) {
  const type = value['@type']
  return type === 'NewsArticle' || (Array.isArray(type) && type.includes('NewsArticle'))
}

function authorName(author) {
  if (Array.isArray(author)) return authorName(author[0])
  if (author && typeof author === 'object') return cleanText(author.name)
  return cleanText(author)
}

export function parseArticle(html, url) {
  for (const match of String(html ?? '').matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    if (!/application\/ld\+json/i.test(match[0])) continue
    let data
    try { data = JSON.parse(match[1].trim()) } catch { continue }
    for (const object of objects(data)) {
      if (!isArticle(object)) continue
      const body = cleanText(object.articleBody)
      if (!body) continue
      const accessible = object.isAccessibleForFree
      const premium = accessible === false || /^(?:false|0)$/i.test(cleanText(accessible)) || !!cleanText(object.paywallType)
      return {
        title: cleanText(object.headline ?? object.name),
        url: validateArticleUrl(url),
        body,
        premium,
        publishedAt: cleanText(object.datePublished),
        author: authorName(object.author),
      }
    }
  }
  if (isLoginPage(html, url)) throw new Error('El País pide iniciar sesión; avisar al dueño y no reintentar')
  throw new Error('El País no devolvió el cuerpo de la nota')
}
