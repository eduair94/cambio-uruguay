# Logos de los comercios de /descuentos-con-tarjeta-uruguay

Desde el 21/12/2026 cada fila de la lista del mapa lleva el logo de la marca a la izquierda. Sin
logo, la fila dibuja el ícono del rubro, que es el mismo que usa su pin.

## De dónde sale

El job `currency-bankos-logos` (`sync_bankos_logos.ts`, todos los días a las 02:57 UTC) prueba
tres fuentes en orden y se queda con la primera imagen que pasa el filtro:

1. **Instagram**, leído por la API de Instagram del dueño (`igapi.checkleaked.com`), con la foto de
   perfil en alta resolución. Las cuentas salen de lo que `currency-bankos-brands` ya verificó, del
   Instagram que publica Tengui y del que trae Bankos. Si la marca no tiene ninguna, se busca por
   nombre. Esa búsqueda tiene un presupuesto propio por corrida y sólo cubre marcas con locales.
   Acepta una cuenta pública que cumpla dos condiciones:
   - su nombre es exactamente el de la marca, o su usuario es la marca más un sufijo conocido
     (`uy`, `oficial`, `montevideo`…);
   - dice que es de Uruguay: el país de la cuenta, `uy` en el usuario, un lugar uruguayo o `+598`
     en la bio, o un sitio `.uy`.

   Hace falta porque «ola poke» devuelve unas veinte cuentas de otros países. La foto vacía de
   Instagram (la que dice «anonymous_profile_pic») no cuenta.
2. **El sitio oficial**: el `logo` del JSON-LD del negocio o, si no hay, el ícono más grande que la
   página declara (`apple-touch-icon` o un `icon` de 96 px o más). Nunca un SVG ni el favicon
   chico. El sitio sale de la misma verificación, o del que publica Tengui si el dominio nombra a la
   marca. Las redes sociales y los agregadores no cuentan como sitio.
3. **El logo de Tengui**, que es el último recurso.

Una imagen se acepta si es JPEG, PNG o WebP, pesa entre 300 B y 2 MB, mide al menos 64 px de lado
y no es una franja (proporción de 3:1 o más). La elegida se **copia** al bucket propio
(`fotos.cambio-uruguay.com/logos/<carpeta>/<sha1>.<ext>`, nombre por contenido). Nunca se enlaza
la de Tengui: cada visita gastaría la cuota de su autor.

## Cuándo se relee

- Logo encontrado: a los 90 días.
- Marca sin logo: a los 30 días.
- Error: al día, a los 3 días y a los 14 días. Un error nunca borra un logo bueno.

Una marca vuelve antes a la cola si cambiaron sus fuentes: el nombre, las cuentas, los sitios o el
logo de Tengui (`inputs`). También vuelve si se salteó Instagram por falta de clave y la clave ya
existe. Cada corrida procesa 300 marcas en 25 minutos como máximo, y guarda cada una apenas la
resuelve.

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
