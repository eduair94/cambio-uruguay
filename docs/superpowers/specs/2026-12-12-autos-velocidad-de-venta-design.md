# Autos usados: velocidad de venta estimada

Pedido del dueño (12/12/2026): poder filtrar y ordenar el directorio de `/autos-usados-uruguay` por
«tiempo estimado de venta», según la demanda del vehículo y su precio frente al resto.

## Lo que mide la base (medido el 12/12/2026, sólo lectura)

- `carlistings` guarda 89.039 avisos desde el 17/9/2026, 45.897 retirados. Un aviso se retira cuando
  faltó en dos barridos completos de su fuente.
- **Retirado no es vendido.** Mercado Libre vence los avisos a los 30 días: de 28.440 retiros de ML,
  12.953 caen entre los días 27 y 33, y un tercio de ésos reaparece publicado por el mismo vendedor
  (mismo modelo, año y km) en la semana siguiente. Facebook casi no registra retiros (49). La
  «rotación» publicada hoy (mediana 30 días, `report.rotation`) es la fecha de vencimiento de ML.
- **Lo que sí distingue autos es irse ANTES de vencer**: retirado en menos de 27 días y sin
  republicarse. Sobre 26.250 avisos de ML observados 35 días completos, el 28 %.
  - Por precio contra su modelo y año: 37 % si pide 15 % menos que la mediana, 22 % si pide 15 % más.
  - Por modelo: de 14 % (Peugeot 207, Hyundai Accent) a 54 % (BYD Yuan Pro); entre la primera y la
    segunda mitad del período, la tasa de cada modelo se repite (r = 0,70, 28 modelos con 30+ avisos
    por mitad).
  - Por vendedor: automotora 36 %, particular 22 %.

## El estimador

`p = σ(logit(p_modelo) + Δprecio + Δvendedor)`, con:

- `p_modelo`: tasa del modelo (`marketSlug`) contraída hacia la de su marca, y ésta hacia la del
  mercado, con peso 40 avisos (`(s + 40·prior) / (n + 40)`).
- `Δprecio`: el log-odds medido de su tramo de precio contra la mediana de su modelo y año
  (< −15 %, −15/−5, ±5, 5/15, > 15 %) menos el del tramo ±5 %. Sin mediana (menos de 6 avisos del
  modelo y año), cero.
- `Δvendedor`: el log-odds medido de su tipo de vendedor menos el del mercado.
- Un tramo o un tipo de vendedor con menos de 200 avisos no mueve nada.

Validado fuera de muestra (entrenado con lo visto antes del 19/10, medido sobre lo de después):
AUC 0,64, calibrado por deciles (predicho 15 % → real 16 %; predicho 47 % → real 48 %).

## Lo que se publica

Por cada fila del catálogo, `saleSpeed: { tier, share, basis, adverts } | null`:

- `share`: la proporción estimada de autos como éste que se van en menos de 4 semanas (0..1).
- `tier`: `fast` si `share ≥ 0,34`, `slow` si `share < 0,22`, si no `normal`. Medido fuera de
  muestra: lentos 17 % reales, normales 26 %, rápidos 41 %.
- `basis`: `model` si el modelo tiene 30+ avisos observados, `brand` si no y la marca sí, `market`
  si no. Con `basis: market` no se publica (`null`): sería el promedio del mercado con el precio
  encima, y eso no dice nada del auto.
- Sin moneda deducida (`currencyInferred`): el precio no es confiable para el tramo.

**No se publican días.** Pasadas las 4 semanas la medición la corta el vencimiento de ML; un número
de días sería inventado. Se dice «rápida/normal/lenta» y «X de cada 10 autos como éste se van en
menos de 4 semanas».

## Directorio

- Filtro `venta=fast|normal|slow` (lista, como `size`), con su ficha de filtro y su faceta.
- Orden `sale_fast` (los de mayor `share` primero; sin dato, al final como los demás órdenes).
- La tarjeta y la ficha muestran el tramo; la ficha, también la cifra y de dónde sale.

## La rotación publicada

`report.rotation` deja de publicar la mediana de vida (que era el vencimiento de ML):
`medianDays: null`, `measurable: false` y una nota que lo explica, más `earlyShare` (la proporción
del mercado que se va antes de 4 semanas). `/vender-mi-auto-uruguay` y
`/mercado-de-autos-usados-uruguay` pasan a decir esa proporción. La oferta de automotora vuelve a su
supuesto declarado de días de tenencia (45) en vez de tomar 30 como medido.

## Límites

- Retirado antes de vencer es un indicio de venta, no una venta: el vendedor pudo pausarlo o
  venderlo por otro lado. La página lo dice.
- Se mide sólo sobre ML (el resto de las fuentes no registra retiros útiles); el estimador se aplica
  a todo aviso con modelo identificado, porque modelo, precio y vendedor son propiedades del auto.
- Se reentrena en cada corrida diaria de `currency-autos` con los últimos 120 días.
