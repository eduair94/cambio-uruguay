# Logos de los comercios de /descuentos-con-tarjeta-uruguay

Desde el 21/12/2026 cada fila de la lista del mapa lleva el logo de la marca a la izquierda. Sin
logo, la fila dibuja el ícono del rubro, que es el mismo que usa su pin.

## De dónde sale

El job `currency-bankos-logos` (`sync_bankos_logos.ts`, cada 4 horas desde las 02:57 UTC, y al desplegar
un cambio suyo) recorre **todas** las marcas, sin tope, en dos pasadas.

**Primera pasada: lo que ya se sabe** (10 marcas a la vez, minutos). Se queda con la primera imagen
que pasa el filtro:

1. **Instagram**, la foto de perfil de la cuenta que `currency-bankos-brands` verificó, la que
   publica Tengui o la que trae Bankos. Se lee por la API de Instagram del dueño.
2. **El sitio oficial**: el `logo` del JSON-LD, el del encabezado de la página, el ícono más grande
   que declara o el de su `manifest`. Las redes y los agregadores no cuentan como sitio.
3. **El logo de Tengui**.
4. **El sitio que se llamaría como la marca** (`<nombre>.com.uy`, `<nombre>.uy`), sólo si no hay
   nada de lo anterior. Un modelo (`judge.ts`) compara el título y la descripción del sitio con el
   rubro y la dirección del comercio, y si duda no se usa. Medido el 21/12/2026 sobre 395 marcas sin
   ninguna fuente: 25 logos en 48 s.

**Segunda pasada: buscar por nombre en Instagram** (4 a la vez). Es para las que siguen sin logo.
La cuenta tiene que decir que es de Uruguay y el modelo tiene que confirmar que es el comercio:
«ola poke» devuelve unas veinte cuentas de otros países. La API tarda 45–55 s por búsqueda y 7–20 s
por perfil, y las lecturas van de a una cada 28 s (`READ_GAP_MS`, ~130 por hora) para cuidar las pocas
cuentas de la pila, que comparten otros proyectos. Con un 429 se espera lo que diga `Retry-After`. Una
vuelta entera de búsquedas son días, no horas: cada marca se guarda apenas se resuelve y, si el cron corta la
corrida, la siguiente sigue con las que quedaron (`pendingSearch`). Ocho fallas seguidas la pausan
diez minutos.

Un comercio chico sin Instagram ni sitio se queda con el ícono del rubro. Es lo esperado.

Una imagen se acepta si es JPEG, PNG, WebP o SVG, pesa entre 300 B y 2 MB y mide al menos 64 px de
lado. Un SVG, un logo apaisado o uno con fondo transparente se dibuja centrado en un cuadrado de
256 px (`raster.ts`): sobre blanco, o sobre la tinta del sitio si el logo es claro, así se ve igual
en los dos temas. Un SVG con letras sin trazar (`<text>`) se descarta, porque el dibujo sale sin
ellas. Un WebP se abre antes con `classes/media/webp.ts` (libwebp en WebAssembly), porque resvg no lo
lee. Los márgenes propios del archivo se recortan (`artworkBox`): a
64 px un logo con mucho aire no se lee. El fondo del cuadrado toma el color de ese margen. Una imagen
de menos de 64 px no se agranda: se descarta, igual que el ícono de la plataforma de la tienda (el
mono de Urutienda, el «No image» de Shopify: `isPlatformImage`). La imagen elegida se **copia** al bucket propio
(`fotos.cambio-uruguay.com/logos/<carpeta>/<sha1>.<ext>`, nombre por contenido). Nunca se enlaza la
de Tengui: cada visita gastaría la cuota de su autor.

## Cuándo se relee

- Logo encontrado: a los 90 días.
- Marca sin logo: a los 30 días.
- Error: al día, a los 3 días y a los 14 días. Ni un error ni un «no encontré» borran un logo bueno.

Una marca vuelve antes a la cola si cambiaron sus fuentes: el nombre, las cuentas, los sitios o el
logo de Tengui (`inputs`). También vuelve si se salteó Instagram por falta de clave y la clave ya
existe. Cuando el job aprende a buscar mejor se sube `LOGO_METHOD` (`types.ts`) y se vuelve a mirar
lo que se buscó con el método anterior.

Hasta el 21/12/2026 un WebP se copiaba tal cual, y un logo blanco sobre transparente no se veía en
tema claro. `reframeStored` pasa los WebP y PNG guardados por el encuadre actual una sola vez, desde la
copia propia (`framed`), sin volver a pedirlos. El que está vacío vuelve a la cola.

## La clave de Instagram

El sitio usa su **propia** clave de la API, nunca la del MCP del dueño. Se guarda en el secreto
`IGAPI_KEY` del repositorio. `deploy.yml` la pasa por la entrada de `deploy-backend.sh`, que la
escribe en `igapi_key` (archivo con permisos 0600, en `.gitignore` y en `KEEP` de `tidy-root`).
Sin el archivo, el job usa sólo el sitio y Tengui, y marca esas marcas para volver.

## Dónde se lee

La APP DB `bankosbrandlogos` tiene un documento por marca; el app lee sólo `status: "ok"`.
`app/server/utils/bankosBrandLogos.ts` arma un mapa en memoria con TTL de 30 min
(`app/server/utils/ttlCache.ts`, el mismo que usan los resúmenes) y `brandFactsFor` lo pone en
`brandFacts[brandId].logoUrl` de `/api/bankos/discounts`. `ownLogoUrl` rechaza toda URL que no sea
del bucket propio.

## Probarlo

```
node dist/sync_bankos_logos.js --dry-run     # 8 marcas, no copia ni escribe
node dist/sync_bankos_logos.js --limit=20
```

El `.env` local apunta a la base de producción: en local, sólo `--dry-run`.
