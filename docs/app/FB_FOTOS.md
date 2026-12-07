# Fotos y texto de los avisos de Facebook Marketplace

Job `currency-fb-photos` (`sync_fb_photos.ts`, cada hora a los :41) → APP DB `fbitemphotos` → `GET /api/facebook/aviso/<id>` → la vista rápida de todos los directorios (`app/components/directory/QuickView.vue`).

## Por qué

La tarjeta de búsqueda de Marketplace trae **una** foto recortada a 261×261 y nada más. Medido el 7/12/2026 sobre un tractor (aviso 1329047755356899): la ficha del aviso trae todas las fotos a 960 px de lado largo, la descripción del vendedor, el estado («Usado - Como nuevo») y la marca. La vista rápida mostraba una foto borrosa y ningún texto, y la única salida era Facebook, que pide iniciar sesión.

## Las fotos se copian, no se enlazan

Las URLs de las fotos de Facebook están firmadas (`oh=`) y vencen en unos cuatro días (`oe=`). Un directorio que muestra un aviso durante semanas no puede enlazarlas. Por eso el job las copia una vez al bucket B2 `cambio-uruguay-fotos`, y el sitio las sirve desde:

```
https://fotos.cambio-uruguay.com/fb/<id del aviso>/<sha1 de 16>.jpg
```

- Cloudflare tiene dos reglas: una reescribe la ruta a `/file/cambio-uruguay-fotos/<nombre>` del host de B2, y la otra guarda en caché las respuestas 200 en el borde. B2 cobra cero de salida hacia Cloudflare.
- El nombre lleva el hash del contenido, así que un nombre nunca cambia de bytes y se puede cachear para siempre. Una relectura que encuentra la misma foto no sube nada.
- Las fotos se guardan como vienen (JPEG de 960 px, entre 60 y 200 KB), sin recodificar. El VPS es CentOS 7, `sharp` no carga ahí, y recodificar con `jpeg-js` sólo las empeoraría.
- Sólo se descarga desde `*.fbcdn.net` por https, sin seguir redirecciones. Hasta 12 fotos por aviso, cada una entre 2 KB y 6 MB, con la firma de bytes de JPEG, PNG o WebP.

### Claves

- La clave del `.env` del VPS (`FB_PHOTOS_B2_KEY_ID`, `FB_PHOTOS_B2_APP_KEY`, `FB_PHOTOS_B2_BUCKET_ID`, `FB_PHOTOS_B2_BUCKET`) sólo puede tocar ese bucket: listar, leer, escribir y borrar.
- La clave maestra de la cuenta B2 nunca sale de la máquina del dueño.
- Sin esas cuatro variables, el job sale sin hacer nada.

## La cola

`classes/fbphotos/queue.ts` lee una ficha por pedido con la sesión de Facebook que comparten otros cuatro jobs, en este orden:

1. **Lo que un visitante abrió en la vista rápida en los últimos 7 días.**
   - El app escribe `requestedAt` al pedir `/api/facebook/aviso/<id>`.
   - Sólo cuenta si algún directorio publica el aviso: cualquiera puede pedir cualquier id.
2. **Avisos nunca leídos**, por tramo y después del más nuevo al más viejo.
   - Tramo 1: cortadoras, monopatines y bicis, motos.
   - Tramo 2: computadoras.
   - Tramo 3: autos y equipar.
   - Medido el 7/12: unos 23.000 avisos de Facebook publicados, 13.555 de ellos en equipar.
3. **Relecturas**, una vez por mes, la más vieja primero.

Reglas que valen para toda la cola:

- Un aviso vendido, reservado, pausado u oculto queda `gone` y no se vuelve a leer.
- Una lectura fallida espera 1, 3 y 7 días, y después 30.
- Una página sin el aviso cuenta como falla, y también un aviso vivo del que no se pudo copiar ninguna foto. Una falla nunca borra lo que guardó una lectura anterior.

Presupuesto por corrida:

- Cada 15 minutos (`11-59/15`), 40 fichas por corrida (`FB_PHOTOS_MAX`), separadas por 4 s (`FB_PHOTOS_GAP_MS`): hasta 160 por hora. Hasta el 7/12 era una vez por hora, y a 40 por hora los 24.734 avisos de la primera corrida tardaban ~26 días.
- Tope de 11 minutos (`FB_PHOTOS_MINUTES`) que incluye la última copia y la poda: pm2 mata en el tic siguiente la corrida que sigue viva. Se dejan de abrir fichas un minuto antes del tope; la poda que no entra queda para la corrida siguiente.
- La copia al bucket de un aviso corre mientras carga la ficha siguiente (no toca Facebook). Medido el 7/12, cada aviso llevaba ~21 s en fila: carga, 6 s de espera, la copia de sus fotos y 4 s de pausa.
- **Corte por bloqueo** (`ReadBreaker`, `classes/fbphotos/queue.ts`): una de cada veinte fichas vuelve sin el aviso, así que una falla suelta no dice nada; cuatro seguidas cortan la corrida y pausan las siguientes 2 horas. Una sesión perdida (login o checkpoint) las pausa 6 horas. La pausa vive en `fbitemphotometas` (`key: state`, `pausedUntil`) y el resumen del log la muestra. Seguir leyendo durante un freno blando es lo que lo convierte en checkpoint, y la sesión de respaldo es el perfil del dueño.
- Si falla guardar (bucket o base), deja de leer: una ficha leída y no guardada es una lectura de Facebook gastada.
- Usa primero la sesión de **respaldo**. Abre fichas sueltas sin el candado de listas, como `currency-rentals-detail`.

Las fuentes de la lista están en `classes/fbphotos/sources.ts`:

- `equiparlistings`, `movilidadlistings` y `cortacespedlistings` guardan filas que la página ya no muestra, así que cuentan sólo las vistas en los últimos días.
- Los catálogos (`carcatalog`, `computercatalog`, `motocatalog`) tienen sólo lo publicado.

## Poda

Las fotos de un aviso que ningún directorio publica se borran del bucket, junto con su documento, cuando nadie lo pidió ni lo leyó en 14 días. La poda corre sólo si se cumplen las dos condiciones:

- contestaron todas las colecciones;
- la lista no cayó más del 40 % respecto de la corrida anterior (`fbitemphotometas`, `key: state`).

Un tropiezo de la base no se lee como «ya no se publica nada».

Una relectura que reemplaza fotos borra las viejas.

## Qué se guarda y qué no

- **Se guardan:**
  - las fotos;
  - la descripción, saneada con `rentalDescription`: sin teléfonos, correos, enlaces ni usuarios, hasta 2.000 caracteres;
  - el estado, con la clave de Facebook y el texto que imprime;
  - la marca (atributo «Marca»);
  - las marcas de vendido y pausado.
- **Nunca se guarda:**
  - el vendedor ni su perfil;
  - el pin del mapa;
  - un contacto.

La ficha se lee con `classes/facebook/item.ts`, que es el mismo lector de nodo de aviso que usan alquileres (`classes/rentals/facebookDetail.ts`), computadoras y armadores. Antes del 7/12 cada uno tenía su propia prueba de «éste es el nodo del aviso».

## La vista rápida

La vista rápida pide `/api/facebook/aviso/<id>` cuando el aviso es de Facebook (lo detecta por la URL de `externalHref`). Muestra:

- todas las fotos, con flechas, contador y miniaturas;
- «Lo que dice el vendedor»;
- el estado y la marca.

Mientras el aviso no se leyó, la vista rápida muestra lo que trae la tarjeta, y el pedido pone el aviso primero en la cola de la corrida siguiente.

### Lo que el texto dice y la tarjeta no

Desde el 7/12/2026 la vista rápida lee la descripción contra el precio de la tarjeta (`cardPrice` del modelo, `app/utils/sellerText.ts`) y CITA al vendedor en un aviso arriba del precio:

- **otro precio**: un monto con moneda escrita que no coincide con la tarjeta, ni en la misma moneda (±3 %) ni en la otra (entre 30 y 50 pesos por dólar). «Precio $28000 no bajo» con la tarjeta a $ 26.000;
- **«para repuesto»** o «se vende por partes»;
- **«no prende»**, «no funciona», «a reparar»;
- **«VENDIDO»** o «ya está vendido» en el texto, si Facebook todavía no lo marcó.

Precisión sobre recall, como el riesgo declarado de autos: lo negado o condicional no cuenta («no le falla nada», «no vendo partes», «si no funciona te devuelvo», «el más vendido»). Y el precio de otra cosa tampoco: en la primera medición, sobre 88 fichas, tres de cuatro «otro precio» eran precios de compra o de lista («$37.000 me valió», «vale 850 dólares», «su valor en el mercado es de 990USD. Pido 25 mil»). Con esas guardas quedaron dos hallazgos y los dos eran reales. Cualquier monto, con moneda o sin ella, que coincide con la tarjeta cuenta como acuerdo.

Se calcula en el navegador sobre la descripción que ya se sirve: no hay campo nuevo en la base y vale para lo ya leído.

## Comandos

- `node dist/sync_fb_photos.js --dry-run` lee 5 fichas y muestra qué guardaría, sin tocar el bucket ni la base.
