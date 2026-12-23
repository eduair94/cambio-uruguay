# «Mejor oportunidad», el orden por defecto de los directorios

Desde el 23/12/2026 cuatro directorios abren con los avisos que ya tienen un veredicto de
oportunidad medido, y no con los más nuevos: autos, computadoras, alquileres y viviendas en venta.

**No filtra nada.** Primero van los avisos con veredicto (evidencia más fuerte, después mayor
diferencia) y detrás el resto en el orden que antes era el de siempre, «Más recientes». Con cualquier
filtro puesto vale lo mismo: si ningún resultado tiene veredicto, la lista es la de «Más recientes».

| directorio | orden | de dónde sale el veredicto |
|---|---|---|
| `/autos-usados-uruguay` | `sort=opportunity` | `opportunity.tier` y `opportunity.gap`, en la fila del catálogo |
| `/computadoras-usadas-uruguay` | `orden=oportunidad` | `opportunity.tier` y `opportunity.savingsPct`, en la fila |
| `/alquileres-uruguay` | `sort=oportunidad` | `propertyopportunitysnapshots`, por `propertyKey` |
| `/venta-viviendas-uruguay` | `sort=opportunity` | `propertyopportunitysnapshots`, por `id` del aviso |

Es el valor por defecto, así que no viaja en la dirección. **«Más recientes» ahora sí viaja**
(`sort=recent`, `sort=recientes`, `orden=recientes`): un enlace viejo sin orden abre con el nuevo.

## Lo que abre la lista se lee con otra vara

Un descuento grande suele tener un motivo. El primer día la lista de computadoras abría con una MacBook
«55 % menos que la mediana» cuya descripción decía «La pantalla no le anda». De las 124 oportunidades con
texto guardado, 13 declaraban una falla que `readFaults` (`classes/computadoras/specs.ts`) no conocía.
Una falla declarada anula el veredicto, así que la regla nueva las saca del primer lugar sin sacarlas del
directorio. Antes de sumar otro directorio a la tabla, leer sus primeros veinte avisos uno por uno.

## Viviendas: el veredicto no está en la fila

Lo escribe otro job, cada hora, en su propio documento. `app/server/utils/propertyDeals.ts` lo lee con
la misma frescura y el mismo orden que `/oportunidades-inmobiliarias-uruguay` y la consulta ordena
por el lugar de cada fila en esa lista (`propertyDealRank`, un `$indexOfArray`). Si el documento falta
o no se puede leer, la búsqueda no falla: queda «Más recientes».

La tarjeta dice por qué está primera («23 % bajo la mediana de 9 parecidas») sólo mientras el mismo
aviso siga pidiendo el precio con el que se calculó (`propertyDealMark`). Un aviso que cambió de precio
conserva el lugar hasta el análisis siguiente, sin la frase.

Costo medido el 23/12/2026 en producción, sólo lectura, medianas: alquileres (94.261 documentos, 88
veredictos) de 0,68–0,80 s a 0,96–1,05 s, en páginas que se guardan en memoria y se calientan cada
hora; ventas (22.150 y 12) de 89 a 133 ms; autos (19.848 y 95) de 75 a 89 ms; computadoras (5.635 y
185) de 27 a 28 ms.

## Quién no lo tiene, y por qué

Un orden con este nombre sin una comparación detrás sería una promesa vacía. Medido el 23/12/2026:

- **Motos**: con la misma marca y modelo, un año de diferencia y 5 comparables, 6 candidatas en 1.247
  avisos; con 8 comparables, una.
- **Monopatines y bicicletas**: 584 de 1.941 avisos tienen modelo y 10 piden 15 % menos que su mediana;
  6 de esos 10 son el mismo modelo.
- **Equipar la casa**: 7 bajas de precio verificadas en 13.854 avisos analizados.
- **Cortadoras de césped y repuestos**: no hay un modelo identificado contra el cual comparar.

Si alguno llega a tener un veredicto propio, entra a la tabla de arriba con el mismo esquema.

## Lo que sigue por más nuevos

- La **API abierta** (`/api/datos/alquileres`, `/api/datos/autos`): su contrato es del más nuevo al más
  viejo, y quien la consulta para detectar altas depende de eso. Pide el orden de forma explícita.
- El **MCP**: manda siempre su propio orden por defecto (`recent`) y ofrece el nuevo como opción.
- Las **alertas guardadas**: su identidad no incluye el orden por defecto, así que no cambia ninguna.
