# API HTTP pública (cuando no hay MCP)

Base: `https://cambio-uruguay.com`. JSON, sólo GET salvo donde se indica. Sin clave. Sé moderado:
el ranking por hogar admite ~10 consultas por minuto.

## Alquileres

- `GET /api/rentals` — directorio. Parámetros: `department`, `neighborhood` o `neighborhoods`
  (coma), `types` (vivienda, apartamento, casa, habitacion, local, oficina…), `bedrooms` (+
  `bedroomsExact=1`), `bathrooms`, `areaMin`, `areaMax`, `priceMin`/`priceMax` (PESOS),
  `currency` (UYU/USD: moneda del aviso), `monthlyMax` (total con gastos comunes, pesos),
  `expensesMax`, `pets=1`, `parking=1`, `furnished=1` (dice amueblado) o `sinMuebles=1` (dice sin
  muebles), `plazo` (anual, invernal), `garantia` (anda, contaduria, aseguradora,
  propietaria, deposito, bhu, aConvenir), `comodidades`, `dueno=1`, `q` (texto),
  `refLat`/`refLng`/`refLabel` + `sort=distancia`, `servicios` (denuncias, agua, luz, saneamiento,
  limpieza, alumbrado), `availability` (hide_any, hide_multiple), `sort` (oportunidad por defecto, recientes, precio,
  precio-desc, total, precio-m2, metros, distancia), `page`, `perPage` (6–48).
  Respuesta: `items[]` (con `offers[]`, `matchingOffer`), `total`, `medianUyu`, `facets`, `meta.usdUyu`.
- `GET /api/rentals/ficha/<key>` — una vivienda: `property`, `market`, `similar`.
- `GET /api/rentals/zone-profile?zone=<officialZone.zone>&department=…` — servicios del barrio.
- `GET https://google-maps-proxy.checkleaked.cc/geocode?address=<dirección o lugar>&components=country:UY` —
  coordenadas (Google Maps; reconoce lugares por nombre). También: `GET /api/rentals/geocode?q=…` (Google Maps, el mismo que usa el sitio).
- `POST /api/rentals/fit` (JSON) — ranking por hogar. Cuerpo: `people[]` (`id`, `label`,
  `incomeUyu`, `remoteDays`, `destinations[]` con `id`, `label`, `kind` work|study|other, `lat`,
  `lng`, `days`, `mode` walking|bicycling|transit|driving, `targetKm`), `housingBudgetUyu`,
  `otherExpensesUyu`, `savingsUyu`, `transportUyu`, `department`, `types`, `minBedrooms`,
  `minArea`, `pets`, `parking`, `furnished`, `hideReported`, `includeOverBudget`,
  `priority` balanced|budget|commute, `zones` opcional `{mode: prefer|only, include:[{department,
  neighborhood}], exclude:[…]}`. Ids: letras, números, guiones.
- `GET /api/rentals/analysis?department=&neighborhood=&type=&bedrooms=&currency=` — estadísticas.
- `POST /api/rentals/estimate` (JSON) — tasador: `department`, `neighborhood`, `type`, `bedrooms`,
  `bathrooms`, `area`, `areaBasis` built|total, `currency`, `parkingSpaces`, `askingPrice`.
- `GET /api/rentals/zones?department=&propertyType=&bedrooms=` y `GET /api/rentals/zone-scores` — barrios.
- `GET /api/property-opportunities?operation=rent|sale&department=&neighborhood=&type=&bedrooms=&maxPrice=&sort=`.

## Autos

- `GET /api/cars` — `q`, `brand` (slug), `model` (slug marca-modelo), `yearMin`, `yearMax`, `kmMax`,
  `l100Max`, `autonomiaMin` (km con una carga, sólo eléctricos), `rep` facil|regular|dificil (repuestos), `priceMin`, `priceMax` (US$), `fuel`, `transmission`, `body`, `doors`, `color`,
  `department`, `seller` dealer|private, `source`, `priceDrop=1`, `opportunity=1`, `noRisk=1`,
  `sinceDays`, `sort` (opportunity por defecto, recent, price_asc, price_desc, km_asc, year_desc, consumption_asc, range_desc, parts_easy), `page`.
- `GET /api/cars/ficha/<key>`, `GET /api/cars/market/<marca-modelo>`.
- `GET /api/car-opportunities`, `GET /api/car-risks?category=`, `GET /api/car-report`.

## Computadoras usadas

- `GET /api/computadoras` — `q` (título), `tipo` (notebook, desktop, all-in-one, mini-pc, gpu, cpu, ram, storage,
  motherboard, psu, combo, piezas), `marcaEquipo`, `marca` (intel, amd, apple), `familia` (core-i5, ryzen-7…),
  `procesador` (`cpu:i7-8700`), `placa` (`gpu:rtx-3060`), `dedicada=1`, `vramMin` (4, 6, 8, 12), `ramMin` (4, 6, 8, 12,
  16, 24, 32, 48, 64), `ramTipo`, `ssd=1`, `discoMin` (256, 512, 1000), `cpuAnio` (2015, 2018, 2020, 2022, 2024),
  `precioMinUsd`/`precioMaxUsd` (dólares ENTEROS), `departamento`, `fuente`, `sinFallas=1`, `oportunidad=1`,
  `dias` (1, 3, 7, 30), `orden` (oportunidad por defecto, recientes, precio_asc, precio_desc, relacion, ahorro, ram, cpu_nuevo, disco), `pagina`.
  `juego` (slugs de juegos separados por coma, todos a la vez) y `juegoNivel=rec`.
  Un valor fuera de esos escalones se ignora sin avisar.
- `GET /api/computadoras/juegos` — `q` busca un juego y sus requisitos; con `aviso=<slug>` cada uno trae `verdict`
  (`state`: rec, min, no, unknown; `parts` y `short`: las piezas que no llegan).
- `GET /api/computadoras/aviso/<slug>`, `GET /api/computadoras/oportunidades`, `GET /api/computadoras/componentes`.

## Productos

- `GET /api/phones`, `GET /api/chairs`, `GET /api/equipar`,
  `GET /api/movilidad/monopatin-electrico`, `GET /api/movilidad/bicicleta-electrica`.
- `GET /api/stores`, `GET /api/stores/<key>`, `GET /api/precios`, `GET /api/directorios`.

## Todo el sitio

- `GET /api/site/search?q=&limit=` — `pages` (a qué página ir: título, sección, URL; mismo índice que el
  buscador del sitio) y `content` (pasajes de texto que responden, con `crawledAt`).
- `GET /api/site/page?path=<ruta o URL>&offset=` — texto de una página por tramos de 8.000 caracteres (`nextOffset`).
- `GET /api/site/sections` — el menú: secciones y páginas principales.

## Links para la persona

- Ficha de alquiler: `https://cambio-uruguay.com/alquileres/<key>`
- Búsqueda de alquiler: `https://cambio-uruguay.com/alquileres-uruguay?<mismos parámetros>`
- Ficha de auto: `https://cambio-uruguay.com/autos-usados-uruguay/<key>`
- Ficha de computadora: `https://cambio-uruguay.com/computadoras-usadas-uruguay/aviso/<slug>`
- Modelo: `https://cambio-uruguay.com/autos-usados-uruguay/precios/<marca-modelo>`
