# Traer piezas de EE.UU.: impuestos arriba de US$ 200, franquicias y usados

Pedido del dueño, 24/12/2026. Página: `/armar-pc-uruguay`, sección «Traer piezas de EE.UU.».

## Qué falta hoy

`pcImportPlan` sólo acepta **un** paquete que entre sin IVA. No propone una placa de US$ 300 aunque
pagando el IVA siga saliendo menos, no reparte las piezas en varias compras y no sabe si el lector ya
usó parte de la franquicia. Lo usado de eBay entra solo, sin que el lector lo pida ni lo pueda sacar.

## Decisiones

1. **Un plan de compras, no un paquete.** Se prueban todas las formas de repartir las piezas (a lo sumo
   cuatro: procesador, memoria, disco y placa) y, para cada paquete, usar o no la franquicia. Impuestos
   siempre con `courierImport`; flete con `cheapestCourierFreight`. Un paquete más tiene que ahorrar al
   menos US$ 15: gasta uno de los tres envíos del año.
2. **La franquicia que le queda al lector** (envíos y dólares ya usados este año) es una entrada, viaja en
   la dirección y cuenta para el plan. Sin franquicia, el paquete paga la prestación única.
3. **Cómo organizarlas**, en pasos: qué comprar en cada compra, qué paga, y qué cuidar para que no se
   sumen (factura con impuesto y envío dentro de EE.UU., una guía por compra, valor real, a su nombre).
   Montos y fechas salen de `RegimeRules`.
4. **Usados: opción del lector.** Un interruptor «Contar usados y reacondicionados». Prendido por defecto
   en «Nuevas y usadas», apagado en «Todo nuevo». Cada pieza muestra sus opciones de allá y se elige una.
5. **Sitios similares a eBay.** Una segunda pregunta a Google Shopping («refurbished …») por los modelos
   de la grilla. Entra una tienda sólo si el título dice que es usado o reacondicionado, o si vende sólo
   usados (Mercari, ItsWorthMore, Swappa, Back Market, Jawa…). Subastas afuera. Tope del mes: igual, US$ 3.

## Alternativas descartadas

- **Repartir a mano** (el lector arma los paquetes): más control, pero le deja la cuenta a él.
- **Recomendar usar la franquicia de otra persona**: es personal; no se sugiere.
- **Leer eBay directo**: lo prohíbe su robots.txt.

## Norma

Usado y reacondicionado no tienen otra franquicia ni otra exoneración: mismos topes, factura real y uso
personal (`aduanaFaq.ts`, `producto-usado`; Decreto 50/026). El cupo cuenta por la fecha en que la Aduana
libera el envío (`fecha-cupo-anual`) y varias compras en una guía se suman (`consolidar-compras`).
