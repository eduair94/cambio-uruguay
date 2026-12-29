# Lo más visto de cada directorio (`/lo-mas-visto-uruguay`)

Qué mira la gente en cada directorio: un ranking por rubro y, en cada ficha, cuánto se mira ese aviso.
Pedido del dueño (26/12/2026): «ver cuáles son los elementos de cada directorio más visitados (página por
directorio). También mostrar datos en ficha», para quien busca, para quien publica y para quien sigue el
mercado. Diseño: `docs/superpowers/specs/2026-12-26-directorios-mas-vistos-design.md`.

- **Registro único:** `app/utils/mostViewed.ts` (`MOST_VIEWED_PAGES`, 18 directorios). Una página nueva es
  una entrada ahí, su fuente en `classes/directoryviews/sources.ts`, su catálogo en
  `app/server/utils/directoryVisits.ts` y un `pages/<directorio>/mas-vistos.vue` de una línea.
- **Páginas:** `/<directorio>/mas-vistos` o `mas-vistas` y el índice. Sólo seis se indexan (autos,
  alquileres, viviendas, motos, computadoras y celulares), y mientras tengan diez filas en 30 días
  (`mostViewedSolid`): con menos la lista no dice nada. El resto se lee y se enlaza, sin sitemap.
- **En el teléfono, foto arriba** (dueño, 26/12/2026: «siempre diseño cards con imagen arriba que le dé
  protagonismo y diseño ficha al darle click»): `ListingRow` con `photo` es una tarjeta con la foto a lo
  ancho de 360 a 599 px; sin foto queda la fila. `photo` del registro dice si se llena, si va entera sobre
  blanco (productos) o en su tamaño (el avatar de una cuenta). Un puesto abre su ficha; el que no tiene
  página propia abre la emergente (`components/mostViewed/QuickView.vue`), nunca otro sitio de un toque
  (en todos los anchos). La misma sirve a «Lo más barato» de monopatines y bicicletas (`movilidad/CheapOffers.vue`).
- **En cada ficha y vista rápida:** `components/directory/Interest.vue`, «Cuánto se mira»: visitas de 7 y
  30 días, día por día, cuántos clics tuvo hacia el aviso original y el puesto. El gráfico
  (`mostViewed/Bars.vue`) es el mismo de la página: su escala (`visitsScale`) empieza en cinco, para que dos
  visitas no llenen el alto, y un día sin visitas deja su marca.
- **Job:** `currency-directory-views` (`sync_directory_views.ts`, `14 * * * *`), `classes/directoryviews/`.

## Qué es una visita

Una persona que abrió la ficha **o la vista rápida** y se quedó tres segundos, **una vez por día y por
elemento**. La mayoría de los avisos se miran en la vista rápida, que no es una página: por eso no
alcanzaba con Google Analytics.

- La manda el navegador (`composables/useListingVisit.ts` → `POST /api/directorios/visita`), no el
  servidor al dibujar: las páginas se sirven desde la caché de Cloudflare.
- **Sólo Uruguay** (`cf-ipcountry`), y se descartan los programas: el navegador automatizado o marcado
  como interno no la manda, una pestaña con la firma del tráfico automatizado espera su primer gesto, y
  el servidor mira el agente de usuario, el origen y un tope de 60 por minuto y por conexión (la IPv4, o el /64 de una IPv6).
- **La dirección tiene que ser la verdadera.** nginx pone en `X-Real-IP` la de `CF-Connecting-IP` sólo si el
  pedido se lo entrega Cloudflare; si no coinciden (alguien le pega directo al servidor con una inventada),
  no se cuenta. Lo que queda abierto es el país: quien entra directo puede decir que es de Uruguay, pero con
  su dirección real, o sea hasta tres visitas por aviso y por día.
- **No se guarda quién miró qué.** Para no contar dos veces, `directoryviewseen` tiene una huella (HMAC de
  la IP, el navegador, el día y el elemento, con clave del servidor) que se borra sola a los dos días. La
  huella lleva el elemento adentro, así que dos de la misma persona no se pueden juntar.
- «Clics» cuenta a quien salió hacia el aviso original (`utils/outboundExit.ts`), también si primero
  vio el cartel de salida.
- Un id que no está en su catálogo no se cuenta. Un aviso ya vendido o retirado, los autos 0 km y el modo
  de cartas del repaso tampoco.

## De dónde salen los días de antes

La primera corrida sembró los 90 días anteriores con Google Analytics (`analytics.ts`: vistas de cada
ficha desde Uruguay), que son menos porque ahí sólo está quien aceptó las cookies y porque no ve la vista
rápida. `ownSince` es el primer día propio; `before` (la comparación con el período anterior) es `null`
hasta que los dos períodos se contaron igual.

## Datos (APP DB)

| Colección | Qué es | Quién escribe |
|---|---|---|
| `directoryviewdays` | una fila por directorio, elemento y día (`_id` = `directorio\|día\|elemento`) | el app en cada visita; el job, la siembra |
| `directoryviewseen` | huellas de quién ya contó, TTL de 2 días | el app |
| `directoryviewsnapshots` | un documento por directorio con sus tres rankings, y `key: run` | el job |

Las páginas leen sólo el documento ya hecho (`/api/directorios/mas-vistos[/<directorio>]`). El bloque de la
ficha (`/api/directorios/interes/<directorio>/<id>`) lee como mucho 30 filas por índice.

## Reglas del ranking

- Lo que sigue publicado hoy (el catálogo público de cada directorio) **y lo que se vendió, se alquiló, se
  reservó, se pausó o se dio de baja, en su puesto y marcado** (dueño, 29/12/2026: «mantener la ficha pero
  marcada como vendido… debería seguir figurando»). La fila cerrada sale de la copia entera que ya usan
  las páginas de vendidos (`readClosed`, `CLOSED_SNAPSHOTS`; ver `AVISOS_VENDIDOS.md`), con las mismas
  palabras (`ClosedMark`) y el precio con «Pedía»; un aviso `removed` va sin foto ni enlace. Con ficha
  propia, el puesto abre la ficha; sin ella, la emergente con qué pasó.
- Lo cerrado no cuenta como oferta: ni en `listed`, ni en «Qué se mira más», ni en `looksThin`. Sí cuenta
  en `scale`, para que el puesto de una ficha sea el mismo de la lista. No suma visitas nuevas.
- En equipar, monopatines, bicicletas, cortadoras y repuestos el aviso sale del catálogo apenas se lee su
  ficha y la copia llega a los :55: mientras tanto vale la fila guardada, que ya trae `unavailable`.
- Si las copias no se pueden leer, ese directorio conserva el ranking anterior y la corrida sale con 1.
- Sin copia no hay fila: un aviso que dejó de verse y nadie dijo qué le pasó sale de la lista. Las copias
  duran 60 días y el ranking más largo mira 90. **Terrenos** todavía no guarda copias: lo que se vende sale.
- Un catálogo que vuelve con menos de la mitad es una lectura que falló y conserva el ranking anterior
  (`looksThin`); un directorio que falla no frena a los demás, y la corrida sale con 1.
- «Qué se mira más» compara la parte de las visitas con la parte de la oferta (marca, barrio, precio) y
  exige 10 visitas y 3 avisos por valor (`SEGMENT_MIN`).
- El puesto de una ficha se dice desde 3 visitas en 30 días (`RANK_MIN_VISITS`).
- Muchas visitas no son una recomendación, y la página lo dice.

## Enlaces

La barra «En esta sección» de cada familia que ya la tenía (`utils/familiaNav.ts`), el bloque del pie para
los directorios sin barra (`directorioAnalisisVisible`), el encabezado en escritorio y cada «Cuánto se
mira». En el teléfono no se agrega nada arriba del primer precio.

## Afuera por ahora

Los autos 0 km (se miran por modelo, no por aviso) y los comercios de `/descuentos-con-tarjeta-uruguay`.

## Probarlo

`npx ts-node sync_directory_views.ts --dry-run` lee y no escribe. Ojo: el `.env` local es producción.
