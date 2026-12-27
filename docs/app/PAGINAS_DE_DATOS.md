# Páginas de datos: una plantilla y un documento por página

Para una familia de cientos o miles de páginas que salen de los datos del sitio (27/12/2026). Una página
escrita por una persona va por `docs/app/PAGINAS_DE_CONTENIDO.md`; ésta la escribe un job.

| Pieza | Dónde |
| --- | --- |
| Lo que es una página | `JsonPage` (`app/utils/jsonPage.ts`) más sus claves, su tarjeta y sus listas: `classes/datapages/types.ts` |
| El armador de cada familia | una función pura, filas → documentos (`classes/equipar/brandPages.ts`) |
| Qué se escribe | `classes/datapages/plan.ts`: sólo lo que cambió (`contentHash`) |
| Dónde queda | APP DB `datapages` (un documento por página) y `datapagefamilies` (el día de la última corrida) |
| Cómo se lee | `/api/data-pages?path=…` y `/api/data-pages/list?family=…&key=…&value=…` |
| Cómo se dibuja | `<DataPage>`, para todas las familias; lo propio de una (un directorio, un mapa) va en su espacio |
| Enlaces hacia ellas | `<DataPageLinks family by value title>`, en la página de donde salen |
| Sitemap | solo: entra toda página `live` |

El formato es el mismo de las páginas escritas a mano, así que un cambio en un bloque se ve en todas. Lo
único que agrega el origen `data` en `utils/contentBlocks.ts` es que una tarjeta puede mostrar la foto
del aviso y abrirlo (`url`), y que una celda admite la dirección larga de un aviso. Nunca Facebook: sus
direcciones vencen en días.

## Reglas

- **Una página se abre con datos suficientes y se cierra cuando faltan.** `strength: 'publish'` la abre;
  `'keep'` alcanza para una que ya está, para que no entre y salga del índice por un aviso.
- **La que se queda sin datos no da 404**: pasa a `live: false`, sale del sitemap y redirige (302) a su
  directorio. Una dirección que nunca existió sí es 404.
- **Una corrida flaca no toca nada**: si arma menos del 60 % de las publicadas (y había 10 o más), se
  anota el motivo en la familia y queda lo anterior.
- **Las cifras las calcula el armador, nunca la página ni una IA.**
- Sólo en español (`defineI18nRoute`), como las páginas de búsqueda.

## Sumar una familia

1. Medir antes: volumen de búsqueda por página, cuántas tienen datos propios de sobra y si ya las
   contesta otra página del sitio.
2. El armador en `classes/<feature>/`, con su test: `jsonPageIssues(page, 'data')` sobre páginas reales.
3. Llamar a `publishDataPages(familia, páginas, hoy)` desde el job que ya tiene los datos, en su propio
   `try`.
4. La ruta: `useDataPage(path, volver)` y `<DataPage>`. Copiar
   `pages/equipar-casa-uruguay/productos/[categoria]/[marca].vue`.
5. La ruta en `siteNav.ts` (`DYNAMIC_ROUTE_KEYS`), `llmsIndex.ts`, `seoContract.test.ts` y su fila en
   `docs/seo/experiments.json`.

## Familias

### `hogar-marca`: `/equipar-casa-uruguay/productos/<categoria>/<marca>`

«Lavarropas James», «heladera Samsung». La arma `sync_equipar.ts` después de guardar el directorio. Se
eligió midiendo las familias posibles: 145 de 196 pares tienen búsquedas en Uruguay (24.000 a 36.000 por
mes) y los resultados son la web de una sola tienda o el listado de Mercado Libre.

- **Qué aporta:** el mismo modelo en cada tienda. El código se lee del título (`modelCode.ts`), porque
  cada tienda lo escribe a su manera («LR-1006 G7», «Lr 1006 Inv G7»). En televisores y aires el código
  nombra la gama, así que hace falta además el tamaño. Dos precios con más de 1,5 veces de distancia no
  se comparan: es otro tamaño, un combo o un error.
- **La marca** la declara el aviso o la nombra el título (`brands.ts`, lista cerrada revisada a mano). El
  27/12/2026 24.875 de 28.964 avisos vigentes no la tenían; el lector completa unos 6.500. Una tienda
  que se declara marca de todo lo que vende (Divino), o que declara una y titula otra, se corrige con el
  título.
- **Mínimo para abrir:** 10 avisos, 5 nuevos y 3 vendedores. La marca propia de una sola tienda no entra.
- Nuevo y usado no comparten ninguna cifra; un precio dudoso o de moneda deducida no cuenta.
- Medido con los avisos de ese día: 191 páginas, 111 con comparación entre tiendas, 2 s de cálculo.

**Siguiente familia candidata:** componentes de PC por modelo (unas 142 páginas, 13.000 búsquedas por mes).
Autos por modelo y año queda para después del 24/1/2027: antes ensuciaría las mediciones abiertas el 26/12.
