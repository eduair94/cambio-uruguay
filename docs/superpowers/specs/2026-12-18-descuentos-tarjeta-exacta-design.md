# Descuentos con tarjeta: tu tarjeta exacta, el % en el mapa y la lista por zona

Fecha: 18/12/2026. Página: `/descuentos-con-tarjeta-uruguay` y `/cerca-de-mi`.

## Para qué

El lector elige «Scotiabank crédito» y la página le muestra el texto del beneficio entero:
«15% con Tarjetas de Crédito de Scotiabank y 25% con Crédito Platinum, Infinite, Gold». Tiene que
leerlo para saber cuál de los dos números es el suyo, y en el mapa todos los pines son iguales.
Tres cambios:

1. **Tarjeta exacta.** Debajo de cada emisor marcado, una fila de fichas con sus productos
   (Platinum, Infinite, Select…) y «No sé». Con el producto elegido, el número es el suyo.
2. **El % en el pin.** Cada pin del mapa lleva el mejor porcentaje que le toca con sus tarjetas.
3. **Lista por zona.** Cuando el lector mueve el mapa, la lista pasa a «N lugares en esta zona»,
   con «Ver todos» para volver.

Además: orden «Mayor descuento», el % grande en cada fila de la lista y el aviso de cuántos
comercios piden otra tarjeta del mismo banco.

## Qué no hace

- No agrega fuentes: todo sale del texto de beneficio que la página ya recibía.
- No publica tope ni vigencia. De los 277 textos distintos del catálogo, ninguno los trae; salen de
  las páginas oficiales de cada banco y van en un cambio aparte.
- No esconde nada mientras el lector no eligió producto.

## Caminos considerados

| Camino | A favor | En contra |
|---|---|---|
| **A. Leer el texto del beneficio en el navegador** (elegido) | Sin fuente nueva ni job; el número siempre es uno que el texto dice; se prueba contra los 277 textos reales | El texto es libre: hay que abstenerse cuando no se entiende |
| B. Que un modelo clasifique cada texto en un job | Lee frases raras | Costo por corrida, y un número mal leído se publica sin que nadie lo vea |
| C. Cruzar con las páginas de cada banco | Dato estructurado en algunos bancos | Seis lectores distintos antes de mostrar nada; queda para tope y vigencia |

Se eligió A: es el único que no puede publicar un número que el comercio no escribió.

## Reglas del lector de textos (`app/utils/bankosBenefit.ts`)

Precisión antes que cobertura. Una cláusula es un porcentaje y el texto que le sigue.

- Un número se muestra **exacto** («25%») sólo si la cláusula nombra el producto elegido o es la
  única y general. Si no, se muestra el **techo** («hasta 25%»).
- La cláusula que nombra el producto gana a la general.
- Si el texto nombra sólo productos más altos, u otra red (sólo AMEX), el comercio **no aplica**
  con ese producto: sale de la lista y queda contado en el aviso, con «Mostrar».
- Un producto más bajo que los nombrados ve el techo, no desaparece.
- Sin número afirmado en: beneficios que dependen del día cuando hay varios productos, textos con
  el producto antes del número, programas (Farmacard, Sodimac, socios de un club) y descuentos
  parciales (matrícula, cuotas, entradas): ahí va «hasta N%» o nada.
- El «+ 5% extra» de la app se muestra aparte y nunca se suma.

Invariantes probados sobre los 277 textos: todo número mostrado aparece en el texto; sin producto
elegido nada se oculta; con una sola cláusula general, todos los productos ven lo mismo.

## Dónde se guarda

`localStorage` (`bankos_card_products_v1`) y, con cuenta, en el mismo documento de
`/api/me/bankos-cards` (campo `products`, saneado contra la lista de productos conocidos).

## Verificación

- `app/tests/unit/bankosBenefit.test.ts`: reglas e invariantes sobre el corpus real.
- `app/tests/e2e/bankos-exact-card.spec.ts`: elegir producto, aviso, orden, zona del mapa,
  persistencia y teléfono a 360 px sin scroll lateral.
