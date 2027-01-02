# La cola de TikTok (`currency-tiktok-demand`)

**Qué es.** Una lista privada, en `/estadisticas-de-busqueda`, de los temas de los que hablan las
cuentas uruguayas de TikTok que sigue el sitio, con un veredicto por tema: **página nueva**,
**integrar** en una existente o **cubierto**. Es la otra mitad de "qué escribir": la cola de
`currency-search-demand` sale del autocompletado de Google; ésta, de lo que la gente mira y guarda en
TikTok, que llega semanas antes que a Search Console.

**No publica nada.** Como la cola de búsqueda, es para que una persona la lea y decida. Una cifra de
un video se verifica contra datos propios o una fuente oficial antes de escribirla, y una
transcripción nunca va a una página: se cita poco, con enlace, y se inserta el reproductor oficial.

## Dos máquinas

```
OMEN 15 (tarea TikTok-Demand-Collect, diaria + recuperación)
  scripts/tiktok-demand/omen-run.ps1 → tiktok-mcp/src/collect.ts
    inserción del creador (/embed/@cuenta)  →  últimos ~10 videos por cuenta
    página de cada video                     →  alcance, país, búsquedas sugeridas
    subtitleInfos (WebVTT ASR)               →  transcripción con [m:ss]
    sin pista (o vencida): audio → Whisper   →  transcripción con [m:ss], source "whisper"
  POST https://cambio-uruguay.com/api/tiktok-demand/ingest   (x-ingest-token)
        │
        ▼
APP DB tiktokdemandvideos (un documento por video) + tiktokdemandmetas (última corrida)
        │
VPS, domingo 07:10 UTC: currency-tiktok-demand (sync_tiktok_demand.ts)
    Claude: tema(s) de cada video nuevo (analysis, hasta 150 por corrida)
    Claude: agrupa los temas (una llamada)
    coverageOf sobre la mitad léxica del índice RAG (igual que currency-search-demand)
        │
        ▼
APP DB tiktokdemandqueues (un documento) → /api/tiktok-demand (requireAdmin) → /estadisticas-de-busqueda
```

**Por qué la OMEN 15 lee.** Desde la IP del VPS la página de un video a veces contesta el desafío
del WAF de TikTok (ver #739); desde una conexión de casa no. Además saca la lectura del VPS. La
inserción del creador funciona desde las dos.

**El token.** `x-ingest-token` = HMAC-SHA256 del token de administración del app
(`NUXT_API_ADMIN_TOKEN`) con la etiqueta `cambio-uruguay/tiktok-demand-ingest/v1`
(`app/server/utils/tiktokDemandIngest.ts`). No hay variable nueva en el servidor, la caja que lo
tiene sólo puede mandar lecturas (nunca llamar una ruta de administración), y rotar el token de
administración lo rota también. En la OMEN 15 vive en `~\.secrets\tiktok-ingest.token`. Sin el
token correcto la ruta contesta 404.

## Qué guarda y qué no

- Cada video: id, cuenta, texto, fecha, duración, reproducciones, me gusta, comentarios,
  compartidos, guardados, país, búsquedas sugeridas, hashtags y la transcripción (≤ 30.000
  caracteres). La URL se reconstruye en el servidor, nunca se toma del cuerpo.
- Un envío sin `transcript` es un refresco de alcance (videos de hasta 14 días ya enviados) y no
  toca la transcripción guardada; el análisis (`analysis`) lo escribe sólo el job. Un envío CON
  `transcript` borra el `analysis` guardado (`videoUpdate`), así el job relee el video con el texto
  nuevo: si no, un video leído sin texto (página no servida, o antes de Whisper) quedaba analizado
  sólo por su leyenda para siempre.
- **Whisper** (desde el 9/12/2026): ~20 % de los videos no traen la pista de TikTok. Para esos, y
  para los de pista vencida, el colector baja el video a una carpeta temporal, ffmpeg saca el audio y
  va a `whisper-1` (`tiktok-mcp/src/speech.ts`, lo mismo que usa el MCP: US$ 0,006 por minuto, nada
  de más de 30 minutos, hasta 40 por corrida). La clave vive en `~\.secrets\openai.env` de la OMEN
  15 (dueño solo, nunca variable de máquina: una global rompe el Codex CLI) y la lee sólo el proceso
  del colector (`OPENAI_ENV_FILE`); ffmpeg es el estático de `C:\Servidor	oolsfmpegin`, que
  `omen-run.ps1` pone en el PATH. Sin clave o sin ffmpeg, el video va sin texto como antes y el
  registro dice por qué.
- Un video cuya página TikTok no sirvió se manda sin transcripción y el colector NO lo marca como
  visto: la corrida siguiente lo vuelve a intentar.
- El estado del colector (`~\.tiktok-demand\state.json`) recuerda 60 días; la cola mira 45.

## Puntaje

Por grupo: Σ (log₁₀ reproducciones + 2 × log₁₀ guardados) × (1 + 0,5 por cada cuenta más), por
(1 − cobertura). Los guardados pesan doble porque guardar es "esto lo voy a necesitar". Orden:
página nueva, integrar, cubierto; dentro, por puntaje. Umbrales de cobertura: ≥ 0,75 cubierto,
≥ 0,40 integrar (los mismos con que se lee a mano la cola de búsqueda).

## Operar

- Job: `--dry-run` (analiza en memoria, no escribe ni el análisis), `--reanalyze`, `--limit=N`.
  Una cola vacía no pisa una con filas. Telegram con hasta 5 temas sin página.
- Colector a mano en la OMEN 15: `node --import tsx src/collect.ts --dry-run` desde
  `C:\Servidor\tiktok-demand\repo\tiktok-mcp` (con `NODE_PATH` a su `node_modules`). Registro en
  `C:\Servidor\tiktok-demand\collect.log`.
- Instalar o reparar la tarea: `scripts/tiktok-demand/omen-setup.ps1` (clon parcial y sin blobs de
  `classes/`, `tiktok-mcp/` y `scripts/tiktok-demand/`; tarea con `conhost.exe --headless`).
- Las cuentas son las de `classes/videos/tiktokChannels.ts` (las mismas del hub de videos, #735):
  sumar una ahí la suma a los dos.
- Para un análisis a mano de un video o una cuenta, el MCP privado (`tiktok-mcp/README.md`).

## La otra tarea de la misma carpeta

`omen-setup.ps1` registra además `TikTok-Video-Texts` (cada hora, `omen-run.ps1 -Entry texts.ts`): trae lo que
se dice en cada video para `VIDEO_PAGINAS.md` y busca cuentas nuevas para `TIKTOK_URUGUAY.md`. Usa el mismo
clon y el mismo token. Las búsquedas piden `~\.secrets\tiktok-api.key`; sin ese archivo sólo trae textos.
