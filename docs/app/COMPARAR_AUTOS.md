# Comparar autos

Tres comparadores: avisos usados (abajo), modelos usados (`/comparar-autos-usados-uruguay`) y
eléctricos 0 km (al final).

## Avisos usados

`/autos-usados-uruguay/comparar` permite elegir hasta tres avisos del catálogo y compartir la selección.
El directorio, sus tarjetas y cada ficha enlazan al comparador. La página reutiliza los datos
publicados: no inventa puntajes ni declara ganador por precio o kilómetros.

- `?autos=carone-1,ml-MLU123456` conserva orden e identidad de los avisos. La selección vive en
  la URL, sin cuenta ni almacenamiento local. Sólo se aceptan claves públicas válidas, sin
  duplicados y hasta tres. La página es siempre `noindex, follow` y está fuera del menú y del sitemap
  (`EXCLUDED_ROUTES`): el hub indexable de "comparar autos usados" es `/comparar-autos-usados-uruguay`
  (compara MODELOS, #190), y la página de avisos lo enlaza arriba. Se llega desde el directorio, sus
  tarjetas y cada ficha.
- `GET /api/cars/compare-listings?autos=…` (no `/api/cars/compare`, que es la de modelos) hace una lectura acotada y usa la proyección y el saneamiento
  públicos existentes. Nunca expone teléfono, descripción privada, vendedor interno ni identidad.
  Una baja aparece como aviso faltante; un error de base devuelve 503, nunca una falsa baja.
- La tabla conserva precio y moneda publicados, notas de contado/entrega, advertencias y fecha
  de lectura. Distingue consumo declarado/estimado y equipamiento sí/no/desconocido. La ausencia
  de un equipo en la ficha no se interpreta como «no». Una lectura anterior a `freshDays` aparece
  como desactualizada, sin afirmar que el auto ya se vendió.
- `ShareButtons` recibe URL, título y resumen factual para el enlace corto y la tarjeta. El
  resumen omite montos con moneda inferida o advertencias de entrega/precio contradictorio. El
  enlace conserva los autos pero vuelve a consultar sus datos; la tarjeta es una captura y pide
  confirmar vigencia.

Lógica pura: `app/utils/carComparison.ts`. Texto en español, inglés y portugués:
`app/utils/carComparisonMessages.ts`. Pruebas: `carComparison.test.ts` y
`carComparisonApi.test.ts` (selección, faltantes, antigüedad, equipamiento, privacidad y fallos).

## Eléctricos 0 km: `/comparar-autos-electricos-uruguay`

BYD Yuan Plus, GAC Aion V, GWM ORA 5 y Geely EX5 (27/12/2026). Son modelos sin avisos usados
suficientes para el comparador de modelos, así que la ficha es un **catálogo escrito a mano** en
`app/utils/electricCarCompare.ts` (`EV_MODELS`) y sólo el precio es de hoy.

- **Precio**: `GET /api/cars/electricos-0km` lee `carnewcatalog` y da, por versión, el valor del medio
  de los avisos que la nombran (dos o más). Un aviso que nombra dos versiones, o ninguna, no cuenta. Sin
  avisos va `listUsd`, el precio del importador del día `ELECTRIC_CAR_COMPARE_VERIFIED_AT`, y la página
  lo dice.
- **Autonomía**: decide la que Autoblog Uruguay **midió** en los cuatro, no la declarada: los folletos
  mezclan NEDC y WLTP. Una versión con otra batería que la probada se estima a igual consumo y lleva «≈».
- **La respuesta** cuenta cuántas de las cosas que eligió el lector gana cada auto (`evAnswer`). No es
  un puntaje, y un empate se muestra como empate.
- **Patente**: la regla de 2027 de `patenteCalculator.ts` sobre el precio que se ve.
- **Estado en la URL**: `?modelos=byd-yuan-plus.luxury,gwm-5.high&importa=precio,ruta`.
- **Sumar un modelo**: una entrada en `EV_MODELS`, con prueba en ruta del mismo medio (sin ella no se
  puede comparar la autonomía), y revisar los textos fijos de la página que nombran «los cuatro».
- **Al actualizar**: releer precios, ficha y pros/contras juntos y cambiar la fecha; los tests comparan
  los textos fijos (el más barato, el que llega más lejos) con los datos.
