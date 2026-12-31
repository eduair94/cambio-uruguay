# Dónde abrir un negocio (`/donde-abrir-un-negocio-uruguay`)

Para cada rubro de `/negocios-uruguay` y cada zona dice si hay menos negocios que los que sostienen las zonas parecidas.
Con lo que piden por un local, estima además cuánto cuesta abrirlo, cuánto dejaría y en cuánto se recupera. El lector elige
qué quiere abrir (`?rubro=`), dónde (`?zona=`) o las dos cosas. Desde el 30/12/2026.

- **Job**: `currency-negocios-nichos`, 11:13 UTC, lejos de los barridos largos de alquileres y autos. Lee la base y, una vez cada 6 horas, los locales en venta de tres portales.
- **Cálculo**: `classes/negocios/nichos/`, sin red ni base. `build.ts` arma el documento, `model.ts` es la regresión.
- **Publica** un documento en `businessniches` → `/api/negocio-nichos` → `app/utils/negocioNichos.ts` elige qué parte se ve.
- **El mismo job** deja los locales para poner comida: `DONDE_ABRIR_UN_RESTAURANTE.md`.
- **En dev**: `NICHOS_PREVIEW_FILE` apunta al JSON de `sync_negocios_nichos.ts --dry-run --json=<archivo>`.

## Las zonas

Los 62 barrios de Montevideo y las 78 localidades de 5.000 habitantes o más. Con menos gente, tener uno o ninguno es
casualidad. Los nombres con tildes de las localidades están en `zones.ts`: el INE las escribe en mayúsculas y sin tildes.

`censo2023.json` dice dónde vive la gente, en celdas de 185 × 153 m. El total de cada lugar es el del Censo 2023; cómo se
reparte adentro lo estima WorldPop 2025. Se rehace a mano con `build_population.py`, que cita cada archivo. El servicio de
mapas de localidades de la IDE pide usuario y no se usa: los límites salen de los mapas vectoriales 2011 y de la tabla de
correspondencia 2011-2023 del INE.

Un negocio de Montevideo va al barrio que ya trae el directorio. Uno del interior, a la localidad de la celda habitada más
cercana, hasta 600 m; más lejos está en la ruta y no se cuenta (117 de 15.632).

## Cuántos tendría que haber

Una regresión de Poisson por rubro, con los habitantes y el comercio de los OTROS rubros en la zona. Cada zona se compara
con lo que se aprende de las otras 139, nunca consigo misma.

Contar sólo habitantes no sirve: el Centro tiene pocos vecinos y mucho movimiento. Medido el 30/12/2026, error al predecir
una zona que el modelo no vio (desvianza de Poisson por zona, menos es mejor):

| Rubro | Sólo habitantes | Habitantes y comercio |
| --- | --- | --- |
| Dentistas | 9,89 | 3,98 |
| Peluquerías | 6,18 | 2,44 |
| Ópticas | 4,57 | 2,04 |
| Gimnasios | 4,07 | 2,07 |
| Barberías | 3,60 | 3,14 |
| Farmacias | 2,73 | 1,17 |
| Ferreterías | 1,86 | 1,72 |
| Veterinarias | 1,83 | 1,41 |
| Gomerías | 1,76 | 1,80 |
| Cerrajerías | 1,71 | 1,34 |

Sumar la gente que vive a 2 km casi no lo mejora.

## Qué se publica

`score` es (hay − debería) dividido lo que varía el rubro entre zonas parecidas.

| Veredicto | Cuándo |
| --- | --- |
| Falta | `score` ≤ −1, falta uno o más, y a 1,5 km tampoco sobran |
| Podría faltar | lo mismo con `score` ≤ −0,5, o en un pueblo aislado que ya tiene más por vecino que el promedio del país |
| Lo cubren cerca | faltan, pero contando los de las zonas de al lado hay más por vecino que en el promedio del país, y sin ellos no |
| Parejo | el resto |
| Ya hay muchos | `score` ≥ 1 |

- **Puntos**: el lugar que deja a más vecinos a menos de 1 km, entre los que hoy no tienen ninguno a esa distancia. Se
  publica si junta a tantos vecinos como los que sostienen un negocio del rubro en el país y ya hay tres comercios al lado.
  Nunca donde la ley no deja abrir.
- **Domingo**: sólo donde hay tres o más y se sabe el horario del 70 %. El texto habla de los que publican su horario.
- **Locales**: los que están en alquiler en `/alquileres-uruguay` y los que se venden en InfoCasas, Casasweb y Mercado Libre,
  vistos en los últimos 10 días. Hasta cuatro de cada tamaño por zona, los más convenientes para lo que miden.

## Farmacias

El [decreto-ley 15.703, artículo 6](https://www.impo.com.uy/bases/decretos-ley/15703-1985/6), donde ya hay dos farmacias,
autoriza otra sólo si hay más de 5.000 habitantes por cada una de las que existen, y a 300 m o más. Se mide por ciudad (la
Ciudad de la Costa es una) y deja afuera casi todo el país: esas zonas dicen «La ley no deja» y nunca salen como hueco. Un
proyecto de 2025 baja el número a 3.000: si se aprueba, cambia `PHARMACY_PEOPLE` en `build.ts` y los textos de
`app/utils/negocioNichosContent.ts`.

## Cuánto cuesta un local

`classes/locales/priceModel.ts` estima lo que piden por m² de un local de 50 m² en cada zona, para alquilar y para comprar.

- El efecto del tamaño se aprende **adentro** de cada zona: si no, un barrio de locales grandes parecería barato.
- El nivel de una zona es el de sus avisos, tirado hacia el de las vecinas cuando tiene pocos (tres avisos pesan como ellas).
- `isShop` deja afuera lo que los portales mezclan: depósitos, oficinas, galpones, llaves de negocio.
- El error se mide escondiendo de a un octavo de los avisos y se publica. El 30/12/2026: alquiler, 2.424 locales, la mitad
  pide hasta 31 % más o menos que lo estimado y ocho de cada diez, entre 0,56 y 1,83 veces; venta, 1.026 locales, 33 %.

Los locales en venta se guardan en `shopsales` (privada, uno por aviso). Una lectura con menos del 40 % de lo vigente no pisa
nada, y un portal caído deja lo leído en los últimos 10 días.

## Cuánto dejaría

La cuenta es `app/utils/negocioRentabilidad.ts`, sin red: la hace el servidor para todas las combinaciones y el navegador
cuando el lector cambia un número. Tres fuentes:

| Qué | Dónde |
| --- | --- |
| El rubro: ventas, mercadería, sueldos, equipos, permisos | `app/utils/negocioEconomia.ts`; los de comida, `negocioEconomiaComida.ts` |
| Lo común a todos: impuestos, aportes, luz, tarjetas, firma | `app/utils/negocioCostos.ts` |
| La zona: alquiler, compra, competencia, ingreso | `businessniches`, el job |

- **Ventas** = las del local típico del rubro × competencia × ingreso.
  - Competencia: `(debería / (hay + 1)) ^ 0,3`, entre 0,7 y 1,5. El 0,3 sale de las opiniones de Google de 9.000 negocios: con
    el doble de negocios que los esperados, cada uno junta entre 10 % y 26 % menos.
  - Ingreso: `(ingreso / 100) ^ elasticidad` del rubro, entre 0,7 y 1,6.
  - Los efectos se juntan en `salesShare`, con tope: por buena que sea la zona, un local nuevo no espera vender más que 84 de cada
    100 del mismo rubro.
- **Pedidos por aplicación**: en los rubros de comida, la comisión sale de la parte que se vende así.
- **Tamaño y gente** acompañan a las ventas: quien espera vender la mitad alquila uno más chico y emplea menos.
- **Impuestos**: el más conveniente de los dos regímenes. Literal E mientras las ventas no pasen el tope y el rubro pueda; si
  no, IVA e IRAE sobre lo real o lo que presume la DGI, lo que dé menos, con su mínimo.
- **Dos ganancias**: lo que le queda al dueño que trabaja, y lo mismo menos lo que cobraría empleado haciendo eso, en la mano
  y con aguinaldo y salario vacacional (`employeeTakeHome`): lo que le queda también está libre de aportes. El
  recupero y el retorno usan la segunda: la primera pagaría dos veces su trabajo.
- **Rango y chance**: se mueve cada cosa a su valor malo y a su valor bueno (ventas, alquiler, mercadería), y se combinan como
  independientes. La chance supone una campana. Un alquiler que escribió el lector ya se sabe: no se mueve.
- **Para abrir** = equipos y obra, la firma (comisión y garantía) y lo que se pierde los primeros meses, que ya trae sus
  alquileres.
- **Comprar**: rinde el alquiler que se ahorra menos contribución, primaria, seguro y arreglos, sobre precio y escritura.

El caso típico de varios rubros no cubre el sueldo del dueño. Es lo que da un local nuevo, con alquiler de mercado y todo en
regla, y la página lo explica. No hay que «arreglarlo» subiendo ventas sin una fuente.

**Contraste**: las ventas de cada ficha se compararon con otra cuenta, el gasto de los hogares en el rubro (INE) dividido por
los negocios que hay. Farmacias y barberías daban 13 % más y se bajaron.

### El ingreso de cada zona

`classes/negocios/nichos/income.ts`, estimado a mano: ninguna encuesta lo publica por barrio. En Montevideo reparte el de cada
CCZ (Encuesta Continua de Hogares 2022 y 2023) entre sus barrios con la raíz de la proporción de gente con necesidades básicas
insatisfechas (Censo 2011). En el interior corrige el del departamento con la proporción de adultos con estudios terciarios
(Censo 2023). Escondiendo de a una las zonas con dato, le erra 14 %.

### Qué envejece

- **Enero**: tope y cuota de Literal E, mínimos de IRAE, aportes, luz (`negocioCostos.ts`) y laudos (`negocioEconomia.ts`). Un
  test compara lo que se repite con `companyTypes.ts`.
- **Precios de equipos y ventas**: son de diciembre de 2026. Con la inflación de un año alcanza con actualizarlos juntos.

## Lo que no dice

- Google Maps no muestra a todos: en los barrios con menos comercio hay más negocios sin ficha.
- Pocos negocios también puede ser poca demanda. La página lo dice y no promete que a nadie le vaya bien.

## Sumar un rubro

El hueco entra solo cuando `currency-negocios` termina su primer barrido. La plata pide su ficha en `negocioEconomia.ts`, con
una fuente por cifra (lo exige `app/tests/unit/negocioRentabilidad.test.ts`). Falta también su dibujo, en
`app/public/img/grabados/negocios/<rubro>.webp` (480 × 360, el estilo de `DESIGN.md`, «Engravings»); lo exige
`app/tests/unit/negocioNichos.test.ts`.
