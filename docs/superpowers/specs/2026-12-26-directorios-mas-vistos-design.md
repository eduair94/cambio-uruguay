# Lo más visto de cada directorio, y el interés en cada ficha

Pedido del dueño (26/12/2026): «Agregar analíticas a la web para ver cuáles son los elementos de cada
directorio más visitados (página por directorio). También mostrar datos en ficha. Aplicar para autos,
viviendas, alquileres, etc. […] sumamente intuitivo, mobile friendly y provea información de valor».

## Para quién

Quien busca (qué mira la gente, si un aviso tiene competencia), quien vende (cuánto interés tiene su
aviso frente a los demás) y quien estudia el mercado (qué se mira más de lo que se ofrece).

## Qué se midió antes

GA4, 28 días: contando todos los países, autos tiene 45.424 vistas de fichas; desde Uruguay, 921. El
resto es tráfico automatizado. Y GA4 sólo ve a quien aceptó las cookies, no sabe qué aviso se abrió en la
vista rápida (equipar, cortadoras y repuestos no tienen otra) y contesta con un día de atraso.

## Caminos considerados

1. **Sólo GA4**: sin código en el navegador, pero ciego a la vista rápida y al que no acepta cookies.
2. **Contador propio** (elegido): sin cookies, cuenta la ficha y la vista rápida, sólo Uruguay.
3. Contador propio sin historia: la página arrancaba vacía. Se siembra una vez con las fichas de GA4.

## Cómo funciona

- **Contador** (`composables/useListingVisit.ts` → `POST /api/directorios/visita`): el aviso estuvo abierto
  tres segundos con la pestaña a la vista. Una visita por persona, aviso y día. No cuentan los navegadores
  automatizados, los nuestros, los que llegan de fuera de Uruguay ni los avisos cerrados. La salida al
  aviso original se cuenta aparte, cuando el lector la confirma.
- **Sin duplicados y sin guardar la IP**: `directoryviewseen` guarda dos días una huella HMAC de
  (día, IP, directorio, aviso) con hasta tres navegadores distintos. `directoryviewdays` guarda sólo
  (directorio, aviso, día, visitas, salidas).
- **Job** `currency-directory-views` (cada hora, sólo Mongo): cruza los conteos de 90 días con lo que cada
  directorio publica hoy y escribe `directoryviewsnapshots`, un documento por directorio: ranking a 7, 30 y
  90 días, serie diaria, y qué se mira más comparado con lo que hay publicado.
- **Páginas**: una por directorio (`/autos-usados-uruguay/mas-vistos`…) y el índice
  `/lo-mas-visto-uruguay`, de un registro único (`app/utils/mostViewed.ts`).
- **Ficha y vista rápida**: «Interés en este aviso»: visitas de 7 y 30 días, barras por día, salidas y el
  puesto entre los que tienen visitas. El lugar está reservado: nada se mueve cuando llega.

## Reglas

- «Visitas desde Uruguay, una por persona y por día», escrito al lado de la cifra.
- Hasta el día en que arrancó el contador, las cifras son las de Google Analytics (sólo fichas): se dice, y
  no se compara una semana de un método con una del otro.
- Una proporción se publica con 10 visitas o más en 3 avisos o más.
- Una página con menos de 10 avisos vistos va `noindex`.
