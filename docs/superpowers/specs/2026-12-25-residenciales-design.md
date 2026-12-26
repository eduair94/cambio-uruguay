# Directorio de residenciales para adultos mayores: diseño

Estado: aprobado (el dueño pidió construirlo el 25/12/2026).

## Para qué

«Residencial» se busca unas 2.900 veces por mes en Uruguay y quiere decir hogar de ancianos. Quien busca
quiere saber cuáles hay cerca, cuáles están habilitados y cómo llamarlos. Los ministerios publican esos
datos en tres listas que no se cruzan: un PDF por edición, una página por departamento y una planilla.

## Qué se construye

- Un job semanal que lee las tres listas y arma una ficha por establecimiento.
- `/residenciales-para-adultos-mayores-uruguay`: lista con filtros, y debajo qué quiere decir cada estado,
  qué mirar en la visita, qué tiene que decir el contrato, cuánto cuesta y dónde denunciar.
- Doce páginas de zona, las que tienen búsquedas propias medidas y al menos cuatro fichas.

## Qué no

- Ninguna recomendación, puntaje ni color de «bueno» o «malo». No visitamos ninguno.
- Nada de reseñas de Google: sobre un lugar que cuida personas, un promedio de estrellas se leería como
  un veredicto.
- Ningún dato de residentes, directores técnicos ni correos personales que las listas traen.
- Sin una página por residencial ni mapa en esta versión.

## Alternativas

| Camino | A favor | En contra |
| --- | --- | --- |
| **Las tres listas oficiales, unidas (elegido)** | Dice quién está habilitado, desde cuándo y con cuántas plazas; se puede citar | Hay que cruzar nombres y direcciones escritos distinto |
| Google Places, como desarmaderos | Teléfonos y puntos en el mapa al día | No dice quién está habilitado, que es la pregunta |
| Sólo la lista vigente del MSP | Nada que cruzar | 212 de unas 760: calla a los que están en trámite y a los que dejaron de figurar |

## Reglas

- El estado es la lista más avanzada que nombra al establecimiento, con las palabras del ministerio.
- Dos fichas se unen sólo con evidencia de dirección o teléfono además del nombre. Ante la duda quedan
  separadas: repetir es menos grave que darle a uno la habilitación de otro.
- Una lista caída o corta no pisa lo publicado.

Cómo quedó y cómo se mantiene: `docs/app/RESIDENCIALES.md`.
