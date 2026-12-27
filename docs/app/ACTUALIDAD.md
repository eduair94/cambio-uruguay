# /actualidad: qué cambia en Uruguay y cómo te afecta

Notas sobre un cambio concreto (un aumento, una ley, un servicio que se cae) contadas desde quien las
lee: qué pasó, a quién le toca y cuánta plata es por mes. Desde el 23/12/2026.

**Una nota es un dato, no una página.** Vive en la APP DB (`actualidadnotas`) y se publica por API: no
hay build ni deploy, y queda a la vista en 10 minutos como mucho (lo que dura la caché del borde). Por eso las
reglas que en una página editorial vigila un test unitario acá las aplica el servidor al publicar.

## Publicar

```bash
node scripts/actualidad/nota.mjs check    nota.json                       # no publica nada
node scripts/actualidad/nota.mjs publish  nota.json
node scripts/actualidad/nota.mjs publish  nota.json --update "Antel publicó los precios finales"
node scripts/actualidad/nota.mjs withdraw <slug> --reason "La fuente se retractó"
node scripts/actualidad/nota.mjs get <slug>                               # la nota publicada, para corregirla
node scripts/actualidad/nota.mjs list [tema]
```

`check` valida la nota en el servidor y abre todos sus enlaces. Un enlace interno que no da 200 o una
fuente que da 404/410 frenan la publicación; un medio que contesta 403 a una máquina queda en
`warnings` para abrirlo a mano. `--update` es la línea que el lector ve en «Qué cambió en esta nota»:
va siempre que cambie un hecho, no para una errata. El slug no se cambia nunca. Una nota retirada
contesta 410 y vuelve si se publica de nuevo.

## Las reglas (`parseNota`, `app/utils/actualidad.ts`)

- Una sección `como-te-afecta` obligatoria: qué cambia para quien lee, con la cuenta si la hay.
- Dos sitios distintos como fuente y al menos uno que no sea prensa (`oficial` o `datos`); sin ese
  documento, tres medios distintos.
- **Una red social no es fuente ni enlace.** LinkedIn, Reddit o TikTok avisan de un tema; la cifra sale
  del organismo, la norma o el medio, y los posteos no se citan ni se nombra a quien los escribió.
- `verifiedAt` de 3 días como mucho; cada fuente lleva su `readAt`.
- 1.200 caracteres de texto como mínimo: menos que eso es un titular.
- Hasta 3 notas nuevas por día (corregir no cuenta).
- Texto plano con `**negrita**` y `[texto](enlace)`; HTML nunca.
- Título de 60 caracteres con la marca y descripción de 70 a 155, como cualquier página.

Lo que ningún validador ve y es de quien escribe: distinguir **propuesto** de **aprobado**, decir lo que
no se sabe, no acusar a nadie y no sacar una conclusión que ninguna fuente dice.

Los bloques de una sección son `text`, `list`, `steps`, `table`, `note`, `stats`, `cards` (opciones con
foto), `norm` (la frase textual de una norma) y `calculator` (un precio antes y después, o un porcentaje
sobre lo que paga hoy quien lee). Son los mismos de las guías y las páginas en JSON: `CONTENIDO_SIN_BUILD.md`.

## Adónde sale cada nota

| Lugar | Cómo |
|---|---|
| `/actualidad/<slug>` | `components/actualidad/NotaArticle.vue` sobre `<ContentPage>`, con `NewsArticle` |
| `/actualidad` | la lista, de la más nueva a la más vieja |
| `/feeds/actualidad.xml` | RSS público (`RSS_FEEDS.md`) |
| X | si trae `tweet`, durante las 24 h siguientes a publicarse (`X_FEED.md`) |
| Sitemap | automático, con su `lastmod` |
| `GET /api/actualidad?tema=<tema>&limit=` | JSON abierto (CORS `*`), con las fuentes de cada nota |

`GET /api/actualidad?tema=seguridad` es el punto de contacto con checkleaked.cc: su radar de brechas
puede leer los casos de Uruguay como un titular más y llegar a las fuentes originales, que son las que
cuentan. No hay código compartido entre los dos sitios.

## El token

`POST /api/actualidad/publish` y `/withdraw` piden la cabecera `x-actualidad-token`: HMAC-SHA256 del
token de administración del app con la etiqueta `cambio-uruguay/actualidad-publish/v1` (el mismo
esquema que `TIKTOK_DEMAND.md`). Quien lo tiene puede publicar y retirar notas y nada más; rotar el
token de administración lo rota también. Sin el token correcto la ruta contesta 404. El script lo lee de
`~/.secrets/cambio-actualidad.token` (`ACTUALIDAD_TOKEN_FILE` lo cambia).

## Medir

La familia está en `docs/seo/experiments.json` (`actualidad-como-te-afecta`) y en `CONTENIDO_BUCKETS`.
