# Feeds RSS públicos

Desde el 1/12/2026 el sitio publica feeds RSS 2.0 (hoy cinco) y un OPML que los junta, para que otras
aplicaciones se enteren de lo nuevo sin sondear la API ni leer HTML: lectores de RSS, bots de Slack
o Discord, Zapier/IFTTT/n8n, tableros y aplicaciones propias.

| Feed | URL | Qué trae | Frecuencia | Ítems |
|---|---|---|---|---|
| El dólar del día | `/feeds/newsletter.xml` | una edición diaria: mejor venta de USD, EUR, BRL y ARS, variación, quién paga mejor la compra y los titulares | una por día, desde las 6:00 de Montevideo | 30 |
| Blog | `/feeds/blog.xml` | los artículos del blog con el texto completo | hasta dos por día | 40 |
| Termómetro del mercado | `/feeds/termometro.xml` | el informe mensual de qué sube y qué baja (alquileres, viviendas, autos, cotizaciones) | uno por mes, días 1–7 | 24 |
| Novedades del sitio | `/feeds/novedades.xml` | lo nuevo, lo mejorado y lo arreglado, de `/novedades` | varias por semana | 50 |
| Actualidad | `/feeds/actualidad.xml` | qué cambia en Uruguay y cómo afecta al bolsillo, una nota por ítem (`docs/app/ACTUALIDAD.md`) | hasta tres por día | 30 |
| Todos (OPML) | `/feeds/index.opml` | la lista de los cinco, para importarlos de una vez | — | — |

Todas las URLs son de `https://cambio-uruguay.com`. La documentación para quien los usa está en
`/desarrolladores#rss`; también los lista `/llms.txt`, en «Feeds RSS».

Los tres feeds de IFTTT (`/feeds/x.xml`, `/feeds/linkedin.xml`, `/feeds/videos.xml`, ver
`X_FEED.md` y `LINKEDIN_FEED.md`) son otra cosa: cada ítem suyo PUBLICA un post en una red social, se
liberan con horario y no están pensados para suscribirse. No se anuncian en el `<head>` ni en el
OPML, y no comparten código con estos (`utils/rss.ts` lo dice arriba): un cambio de forma ahí
volvería a publicar lo que ya salió.

**El Worker de Cloudflare de `/feeds/*`** (`cloudflare/feeds-worker/`, ver `LINKEDIN_FEED.md`) sirve
desde un Durable Object SÓLO los tres de IFTTT (`FEEDS` en `worker.js`); estos cinco y el OPML
pasan derecho al origen, a propósito: el Durable Object existe por los timeouts de IFTTT, rechaza lo
que no es `<rss` (el OPML no lo es) y no contesta 304. A un lector le alcanza la caché del borde.
`tests/cloudflare/feeds_worker.test.ts` lee el registro y falla si uno de ellos entra a `FEEDS`.

## Dónde vive cada cosa

| Archivo | Qué hace |
|---|---|
| `app/utils/rss.ts` | el formato: `renderRss` (RSS 2.0 + `atom:link` + `content:encoded`), `renderOpml`, el escapado y la limpieza de caracteres que XML 1.0 no admite. Puro, sin Nuxt. |
| `app/utils/publicFeeds.ts` | **el registro** `PUBLIC_FEEDS` (id, ruta, título, descripción, página, frecuencia, tope de ítems, `ttl`), `feedChannel`, los enlaces del `<head>` y el OPML. Liviano a propósito: lo importa el layout. |
| `app/utils/publicFeedItems.ts` | cómo se arma cada ítem a partir de sus datos (`blogFeedItems`, `newsletterFeedItems`, `termometroFeedItems`, `siteChangeFeedItems`). |
| `app/utils/blogMarkdown.ts` | Markdown → HTML saneado del blog, compartido por `/blog/<slug>` y el feed. |
| `app/server/utils/feedResponse.ts` | las cabeceras HTTP, el 304 condicional y el 503. |
| `app/server/routes/feeds/<id>.xml.ts`, `index.opml.ts` | un route por feed, sin sufijo de método (responde GET y HEAD). |
| `app/layouts/default.vue` | el autodescubrimiento: un `<link rel="alternate" type="application/rss+xml">` por feed en todas las páginas. |
| `app/components/RssFeedLink.vue` | el botón «Seguir por RSS» de `/blog`, `/newsletter/archivo`, `/termometro-del-mercado-uruguay` y `/novedades`. |
| `app/tests/unit/publicFeeds.test.ts` | XML bien formado con texto hostil, `guid` estables, route y documentación por feed, el layout sin los armadores. |

## Agregar un feed

1. Una entrada en `PUBLIC_FEEDS` (`utils/publicFeeds.ts`). La ruta es siempre `/feeds/<id>.xml`.
2. Su armador en `utils/publicFeedItems.ts`, con un test.
3. `server/routes/feeds/<id>.xml.ts`: leer los datos, `feedChannel(feed, items)`, `renderRss`, y salir
   por `sendFeed`; si la fuente falla, `feedUnavailable`.
4. Una fila en la tabla de arriba. `publicFeeds.test.ts` falla si falta el route o la fila.

El `<head>`, el OPML, `/desarrolladores` y `/llms.txt` salen del registro: no hay que tocarlos.

## Reglas

- **El `guid` no cambia nunca.** Un lector decide "esto es nuevo" por el `guid`; si cambia, el ítem
  reaparece como no leído en todos los suscriptores. Blog, newsletter y termómetro usan la URL
  permanente del ítem (el slug, el día, el mes). Las novedades no tienen URL propia —dos pueden
  apuntar a la misma página—, así que su `guid` es la fecha más el título normalizado
  (`siteChangeKey`): **corregir el título de una novedad ya publicada la vuelve a mostrar como
  nueva**. Si hay que corregirlo, mejor que sea el mismo día.
- **Título y resumen del newsletter se derivan al leer** (`issueTitle`/`issueSummary`), igual que el
  archivo: una corrección del texto alcanza a todas las ediciones sin tocar el `guid`.
- **El cuerpo lleva datos, no texto de IA, salvo en el blog.** El newsletter publica su tabla de
  cotizaciones y titulares (el comentario de la IA queda en la página); el termómetro, sus titulares,
  que son plantillas con cifras. El blog va completo porque el artículo ES el contenido, con el mismo
  saneamiento que la página.
- **URLs absolutas siempre.** Un lector no resuelve rutas relativas.
- **`lastBuildDate` y `Last-Modified` son la fecha del ítem más nuevo**, no "ahora": un feed que no
  cambió no parece nuevo en cada pedido.
- **El feed del blog no genera artículos.** `/api/blog` dispara la generación del día; el feed no,
  para que un lector que pide cada cinco minutos no sea quien llama a la IA.
- **Los feeds están en español** (`es-UY`) aunque el sitio tenga 38 idiomas: el contenido de origen
  es español y la traducción por máquina es del cuerpo de las páginas, no de estos datos.

## HTTP

- `Content-Type: application/rss+xml; charset=utf-8` (`text/x-opml` el OPML).
- `Cache-Control: public, max-age=900, s-maxage=900, stale-while-revalidate=3600, stale-if-error=86400`.
- `ETag` débil (hash del cuerpo) y `Last-Modified`: un pedido con `If-None-Match` o
  `If-Modified-Since` que coincide recibe **304** sin cuerpo. Casi todos los lectores piden así.
- `Access-Control-Allow-Origin: *`: un feed es público y hay lectores que corren en el navegador.
- `X-Robots-Tag: noindex`: el XML no es una página para el buscador; la página equivalente sí lo es.
- Si la fuente no contesta (Mongo caído en el termómetro, el almacenamiento en el blog) sale **503**
  con `Retry-After: 300`, nunca un feed vacío: un lector tomaría "vacío" como "no hay nada" y algunos
  borran lo que mostraban. El `stale-if-error` del último pedido sano deja al borde seguir sirviendo
  esa copia. El newsletter no distingue "sin ediciones" de "almacenamiento caído" (`listIssueDates`
  traga el error para no tumbar el sitemap), así que en ese caso sale vacío.
- Novedades y OPML se arman una vez por proceso: salen de módulos estáticos y sólo cambian con un
  deploy.

## Verificar

```bash
cd app && npx vitest run tests/unit/publicFeeds.test.ts tests/unit/llmsIndex.test.ts
curl -sI https://cambio-uruguay.com/feeds/newsletter.xml        # 200, application/rss+xml, ETag
curl -s  https://cambio-uruguay.com/feeds/newsletter.xml | head -20
curl -s -o /dev/null -w '%{http_code}\n' -H 'If-None-Match: <el ETag de arriba>' \
  https://cambio-uruguay.com/feeds/newsletter.xml               # 304
```

Para validar el formato: https://validator.w3.org/feed/ con la URL de cada feed.
