# Casas contenedor y contenedores (`/casas-contenedor-uruguay`, `/contenedores-uruguay`)

Dos directorios sobre los mismos datos: casas contenedor por un lado; contenedores marítimos,
refrigerados, oficinas y módulos por el otro. Cada uno con venta y alquiler. Ningún aviso está en los
dos. Publicado el 26/12/2026.

## Por qué dos páginas

Demanda medida con DataForSEO el 26/12/2026 (Uruguay, por mes): «casas contenedor» 3.600, «casas
contenedor uruguay» 720, precio ~300, por dormitorios 140–170; «contenedores» 1.600, medidas de 40 pies
390 y de 20 pies 210, «contenedor 20 pies» 320, montevideo 260, venta 110–140, oficina 90, alquiler 50.
Son dos intenciones: quien busca una casa pregunta por dormitorios y qué incluye; quien busca una caja,
por pies y medidas. Nadie junta los avisos con las listas de precios de las empresas.

## Piezas

| capa | archivo |
|---|---|
| job (pm2 `currency-contenedores`, 23:13 UTC) | `sync_contenedores.ts` |
| registro (categorías y banda por operación) | `classes/contenedores/registry.ts` |
| lo que dice el aviso (pies, m², dormitorios, estado, usos, extras) | `classes/contenedores/specs.ts` |
| tipo, operación y moneda; fila publicada; resumen | `classes/contenedores/build.ts` |
| fuentes | `classes/contenedores/mercadolibre.ts`, `companies.ts` y `classes/retail/sources/facebook.ts` |
| APP DB | `contenedorlistings`, `contenedormetas` (modelos espejados en `app/server/models/`) |
| API | `app/server/api/contenedores.get.ts` (`?ambito=casas\|contenedores` + filtros) |
| filtros, orden, conteos, textos | `app/utils/contenedores.ts` |
| página | `app/components/contenedores/` (`Page.vue` es el marco de las dos) |
| normas departamentales | `app/utils/contenedoresNormas.ts` |

Son cientos de filas: la API las lee todas y filtra en memoria con las mismas funciones que prueban
los tests y el e2e.

## Reglas

- **Una venta y un alquiler mensual nunca se comparan**: ni en una banda, ni en una cifra, ni en el
  orden por precio (primero las ventas).
- **La casa con terreno va aparte**: no entra en el precio típico ni en el orden por m². El filtro
  «Terreno» tiene tres respuestas: con, sin y «No lo dice», que es la mayoría. «Llave en mano», «flete»
  o «entrega inmediata» no prueban que el terreno no esté incluido.
- **Una casa que el aviso ubica en un lugar sin nombrar el terreno** («En San Luis», «a 3 cuadras de
  playa», una ficha con más de 200 m²) queda `sited`: se muestra, la vista rápida avisa que hay que
  preguntarlo, y no cuenta para el precio típico ni para el precio por m². En la muestra del 26/12/2026
  eran 13 de 42 y subían la mediana de US$ 16.990 a 23.450.
- Lo que el título da por vendido, alquilado o reservado no se publica.
- Dos avisos con el mismo título y precio son una copia, salvo que se sepa que son de dos vendedores.
- **La moneda de Marketplace no se cree**: Facebook dice pesos por defecto. Un monto imposible en pesos
  y normal en dólares se lee en dólares y queda marcado (`currencyInferred`), fuera de las cifras.
- Una cifra sale con la muestra mínima de `MIN_SUMMARY_SAMPLE`. Sin muestra no hay cifra.
- La superficie que el aviso no dice se estima por las cajas (20 pies ≈ 15 m²) y se imprime con «≈».
- La lista de una empresa es «Desde», dice «+ IVA» cuando la empresa lo dice, y enlaza a su página.
- Sin teléfonos ni nombres de particulares en las filas públicas (`publicSeller`, también en Mercado
  Libre): el número escrito en un título se guarda en `advertcontacts` antes de limpiarlo (`docs/app/PRODUCT_LEADS.md`).
- Una corrida con menos del 40 % de lo vigente no escribe y sale con 1.
- Los avisos de Facebook vendidos o reservados salen por `unavailable` (`docs/app/FB_FOTOS.md`).

## Normas departamentales

Salto, Maldonado, Rocha y Lavalleja, leídas en los textos oficiales el 26/12/2026. Los departamentos sin
norma encontrada no se listan: no encontrarla no prueba que no exista. Al cambiar una, corregirla con su
fecha (`CONTENEDOR_NORMAS_REVIEWED`).

## Probar

```
npx ts-node sync_contenedores.ts --dry-run --only-companies --json=.scratch/data/contenedores.json
npx vitest run tests/contenedores
cd app && npx vitest run tests/unit/contenedores.test.ts
```

Mercado Libre se lee por el puente `:9656`, que sólo contesta en el VPS.

## Qué falta

- Páginas de búsqueda (`docs/app/PAGINAS_DE_BUSQUEDA.md`) por dormitorios, por pies y de alquiler,
  cuando la corrida real diga cuáles tienen avisos suficientes.
- La página de avisos vendidos, el ranking de lo más visto y el historial de precio por aviso.
