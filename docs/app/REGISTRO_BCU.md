# Registro del BCU: agentes habilitados para cambiar moneda

Desde el 2026-12-11. Código en `classes/bcuregistry/`, job `sync_bcu_registry.ts` (pm2 `currency-bcu-registry`, diario 11:19 UTC), ruta `GET /bcu-registry` del API.

## Qué lee

La Superintendencia de Servicios Financieros publica dos listas de instituciones que pueden comprar y vender moneda al público:

- **Casas de cambio**: `casas_cambio.aspx` (43 el 2026-12-11).
- **Empresas de servicios financieros**: `emp_Serv_Fin_Lst.aspx` (18 el 2026-12-11). Muchas casas conocidas están acá y no en la primera (Gales, Cambilex, Varlix, Indumex, Cambio 18, La Favorita, Aeromar, Fortex, Sir).

Las listas son grillas de ASP.NET **paginadas de a 30 por postback** (`__doPostBack(grilla, 'Page$2')`): sin seguir el postback se pierden las 13 últimas casas de cambio. De cada institución se lee su ficha (`InformacionInstitucion.aspx?nroinst=N`: nombre de fantasía, dirección, teléfono, web, correo y la tabla de sucursales) y cada sucursal (`RegistrosHandler.ashx?op=getsucursalbynroinstitucionandnrosucursal`, JSON sin coordenadas). Los ids de las etiquetas de la ficha cambian de prefijo con cada edición del sitio (`ctl63` → `ctl66`), así que se buscan por sufijo. El TLS va por `bcuAgent()` (intermedias embebidas).

## Qué guarda (base del backend `cambio-uy`)

- `bcu_registry`: una institución por documento, con sus sucursales, el origen del sitio que la sigue (`origin`, leído del campo `bcu` de cada scraper) y fechas (`firstSeenAt`, `removedAt`, y por sucursal `firstSeenAt`, `closedSeenAt`, `geo`).
- `bcu_registry_events`: el historial, sólo se agrega: `institution_added|removed|returned|changed`, `branch_opened|closed|reopened|moved`.
- `bcu_registry_meta`: última lectura, conteos, fichas que fallaron y el resultado de la sincronización de `bcu_suc`.

**La ausencia no es un veredicto salvo con lectura completa** (`diff.ts`): una institución se da de baja sólo si su lista se leyó entera y trajo al menos el 60 % de las activas guardadas; una sucursal se cierra sólo si la ficha y todas sus sucursales se leyeron, y una ficha que vuelve sin sucursales no cierra ninguna. La primera corrida es la línea de base y no escribe eventos.

## El mapa

Hasta este job, `bcu_suc` (lo que dibuja `/mapa` y las páginas de sucursales) sólo se actualizaba cuando una persona corría `npm run get_locations`, y una sucursal nueva entraba sin coordenadas, o sea invisible en el mapa. Ahora el job:

1. escribe `bcu_suc` de cada casa seguida con la MISMA reconciliación de `get_locations` (`Cambio.applyBcuBranches`), sin volver a pedir las sucursales; las instituciones seguidas que no están en las dos listas (los bancos) siguen con `getLocations()`;
2. geocodifica las sucursales sin punto por el proxy de Google del sitio, hasta 60 por corrida, con la regla de alquileres (`acceptGeocode`) más una propia: el departamento de la respuesta tiene que ser el del BCU. Una sucursal que no pasa se reintenta a los 30 días; una mudanza borra el punto, también el de `bcu_suc` (hasta el 22/12/2026 se volvía a tomar de ahí el del local viejo: Indumex Colonia siguió dibujada en el shopping después de pasar a la terminal). Sin mudanza, nunca pisa coordenadas cargadas a mano;
3. escribe en `bcu_suc` los `pins` de `research.json`, que le ganan a cualquier otro punto. Un pin con `checkedAt` anterior a la última mudanza (`movedAt` de la sucursal) deja de valer. Un pin también **reabre** una sucursal cerrada a mano en `bcu_suc` antes de su `checkedAt` (`reopenedByPin`): esos cierres los respeta la reconciliación para siempre, y el 23/12/2026 tapaban siete locales que el BCU y la web de su casa listan (Gales 11 y 16, Indumex 7, 9 y 15, Cambio Sir 1, Aguerrebere 6).

Los `pins` sólo alcanzan a las casas de las dos listas. Un punto mal cargado de un banco, OCA o Cambilex se corrige en `PLACE_CORRECTIONS` de `app/utils/branchCorrections.ts`, con el valor equivocado observado (si la fuente lo cambia, la corrección deja de aplicar), y `/api/locations` no dibuja ningún punto fuera de Uruguay.

## Lo que el BCU no dice: `research.json`

`classes/bcuregistry/research.json` guarda, por `nroinst`, la marca con la que atiende al público, su web y redes, si publica la cotización y dónde (`ratesSource`), si sigue abierta y si atiende al público. Lo mantiene la tarea programada «Casas-Cambio-Guardian» de la OMEN 15 (`scripts/agente-casas/prompt.md`) por PR; `research.ts` y `tests/bcuregistry/misc.test.ts` lo validan. La ruta lo une a cada institución.

**Lo que ya salió del registro (11/12/2026).** De las 20 instituciones habilitadas que el sitio no seguía, siete publican su pizarra en HTML y pasaron a ser orígenes con cotización: Iberia (2470), Delta (2564), Monex (2450), Nixus (2587), Brimar (2460), Bacacay (2575) y VAL (2556), las siete sobre el lector común `classes/cambios/board.ts`. Avenida (2582) tiene un recuadro de cotización que no se mueve con el mercado y no se publica; las otras doce no publican pizarra legible (`research.json`). Sus sucursales entran al mapa en la corrida siguiente de `currency-bcu-registry`, que reconcilia `bcu_suc` por origen.

**El correo de cada sucursal (24/12/2026).** La fila del BCU trae `CorreoElectronico`; el sitio lo muestra en `/sucursales/<casa>/<depto>` y `/sucursal/<slug>` sólo para el BROU (110 de 119 filas, un buzón por sucursal, contrastado con las 73 que también publica ARCE en gub.uy). En las otras casas esa columna repite una dirección en todas las filas o tiene el correo de una persona, así que `branchEmail()` (`app/utils/branches.ts`) no la deja pasar. `GET /locations` la entrega como `email`.

**Un negocio cerrado sale del mapa por `research.json`, no por faltar en el BCU.** La reconciliación sólo ve a las instituciones listadas, así que una casa que salió de las listas dejaba su sucursal dibujada para siempre (Cambio Pampex, Gabriel Pereira 3150, hasta el 11/12/2026). Faltar en el BCU no prueba nada —puede estar habilitada con otro nombre, como la sucursal de Baluma que figura como «Cambio Enjoy»—, así que la regla es la del dueño: se apaga sólo si el negocio dejó de existir, con la fuente en `notes`. Una entrada con `status: "closed"` y `origin` hace que `currency-bcu-registry` pase a `status: 0` (`closedSource: "research"`) todas las sucursales de ese origen, siempre que no tenga scraper activo (`closedResearchOrigins`).

## Hallazgos de la primera lectura (2026-12-11)

- 11 casas de cambio y 9 empresas de servicios financieros habilitadas que el sitio no seguía.
- Cuatro orígenes del sitio cuya institución ya no figura en el registro (ficha vacía): `cambio_argentino` (2555) y `cambio_pampex` (2948), activos, y `aspen` (2466) y `cambio_vexel` (2562), ya apagados.
- Fichas con datos viejos: Cambio Galimir figura activa con su única sucursal «cerrada por Covid-19» desde 2021.
- `bcu_details.ts` buscaba las etiquetas con el prefijo `ctl63`, que el BCU ya cambió: devolvía vacío.

## Correr a mano

`npm run bcu_registry -- --dry-run` lee y compara sin escribir. **Ojo: el `.env` local apunta a la base de producción**; sin `--dry-run` escribe en ella.
