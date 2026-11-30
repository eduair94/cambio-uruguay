# «Cómo cambiar en <casa>»: la entidad explicada antes del histórico

Fecha: 2026-11-30.

## Por qué

Las tarjetas de «mejores cotizaciones» de la portada («#1 Prex $ 40,95») llevan a
`/historico/<casa>/<moneda>`, y esa página abría con récords y un gráfico. Quien hace clic en el
nombre de una entidad pregunta otra cosa: qué es, cómo se accede a ese precio, qué precio es y qué
cuesta alrededor. El histórico va después.

La respuesta no es la misma en las tres clases de entidad que el sitio compara lado a lado: en una
casa de cambio se va con billetes al mostrador, un banco tiene una pizarra y a veces otro precio
para clientes, y una fintech no tiene mostrador y sin cuenta no hay precio.

## Qué se hace

Un bloque, `<CasaHowItWorks>` (`app/components/casa/HowItWorks.vue`), en las tres páginas de una
entidad y siempre ANTES de lo que había:

| página | orden nuevo |
|---|---|
| `/historico/<casa>/<moneda>` | precio de hoy → bloque → histórico (récords, últimos cambios, período, gráficos) |
| `/historico/<casa>` | encabezado → bloque (dólar) → tabla de todas las monedas |
| `/casa/<casa>` | encabezado → bloque (dólar) → tabla |

El bloque, de arriba abajo:

1. Qué clase de entidad es (casa, banco, fintech) y desde cuándo opera.
2. El precio de hoy, una fila por canal, con cómo se toma cada uno (mostrador sin cuenta, pizarra
   del banco, app, eBROU, transferencia entre cuentas).
3. Qué significan compra y venta, con la cuenta hecha sobre ese precio y lo que se pierde al ir y
   volver.
4. Paso a paso.
5. Costos y límites, sólo si la entidad los publica y se leyeron (hoy: Prex).
6. Puntos a favor y a tener en cuenta, del relevamiento de `/casas-de-cambio`.

El BCU no es una entidad donde se cambie: ahí el bloque no se dibuja.

## Reglas

- **El canal es de la fila, no de la entidad** (`utils/casaHowItWorks.ts`), igual que el filtro
  «¿Dónde cambiás?»: BROU publica una pizarra y un eBROU, y son dos precios que se toman distinto.
- **Los pasos genéricos son de la clase de canal** y tienen que ser ciertos en todas las entidades
  de esa clase. Lo que es de UNA entidad (comisiones, límites, cómo se carga saldo) vive en
  `CASA_ACCESS` (`utils/casaProfile.ts`), sólo con lo que la propia entidad publica, con enlace y
  fecha de lectura. Una entidad sin entrada no tiene nada inventado.
- **Un tipo de fila que no se sabe cómo se toma no se explica** (queda afuera, como lo mayorista).
- **Un precio que no es de hoy se dice** («último precio publicado» y la fecha).
- **`casasDirectory.ts` no viaja al navegador**: el relevamiento sale por
  `/api/casa-profile/<casa>`, unos pocos KB.

## Alternativas descartadas

- **Cambiar el destino de las tarjetas de la portada** a la página de marca: mueve el enlazado
  interno de la familia con más impresiones del sitio en medio de una ventana de medición abierta,
  y el lector pierde la moneda que venía mirando.
- **Una ruta nueva `/casa/<casa>/como-funciona`**: sería una cuarta URL por entidad, justo después
  de consolidar la marca en una (`utils/casaBrandPage.ts`).
- **Importar `casasDirectory.ts` en el componente**: 3.000 líneas en el paquete de cada página de
  cotización.

## Medición

No lleva fila en `docs/seo/experiments.json`: `/historico/*` y `/casa/*` están reservadas por
`marca-casa-una-pagina-por-marca-historico` y `marca-casa-la-ficha-cede-la-marca` (20/11/2026,
ventana hasta el 18/12/2026). El cambio entra dentro de esa ventana y su veredicto juzga las dos
cosas juntas. No se tocó ningún título, descripción, H1, URL ni canónica.

## Para sumar una entidad

Leer su tarifario o su ayuda oficial y agregar la entrada en `CASA_ACCESS` con `sources` y
`checkedOn`. `tests/unit/casaHowItWorks.test.ts` exige fuente https, fecha y que la entidad exista
en el directorio.
