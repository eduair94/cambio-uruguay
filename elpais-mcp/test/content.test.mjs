import test from 'node:test'
import assert from 'node:assert/strict'
import {
  isLoginPage,
  parseArticle,
  parseRss,
  parseSearchItems,
  validateArticleUrl,
} from '../lib/content.mjs'

const NOTE = 'https://www.elpais.com.uy/negocios/noticias/dolar-hoy'

function articleHtml(data) {
  return `<html><head><script type="application/ld+json">${JSON.stringify(data)}</script></head><body>nota</body></html>`
}

test('RSS conserva texto, enlace, fecha, categoría y paywallType', () => {
  const xml = `<?xml version="1.0"?><rss><channel><item>
    <title><![CDATA[Dólar &amp; tarifas]]></title>
    <link>${NOTE}</link><pubDate>Tue, 23 Dec 2026 04:00:00 GMT</pubDate>
    <category><![CDATA[Negocios]]></category><paywallType><![CDATA[premium]]></paywallType>
  </item></channel></rss>`
  assert.deepEqual(parseRss(xml), [{
    title: 'Dólar & tarifas', url: NOTE, publishedAt: 'Tue, 23 Dec 2026 04:00:00 GMT',
    category: 'Negocios', paywallType: 'premium',
  }])
  assert.deepEqual(parseRss('no es xml'), [])
})

test('resultados de búsqueda: únicos, periodísticos y de El País', () => {
  const items = [
    { title: 'Nota uno', url: NOTE },
    { title: 'Duplicada', url: NOTE },
    { title: 'Buscador', url: 'https://www.elpais.com.uy/search?q=dolar' },
    { title: 'Externa', url: 'https://example.com/nota' },
    { title: 'Clima', url: 'https://www.elpais.com.uy/clima' },
    { title: 'Política', url: 'https://www.elpais.com.uy/informacion/politica' },
    { title: 'El País +', url: 'https://www.elpais.com.uy/noticias/premium' },
    { title: 'La Palabra 4', url: 'https://www.elpais.com.uy/juegos/es/words/4letras' },
    { title: '', url: 'https://www.elpais.com.uy/negocios/noticias/otra' },
    { title: 'Otra nota', url: 'https://elpais.com.uy/negocios/noticias/otra' },
  ]
  assert.deepEqual(parseSearchItems(items), [
    { title: 'Nota uno', url: NOTE },
    { title: 'Otra nota', url: 'https://elpais.com.uy/negocios/noticias/otra' },
  ])
  const many = Array.from({ length: 25 }, (_, i) => ({ title: `Nota ${i}`, url: `${NOTE}-${i}` }))
  assert.equal(parseSearchItems(many).length, 20)
})

test('JSON-LD público extrae el cuerpo y decodifica entidades', () => {
  const article = parseArticle(articleHtml({
    '@context': 'https://schema.org', '@type': 'NewsArticle', headline: 'Dólar hoy',
    articleBody: 'Dólar &amp; tarifas', isAccessibleForFree: 'True',
  }), NOTE)
  assert.equal(article.body, 'Dólar & tarifas')
  assert.equal(article.premium, false)
  assert.equal(article.title, 'Dólar hoy')
})

test('@graph premium une párrafos, fecha y autor', () => {
  const article = parseArticle(articleHtml({
    '@context': 'https://schema.org', '@graph': [{ '@type': 'NewsArticle', headline: 'Premium',
      articleBody: ['Primer párrafo', 'Segundo párrafo'], isAccessibleForFree: false,
      datePublished: '2026-12-23T03:00:00-03:00', author: { '@type': 'Person', name: 'Redacción' },
    }],
  }), NOTE)
  assert.equal(article.body, 'Primer párrafo\nSegundo párrafo')
  assert.equal(article.premium, true)
  assert.equal(article.publishedAt, '2026-12-23T03:00:00-03:00')
  assert.equal(article.author, 'Redacción')
})

test('el cuerpo HTML conserva párrafos y paywallType marca premium', () => {
  const article = parseArticle(articleHtml({
    '@type': 'NewsArticle', headline: 'Premium', articleBody: '<p>Uno</p><p>Dos</p>', paywallType: 'full',
  }), NOTE)
  assert.equal(article.body, 'Uno\n\nDos')
  assert.equal(article.premium, true)
})

test('el enlace Ingresá de la navegación no tapa un artículo público', () => {
  const html = articleHtml({ '@type': 'NewsArticle', headline: 'Pública', articleBody: 'Texto completo' })
    .replace('nota', 'Ingresá a tu cuenta')
  assert.equal(parseArticle(html, NOTE).body, 'Texto completo')
})

test('sin cuerpo o con login no devuelve una lectura parcial', () => {
  assert.throws(() => parseArticle(articleHtml({ '@type': 'NewsArticle', headline: 'Sin cuerpo' }), NOTE), /cuerpo/)
  const login = '<html><body>Evolok. Ingresá a tu cuenta para seguir leyendo</body></html>'
  assert.equal(isLoginPage(login, 'https://sso.elpais.com.uy/cas/login'), true)
  assert.throws(() => parseArticle(login, 'https://sso.elpais.com.uy/cas/login'), /sesión/)
})

test('sólo notas HTTPS de El País, nunca buscador ni credenciales', () => {
  assert.equal(validateArticleUrl(NOTE), NOTE)
  assert.equal(validateArticleUrl('https://elpais.com.uy/negocios/noticias/dolar-hoy'), 'https://elpais.com.uy/negocios/noticias/dolar-hoy')
  assert.equal(validateArticleUrl('https://www.elpais.com.uy/horoscopo/horoscopo-de-hoy'), 'https://www.elpais.com.uy/horoscopo/horoscopo-de-hoy')
  for (const bad of [
    'http://www.elpais.com.uy/negocios/noticias/dolar-hoy',
    'https://example.com/nota', 'javascript:alert(1)',
    'https://usuario:clave@www.elpais.com.uy/negocios/noticias/dolar-hoy',
    'https://www.elpais.com.uy/search?q=dolar', 'https://www.elpais.com.uy/clima',
    'https://www.elpais.com.uy/noticias/premium', 'https://www.elpais.com.uy/juegos/es/words/4letras', '', undefined,
  ]) assert.throws(() => validateArticleUrl(bad), /URL/)
})
