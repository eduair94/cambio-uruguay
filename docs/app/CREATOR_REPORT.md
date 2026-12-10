# Informe mensual a los creadores de YouTube

pm2 `currency-creator-report` (`sync_creator_report.ts`, lógica en `classes/creatorreport/`), día 2 de
cada mes a las 13:00 UTC (10:00 de Montevideo).

## Para qué

Embebemos a mano videos de creadores uruguayos en las páginas que tratan su tema
(`app/utils/creatorVideos.ts`, componentes `CreatorVideos.vue` y `HomeCreatorMention.vue`). La idea es
ayudarlos a crecer, y este correo se lo dice con datos: cuánta gente vio sus videos en el sitio el
mes anterior y cuántos clics salieron hacia su canal. Va en castellano rioplatense, corto, con un
agradecimiento y una invitación a avisarnos cuando publican un video nuevo.

## Qué cuenta

Todo de GA4 (`classes/site-analytics/ga4.ts`), con el filtro de `hostName` de todos los reportes del
sitio, para el mes calendario anterior en hora de Montevideo:

- **Vistas de las páginas donde están sus videos**, sólo desde Uruguay (`countryId = UY`): buena parte
  del tráfico de afuera es automatizado. Por página y sumadas; la ruta se compara sin el prefijo de
  idioma y sin la barra final.
- **Vistas de la portada**, aparte, si `HOME_CREATOR_FEATURE` es ese creador (la portada le dedica una
  sección más abajo; el correo aclara que no todos llegan a verla).
- **Reproducciones** (`video_play`, `customEvent:video_id` entre sus videos), de todos los países.
- **Clics hacia YouTube** (`creator_click`, `customEvent:creator_id` = el creador, por
  `customEvent:link_kind`), de todos los países.

`video_id`, `creator_id` y `link_kind` se registraron en GA4 el **10/12/2026** y sólo tienen datos desde
ese día (`DIMS_SINCE` en `reports.ts`). Para un mes anterior:

- las reproducciones se declaran «sin medir este mes», nunca cero;
- los clics se cuentan por `customEvent:content_path` (registrada desde septiembre), y sólo en las
  páginas donde no hay videos de otro creador (y en la portada, si es suya): en una página compartida
  no se sabe de quién fue el clic.

Diciembre de 2026 cruza la fecha: los clics son el mayor de los dos conteos y el correo dice desde
cuándo hay detalle por enlace y por video.

Un mes sin una sola vista, reproducción ni clic no se manda. Si GA4 falla no se manda nada y el job
sale con 1 (Sentry abre el issue).

## De dónde saca el catálogo

`GET /api/creator-videos` del app (`app/server/api/creator-videos.get.ts`): creadores, videos con sus
páginas y el creador de la portada. Es lo mismo que ya está impreso en las páginas. El backend no
importa nada de `app/`; `SITE_BASE_URL` cambia el host (por defecto `https://cambio-uruguay.com`).

## A quién se manda (el secreto)

Los correos no van en el repositorio (es público). Viven en `creator_report.json`, en la raíz del
servidor, gitignored, 0600, con esta forma:

```json
{ "recipients": { "<creatorId>": "<correo>" }, "bcc": "<correo>", "replyTo": "<correo>" }
```

`bcc` (copia oculta de cada envío) y `replyTo` (a dónde va la respuesta del creador) son opcionales.

Lo escribe `scripts/deploy-backend.sh` con el secreto de GitHub **`CREATOR_REPORT_CONFIG`** = ese JSON
en base64, en una sola línea (`base64 -w0 creator_report.json`). La CI lo manda por la entrada estándar
del script (`secrets_payload` en `.github/workflows/deploy.yml`, como `DOLAR_AHORA_REFRESH_TOKEN`), que
lo valida (base64 de un JSON con un objeto `recipients`) y lo escribe de forma atómica sin imprimirlo.
Un cambio en `deploy-backend.sh` rige desde el deploy SIGUIENTE al que lo trae: el script corre la
copia de antes del `git pull`.

Sin el archivo, o con uno ilegible, el job escribe «sin destinatarios» y sale con 0.

## Una sola vez por mes

pm2 lanza un job de cron apenas lo registra o lo resucita, a cualquier hora. La colección
`creator_reports` de la base del backend (un documento por creador y mes, índice único) se reserva
antes de mandar y se completa al terminar; si el SMTP rechaza, la reserva se borra y la corrida
siguiente reintenta. Si el proceso muere en el medio, la reserva queda: preferimos un informe perdido
a uno duplicado.

Un job lanzado fuera del día 2 manda el mes anterior si todavía no salió; uno que corre un mes
después ya no manda el viejo (para eso, `--month`).

## Banderas

- `--dry-run`: imprime los correos de todos los creadores; no manda, no conecta a la base.
- `--month=AAAA-MM`: otro mes que el anterior.
- `--to=<correo>`: manda a esa dirección en vez de la del creador, sin CCO y sin anotar el mes.

El `.env` local apunta a las bases de producción: `--to` y la corrida normal desde una máquina local
leen y escriben producción.

## Agregar un creador

1. Su fila en `CREATORS` y sus videos en `CREATOR_VIDEOS` (`app/utils/creatorVideos.ts`); el endpoint
   los publica solo.
2. Su correo en el JSON del secreto (`recipients["<creatorId>"]`), volver a codificarlo en base64 y
   actualizar `CREATOR_REPORT_CONFIG` en GitHub. El próximo deploy del backend reescribe el archivo.
