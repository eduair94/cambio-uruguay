# «Cómo cambiar en <casa>»: la entidad explicada antes del histórico

Fecha: 2026-11-30. Dos tandas el mismo día: la primera (#477) puso el bloque y relevó a Prex; la
segunda lo extendió a todas las entidades y lo reordenó alrededor de las preguntas del lector.

## Por qué

Las tarjetas de «mejores cotizaciones» de la portada («#1 Prex $ 40,95») llevan a
`/historico/<casa>/<moneda>`, y esa página abría con récords y un gráfico. Quien hace clic en el
nombre de una entidad pregunta otra cosa: si puede tomar ese precio, cómo, dónde y qué le cuesta.
El histórico va después.

La respuesta no es la misma en las tres clases de entidad que el sitio compara lado a lado: en una
casa de cambio se va con billetes al mostrador, un banco tiene una pizarra y a veces otro precio
para clientes, y una fintech no tiene mostrador y sin cuenta no hay precio.

## Qué se ve

Un bloque, `<CasaHowItWorks>` (`app/components/casa/HowItWorks.vue`), en las tres páginas de una
entidad y siempre ANTES de lo que había:

| página | orden |
|---|---|
| `/historico/<casa>/<moneda>` | precio de hoy → bloque → histórico (récords, últimos cambios, período, gráficos) |
| `/historico/<casa>` | encabezado → bloque (dólar) → tabla de todas las monedas |
| `/casa/<casa>` | encabezado → bloque (dólar) → tabla |

El bloque sigue las preguntas del lector, en este orden:

1. **De un vistazo.** Cuatro respuestas cortas: ¿necesitás cuenta?, ¿dónde?, ¿cuándo?, ¿qué llevar?
2. **El precio**, dicho desde el lado del lector («te vende a», «te compra a») y no con «compra» y
   «venta» a secas, que son las dos palabras que más se leen al revés en una pizarra. Una fila por
   canal; cuando hay más de una (BROU: pizarra y eBROU) las filas son botones, y elegir una cambia
   la cuenta y los pasos.
3. **La cuenta** con el monto del lector, en la moneda o en pesos: cuánto cuesta comprar, cuánto
   deja vender, y cuánto se pierde entre una y otra. Arranca con cien unidades, así el HTML del
   servidor ya trae un ejemplo resuelto.
4. **Paso a paso** del canal elegido.
5. **Según <casa>**: lo que la propia entidad publica sobre cómo se opera con ella.
6. **Dónde ir**: hasta tres sucursales con dirección, horario, teléfono, mapa y si están abiertas
   ahora; el resto, en el directorio.
7. **Costos y límites**, cuando la entidad los publica.
8. **A favor y a tener en cuenta**, del relevamiento de `/casas-de-cambio`.

El BCU no es una entidad donde se cambie: ahí el bloque no se dibuja.

## De dónde sale cada cosa

| qué | de dónde | alcance |
|---|---|---|
| canal de cada precio, si hace falta cuenta, los pasos genéricos | la fila de la cotización (origen + tipo), `utils/casaHowItWorks.ts` | todas |
| sucursales, horarios, teléfonos, mapa, sitio, monedas que cotiza | el directorio que ya sirve `/api/branches` (registro del BCU más correcciones propias) | las 45 con sucursal listada |
| cómo se opera, requisitos, comisiones, límites | el sitio oficial de la entidad, `utils/casaAccessData.ts` | 32 entidades |
| año, puntos a favor y en contra | `CASAS_REPUTATION` | las relevadas |

Todo llega al componente por `/api/casa-profile/<casa>` (`utils/casaProfile.ts`), para que
`casasDirectory.ts` y `casaAccessData.ts` no viajen al navegador.

## Reglas

- **El canal es de la fila, no de la entidad**, igual que el filtro «¿Dónde cambiás?».
- **Los pasos y las respuestas genéricas son de la clase de canal** y tienen que ser ciertos en
  todas las entidades de esa clase.
- **Lo que es de UNA entidad sale sólo de su propio sitio**, con el enlace y la fecha de lectura.
  Una entidad sin entrada no tiene nada inventado.
- **Un tipo de fila que no se sabe cómo se toma no se explica** (queda afuera, como lo mayorista).
- **Un precio que no es de hoy se dice** («último precio publicado» y la fecha).
- **«Abierto ahora» se calcula en el navegador.** Depende de la hora del lector y la página se
  guarda en el borde. No sabe de feriados, y el bloque lo aclara.
- **Un teléfono sólo es un enlace si tiene forma de número.** El registro trae internos, dos
  números pegados y cosas como «954060-61»: ésos se muestran como texto.
- **No se compara contra el mercado dentro del bloque.** Esa regla ya existe en otro lado (pizarras
  congeladas, precios fuera de mercado) y acá sólo se enlaza al comparador.

## Cómo se relevaron las entidades (30/11/2026)

1. Seis lecturas en paralelo de los 44 sitios oficiales. Cada dato volvió con su cita textual y la
   URL donde aparece.
2. Un verificador aparte volvió a bajar cada URL y buscó la cita en el texto de la página (para
   los tarifarios en PDF, bajando el PDF y extrayendo el texto de nuevo). 151 citas, 151
   encontradas.
3. Cada oración se revisó contra su cita, para que no diga más que la fuente, y se descartó lo que
   no ayuda a cambiar: frases de venta, «compra y venta de moneda extranjera» a secas y los
   horarios de sucursal, que ya salen del registro.

Quedaron con datos propios 32 entidades: Prex, OCA, los cinco bancos y 25 casas de cambio. Las
otras 13 muestran igual sus sucursales, su precio, la cuenta y los pasos de su canal.

Lo que no se pudo leer ese día está anotado en la cabecera de `casaAccessData.ts`: tres sitios
caídos o bloqueados, y varios números de WhatsApp que el sitio sólo trae dentro de un enlace.
Ningún banco dice en su sitio si alguien que no es cliente puede cambiar efectivo en una sucursal,
así que el bloque tampoco lo dice.

## WhatsApp (tercera tanda, 30/11/2026)

Lo que más faltaba para pasar de «a cuánto está» a «lo quiero» era el contacto directo. Muchas casas
publican su WhatsApp sólo dentro de un botón o de un ícono, sin el número como texto, así que el
relevamiento por citas no podía tomarlo.

- **Cómo se verificó cada número**: la entidad lo enlaza desde su propio sitio (botón, ícono de
  sucursal o pie) Y el número es una cuenta de WhatsApp Business cuyo perfil apunta a la misma
  entidad (su sitio, su correo o su dirección). El perfil se consultó con la API de WhatsApp del
  dueño del sitio (`whatsapp-data-sdk`), sólo lectura, sin mandar mensajes.
- **Para qué sirve cada uno** sale del texto del botón en el sitio o de la descripción del perfil
  («Operativa online y consultas», «Cotización preferencial personalizada»).
- **Resultado**: 12 entidades con WhatsApp propio (botón «Escribir por WhatsApp» debajo del precio)
  y 15 sucursales de Gales, Aeromar y Cambio Oriental con su propio WhatsApp en la ficha, asignadas
  por el orden explícito del sitio y cotejadas contra la dirección del perfil.
- **Descartado**: la búsqueda por nombre en el directorio de cuentas de empresa (devolvía homónimos,
  y para «Prex» una cuenta de soporte que no es de Prex) y los horarios del perfil, que vienen
  vacíos.

## Alternativas descartadas

- **Cambiar el destino de las tarjetas de la portada** a la página de marca: mueve el enlazado
  interno de la familia con más impresiones del sitio en medio de una ventana de medición abierta,
  y el lector pierde la moneda que venía mirando.
- **Una ruta nueva `/casa/<casa>/como-funciona`**: sería una cuarta URL por entidad, justo después
  de consolidar la marca en una (`utils/casaBrandPage.ts`).
- **Importar lo relevado en el componente**: miles de líneas en el paquete de cada página de
  cotización.
- **Pasos escritos a mano para cada entidad**: sólo donde la fuente alcanza para el recorrido
  entero (hoy, Prex). En el resto, los datos de la entidad van al lado de los pasos de su clase.

## Medición

No lleva fila en `docs/seo/experiments.json`: `/historico/*` y `/casa/*` están reservadas por
`marca-casa-una-pagina-por-marca-historico` y `marca-casa-la-ficha-cede-la-marca` (20/11/2026,
ventana hasta el 18/12/2026). El cambio entra dentro de esa ventana y su veredicto juzga las dos
cosas juntas. No se tocó ningún título, descripción, H1, URL ni canónica.

## Para sumar o corregir una entidad

Leer su sitio, su ayuda o su tarifario y escribir la entrada en `CASA_ACCESS`
(`utils/casaAccessData.ts`): `facts` para cómo se opera, `costs` para comisiones y límites con su
cifra, `sources` con cada página y `checkedOn`. `tests/unit/casaHowItWorks.test.ts` exige fuente,
fecha, tema conocido y que la entidad exista en el directorio, y rechaza las frases de venta.
