# Tope y fecha de fin de los descuentos con tarjeta

Fecha: 2026-12-19. Página: `/descuentos-con-tarjeta-uruguay`. Documento de operación:
`docs/app/DESCUENTOS_TOPE_VIGENCIA.md`.

## Qué y por qué

El mapa dice «25 % en este comercio» y no dice hasta cuánto ni hasta cuándo. Sin el tope el
porcentaje engaña: 25 % con tope de compra de $ 2.000 son $ 500. Bankos, la fuente del mapa, no
trae ninguno de los dos datos; los publica cada banco en su página de beneficios.

## Objetivos

- Mostrar el tope y la fecha de fin debajo del comercio y en su globo del mapa, con la frase del
  banco y el enlace a donde la publica.
- Nunca afirmar algo que el banco no dice: sin dato no hay línea, y «sin tope» sólo si el banco lo
  escribe.

No objetivos: cubrir todos los emisores en esta versión; calcular el ahorro máximo; leer fuentes
que prohíben la lectura automática.

## Caminos considerados

| Camino | Qué da | Qué cuesta |
| --- | --- | --- |
| A. Leer la página de beneficios de cada banco y cruzar por nombre con el catálogo (elegido) | Dato oficial, fechado y enlazable | Un lector por banco; el cruce por nombre exacto deja afuera lo que el banco llama distinto |
| B. Sacar el tope del texto de Bankos | Cero fuentes nuevas | El texto casi nunca lo trae: no hay nada que leer |
| C. Cargarlo a mano, como las promos de Mercado Pago | Sirve donde la fuente prohíbe leer | No escala a cientos de comercios y envejece sin aviso |

Se eligió A, empezando por Scotiabank: una sola página con todos los beneficios, fechas en ISO y
la frase del tope en las bases; cruza 169 marcas del catálogo. BBVA rechaza nuestra UA (403) y no
se rodea. BROU, OCA e Itaú publican programas más que comercios y cruzan menos de 25 marcas cada
uno: quedan para una segunda vuelta con otro cruce. Mercado Pago sigue a mano (su API está en
`Disallow`).

## Diseño

- Job `currency-bank-benefits` (diario 08:41 UTC, después de `currency-bankos`) → APP DB
  `bankbenefitsnapshots`. Fuentes enchufables (`BenefitSource`); una caída o flaca conserva lo
  anterior con su fecha.
- `GET /api/bankos/terms` decide lo vigente en cada pedido (fecha de fin pasada o lectura de más
  de 7 días: no viaja).
- La página lo pide desde el navegador y pinta una línea por banco; el globo cita la frase.

## Decisiones tomadas por quien construye

- El rótulo usa las palabras del banco («tope de compra» ≠ «tope de descuento»); si no dice cuál,
  «Tope».
- Una fecha de fin a más de dos años se trata como «sin fecha de fin» (es el centinela del banco).
- Dos montos en la frase → «Con tope» y la frase entera en el globo.
