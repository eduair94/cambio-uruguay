# Dónde abrir un negocio (`/donde-abrir-un-negocio-uruguay`)

Para cada rubro de `/negocios-uruguay` y cada zona dice si hay menos negocios que los que sostienen las zonas parecidas.
El lector elige qué quiere abrir (`?rubro=`), dónde (`?zona=`) o las dos cosas. Desde el 30/12/2026.

- **Job**: `currency-negocios-nichos`, 06:24 UTC, después de `currency-negocios`. Sólo lee la base; medio minuto.
- **Cálculo**: `classes/negocios/nichos/`, sin red ni base. `build.ts` arma el documento, `model.ts` es la regresión.
- **Publica** un documento en `businessniches` → `/api/negocio-nichos` → `app/utils/negocioNichos.ts` elige qué parte se ve.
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
- **Locales en alquiler**: los de `/alquileres-uruguay` vistos en los últimos 10 días. El alquiler es la mediana de los de 15
  a 100 m², con cinco o más.

## Farmacias

El [decreto-ley 15.703, artículo 6](https://www.impo.com.uy/bases/decretos-ley/15703-1985/6), donde ya hay dos farmacias,
autoriza otra sólo si hay más de 5.000 habitantes por cada una de las que existen, y a 300 m o más. Se mide por ciudad (la
Ciudad de la Costa es una) y deja afuera casi todo el país: esas zonas dicen «La ley no deja» y nunca salen como hueco. Un
proyecto de 2025 baja el número a 3.000: si se aprueba, cambia `PHARMACY_PEOPLE` en `build.ts` y los textos de
`app/utils/negocioNichosContent.ts`.

## Lo que no dice

- Google Maps no muestra a todos: en los barrios con menos comercio hay más negocios sin ficha.
- Pocos negocios también puede ser poca demanda. La página lo dice y no promete que a nadie le vaya bien.

## Sumar un rubro

El cálculo no pide nada: entra solo cuando `currency-negocios` termina su primer barrido. Falta su dibujo, en
`app/public/img/grabados/negocios/<rubro>.webp` (480 × 360, el estilo de `DESIGN.md`, «Engravings»); lo exige
`app/tests/unit/negocioNichos.test.ts`.
