# TikTok: MCP privado para encontrar demanda (2026-12-09)

Pedido del dueño: «un proyecto scrapper MCP de TikTok para descargar los videos, analizarlos y ver
si usar la información para crear una página nueva o integrarla a una existente». Ante la pregunta
de qué buscar: «todo lo que recomiendes para aumentar el tráfico».

## Por qué TikTok sirve al tráfico

Casi todo el tráfico del sitio viene de Google. TikTok no manda clics (el enlace del perfil es el
único), pero muestra **demanda temprana**: de qué hablan los uruguayos —precios, alquileres,
aduana, sueldos, estafas— antes de que aparezca en el autocompletado o en Search Console, con las
palabras que usan y cuántas reproducciones junta cada tema. `currency-search-demand` sólo ve lo
que la gente ya escribe en Google; esto ve lo que mira.

## Qué entrega TikTok sin sesión (medido 2026-12-09, desde la IP de casa)

- **Inserción del creador** (`/embed/@<cuenta>`, la de `classes/rentalreactions/embed.ts`): los
  últimos ~10 videos de una cuenta con texto, fecha y archivo firmado.
- **Página del video** (`/@<cuenta>/video/<id>`, la de `classes/rentals/sources/tiktok/page.ts`):
  el `itemStruct` completo — reproducciones, me gusta, comentarios, guardados, duración, hashtags,
  `locationCreated` («UY»), `suggestedWords` y **`video.subtitleInfos`: la transcripción automática
  del audio (WebVTT, `Source: ASR`)**, que se baja con un GET plano. Un video de 3:49 de Camilanesas
  devolvió 95 líneas de transcripción en español. Es lo que dice el video, gratis y sin modelo de voz.
- Lo que NO: búsqueda (`/search` está en Disallow de robots.txt y nunca se pide) y hashtags sin
  navegador ni proxy.

## Enfoques

1. **MCP privado local + análisis en la sesión (elegido para empezar).** Un servidor MCP por stdio
   en esta PC con herramientas para leer canales, videos (con transcripción), cuadros del video y la
   cobertura del sitio. El análisis lo hace la propia sesión de Claude que lo usa: cero costo de API
   y criterio humano en el medio, que es lo que pide «ver si usar la información».
2. **Trabajo periódico con cola privada.** Un pm2 semanal que lee una lista curada de creadores
   uruguayos, transcribe lo nuevo, agrupa temas con Claude y los cruza contra la cobertura (como
   `currency-search-demand`), en una cola de la página privada `/estadisticas-de-busqueda`.
3. **TikTok en el hub de videos.** Sumar creadores uruguayos de TikTok a `/videos-de-economia-uruguay`
   y sus temas, con reproductor que carga al tocar (como los videos de alquileres).

Se hacen los tres, en ese orden: el 1 es la base de los otros dos (la misma biblioteca) y sirve para
elegir, a mano, los creadores que el 2 y el 3 van a leer. Este cambio es el 1.

## Diseño del MCP (este cambio)

Paquete aparte `tiktok-mcp/` (propio `package.json`, fuera del `tsconfig` de la raíz, como `mcp/` y
`bots/`), que importa la biblioteca de `classes/tiktok/`. No se despliega: corre en la PC del dueño,
registrado en `.mcp.json` del repo. **Privado a propósito**: los términos de TikTok prohíben la
descarga automatizada; leer páginas públicas, analizar y descartar es lo mismo que ya hacen las
fuentes de alquileres, pero un servicio público «para bajar videos de TikTok» no.

Herramientas:

| Herramienta | Qué hace |
|---|---|
| `tiktok_channel` | Últimos videos de una cuenta (inserción del creador): id, URL, texto, fecha |
| `tiktok_video` | Un video: autor, texto, fecha, duración, métricas, hashtags, país, búsquedas sugeridas y la transcripción |
| `tiktok_frames` | Hojas de cuadros del video como imágenes (ffmpeg), para que la sesión vea lo que muestra; nada queda en disco |
| `tiktok_download` | Guarda el mp4 en `.scratch/tiktok/` (gitignored), para mirarlo; nunca se publica |
| `site_coverage` | Qué dice el sitio de un tema: páginas y pasajes de `/api/site/search` |

Más un prompt `analizar_para_el_sitio` con el procedimiento: transcripción → temas, preguntas y
afirmaciones con cifras → cobertura → veredicto (página nueva, integrar en una existente, o nada) con
la evidencia. Reglas del prompt: nunca copiar la transcripción a una página (se cita poco y se
acredita), una cifra de un video se verifica contra datos propios antes de usarse, y una idea de
página nueva sigue las dos reglas de publicación del repo (fila en `docs/seo/experiments.json`,
`npm run seo_debt`).

La biblioteca:

- `classes/rentals/sources/tiktok/page.ts` exporta `itemStructFromVideoHtml` (lo que ya hacía por
  dentro `postFromVideoHtml`) para no leer el JSON de la página dos veces en dos lugares.
- `classes/tiktok/detail.ts`: `videoDetailFromItemStruct` (puro) y `readVideoDetail`.
- `classes/tiktok/transcript.ts`: elegir la pista (español primero), `parseWebVtt` (puro) y bajarla.
- Cuadros y descarga: los de `classes/rentalreactions/video.ts`, sin copiar.

## Fuera de este cambio

- Fase 2 (trabajo semanal + cola privada) y fase 3 (hub de videos): PRs siguientes, con la lista de
  creadores elegida usando este MCP.
- Publicar el MCP en npm: no (términos de TikTok).

## Fase 2, hecha (9/12/2026)

El enfoque 2 quedó como `currency-tiktok-demand` con la lectura en la OMEN 15 (pedido del dueño):
`docs/app/TIKTOK_DEMAND.md`. El 3 lo hizo #735.
