# Fichas por app de /apps-hechas-en-uruguay — diseño

Fecha: 2026-12-01. Pedido del dueño: «hacer una página independiente para cada app detallando cómo
funciona cada una, con imágenes si se puede, SEO friendly con meta data y tags para ser indexado por
Google, estandarizar la información desde el backend, servida desde una base de datos escalable».
Enfoque elegido por el dueño: **A** (colección en Mongo como fuente única + capturas por job).

## Por qué

- Hoy la página es una lista de tarjetas cortas: 12 proyectos al 1/12/2026 contando LibreCourseUY (#550).
  Este trabajo arranca **después** de que #550 esté en `main` y migra los 12.
  Una ficha propia por proyecto da una URL indexable por nombre de app («subtitio», «kiosko.uy»,
  «firmauy»), consultas que hoy nadie del sitio puede recibir.
- La lista crece por el formulario de la página y por contacto directo (FirmaUY, LibreCourseUY). Un
  archivo TypeScript con un test escrito a mano por proyecto no escala a cientos.
- Las capturas muestran qué es cada app sin que el lector tenga que salir del sitio.

## Objetivos

1. Una página por proyecto: `/apps-hechas-en-uruguay/<slug>`, con qué es, **cómo funciona** (pasos),
   para quién, qué ofrece, precio si lo publica, plataformas y enlaces, de dónde sale lo de "hecho en
   Uruguay", fuentes con fecha y capturas.
2. Datos **estandarizados**: un único esquema validado en el backend; el índice y las fichas leen lo mismo.
3. Fuente única en **Mongo (APP DB)**, servida por la API del app. El TS deja de tener datos.
4. Capturas propias de la web de cada proyecto (escritorio + celular), tomadas por un job, guardadas en
   Mongo y servidas con caché inmutable.
5. SEO completo por ficha: title/description dentro de los presupuestos del repo, canonical, Open Graph
   con la captura, JSON-LD (`SoftwareApplication`/`WebApplication`, `BreadcrumbList`, `FAQPage` si hay
   preguntas), sitemap con `lastmod`.

## No objetivos (v1)

- Panel de administración web para editar fichas (se carga por script validado; ver «Carga»).
- Publicación automática de lo que llega por el formulario: sigue siendo revisión humana/agente.
- Calificaciones, reseñas, descargas o capturas copiadas de Google Play / App Store.
- Traducción manual: las fichas entran al sistema de traducción por máquina existente
  (`currency-autotranslate`) como cualquier página del sitemap.

## Anti-objetivos (fracaso aunque "funcione")

- Que la base relaje las reglas editoriales que hoy vigila `appsHechasEnUruguay.test.ts`: ningún
  nombre de persona, ningún usuario de Reddit, ningún perfil personal de GitHub, precio sólo si el
  proyecto lo publica, y el escalón de «hecho en Uruguay» (`uruguayBy` + `origin`) diciendo
  exactamente lo que dice la fuente. **Esas reglas pasan a ser validación en tiempo de escritura**: un
  documento que no las cumple no se escribe.
- Texto de «cómo funciona» generado por IA dentro del job. Lo escribe una persona o un agente leyendo
  la web del proyecto, con la fuente y la fecha al lado.
- Capturas de un perfil personal, de una pantalla con datos de alguien, o que muestren un login.
- Una ficha que siga publicada con el sitio del proyecto caído hace semanas sin decirlo.
- Romper /apps-hechas-en-uruguay mientras tanto: el índice no puede quedar vacío si la base no contesta.

## Restricciones del repo (no negociables)

- APP DB la escribe el **backend** (job pm2 + `classes/appdb.ts`); el app la lee. Esquema espejado en
  `classes/models/` y `app/server/models/` con `tests/appdb/schema_parity.test.ts`.
- Nuevo job pm2 → `ecosystem.config.js`, `OTHER_APPS` de `scripts/deploy-backend.sh`, `import
  "./sentry_job"` primero, fila en la tabla de `AGENTS.md`.
- Chrome en el VPS: `launchChrome()` de `classes/rentals/sources/social/chrome.ts` (los Chrome de
  puppeteer no arrancan por GLIBC; ese helper prueba las rutas que sí). `sharp` no carga en el VPS:
  las capturas salen ya en webp de `page.screenshot({ type: 'webp' })`.
- Repo público: cero cifras de ingreso. El `.env` local apunta a Mongo de producción: todo script de
  escritura es `--dry-run` por defecto.
- SEO: los trinquetes de title/description (`seoTitleBudget`, `seoDescriptionBudget`, `seoContract`:
  exactamente un H1) aplican a la página dinámica. Fila nueva en `docs/seo/experiments.json` en el
  mismo commit que publica las fichas, **declarando sólo las rutas de ficha**: el índice tiene la fila
  `apps-hechas-en-uruguay-pagina-propia` del 2026-11-20 y el test de solape rechaza otra sobre esa ruta
  antes del 2026-12-19. Sin repetir sus consultas.
- Tablas/colapsables/listas de pasos: reglas UI del dueño (VDataTable o tarjetas sin scroll horizontal,
  `CollapsibleSection`/`VExpansionPanels`, `StepList` para toda secuencia, hover sin subrayado).

## Enfoques considerados

- **A — Mongo como fuente única + job de capturas (ELEGIDO).** Escala, estandariza, una app nueva no
  necesita deploy. Costo: se pierde la revisión por PR de cada texto; se compensa con validación al
  escribir y con el registro de cambios por documento (`history`).
- B — TS como fuente, un job lo copia a Mongo. Revisión por PR, pero cada app nueva es un commit:
  no es lo que pidió el dueño.
- C — Todo estático (TS + webp en `public/img`). Lo más simple; no es «desde la base» y las capturas
  envejecen sin que nadie las rehaga.

## Diseño

### Datos (APP DB)

**`hechasenuyapps`** — un documento por proyecto. Campos de hoy (`HechaEnUy`) más los nuevos:

| campo | notas |
|---|---|
| `slug` | kebab-case, único, = el `id` de hoy (las anclas `#<id>` del índice siguen sirviendo) |
| `status` | `published` \| `draft` \| `hidden` (baja a pedido del autor: no se borra, deja de servirse) |
| `name, url, urlLabel, docs, platforms, android, ios, category, tagline, price, publisher, uruguayBy, origin, originSource, note` | igual que hoy |
| `summary` | el `what` de hoy (1–2 frases) |
| `howItWorks` | 3–6 pasos `{ title, text }`: cómo se usa, en orden |
| `features` | 3–8 líneas cortas: qué ofrece |
| `audience` | una frase: para quién es |
| `priceKind` | `gratis` \| `pago` \| `freemium` \| `codigo-abierto` \| `null` — sólo si `price` lo dice; alimenta `offers` del JSON-LD |
| `faq` | opcional, 0–5 `{ q, a }`, con lo que dice su web |
| `sources` | `[{ label, url, readAt }]`: cada página leída para escribir la ficha |
| `verifiedAt` | último día en que se leyó `sources` |
| `listedAt`, `updatedAt` | alta y última edición |
| `shots` | `[{ kind: 'desktop'\|'mobile', hash, w, h, capturedAt, alt }]` (metadatos; los bytes van aparte) |
| `health` | `{ checkedAt, ok, status, downSince }` del job |
| `history` | últimas 20 ediciones `{ at, by, fields }` (quién y qué campos, sin el texto) |

**`hechasenuyshots`** — `{ slug, kind, hash, webp: Buffer, w, h, capturedAt }`, una fila por captura
vigente (las viejas se borran al reemplazar). Bytes fuera del documento principal para que el índice
no los arrastre.

**Validación compartida** — `classes/apps-uy/validate.ts` (módulo puro, sin Mongo) con las reglas del
test actual convertidas en funciones: escalones de `uruguayBy`/`origin`, lista blanca de `publisher`,
GitHub sólo de organizaciones permitidas, sin `u/<usuario>`, https sin parámetros de seguimiento,
`price` ⇔ `priceKind`, largos máximos (tagline, summary, pasos), presencia de `howItWorks` y `sources`.
Lo usan el script de carga y el job; sus tests reemplazan a los del archivo de datos. La lista de nombres
de persona prohibidos no existe como lista: la regla es que los textos los escribe quien carga y el
validador rechaza los patrones detectables (`By <Nombre Apellido>`, perfiles personales).

### Carga y edición

- `npm run apps_uy_upsert -- <archivo.json> [--write]` (`scripts/oneoff/`): valida, muestra el diff
  contra la base y sólo escribe con `--write`. Registra la edición en `history`.
- Primera carga: migra las 12 entradas del TS y les agrega `howItWorks`/`features`/`audience`/`faq`
  escritos leyendo la web de cada proyecto el día de la carga (las fuentes quedan en `sources`).
- `npm run apps_uy_upsert -- --hide <slug>` para una baja.
- Después de la migración `app/utils/appsHechasEnUruguay.ts` conserva tipos, categorías, etiquetas e
  íconos y los helpers puros (enlaces, FAQ armada); **pierde el array de datos**.

### Job `currency-apps-uy` (semanal)

- `dist/sync_apps_uy.js`, cron `25 6 * * 2` (martes, hueco sin consumidores de Chrome conocidos; el
  builder verifica la tabla de AGENTS.md).
- Por cada ficha `published`: GET de `url` (salud), y si la captura falta, tiene más de 30 días o la
  web cambió de `<title>`, captura escritorio (1280×800) y celular (390×844, `isMobile`) con
  `launchChrome(null, …)` → webp q≈70. Esconde banners de cookies con CSS genérico antes de capturar.
- Una captura que falla o sale en blanco/desafío (heurística: muy pocos bytes, o título de Cloudflare)
  **no reemplaza** la anterior. Proyectos sin `url` (sólo tienda) no se capturan en v1.
- `health.downSince` se fija al primer fallo y se limpia al primer éxito. Con más de 14 días caída la
  ficha muestra un aviso, sale del sitemap y pasa a `noindex, follow`; no se despublica sola y vuelve
  sola cuando el sitio contesta.
- Una sola instancia de Chrome por corrida, cerrada en `finally`, tope de reloj 15 min.
- `--dry-run`, `--only=<slug>`. Corrida sin ninguna captura ni salud buena → sale con 1 (Sentry).

### API del app

- `GET /api/apps-hechas` → lista `published` (sin `history`, sin bytes), caché de borde corta.
- `GET /api/apps-hechas/<slug>` → ficha completa pública (proyección campo por campo, como
  `photoFactsPublic`); `hidden`/`draft` → 404.
- `GET /api/apps-hechas/shot/<slug>/<kind>-<hash>.webp` → bytes con `Cache-Control: public,
  max-age=31536000, immutable`. El hash en la URL cambia con cada captura.
- **Respaldo**: si Mongo no contesta, la lista sirve el último snapshot en memoria del proceso; sin
  snapshot (arranque en frío, cluster ×2) el índice dibuja «no pudimos cargar la lista» con 200 y
  `noindex` sólo para esa respuesta, nunca un 500. Sin copia empaquetada en el repo: Mongo caído rompe
  medio sitio igual, y la caché de borde sigue sirviendo la última copia buena.

### Páginas

- `pages/apps-hechas-en-uruguay/index.vue` (mueve la actual) lee la API; cada tarjeta suma «Ver cómo
  funciona» → ficha y una miniatura de la captura. El ItemList y las FAQ que nombran proyectos se arman
  desde la API. **Title y description del índice no cambian antes del 2026-12-19** (ventana de la fila
  `apps-hechas-en-uruguay-pagina-propia`); ese día la description pasa a una versión sin conteo («… y
  más, hechos por desarrolladores de acá»), porque con la base como fuente un número fijo queda viejo
  con la primera app nueva. Hasta entonces el test del conteo se relaja a «≥ 9 más» contra la API.
- `pages/apps-hechas-en-uruguay/[slug].vue`:
  1. H1 = nombre; bajada = tagline; captura de escritorio (con la de celular al lado en pantallas anchas).
  2. Botones: sitio, documentación, tiendas (mismos `rel` que hoy).
  3. «Cómo funciona» con `StepList`.
  4. «Qué ofrece» (lista), «Para quién», «Precio» (sólo si lo publica).
  5. «Hecho en Uruguay»: la línea de `origin` y su escalón explicado.
  6. Preguntas frecuentes (si hay) vía `FaqSection`.
  7. «Fuentes»: cada URL leída con su fecha; «Revisado el …».
  8. Otras apps de la misma categoría (hasta 4) + volver al índice.
  9. «¿Es tuya y algo está mal?» → el mismo `FeedbackForm` con el slug.
- SEO de la ficha: title `"<Nombre>: <tagline>"` recortado al presupuesto; description desde `summary`;
  canonical; `og:image` = captura de escritorio (absoluta); JSON-LD `WebApplication` si es sólo web,
  `MobileApplication` si tiene tienda, `SoftwareApplication` para bibliotecas; `offers` sólo con
  `priceKind` gratis/código-abierto (`price: 0`), nunca inventado; sin `aggregateRating`.
- Slug inexistente u oculto → 404 real (no un soft-404).

### Sitemap e índice

- `server/api/__sitemap__/urls.get.ts`: una URL por ficha `published` y sana, `lastmod = updatedAt`.
- `siteNav`: las fichas no entran al menú; el índice sigue como está.
- `docs/seo/experiments.json`: fila `apps-hechas-fichas` con las 12 rutas de ficha **listadas una por
  una** (el prefijo `/apps-hechas-en-uruguay/` choca con la fila del índice en el test de solape) y
  consultas por nombre de proyecto (ninguna de las cuatro del índice). Las apps que se sumen después no
  entran en esa medición; si hace falta, otra fila más adelante.

## Qué decidió el dueño

- Enfoque A (Mongo fuente única + capturas por job).
- Páginas independientes por app, con imágenes, SEO completo, datos estandarizados desde el backend.
- **Publicar directo** (1/12/2026): las 12 fichas se cargan como `published` en el mismo despliegue que
  las páginas, sin revisión previa; las correcciones van por el script después.

## Decisiones mías (corregibles)

- Slug = `id` de hoy; anclas del índice siguen vivas.
- Carga por script validado y no por panel web en v1.
- Capturas sólo de la web propia; nada copiado de tiendas.
- Ficha caída >14 días: aviso + fuera del sitemap + `noindex`, no despublicación automática.
- El índice migra a la API ya; su description pierde el conteo el 2026-12-19, no antes.
- Arranque en frío con Mongo caído: mensaje con `noindex`, sin copia empaquetada.
- Se construye sobre `main` con #550 mergeado (12 apps).
- Contenido de «cómo funciona» escrito leyendo cada web, con fuentes fechadas.

## Queda para el builder

- Orden exacto de commits/PRs (sugerido: esquema+validador+script → job → API → páginas → sitemap+fila SEO).
- CSS genérico para banners de cookies, heurística exacta de captura en blanco.
- Minuto exacto del cron tras revisar la tabla de AGENTS.md.
- Cómo adaptar `appsHechasEnUruguay.test.ts` (qué reglas quedan como tests del validador y cuáles como
  tests de la página con fixtures).
