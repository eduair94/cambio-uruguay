# Computadoras usadas: selección múltiple, filtro de placa y orden por rendimiento

Pedido del dueño (18/12/2026), sobre `/computadoras-usadas-uruguay` (notebooks, PCs, all-in-one,
mini PC y piezas): «permitir selecciones múltiples en los filtros, agregar filtro por GPU (RTX 5050,
etc.) y ordenamiento de mejor a peor, siguiendo criterios vinculados al rendimiento esperado en base
a los componentes utilizados».

## Cómo estaba

- Cada filtro del panel aceptaba un solo valor: una marca, un tipo, un departamento.
- «Placa de video» filtraba por `gpuSlug`, la identidad de pieza (`gpu:rtx-3060`). El lector no le
  pone identidad de pieza a la placa de una notebook (no es la de escritorio y no se vende suelta),
  así que una notebook con RTX 5050 no se podía filtrar por su placa.
- Los órdenes eran por precio, fecha, relación contra la referencia, ahorro, RAM, año del
  procesador y disco. Ninguno junta las piezas.

## Enfoques

**Varios valores por filtro.**

1. *Listas en la consulta (`string[]`)*, como autos. Cambia el tipo de `ComputerQuery` en unos
   cuarenta lugares, los tests, el MCP y los enlaces del informe.
2. *El mismo texto, con comas* (elegido). `marcaEquipo=HP,Lenovo`; un valor solo es exactamente el
   texto de siempre, así que nada de lo que ya enlaza al directorio cambia. La normalización valida,
   saca repetidos y fija el orden; `computerList()` da la lista donde hace falta.
3. *Parámetro repetido en la URL* (`?gpu=a&gpu=b`). Se acepta al leer (es lo que un formulario
   mandaría), pero la URL canónica es la de comas: una sola forma por selección.

**Filtro por placa.**

1. *Ponerle identidad de pieza a la placa de notebook.* Mezclaría la notebook con la pieza suelta en
   la tabla de componentes y en la valuación, que es justo lo que el lector evita.
2. *Un campo nuevo por fila, `gpuModel`* (elegido): el modelo como lo nombra el aviso, igual para
   notebook y PC, sin la memoria. Filtro `gpu`, faceta `gpuModels`. `placa` queda como parámetro de
   enlace.
3. *Buscar el nombre en el título* (lo que hace hoy el informe de notebooks). No cuenta opciones, no
   distingue «3050» de «3050 Ti» y pierde los avisos que dicen la placa en la descripción.

**Orden por rendimiento.**

1. *Copiar un ranking de benchmarks por modelo.* PassMark lo prohíbe; el lector además no siempre
   tiene el modelo exacto.
2. *Blender Open Data* (libre): medición por modelo, pero cubre mal las notebooks viejas y obliga a
   un job nuevo que lo baje y lo cruce. Queda como mejora.
3. *Índice propio por gama y generación, calculado en el job* (elegido): tablas chicas de niveles
   aproximados (procesador por familia, generación y clase U/H/escritorio; placa por modelo),
   combinadas con pesos fijos y guardadas en la fila. Se ordena en Mongo, se pagina y se puede
   explicar en una oración.

## Diseño

- Backend (`classes/computadoras/`): `gpuModelSlug()` en `gpu.ts`; `performance.ts` con
  `performanceOf(specs)` → `{ score, cpu, gpu, ram, storage, approx } | null`; `catalog.ts` escribe
  `gpuModel` y `performance` en cada fila. Las colecciones son `strict: false` y el catálogo se
  reescribe entero cada hora: no hay migración.
- Índice: 0–100, pesos 45/40/10/5 (procesador, placa, memoria, disco), escala de raíz. Lo no
  declarado cuenta como lo más básico; procesador sólo por familia = el más viejo de la familia,
  marcado `approx`; sin procesador ni placa dedicada, `null`.
- App (`app/utils/computadoras.ts`): `COMPUTER_MULTI_KEYS`, normalización de listas, `computerMatch`
  con `$in`, chips unidos con « o », parámetro `gpu`, faceta `gpuModels`, orden `rendimiento`
  (`performance.score` descendente, después precio y slug). Los avisos sin índice no se excluyen:
  van al final.
- Panel (`components/computadoras/Filters.vue`): `VSelect multiple chips` (el patrón de
  «Combustible» en autos) y `VAutocomplete` para la placa. «Piezas» y «Computadoras y piezas»
  reemplazan la selección de tipos; cambiar de marca vacía la línea.
- La tarjeta muestra «Rendimiento estimado: N de 100» sólo con ese orden; vista rápida y ficha,
  siempre. La página explica el índice junto al orden y en «Cómo leer estos datos».

## Fuera de alcance

- El MCP y la skill (`mcp/`): siguen mandando un valor por filtro, que sigue valiendo. Sumarles el
  orden por rendimiento es un cambio aparte, con su propio despliegue.
- Las oportunidades (`/oportunidades-computadoras-usadas-uruguay`), que tienen su propia consulta.
- Filtros de mínimos (RAM, disco, memoria de video, año): un mínimo ya incluye lo de arriba.

## Verificación

- `tests/computadoras/performance.test.ts` (orden entre gamas, generaciones y clases; pisos;
  `approx`; `null`) y `catalog.test.ts` (los dos campos en la fila).
- `app/tests/unit/computadoras.test.ts` (normalización, filtro de Mongo y su evaluador en memoria,
  chips, faceta, orden), `computadorasFilters.test.ts` (el panel compilado: ida y vuelta de listas,
  vistas enteras, línea por marca, placa de enlace), `computadorasApi.test.ts`.
