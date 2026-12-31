# Dónde abrir un restaurante (`/donde-abrir-un-restaurante-uruguay`)

Prueba once tipos de local de comida en cada local en alquiler o en venta. Dice cuál cierra mejor ahí, cuánto hay que poner,
cuánto quedaría por mes y cuántos compiten cerca. Desde el 31/12/2026.

- **Job**: `currency-negocios-nichos`, el mismo de `NICHOS_DE_NEGOCIOS.md`, a continuación de los huecos. No pide nada a nadie:
  usa los negocios, los alquileres y las ventas que ya leyó.
- **Publica** un documento en `foodpremises`. Sin 5 tipos de comida o 1.500 locales leídos no lo escribe, y la página dice que
  todavía se está juntando.
- **La plata no la hace el job.** La hace `app/server/utils/negocioLocales.ts` con `app/utils/negocioLocales.ts`. Son unas
  14.000 cuentas: se hacen una vez por foto, de a 50 locales, y quedan en memoria.
- **En dev**: `LOCALES_COMIDA_PREVIEW_FILE` y `NICHOS_PREVIEW_FILE`, con los archivos de
  `sync_negocios_nichos.ts --dry-run --food-json=<archivo> --json=<archivo>`.

## Qué locales entran

Los que tienen punto propio en el mapa y entre 15 y 600 m². Tienen que pedir entre la mitad y el doble de lo habitual en su
zona.
`classes/locales/kitchen.ts` lee el aviso:

| Dice | Qué pasa |
| --- | --- |
| Que no acepta comida | No se publica |
| Que está en una galería, un shopping o un piso alto | No se publica |
| Que ya fue de comida, o que tiene la cocina o la extracción | Pide menos plata para abrir |
| Que sirve para comida | Se muestra, sin cambiar la cuenta |
| Nada | Se publica igual: la mitad de los avisos no trae descripción |

El mismo tamaño a menos de 80 m es el mismo local publicado dos veces: queda el más barato.

## Cuánto ayuda la cuadra

Nadie publica ventas por local. Se usa cuántas opiniones de Google juntó cada local de comida abierto.
`classes/negocios/nichos/ubicacion.ts` explica ese número con lo que hay alrededor:

- vecinos (Censo 2023 en celdas),
- quienes suben a un ómnibus a la tarde (Intendencia de Montevideo, octubre de 2026),
- oficinas, bancos, centros de salud, shoppings y playas (OpenStreetMap),
- los demás comercios del directorio,
- el ingreso de la zona, que se descuenta: ya lo cuenta la ficha del rubro.

Los datos de ómnibus y de OpenStreetMap están en `movimiento.json`. Lo rehace `build_movement.py`, a mano.

Montevideo y su zona se aprenden aparte del interior. Se prueba escondiendo cuadras de 2 km. Medido el 30/12/2026:

| Dónde | Locales | Qué parte explica (r²) | Mejor quinta parte contra la peor |
| --- | --- | --- | --- |
| Montevideo y alrededores | 2.752 | 0,33 | 44 veces más opiniones |
| Interior | 2.507 | 0,11 | 9 veces más |

La página publica las dos primeras cifras: el resto depende de la comida, del precio y de quién atiende.

## De la cuadra a las ventas

Las opiniones varían mucho más que las ventas. `locationEffect` las pasa a la escala que separa a un local flojo de uno bueno
en la ficha del rubro. Después, `salesShare` junta competencia, ingreso y cuadra **con un tope**: por buenas que sean las tres,
un local nuevo nunca espera vender más que 84 de cada 100 del mismo tipo.

Sin ese tope, los tres efectos se multiplicaban y el local del medio cubría sus costos 93 veces de cada 100. Con el tope, entre
49 y 66 según el tipo. El tope vale también para `/donde-abrir-un-negocio-uruguay`.

- **Por tamaño**: por m² se vende como mucho un cuarto más que el típico.
- **Balnearios** (`SEASONAL`): la buena cuadra no suma. Las opiniones son del verano, y el alquiler es de todo el año.
- **En venta**: el mes se calcula de nuevo con los gastos del dueño del local en lugar del alquiler, y con el impuesto que
  corresponde a esa ganancia (`buyCase`). Se suma el precio pedido, con la escritura. Las chances son las de quien paga alquiler.
- **Cuánto podés poner**: el filtro mira todos los tipos que entran en el local, no sólo el que mejor cierra.

## La vista rápida

Tocar un local abre la vista rápida común a los directorios (`MODO_REPASO.md`): fotos, Anterior y Siguiente, Ocultar, Guardar,
cartas, y pantalla completa en el teléfono. Abajo van las cuentas de cada tipo (`components/negocioLocales/Accounts.vue`), que
se piden recién al abrirla. Un alquiler trae todas sus fotos de su ficha; una venta, la del aviso. En el mapa, Siguiente lleva
al local más cercano del que se tocó.

## Lo que hay que decir

- De cada 100 locales de comida y hoteles que abren, 67 cierran antes de los tres años (INE). Las chances de la página son más
  altas porque comparan con los que siguen abiertos. La página lo dice arriba de la lista y en una pregunta: no se saca.
- Muchos portales marcan la cuadra y no la puerta.
- Un aviso que calla sobre la cocina no es un local que sirve.

Las vistas con filtros van `noindex, follow`. La página sin datos también, y contesta 200, sin caché.
