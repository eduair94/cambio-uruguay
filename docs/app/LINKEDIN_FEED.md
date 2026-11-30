# El post diario de LinkedIn (`/feeds/linkedin.xml`)

Un post por día en el perfil personal de LinkedIn del dueño del sitio, armado por IFTTT a partir de
un feed RSS que sirve el app. Sin job de pm2, sin base de datos y sin modelo de lenguaje.

- Feed: `https://cambio-uruguay.com/feeds/linkedin.xml` (`app/server/routes/feeds/linkedin.xml.ts`).
- Textos y lógica: `app/utils/linkedinPosts.ts`. Datos en vivo del lunes: `app/server/utils/linkedinUsd.ts`.
- Test: `app/tests/unit/linkedinPosts.test.ts`.

## Qué publica cada día

| Día | Post |
|---|---|
| Fecha de temporada (`LINKEDIN_SEASONAL`, `MM-DD`) | ese post (hoy: aguinaldo de junio y de diciembre) |
| El día siguiente al que el job escribe un informe del termómetro del mercado | ese informe (`termometroPost`): hasta cinco titulares tal como los escribió el job, con enlace a `/termometro-del-mercado-uruguay/<AAAA-MM>`. Una vez por mes; sus cifras son las del informe congelado, que no se reescribe |
| Lunes | el dólar con números de esa mañana: venta más baja, mejor compra, BROU y la diferencia sobre US$ 1.000. Tres redacciones que rotan por semana |
| Cualquier otro día, o un lunes sin datos confiables | el siguiente de `LINKEDIN_POSTS` (47 posts, casi siete semanas sin repetir) |

El ítem del día aparece a las **9:00 de Montevideo** (12:00 UTC); antes de esa hora el feed sigue
mostrando el de ayer. El feed tiene **un solo ítem** y su `guid` es la fecha
(`cambio-uruguay-linkedin-AAAA-MM-DD`): IFTTT dispara una vez por `guid` nuevo, así que corregir
el texto de un día que ya salió no lo vuelve a publicar.

### Por qué los textos están escritos a mano

El pedido fue "que no suene a IA". Lo que delata a un texto generado es el patrón entero (pregunta
retórica de apertura, raya, tres adjetivos, emoji, moraleja), y un modelo llamado todos los días lo
repite. El test vigila las marcas más obvias (raya, `¡`, hashtags, emoji, "sabías que", "no solo",
"clave" como adjetivo, "aquí"...) y que ningún post fijo traiga `$` ni `%`.

### Regla para agregar un post

Igual que `bots/src/format/promos.ts`: cada afirmación tiene que estar en la página enlazada y ser
**estable** (mecanismos, no montos ni fechas). Sale bajo el nombre de una persona y LinkedIn no deja
corregir sin que se note. Entre 150 y 900 caracteres, la primera línea es el gancho (LinkedIn corta
con "ver más" cerca de los 210), voseo, sin URL en el texto (la agrega `linkedinMessage`). Agregar al
final de la lista no cambia lo que sale los días anteriores, pero sí corre la rotación de los
siguientes: no importa, el `guid` es la fecha.

### Las guardas del lunes

El número sale publicado bajo un nombre propio, así que el post en vivo se cae a la rotación ante
cualquier duda (`summarizeUsd` devuelve `null`):

- sin el reporte de `GET /frozen-quotes` no hay post en vivo. **Medido el 12/11/2026**: una casa con
  la venta del dólar quieta hacía 120 días quedaba primera por más de un peso;
- menos de 10 casas utilizables, filas de más de 4 días, BCU y cotizaciones especiales afuera;
- una mejor compra mayor o igual a la venta más baja (arbitraje gratis = dato roto);
- una venta más baja a más de 10 % por debajo del BROU (coma corrida).

Si la diferencia contra el BROU es menor a $ 100 sobre US$ 1.000, el post no compara contra el BROU.

## Cómo armar el applet en IFTTT (una vez)

La [API de IFTTT](https://ifttt.com/docs/api_reference) **no sirve para esto**: es el protocolo que
implementa el dueño de un servicio para que IFTTT lo llame, no una forma de crear applets o publicar.
El camino es un applet común. **El applet ya existe** (creado el 12/11/2026): "Post diario de
cambio-uruguay.com en LinkedIn", <https://ifttt.com/applets/tRmuXzx6>, con "AI Action assist"
APAGADO (si se prende, IFTTT reescribe cada post con IA) y "Notify me if this fails to run"
prendido. IFTTT cobra en créditos: 20 el trigger + 20 la acción por post. La cuenta consulta el
feed cada 5 minutos (Pro); en el plan gratis es cada hora.

Para rearmarlo desde cero (modo *Classic*, no *Chat*):

1. Entrar a <https://ifttt.com/create>.
2. **If This** → buscar **RSS Feed** → **New feed item** → Feed URL:
   `https://cambio-uruguay.com/feeds/linkedin.xml` → *Create trigger*. (No usar "New feed item
   matches", que filtra por palabra.)
3. **Then That** → buscar **LinkedIn** → *Connect* (pide entrar con la cuenta de LinkedIn) →
   **Share an update with image** → mensaje sólo `{{EntryContent}}` (borrar lo que IFTTT precarga)
   e imagen `{{EntryImageUrl}}` → *Create action*.
   - **Desde el 28/11/2026 cada post lleva su tarjeta** (`docs/app/SOCIAL_CARDS.md`): un grabado
     dibujado para ese post con su primera oración encima (el lunes, las cifras del dólar). El feed
     la trae en `enclosure` y `media:content`; sin `SOCIAL_CARD_SECRET` en `app/.env`, vuelve a la
     OG image de la página.
   - No usar **Share a link**: el texto ya trae la URL al pie y quedaría duplicada.
4. *Continue* → nombre del applet → apagar "Receive notifications when this Applet runs" → *Finish*.

IFTTT no publica los ítems que ya estaban en el feed al crear el applet: el primer post sale con el
primer `guid` nuevo, a las 9 del día siguiente (con la lectura cada 5 minutos, antes de las 9:10).

**A revisar con el primer post**: que LinkedIn respete los saltos de línea de `{{EntryContent}}`. El
texto va en CDATA con saltos reales; si IFTTT los aplana, el post se lee igual pero en un solo
bloque.

## Cómo se mide

Los enlaces van **sin UTM** a propósito: un `?utm_source=...&utm_medium=...` largo al pie de un
post personal es la marca más visible de que lo publicó un robot. LinkedIn envuelve los enlaces en
`lnkd.in`, así que GA4 los cuenta como referencia de `linkedin.com` / `lnkd.in`
(*Adquisición de tráfico → Fuente / medio de la sesión*). Lo que abre la app de LinkedIn en su
navegador interno puede llegar sin referrer y caer en "direct".

No lleva fila en `docs/seo/experiments.json`: esa medición es la porción de clics de Search
Console por ruta, y esto no cambia nada de lo que ve Google; además rota por decenas de rutas.

## Probar el feed

```bash
curl -s https://cambio-uruguay.com/feeds/linkedin.xml
curl -sI https://cambio-uruguay.com/feeds/linkedin.xml   # HEAD también responde (sin sufijo .get)
```

Cabeceras: `application/rss+xml`, `x-robots-tag: noindex` (no es una página) y
`linkedinFeedCacheControl(now)`: `s-maxage` = segundos hasta las próximas 9 de Montevideo (mínimo
60, máximo un día), con `stale-while-revalidate` y `stale-if-error` de un día, **sin
`must-revalidate`**.

### La caché del borde (por qué IFTTT no depende del origen)

El 12/11/2026 a las 17:01 UTC el origen se trabó dos minutos (97 respuestas 499/503 en todo el
sitio, VPS compartido) e IFTTT marcó el applet con "The service took too long to respond": el log
de nginx (`/usr/local/apache/domlogs/cambio-uruguay.com.log`) muestra la consulta de
`IFTTT/1.0` de ese minuto como 499, y todas las demás en 200. El feed salía `cf-cache-status:
DYNAMIC` porque la regla de páginas de Cloudflare excluye las rutas con extensión.

Desde ese día hay una Cache Rule propia (`starts_with(http.request.uri.path, "/feeds/")`,
`edge_ttl: bypass_by_default`, la misma postura que las demás: guarda sólo si el origen manda
`s-maxage`).

**Medido el mismo día con `s-maxage=300`: al vencer, Cloudflare responde `EXPIRED`** (va al origen
en el acto y espera); no sirve la copia vieja mientras revalida, aunque el origen mande
`stale-while-revalidate`. Con vencimientos cada 5 minutos, la mitad de las consultas de IFTTT
seguían llegando al origen. Por eso `s-maxage` dura exactamente hasta el próximo cambio del post:
una consulta por día llega al origen (la primera después de las 9), y si justo esa cae en un
momento trabado, IFTTT la reintenta a los 5 minutos sin perder el post. Un deploy del app purga
todo el borde (`purge_everything` en `deploy.sh`): la consulta siguiente vuelve a llenar la copia.

Se verifica con `cf-cache-status: HIT` y un `Age` que crece durante el día, y en el log de nginx:
las consultas de `IFTTT/1.0` dejan de aparecer salvo una por día o después de un deploy.

**No alcanzó** (y por eso existe la sección siguiente): el 30/11/2026 IFTTT volvió a marcar el
applet dos veces (16:32 y 20:17 UTC) con "The service took too long to respond". Ese día el feed
llegó **19 veces al origen**: la copia del borde es por colo (IFTTT pregunta desde Virginia), cada
deploy del app la borra con `purge_everything` (hubo muchos) y el lunes cada llegada hace tres
lecturas al backend. El origen, un Nuxt en un VPS compartido con carga 12, tardaba hasta 4,8 s
desde afuera y hasta 1,6 s en servir `robots.txt` desde adentro; esos minutos tenían 499 y 502.

### El Worker de los feeds (desde el 30/11/2026)

`cloudflare/feeds-worker/worker.js`, Worker `cambio-uruguay-feeds` en la ruta
`cambio-uruguay.com/feeds/*`. **IFTTT nunca espera al origen**: cada feed (`linkedin.xml`,
`x.xml`, `videos.xml`) tiene un Durable Object que guarda la última copia buena y contesta con
ella (~200 ms desde Montevideo). El Durable Object se relee solo con una alarma cada `s-maxage` del
origen, acotado a 30 s–5 min, y también cuando un pedido encuentra la copia vencida (sin esperarla).

- Una respuesta que no es un RSS completo (200, XML, abre `<rss` y cierra `</rss>`) **no pisa** la
  copia buena: queda en `x-feed-last-error` y se reintenta al minuto. Lo peor que puede pasar con
  el origen caído es un ítem unos minutos tarde, nunca un timeout.
- Ninguna purga lo borra y es uno solo para todo el mundo (no por colo).
- La lectura del Durable Object lleva la cabecera `x-cambio-feeds-refresh: 1`: sin ella vuelve a
  entrar al mismo Worker y se espera a sí misma hasta el timeout (pasó al subirlo: 9,2 s por
  pedido). Con ella el Worker la deja seguir, pasa por la Cache Rule de `/feeds/*` y respeta el
  `s-maxage` de arriba; el `EXPIRED` del borde ahora lo espera esa lectura en segundo plano.
- Si el Durable Object falla o no tiene copia y el origen no contesta en 9 s, el Worker pasa el
  pedido al origen como antes.
- Cabeceras para medir: `x-feed-source: durable-object`, `x-feed-age` (segundos desde la última
  lectura buena), `x-feed-fetched-at`, `x-feed-last-error(-at)`. Un `x-feed-age` de más de unos
  minutos quiere decir que el origen no está devolviendo el feed.

Subirlo y probarlo (desde la raíz, con `CLOUDFLARE_TOKEN` del `.env`, el token con permiso de
Workers; **no corre en CI**, los secretos de Actions se filtraron el 30/11/2026):

```bash
npm run feeds_worker            # sube, engancha la ruta y exige que los tres salgan del DO
npm run feeds_worker -- --check # sólo la prueba
npm run feeds_worker -- --rollback  # saca la ruta: los feeds vuelven a salir del origen
```

Un cambio en un feed del app (`app/server/routes/feeds/*`) no necesita tocar el Worker: el
contenido sigue saliendo del origen, el Worker sólo lo guarda. Un feed NUEVO sí: hay que sumarlo a
`FEEDS` en `worker.js` y volver a subirlo, o sale del origen como antes. Lo vigila
`tests/cloudflare/feeds_worker.test.ts`, que también falla si un feed de `app/server/routes/feeds/`
no está en `FEEDS`.
