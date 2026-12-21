# Directorio de repuestos de autos: diseño

Fecha: 2026-12-21. Página: `/repuestos-de-autos-uruguay`. Job: `currency-repuestos`.

## Por qué

Quien mira un auto usado quiere saber si va a conseguir una óptica o un paragolpe y a qué precio. El
sitio ya responde «es fácil o difícil» (bloque de repuestos de la ficha, #982/#994), pero no lleva a la
pieza. Quien ya tiene el auto y chocó busca la pieza concreta. Hoy tiene que recorrer el sitio de cada
desarmadero, Mercado Libre y Marketplace por separado.

Demanda en Uruguay (DataForSEO, 21/12/2026, búsquedas por mes): autopartes gil 2.900, autopartes 1.600,
repuestos chevrolet 1.000, fiat 590, renault 590, peugeot 480, repuestos de autos 480, desarmadero de
autos 320, suzuki 320. «Repuestos usados» 20. La gente busca por MARCA: cada marca con oferta tiene página.

## Qué hace la competencia

| Sitio | Qué hace bien | Qué tomamos |
|---|---|---|
| Autopartes Gil (UY) | pieza, marca, modelo, años y número OEM en cada tarjeta | esos cinco datos en la nuestra |
| Car-Part.com (EE. UU.) | busca por año + modelo + pieza en miles de desarmaderos | el orden de los filtros: auto primero, pieza después |
| Ovoko / B-Parts (UE) | búsqueda por OEM, estado y precio | OEM en el buscador |
| Mercado del Repuesto (UY) | volumen | nada: bloquea la lectura automática y no se lee |

Ninguno une la pieza con el auto en venta. Esa es la parte propia.

## Fuentes y qué permite cada una

| Fuente | Qué trae | Cómo se lee | Límite |
|---|---|---|---|
| Autopartes Gil | ~29.650 usadas | HTML de `/productos/page/N/`, permitido por su robots.txt | 330 páginas por día a 2,5 s; su API responde 403 y NO se usa |
| Grupo Aler | ~12.100 nuevas (Lifan, BAIC, Hafei, FAW…) | Store API pública de WooCommerce | 122 pedidos por día |
| Diego Radiadores | ~3.000 nuevas (radiadores, compresores…) | Store API pública | 30 pedidos por día; las herramientas se descartan |
| Mercado Libre | 9.842 usadas, ~6.000 de Gil | puente :9656, partido por marca | hueco :11–:21, tope 9 min |
| Avisos ya guardados (`carfbcards`, `carlistings`) | vehículos por partes | nuestra base | ningún pedido nuevo |

No se publica teléfono, nombre de un particular ni ningún dato que la fuente esconda. Cada tarjeta enlaza
al aviso original. Los títulos se sanean (los vendedores escriben el teléfono ahí).

## Enfoques considerados

1. **Una colección propia de avisos, con lectura diaria** (elegido). Filtra por auto, año y pieza sobre
   todas las fuentes a la vez. Cuesta un job y ~45.000 filas.
2. Buscar en vivo en cada fuente al filtrar. Sin base, pero el visitante espera a cuatro sitios, y uno
   caído rompe la página. Descartado.
3. Estirar el registro inyectable de equipar. Ese registro compara precios dentro de una categoría y
   variante; una pieza se busca por AUTO y no tiene banda (una puerta de Corolla no se compara con una de
   Gol). Descartado; sí se reutilizan las piezas compartidas de la página.

## Datos

`carpartlistings`, una fila por aviso:

- `listingId` (`gil-19023`, `aler-73717`, `diego-DRAD22`, `ml-MLU…`, `fb-…`), `kind` (`pieza` | `vehiculo`),
  `source`, `sellerName` (sólo comercios), `title`, `url`, `image`.
- `system` (carroceria, iluminacion, vidrios, motor, transmision, suspension, frenos, electricidad,
  climatizacion, interior, ruedas, otros) y `piece` (slug de una taxonomía propia, o null).
- `side` (izquierdo | derecho | null), `position` (delantero | trasero | null).
- `condition` (`usado` | `nuevo`), `priceUyu` (null = «A consultar»), `price`, `currency`.
- `brandSlug`, `brand`, `modelSlugs` (los `marketSlug` del directorio de autos, puede ser más de uno),
  `modelLabel` (lo que escribió la fuente), `yearFrom`, `yearTo`, `oem`.
- `words` (palabras del título, del modelo y el OEM; es el índice del buscador), `freshUntil`,
  `firstSeen`, `lastSeen`, `contentHash`.

`carpartmetas`, un documento: fecha, dólar, conteos por fuente, marca y sistema, y la salud de cada fuente.

Reglas:

- **Precisión sobre recall.** Un modelo que el diccionario de autos no reconoce queda con su texto y sin
  enlace. Una pieza que la taxonomía no reconoce queda en su sistema.
- **Un precio de relleno no es un precio.** 1, 111, 1.111, 12.345 o menos de $ 50: «A consultar». En un
  vehículo por partes el precio nunca se publica como precio del auto: siempre «A consultar».
- **Un año sin declarar no excluye**: al filtrar por año, el aviso sin años sale, marcado «sin año declarado».
- Una fuente caída conserva sus filas hasta `freshUntil` (Gil 8 días, porque una vuelta completa lleva 4;
  las demás 4). Una lectura flaca nunca borra: la ausencia no es una baja.
- Escritura incremental: sólo se reescribe la fila cuyo `contentHash` cambió; al resto se le mueve la fecha.

## Página

- `/repuestos-de-autos-uruguay` (indexable) y `/repuestos-de-autos-uruguay/<marca>` (indexable con 60 o más
  avisos). Todo filtro va `noindex, follow`.
- La forma de los directorios del sitio: migas, H1, cobertura, columna de filtros (hoja en teléfono),
  tarjetas, esqueleto de carga, paginado, vista rápida y guardados.
- Filtros en este orden: marca, modelo, año, sistema, pieza, nuevo o usado, lado, posición, precio,
  vendedor, y «Piezas» o «Vehículos por partes». Buscador por texto o número OEM.
- **El auto y el repuesto enlazados en los dos sentidos.** La ficha del auto, la vista rápida y la página
  de precios del modelo dicen cuántas piezas hay publicadas y llevan a la lista ya filtrada por modelo y
  año. La lista de un modelo lleva a los autos en venta de ese modelo.

## Etapas

1. **Datos**: job, fuentes, taxonomía, colección.
2. **Directorio**: página, páginas por marca, enlaces desde los autos, `/novedades`.
3. **Vehículos por partes**: los avisos ya guardados, en el mismo directorio.
4. Después, con datos de unas semanas: precio usado contra nuevo por pieza en la ficha, aviso cuando
   aparece una pieza buscada, directorio de desarmaderos, guía de baja del vehículo con fuentes oficiales.

## Lo que no hace

No vende, no intermedia, no afirma compatibilidad (la tarjeta dice «Confirmá con el vendedor que sirve
para tu auto») y no califica a los vendedores.

## Decisiones mías, para corregir

- Las piezas nuevas entran desde el principio, filtradas aparte: la mayoría de los autos chinos sólo
  tiene oferta nueva.
- Cymaco y las demás casas de Mercado Libre quedan afuera por ahora: son decenas de miles de avisos
  nuevos y el puente es compartido.
- Marketplace no se vuelve a leer para piezas sueltas: usa la cuenta real del dueño.
