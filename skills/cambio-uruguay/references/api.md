# API de Cambio Uruguay

Dos hosts, los dos JSON, sólo GET, sin clave y con CORS abierto.

| Host | Qué tiene | Documentación |
|---|---|---|
| `https://api.cambio-uruguay.com` | cotizaciones, BCU, historia, cifras, nafta, región, súper | Swagger: `/api-docs/` (JSON en `/api-docs.json`) |
| `https://cambio-uruguay.com/api/datos` | alquileres, autos, medianas de mercado (datos abiertos) | OpenAPI: `/api/datos/openapi.json`, guía: `/datos-abiertos-uruguay` |
| `https://cambio-uruguay.com/api/site` | búsqueda y texto de las páginas del sitio | — |

## Comandos del script → rutas

| Comando | Ruta | Notas |
|---|---|---|
| `rates CUR` | `GET api /` + `GET api /localData` | todas las filas del día; el script filtra la moneda, saca `bcu` y los tipos interbancarios, y aplica la regla de pizarras quietas |
| `best CUR --side` | igual que `rates` | `buy` = la persona compra → menor `sell`; `sell` = la persona vende → mayor `buy` |
| `convert N A B` | igual que `rates` | siempre pasa por pesos; sin comisiones ni mínimos |
| `official [CUR]` | `GET api /official-rates` | BCU, día hábil anterior (`day`) |
| `history ORIGEN CUR` | `GET api /evolution/{origen}/{CUR}[/{tipo}]?period=N` | `period` en meses; un origen inválido devuelve 400 con `validValues` |
| `changes` | `GET api /market-change?hours=N` | promedio del mercado contra hace N horas |
| `houses` | `GET api /localData` | nombre, web, departamentos, ficha del BCU |
| `figures` | `GET api /uy-figures` | salario mínimo, BPC, boleto, inflación, con fuentes |
| `fuel` | `GET api /combustibles` | precios de ANCAP vigentes e histórico mensual |
| `usage` | `GET api /usage` | plan, límites y consumo (anónimo sin clave) |
| `rentals` | `GET site /api/datos/alquileres` | `departamento, barrio, tipo, dormitorios (mínimo), moneda, precioMin, precioMax, mascotas=1, amueblado=1, q, orden (recientes, precio, precio-desc, metros, baja), pagina (1–50), porPagina (≤24)` |
| `cars` | `GET site /api/datos/autos` | `marca, modelo (slug marca-modelo), anioMin, anioMax, kmMax, precioMinUsd, precioMaxUsd, combustible, caja, departamento, vendedor (dealer, private), q, orden (price_asc, price_desc, km_asc, year_desc), pagina, porPagina` |
| `car-prices SLUG` | `GET site /api/datos/autos/precios` | `modelo, anio, minimo (≥5), nivel (todos, anio, version), formato (json, csv)` |
| `market MERCADO` | `GET site /api/datos/mercado/actual` | `mercado (alquiler, venta, autos)*, moneda, tipo (todas, apartamento, casa), dormitorios (todos, 0–3, 4plus), departamento (slug)` |
| `market … --series` | `GET site /api/datos/mercado/serie` | además `barrio` (slug), `modelo`, `anio`, o `clave` tal cual la da `/actual` |
| `search Q` | `GET site /api/site/search?q=&limit=` | `pages` (a qué página ir) y `content` (pasajes con `crawledAt`) |
| `page PATH` | `GET site /api/site/page?path=&offset=` | 8.000 caracteres por llamada; seguir con `nextOffset` |
| `call PATH` | cualquier GET | `--host api` (por defecto) o `--host site` |

Otras rutas útiles con `call`: `/regional` (AR, BR, PY, CL, BO), `/regional/compare?currency=ARS&amount=1000`
(¿cambio acá o llevo dólares?), `/bcu-rates` (tasas medias y topes de usura), `/loan-rates`,
`/precios/basket` (súper por departamento), `/frozen-quotes`, `/changes?code=USD&limit=20`,
`/exchange/{origen}/{CUR}`, `/exchanges/{origen}?latitude=&longitude=` (sucursales).

## Forma de las respuestas

- **Cotización** (`GET /`): `{origin, code, type, name, buy, sell, date, frozen?, frozenDays?}`. `type` vacío =
  efectivo; `EBROU` = online para clientes del BROU; `INTERBANCARIO` y el origen `bcu` no son precios
  de mostrador.
- **Datos abiertos**: `{version, fuente: {pagina, atribucion, licencia, nota}, actualizado, datos}`.
  `fuente.pagina` es la misma búsqueda en el sitio: dásela a la persona.
- Aviso de alquiler: `id, titulo, tipo, departamento, barrio, dormitorios, banos, superficieM2, amueblado,
  mascotas, precio, moneda, precioPesos, portales, vistoPorPrimeraVez, vistoPorUltimaVez, url`.
- Aviso de auto: `id, titulo, marca, modelo, modeloSlug, version, anio, km, precioUsd, combustible, caja,
  carroceria, departamento, vendedor, portal, oportunidad, url, precioDelModelo`.
- Mediana (`market`, `car-prices`): `p25, mediana, p75, avisos, vendedores` por cohorte o por año/versión.

## Errores

| Caso | Respuesta | Qué hacer |
|---|---|---|
| Parámetro inválido en `/api/datos` | 400 `{error: true, statusMessage}` | leer el mensaje y corregir |
| Origen inválido | 400 `{error, parameter, validValues}` | elegir de `validValues` (o `houses`) |
| Ruta inexistente | 404 HTML `Cannot GET …` | revisar la ruta en el Swagger |
| Clave mal formada o desconocida | 401 `{error: "invalid_api_key", message}` aun en rutas libres | corregir la clave o borrar la variable |
| Límite | 429 + `Retry-After` | el script espera una vez (≤ 60 s); después, esperar un minuto |
| Ficha inexistente | 404 `{statusMessage}` | el aviso ya no está |

Cabeceras de límite: `X-Plan`, `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`.
Sin clave: 600/min y 20.000/día por IP. Planes: https://cambio-uruguay.com/empresas.

## curl

```bash
curl -s https://api.cambio-uruguay.com/ | head -c 400
curl -s "https://api.cambio-uruguay.com/evolution/brou/USD?period=1"
curl -s "https://cambio-uruguay.com/api/datos/alquileres?departamento=Montevideo&barrio=Pocitos&dormitorios=2&precioMax=35000"
curl -s "https://cambio-uruguay.com/api/datos/autos/precios?modelo=chevrolet-onix&anio=2019"
curl -s -H "X-API-Key: $CAMBIO_URUGUAY_API_KEY" https://api.cambio-uruguay.com/usage
```
