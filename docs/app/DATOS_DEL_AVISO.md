# Lo que dice el aviso: financiación, entrega y otros datos del texto

Los portales publican pocos datos con nombre. El vendedor escribe el resto en el texto: cómo financia, cuánto pide de
entrega, si acepta permuta, si el auto es de único dueño. El sitio lee ese texto, lo muestra y deja filtrar por él.

Pedido del dueño, 1/1/2027. Diseño: `docs/superpowers/specs/2027-01-01-datos-del-aviso-design.md`.

## Dónde está cada pieza

| Pieza | Archivo |
|---|---|
| El lector: reglas, sin IA y sin red | `classes/advertfacts/` (`financing.ts`, `claims.ts`, `index.ts`) |
| El contrato de los datos | `classes/advertfacts/types.ts` y su espejo `app/utils/advertFactsPublic.ts` |
| Nombres, filtros y textos del app | `app/utils/advertFacts.ts` |
| Los campos de filtro | `app/components/directory/AdvertFactsFields.vue` |
| El bloque de la ficha y de la vista rápida | `app/components/directory/AdvertFacts.vue` |
| El MCP | `mcp/src/advertFacts.ts` |

El lector corre en los jobs que arman las filas públicas: `sync_autos`, `sync_motos`, `sync_property_opportunities`,
`sync_terrenos` y `sync_rentals`. No hay job nuevo ni colección nueva.

## El dato

Cada fila lleva `advert: { says, financing } | null`.

- `says` es una lista cerrada de dichos (`ADVERT_CLAIMS`). Un dicho es la palabra del vendedor: el sitio no lo comprueba.
- `financing` tiene una entrada por forma de pago: `bank` (un banco), `house` (quien vende), `other` (el aviso no dice
  quién) y `works` (los pagos de una vivienda en obra).
- `entryUsd` es la entrega en dólares. Si el aviso da un porcentaje, es una cuenta sobre el precio y se muestra con «≈».

En alquileres el dato es de cada AVISO y no de la vivienda: `offers[].advert: { says, terms }`, con los meses de contrato
y de depósito. Dos portales pueden decir cosas distintas de la misma vivienda.

## Reglas

- El silencio no es un «no». Un aviso que no habla de financiación no aparece en el filtro y no dice «no financia».
- Una negación se guarda como negación (`no_financia`, `no_permuta`, `no_banco`).
- Una cifra que no cierra con el precio no se publica.
- El aviso tiene que decir todo lo que el lector elige. En alquileres, lo tiene que decir un mismo aviso.
- «Entrega hasta» mira la menor de las entregas. Con «Financia quien vende», «Aunque estés en el Clearing» o «Sólo con la
  cédula» elegidos, mira la entrega de ese crédito: el banco financia el 100 % en casi todas las automotoras.
- Un teléfono, un correo o un enlace no salen nunca de este lector.

## Los parámetros

| Directorio | Dichos | Entrega |
|---|---|---|
| Autos, motos, viviendas en venta | `dice=financia_casa,permuta` | `entregaMax=5000` |
| Terrenos | `tiene=financia-casa,negociable` | `entregamax=5000` |
| Alquileres | `dice=servicios_incluidos` | no hay |

Las alertas «Avisarme», los enlaces compartidos y el MCP llevan los mismos parámetros.

El registro de cada alerta cambia de versión (`+advert`) cuando el job escribe estos datos por primera vez.
La alerta arranca de cero ese día y no envía por correo los avisos que ya estaban publicados.

## Lo que se midió (1/1/2027, textos publicados, sólo lectura)

| Directorio | Textos | Tiempo | Dicen |
|---|---|---|---|
| Autos | 15.442 | 2,8 s | financia 7.115, de ellos quien vende 3.162; con una entrega legible 5.539 |
| Viviendas en venta | 21.565 | 3,8 s | financia 2.914; pagos en obra 464; con una entrega legible 681 |
| Terrenos | 11.156 | sin medir | financia 1.003 |
| Alquileres | 5.398 (muestra) | sin medir | servicios incluidos 203 |
| Motos | 608 | sin medir | financia el 30 %, permuta el 38 % |

## Agregar un dicho

1. Sumalo a `ADVERT_CLAIMS` en los dos contratos y escribí su regla en `claims.ts`, con ejemplos reales en
   `tests/advertfacts/reader.test.ts`.
2. Poné su nombre en `ADVERT_CLAIM_LABELS`.
3. Si se filtra, sumalo a la lista del directorio en `app/utils/advertFacts.ts` y en `mcp/src/advertFacts.ts`.
   `app/tests/unit/advertFacts.test.ts` compara las dos.

Antes de publicarlo, leé a mano una muestra de los avisos que marca.

## Qué queda afuera

- Las tasas de interés: casi ningún aviso las dice. La cuenta del crédito está en `/prestamos-uruguay`.
- Computadoras, celulares y artículos para la casa: sus fichas ya leen del texto lo que se busca ahí.
