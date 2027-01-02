# Una página por video y el resumen de la semana

Desde el 1/1/2027 cada video de `/videos-de-economia-uruguay` y cada clip de `/videos-de-tiktok-uruguay`
puede tener su página. Diseño: `docs/superpowers/specs/2027-01-01-videos-paginas-design.md`.

| Página | Qué muestra | Colección (APP DB) |
|---|---|---|
| `/videos/<dirección>` | reproductor, respuesta corta, puntos con su minuto, cifras | `videopages` |
| `/videos/semana/<dirección>` | los temas de una semana, con los videos de cada uno | `videoweeklies` |
| `/videos/semana` | todas las semanas | `videoweeklies` |

## De dónde sale el resumen

```
OMEN 15, cada hora (tarea TikTok-Video-Texts, tiktok-mcp/src/texts.ts)
  GET  /api/video-texts/pending   qué videos no tienen su texto
  subtítulos públicos de YouTube · transcripción de TikTok
  POST /api/video-texts/ingest    (x-ingest-token, el mismo de la cola de demanda)
        │
        ▼
APP DB videotranscripts (privada, se borra sola a los 130 días)
        │
VPS, minuto 24 de 01, 04, 07, 10, 13, 16, 19 y 22 UTC: currency-video-pages (sync_video_pages.ts)
  Claude (el plan del dueño, askWork): título, frase de búsqueda, respuesta corta, puntos y cifras
  classes/videopages/facts.ts: el código comprueba cada frase contra lo que dice el video
        │
        ▼
APP DB videopages → /api/videos/pagina/<dirección>
```

**Por qué lee la OMEN 15.** Desde el VPS, YouTube pide iniciar sesión (3 de 3 videos, 1/1/2027). Desde una
casa los subtítulos se leen sin clave (13 de 13).

YouTube corta con un 429 a quien pide mucho: el lector
pide 5 textos por hora y, al primer corte, no le pide nada por 4 horas (`blocked`). El 1/1/2027, una hora
después del corte seguía el 429. No hay que insistir a mano, porque alarga el corte.

**Una transcripción nunca va a una página.** Es la obra del autor. Sólo sirve para escribir y comprobar el
resumen.

## Qué decide el código

El modelo escribe. Una frase se publica si pasa todo esto (`facts.ts`, `summary.ts`):

- cada número y cada nombre propio está en el video, en su título o en su descripción.
- el minuto existe en el video.
- ningún tramo de 12 palabras es copia.
- no le pone género a quien habla («la autora»): nadie lo dijo y el nombre no lo prueba. Un resumen publicado
  que lo hacía se rehace una vez, con la misma dirección (`needsRewrite`).

Lo que no pasa se saca. Sin tres puntos (`MIN_POINTS`) no hay página. Un video sin resumen se pregunta tres
veces como mucho (`MAX_SUMMARY_TRIES`) y el motivo queda en `videotranscripts.summaryWhy`.

Prueba con 15 videos reales, 1/1/2027: 11 con página, 3 rechazados (una cifra, un nombre, una sin
respuesta) y 1 sin texto suficiente.

## Dirección, índice e idiomas

- La dirección sale de la frase que una persona escribiría en Google. **No cambia nunca**, tampoco si se
  reescribe el resumen.
- Van a Google las páginas de canales uruguayos con tres puntos o más (`indexable`). Las de canales de otros
  países llevan `noindex`.
- `/videos/<dirección>` se traduce sólo al inglés y al portugués (`isCoreLocalesOnly`): son muchas páginas y
  los otros 36 idiomas multiplicarían el rastreo. La semana y la lista de TikTok van en todos los idiomas.
- La tarjeta de un video lleva a su página si la tiene. Si no, a YouTube, como antes.

## Un video que su autor borró

El job revisa 40 páginas por corrida con el oEmbed de cada plataforma. Hacen falta dos respuestas de
«no está» en días distintos (`missingSince`, `goneAt`). Ahí la página contesta 404 y sale del sitemap.

Una plataforma que no contesta no prueba nada. Si de golpe falta más de la mitad de los revisados, el job no
saca ninguno.

## La semana

De lunes a domingo, hora de Montevideo. Se escribe desde el lunes, cuando el 80 % de sus videos uruguayos
tiene página. Como mucho, espera dos días más.

En los primeros siete días del job no hay ese apuro: los textos de YouTube llegan de a cinco por hora. Con menos de cinco videos no hay resumen.

Cada tema cita los
videos de los que sale y pasa por los mismos controles. Una semana publicada no se reescribe. Una rechazada se
pregunta una vez por día, tres veces (`videoweektries`).

## Costo

Hasta 3 preguntas de videos y una de semana por corrida, del cupo de 120 que comparten los jobs
(`docs/analytics/CLAUDE_OMEN15.md`). Cada resumen se guarda apenas vuelve: una corrida cortada no pregunta
dos veces.

## Probar

- `npx ts-node sync_video_pages.ts --dry-run` no escribe.
- El app dibuja sin base con `VIDEO_PAGES_PREVIEW_FILE=<json>` en `nuxt dev` (`{ pages, weeks, clips }`).
- Tests: `tests/videopages/`, `app/tests/unit/videoPages.test.ts`, `app/tests/unit/videoTexts.test.ts`.
- Cambió la pregunta o los controles: subir `SUMMARY_VERSION`.
