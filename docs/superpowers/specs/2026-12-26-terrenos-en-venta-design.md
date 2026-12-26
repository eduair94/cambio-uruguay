# Terrenos en venta: directorio, mapa y oportunidades

Pedido del dueño (26/12/2026): analizar el nicho y crear el directorio de venta de terrenos con la misma
lógica que el de viviendas, con filtro y página propia de oportunidades (precio contra la media, ubicación
para construir algo que se pueda alquilar, expectativas de revalorización) y un mapa interactivo de la
calidad del de viviendas.

## El nicho, medido el 26/12/2026

- **Demanda** (búsquedas por mes en Uruguay): terrenos en venta 720, terrenos en venta montevideo 590,
  maldonado 590, ciudad de la costa 480, chacras en venta 480, campos en venta uruguay 390, punta del
  diablo 390, piriápolis 320, punta negra 320, canelones 260, y una cola larga de balnearios de 90 a 210
  cada uno. Las consultas de «invertir en terrenos» casi no existen: quien busca, busca una zona.
- **Dificultad** cercana a cero y el sitio no aparece en ninguna. Google contesta con un resumen de IA en
  las nueve consultas miradas, así que la página tiene que dar lo que un resumen no puede: el aviso, el
  mapa y la comparación.
- **Competencia**: InfoCasas (~10.500 avisos entre terrenos y rurales), Mercado Libre (~11.900), Casasweb
  (~850) y El Gallito (~3.200). Ninguno muestra cuánto pide un lote por m² contra los de su zona, ni
  explica por qué algo es una oportunidad, ni junta portales en un mapa, ni dice qué suelo es.

## Qué se construye

1. `/terrenos-en-venta-uruguay`: lista, filtros y mapa de terrenos, chacras y campos.
2. `/terrenos-en-venta-uruguay/<aviso>`: la ficha, con la comparación explicada, lo que dicen los mapas
   oficiales del punto, el caso «construir y alquilar» y qué mirar antes de comprar.
3. `/oportunidades-terrenos-uruguay`: las oportunidades con sus motivos, y el método a la vista.
4. Páginas por zona con el filtro puesto, con el marco de `docs/app/PAGINAS_DE_BUSQUEDA.md`.
5. La guía que ya existe, `/guias/comprar-un-terreno-uruguay`, se rehace para llevar al directorio.

## Qué es una oportunidad

Tres lecturas separadas, cada una con su evidencia. No hay puntaje único ni promesa.

| Motivo | Qué se mide | Con qué |
|---|---|---|
| Precio | US$ por m² contra 8 a 14 lotes parecidos de **otros** anunciantes, ajustados por superficie | los propios avisos |
| Construir y alquilar | cuánto queda por m² construido, después de pagar el terreno, hasta lo que piden por una casa terminada de la zona; y qué alquiler piden ahí por año y en enero, por separado | directorios propios de venta y alquiler |
| La zona crece | viviendas entre los censos 2011 y 2023 y superficie construida desde 2015 | INE y Catastro |

- «La zona crece» nunca alcanza sola: suma a otra razón. No se escribe un porcentaje de suba esperada.
- «Construir y alquilar» no supone un costo de obra, porque **no hay un costo oficial por m² publicado en
  Uruguay**: da el tope («si construir te cuesta menos que esto, sale más barato que comprar hecha») y el
  lector pone el suyo.
- Se descarta como oportunidad, aunque sea barata: derechos posesorios o hereditarios, preventa, algo
  construido, precio «desde», superficie que el texto contradice, título que nombra otro lugar, punto en
  suelo rural o en una mancha de inundación oficial, y todo lo que pide menos de 55 % bajo la referencia
  (casi siempre se vende otra cosa).

## Enfoques considerados

- **Sumar los terrenos al catálogo de viviendas.** Se descarta: la comparación, los filtros y la ficha de
  una vivienda (dormitorios, m² construidos, renta) no describen un lote, y `propertySalesPublic.ts`
  los publicaría como apartamentos.
- **Un modelo estadístico de precio** (regresión sobre todo el país). Error medio peor en zonas chicas y
  nadie puede revisarlo. Se descarta.
- **Vecinos parecidos** (elegido): se muestran los avisos usados, así que cualquiera puede verificar la
  cifra. Medido sobre 6.629 lotes: donde los vecinos coinciden entre sí (2.017 lotes) el error mediano es
  19 %; por eso una oportunidad empieza en 20 % y no antes.

## Fuentes

- **InfoCasas**: `/venta/terrenos/<departamento>` y `/venta/chacras-o-campos/<departamento>`, permitidas
  por su robots.txt. **Casasweb**: `/venta/terrenos|chacras|campos` y la ficha de cada aviso.
- **Mercado Libre queda afuera** en esta versión: su robots.txt no permite recorrer las páginas de
  resultados. **El Gallito también**: sus términos lo prohíben y el permiso que hay cubre alquileres.
  La página lo dice en el aviso de cobertura.
- Suelo e inundación: servicios públicos del Ministerio de Vivienda (DINOT) y DINAGUA, un punto por
  vez, sólo para avisos que publican su ubicación. Sin respuesta es «sin dato», nunca «permitido».
- No se usa el «mapa de calor» del Registro que expone el mismo servidor: parece un archivo de trabajo
  con datos personales.

## Límites

Precios pedidos, no de venta. Un aviso no es una tasación ni un permiso de obra: la ficha manda a pedir la
información del padrón en la intendencia. Sin teléfonos en el texto público, como en viviendas. Un punto
que comparten varios avisos marca una zona y no un lote. No se unen avisos: los que coinciden en zona,
superficie y precio se avisan entre sí y en oportunidades se muestra uno.

## Cómo se sabe si funcionó

Fila en `docs/seo/experiments.json` con las rutas nuevas (veredicto a los 28 días). La salud del dato la
cuida `currency-data-freshness`; las cifras de cada corrida quedan en `landmetas`.
