# Depósitos y galpones (`/depositos-y-galpones-en-alquiler-uruguay`, `/depositos-y-galpones-en-venta-uruguay`)

Galpones, depósitos, locales industriales y bauleras de InfoCasas, Casasweb y Mercado Libre, una vez
cada uno. Dos páginas sobre los mismos datos: alquiler y venta. Publicado el 26/12/2026.

## Demanda

DataForSEO, 26/12/2026 (Uruguay, por mes): «galpones en alquiler» 110, «depósitos en alquiler» 70,
«alquiler de depósitos» 50, «galpones en venta» 50, «depósitos en venta» 10. Poco volumen, con intención
de negocio. Contestan los portales, sin precio por m² ni filtros de altura, camiones o trifásica.

## Piezas

| capa | archivo |
|---|---|
| job (pm2 `currency-depositos`, 19:13 UTC) | `sync_depositos.ts` |
| lo que dice el texto (altura, camiones, trifásica, m²…) | `classes/depositos/facts.ts` |
| fila publicada, repetidos, resumen por tamaño y por zona | `classes/depositos/build.ts` |
| fuentes | `classes/depositos/sources/`; los usa también `classes/locales/` con otras listas (`PropertyLists`) |
| APP DB | `depositolistings`, `depositometas` |
| API (en memoria, se relee por publicación) | `app/server/api/depositos.get.ts`, `app/server/utils/depositoIndex.ts` |
| filtros, orden, conteos, textos | `app/utils/depositos.ts` |
| página | `app/components/depositos/` (`Page.vue` es el marco de las dos) |

## Reglas

- **Un alquiler y una venta nunca comparten lista ni cifra.**
- Cada dato del texto vale sí, no o «no lo dice»; lo que no lo dice no cumple el filtro y la página lo
  aclara. Ninguno se verifica.
- **La superficie es la del edificio.** Varios portales ponen la del terreno: manda la que dice el texto,
  y si se contradicen el aviso queda sin superficie y sin precio por m².
- Un precio escrito por m² se convierte al total (`perM2`); una cifra imposible para el tamaño no entra
  en el resumen.
- Un terreno pelado, una chacra, un local comercial o una casa con galpón no entran (`depositoRejected`, por
  lo que nombra primero el título). Un terreno con galpón sí, con la superficie del galpón.
- Lo repetido se une con el mismo precio y la misma superficie, más el barrio, el título o el vendedor en
  común (`sameProperty`); dos superficies o dos barrios de un portal son dos lugares. `others` guarda los
  otros enlaces.
- «Posibilidad de trifásica» no es un sí, y «no entran camiones» es un no (`claim`). «Ideal para oficinas» o «lugar para
  montacargas» no afirman nada, y la altura de un muro o de un portón no es la del galpón.
- **Casasweb y Mercado Libre no dicen el día.** Lo que trajeron la primera vez queda sin fecha (`since: null`):
  va al final de «Más recientes» y no cumple «Publicado». Lo que aparece después
  lleva el día en que lo leímos por primera vez, guardado aparte (`depositometas`, `uy-seen`) para que una copia
  unida durante meses no pase por nueva cuando se va la otra.
- Una baulera no entra en el precio típico: es otra escala. Un box de hasta 40 m² es una baulera aunque el título diga galpón, y una
  de más de 200 m² es la superficie de todo el lugar: queda sin superficie.
- «Alquiler 15 días» no tiene precio por mes, así que sale sin precio.
- Mercado Libre pone a veces la calle donde va el barrio: con número, «Av.» o «Ruta» queda sin barrio.
- Primera lectura del servidor (27/12/2026): 676 en alquiler y 450 en venta. Mercado Libre trae 539 y 58,
  y dos de cada tres no están en los otros portales.
- El resumen exige la muestra de `MIN_SUMMARY_SAMPLE`, también por zona. Al lado del precio de la zona va
  la superficie del medio, porque el metro baja con el tamaño.
- Sin teléfonos ni nombres de particulares.
- Una corrida flaca no pisa la anterior; lo que hoy no se leyó sigue a la vista hasta que
  vence, cuenta en las cifras y sus repetidos no vuelven sueltos (`carried`). Una ficha de Casasweb que no
  contesta no borra lo que ya se sabía del aviso (`partial`); si la tarjeta trae otro precio, el aviso no se renueva.
- El IVA de la guía sale del artículo 60 del Decreto 220/998 y de la consulta DGI 6.069 (leídos el
  26/12/2026). La pregunta de Bomberos enlaza al trámite, que no dice qué depósitos lo necesitan.

## Medido (26/12/2026, sin Mercado Libre: el puente sólo contesta en el VPS)

944 avisos de dos portales en 416 s: 730 propiedades (300 en alquiler, 430 en venta), 210 repetidos.

## Probar

```
npx ts-node sync_depositos.ts --dry-run --json=.scratch/data/depositos.json
npx vitest run tests/depositos
cd app && npx vitest run tests/unit/depositos.test.ts
```

## Qué falta

- Mapa, avisos retirados, ranking de lo más visto e historial de precio por aviso.
- Páginas de búsqueda por zona, cuando la corrida real diga cuáles tienen avisos suficientes.
