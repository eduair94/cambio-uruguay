# Repuestos por modelo y año: cuánto cuestan y si se consiguen (autos usados)

Fecha: 2026-12-20. Pedido del dueño.

## Por qué

Antes de comprar un usado, la persona tiene que saber qué pasa si choca o se rompe algo grande: si
las piezas son carísimas o no se consiguen, el auto barato sale caro. El dueño lo pidió para
`/autos-usados-uruguay` "de la forma más intuitiva", para cada modelo y año, con **dos ejes
separados**: lo fácil de conseguir y lo económico. Y pidió **filtros** por cada uno.

## Lo que ya existe (no se rehace)

- `currency-autos-parts` (`sync_autos_parts.ts`, `classes/autos/repuestos.ts` +
  `repuestosHarvest.ts`): seis piezas por modelo (pastillas, filtro de aceite, amortiguador,
  embrague, distribución, óptica) en Mercado Libre por el puente `:9656`, una página de 50
  resultados por pieza, 3 corridas por día en el hueco :11–:21, relectura a 14 días. Guarda medianas
  en APP DB privada `carpartsprices`.
- `partsIndex()` arma un índice (media geométrica contra la mediana de todos los modelos) que se
  publica en `caradvisorsnapshots` y consumen: el asesor, el comparador ("Índice de repuestos"), el
  costo mensual (`classes/autos/ownership.ts`, mantenimiento escalado por el índice) y la oferta de
  automotora (`preparation.partsIndex`).
- En la ficha sólo aparece como una línea de texto en `CarsOwnershipInsight` ("Datos para decidir").
  En el directorio, la tarjeta y la vista rápida no aparece.

Medido el 2026-12-20: 221 modelos en el asesor; base de ofertas de todo el mercado: pastillas 3.972,
óptica 3.970, amortiguador 3.258, embrague 2.583, filtro 1.866, **distribución 504**.

## Lo que se encontró mirando Mercado Libre (2026-12-20)

- **El año está en el título del repuesto**: "Paragolpe Del. Chevrolet Onix Prisma G1 Ltz
  2013...2016", "Paragolpe Del Chevrolet Onix 17-17", "Bomba De Agua Volkswagen Gol 1.6 G5 G6 G7 G8
  2009/2023", "Bomba Agua … Gol 1.6 1.8 1.9d Hasta 2008". Con las mismas búsquedas se puede quedar
  con lo que sirve al año de cada auto, sin pedir más páginas.
- **Las piezas de choque tienen precio y oferta**: 39 paragolpes delanteros de Onix, $ 2.700 a
  $ 8.200, separados por generación; varios vendedores, tiendas oficiales.
- **Un motor o una caja enteros no se venden como repuesto nuevo**: "motor completo gol" devuelve
  tapas de cilindro, bombas, radiadores. Lo mecánico grande se mide por sus piezas caras que sí se
  publican (tapa de cilindro, radiador, alternador, arranque, bomba de agua).

## Objetivo

Para cada aviso, con su modelo y su año:

1. **Facilidad para conseguir repuestos**: Fácil / Regular / Difícil, por grupo y en total.
2. **Costo de los repuestos**: Económico / Promedio / Caro, por grupo y en total, contra el resto
   del mercado.
3. **Cuánto sale un golpe típico**: una cifra en pesos, sólo si todas sus piezas tienen precio.
4. Visible en **tarjeta, vista rápida y ficha**, y **filtrable y ordenable** en el directorio.

Tres grupos:

| grupo | piezas (claves sin dígitos, ver gitleaks en AGENTS.md) |
|---|---|
| choque | `paragolpe_delantero`, `paragolpe_trasero`, `capot`, `guardabarros`, `espejo`, `parabrisas`, `optica` (ya existe) |
| mecánica | `tapa_cilindro`, `radiador`, `alternador`, `arranque`, `bomba_agua` |
| mantenimiento | `pastillas`, `filtro_aceite`, `amortiguador`, `embrague`, `distribucion` (ya existen) |

La óptica cambia de grupo para la presentación pero **sigue dentro del índice viejo** (ver
"Lo que no se mueve").

## No-objetivos (v1)

- Repuestos usados de desarmaderos (Facebook, usados de ML): segunda etapa, aprobada como "después".
- Mano de obra, chapa y pintura, stock real de las casas de repuestos.
- Un puntaje combinado auto-por-auto en el asesor de compra (se puede sumar después como prioridad).
- Leer códigos de generación ("G5", "G2") como años: necesita una tabla generación→años por
  modelo; en v1 un título sin años explícitos no se ata a un año (ver reglas).

## Anti-objetivos (fallar aunque "funcione")

- **Llamar "difícil" a un modelo porque nuestra búsqueda no lo encontró.** Precisión sobre recall:
  un modelo sin lectura completa, o con pocas piezas leídas, queda **sin calificación**, nunca
  "difícil". Una pieza "sin oferta" cuenta sólo si su búsqueda contestó bien (`pageIsReading`).
- **Sumar una canasta a la que le faltan piezas**: el golpe típico existe sólo con todas sus piezas
  con precio (lección de `docs/app/PRECIOS.md`).
- **Mover sin querer números ya publicados**: el costo mensual, el comparador y la oferta de
  automotora dependen del índice de seis piezas.

## Lo que no se mueve

`PublicCarAdvisorParts.index` se sigue calculando **exactamente igual**: mismas seis claves, misma
fórmula, misma base, a nivel modelo (sin año). Un test fija que con los mismos registros de hoy da
el mismo número. Los grupos nuevos viven en campos nuevos.

## Reglas

### Lectura (job `currency-autos-parts`)

- `CAR_PARTS` pasa de 6 a 17 piezas, cada una con su categoría de ML **verificada contra el
  puente** (como se hizo el 2026-09-24), `query`, `mustSay`/`mustNotSay`, `front`/`perUnit`. Las
  reglas de modelo de hoy (palabra entera, marca para nombres cortos, hermanos más largos) valen
  igual. Reglas nuevas que el builder confirma mirando títulos reales antes de fijarlas:
  - paragolpe delantero ≠ trasero; "rejilla", "moldura", "soporte", "spoiler", "puntera" no son el
    paragolpe;
  - capot ≠ "amortiguador de capot", "cerradura", "bisagra";
  - espejo exterior (no "luna" suelta, no "carcasa", no "espejo interior");
  - parabrisas ≠ "escobilla", "burlete", "sensor";
  - tapa de cilindro ≠ "junta de tapa", "tapa de válvulas", "tornillos";
  - radiador ≠ "tapa de radiador", "electroventilador", "manguera"; alternador ≠ "regulador",
    "polea", "escobillas"; arranque ≠ "bendix", "solenoide" suelto.
- **Se guardan las ofertas, no sólo la mediana**: por pieza, la lista de ofertas que pasan el filtro
  (precio en pesos, id de vendedor, rango de años leído del título, original sí/no si el título o el
  filtro `IS_OEM_REPLACEMENT` lo dice). Máximo 50 por pieza (una página). El año se aplica al
  publicar, así un mejor lector de años se aplica sin volver a leer.
- `shouldReplacePartsRecord` sigue igual sobre las seis viejas y además: una lectura nueva con menos
  de la mitad de piezas con oferta que la anterior no pisa.
- Presupuesto: 17 búsquedas por modelo. 221 modelos / 14 días ≈ 16 modelos/día ≈ 270 búsquedas/día
  a 2 s, dentro de las tres ventanas de 10 min que ya tiene. Si no entra, se alarga la relectura de
  las piezas de choque y mecánica (cambian menos que el mantenimiento), no la ventana del puente.
  Se mide la primera semana y el número va al PR.

### Año

- Lector de rango de años del título (`classes/autos/repuestosYears.ts`, puro, con tests de títulos
  reales): "2013...2016", "2013-2016", "13-16", "17-17", "2017/2020", "2009/2023", "hasta 2008",
  "desde 2017", "2017 en adelante", "2017+", "16>", año suelto "2022". Siglas de cilindrada
  ("1.6", "1.9d") y códigos de generación no son años.
- Para un auto del año Y: cuenta una oferta cuyo rango contiene Y, o que no declara años. Si el
  modelo tiene suficientes ofertas con año declarado para esa pieza (≥ 3 con rango que contiene Y),
  se usan **sólo** ésas (más preciso); si no, todas las sin-año más las que contienen Y.
- Un rango que no contiene Y nunca cuenta para Y. Eso hace que un modelo viejo cuyas piezas ya no
  se publican salga "difícil": es la señal que el dueño quiere.

### Por pieza, para un modelo y año

- **Página cortada** (decisión de la revisión): ML ordena por relevancia y se lee una página de 50.
  Se guarda `paging.total` por pieza. Si la página no trajo todo (`total` > lo leído) y para el año
  Y no hay ninguna oferta, la pieza queda **sin dato** para Y, no "sin oferta": no estar en la
  primera página no prueba que no exista. Sólo una búsqueda que vio todo (`total` ≤ leído) puede
  decir "sin oferta". El builder mide cuántas piezas quedan sin dato por esto; si son muchas en
  choque, se pide una segunda página sólo para esas piezas y esos modelos (con el número de
  búsquedas en el PR), nunca para todo.
- **Disponible**: ≥ 3 ofertas y ≥ 2 vendedores (los umbrales de hoy, `PART_MIN_OFFERS`,
  `PART_MIN_SELLERS`). **Escasa**: 1–2 ofertas o un solo vendedor. **Sin oferta**: 0, con la
  búsqueda bien contestada.
- **Precio**: mediana (y p25/p75) sólo si está disponible.

### Por grupo

- **Facilidad** (choque y mecánica, por año): un puntaje 0–1 = (disponibles + ½ escasas) / piezas
  con dato; exige ≥ 4 piezas con dato en choque y ≥ 3 en mecánica, si no el grupo queda sin
  calificación. La etiqueta sale del MISMO puntaje por cortes (propuesta: Fácil ≥ 0,85, Difícil
  < 0,5 o dos o más "sin oferta"; Regular el resto), así etiqueta, filtro y orden nunca se
  contradicen. Mantenimiento no lleva facilidad (casi siempre se consigue; si algún día no, se
  agrega igual). Los cortes son **propuesta**: el builder mide la distribución sobre todos los modelos y años con avisos, mira a
  mano 20 casos "difícil" (que no sean fallas de búsqueda) y fija los cortes en constantes con los
  números en el PR y en `docs/app/AUTOS.md`.
- **Costo**: choque y mecánica, por año: índice del grupo = media geométrica de (mediana del
  modelo-año / mediana de la pieza entre todos los modelos-año medidos, cada modelo-año con avisos
  pesa uno), con ≥ 3 piezas con precio. **Mantenimiento usa el índice viejo** (decisión de la
  revisión): por modelo, seis piezas, el mismo número que ya muestran el comparador y que escala el
  costo mensual. Así el sitio dice un solo "% contra el promedio" para el mantenimiento. La óptica
  aparece en la lista de choque y además sigue dentro de ese índice: es una pieza de las dos cosas. Económico / Promedio / Caro por terciles medidos del índice del grupo;
  cortes en constantes con fecha.
- **Total**: Facilidad total = el puntaje más bajo de choque y mecánica (el miedo es el golpe y la
  rotura grande); si uno de los dos no tiene calificación, el total es null (precisión sobre
  cobertura). `easeRank` = ese puntaje, desempate por `costIndex`. Costo total = media geométrica de los índices
  de grupo que existan, con ≥ 2 grupos.
- **Golpe típico** (`hitUyu`): paragolpe delantero + óptica + capot, medianas del modelo-año, sólo
  si las tres tienen precio. Se rotula "sólo piezas nuevas, sin mano de obra ni pintura".

- **Original sí/no** se guarda en la oferta privada y no se usa en v1 (`IS_OEM_REPLACEMENT` es un
  filtro de ML que aparece en `refine` de las búsquedas de paragolpes; queda para una etapa futura).

### Lo que se publica

- **En cada fila de `carcatalog`** (lo escribe `sync_autos.ts` al armar el catálogo, como
  `ownership` y `saleSpeed`): `parts: { ease: "facil"|"regular"|"dificil"|null, cost:
  "economico"|"promedio"|"caro"|null, easeRank: number|null, costIndex: number|null, hitUyu:
  number|null, readAt }`. Compacto: entra en la tarjeta y en los filtros sin leer otra colección.
- **El detalle por pieza**: colección pública nueva `carpartsreports`, un documento por
  `marketSlug` con, por año con avisos, cada pieza (estado, ofertas, vendedores, mediana, p25, p75)
  y los grupos. La lee la ficha y la vista rápida por una ruta propia
  (`/api/cars/repuestos/<marketSlug>?year=Y`), con proyección campo por campo. Ningún título ni id
  de vendedor de ML sale al público: sólo conteos y precios.
- Lo arma la corrida de `currency-autos` (diaria y horaria leen el mismo registro privado; la
  horaria no relee ML). El índice viejo sigue en `caradvisorsnapshots`.

## En pantalla

Lenguaje de la persona, no del método. Dos palabras por eje, siempre en el mismo orden
(facilidad · costo), con color de estado del sistema (`--cu-*-ink`, tintas de estado de
`listing-cards.css`), nunca rojo para "difícil" (el rojo es sólo para borrar, regla del dueño 3/12):
ámbar/neutro.

**Tarjeta del directorio** (`CarsListingCard`): una línea corta, sólo si hay calificación:
`🔧 Repuestos fáciles · económicos`. Sin calificación, nada (no "sin datos").

**Vista rápida** (`CarsQuickView`) y **ficha** (`[key].vue`): un bloque propio "Repuestos" con
`CarsFigureBlock` (el mismo cascarón que "Seguridad" de Latin NCAP):

```
Repuestos para un Onix 2018                              [Mercado Libre]
 Choque         Fácil de conseguir · Promedio
                Un golpe delantero típico: ~$ 14.500 en piezas
 Mecánica       Fácil · Económico
 Mantenimiento  Económico (12 % menos que el promedio)
 [Ver las 17 piezas ▾]   (tabla: pieza · ofertas · precio típico)
 Avisos de repuestos nuevos en Mercado Libre que nombran el modelo y sirven para el 2018,
 leídos el 18/12. Sin mano de obra.
```

La tabla del desplegable usa `DataTableTools` (sin scroll horizontal en teléfono, regla del dueño
30/11) dentro de `CollapsibleSection`. La línea vieja de repuestos de `CarsOwnershipInsight` se
saca (no duplicar); la frase del índice se queda o se muda al bloque nuevo, decisión del builder
mientras el número no cambie.

**Filtros** (pedido explícito del dueño): dos grupos de opciones en `CarsFilters`, cada uno como
"al menos":

- "Repuestos fáciles de conseguir": `rep=facil` (sólo Fácil) o `rep=regular` (Fácil o Regular).
- "Repuestos económicos": `repcosto=economico` o `repcosto=promedio` (Económico o Promedio).

Con conteos (facetas) como los demás filtros. Un aviso sin calificación **no cumple** un filtro de
repuestos (la misma regla que carrocería), y el texto del filtro activo lo dice. Dos órdenes nuevos:
"Repuestos más fáciles" (`easeRank`) y "Repuestos más baratos" (`costIndex`), con los nulos al
final (`carsSortField` ya excluye nulos en órdenes ascendentes). `ActiveFilters` y la descripción
del filtro (`app/utils/cars.ts` ~915) los nombran.

**Comparador** (`carCompare.ts`): las filas de grupo (facilidad y costo de choque, mecánica,
mantenimiento) y el golpe típico, para el año de cada columna. El "Índice de repuestos" viejo queda.

## Restricciones

- El puente `:9656` es compartido: mismo ritmo, mismo hueco, mismo corte a los 3 fallos.
- APP DB sólo desde el VPS; el `.env` local apunta a producción: los dry-run no escriben.
- `npx tsc -p tsconfig.production.json --noEmit` entero antes de empujar (el build compila tests).
- Medir a volumen real (regla del dueño 2026-12-20): consulta del directorio con los filtros nuevos
  sobre los ~21.000 avisos (con índice en `parts.ease`/`parts.cost` si hace falta) y tiempo del
  armado de `carpartsreports` en la corrida de autos; los números van al PR.
- Repo público: nada de cifras de ingreso.
- Cambio de UX, no de SEO: sin fila en `docs/seo/experiments.json` salvo que se toque un título o
  una descripción.
- Docs: fila de `currency-autos-parts` en `AGENTS.md` y sección "El asesor de compra y los
  repuestos" de `docs/app/AUTOS.md`.

## Enfoques considerados

- **A. Ampliar el lector existente** (elegido por el dueño): 17 piezas en tres grupos, año desde el
  título, facilidad por ofertas y vendedores, en tarjeta, vista rápida, ficha, filtros y comparador.
  Reusa job, reglas de títulos, ventana del puente e índice.
- **B. A + repuestos usados de desarmaderos**: ayuda en modelos viejos, pero títulos más sucios y
  más carga sobre la sesión de Facebook compartida. Queda para después.
- **C. Sólo mostrar mejor lo existente**: barato, pero no cubre choque, año ni disponibilidad, que
  es lo que se pidió.

## Lo que queda al builder

- Categorías de ML de las piezas nuevas (verificarlas contra el puente) y sus `mustSay`/`mustNotSay`
  mirando títulos reales.
- Los cortes de Fácil/Regular/Difícil y de los terciles de costo, medidos.
- Si el detalle por año cabe mejor como un documento por modelo o por modelo-año.
- Índices de Mongo que hagan falta para los filtros.
- Si la frase del índice viejo vive en el bloque nuevo o en "Datos para decidir".
