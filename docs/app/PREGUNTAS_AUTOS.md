# Preguntas sobre autos usados

`/autos-usados-uruguay/preguntas` y `/autos-usados-uruguay/preguntas/<pregunta>`, desde el 22/12/2026.
Cada página contesta una pregunta de compra que se repite («automático 2020 por menos de 10 mil»,
«¿Onix o HB20?») con los avisos vigentes del directorio de autos.

## De dónde salen las preguntas

- **r/AutosUy**: `currency-car-questions` (`sync_car_questions.ts`, 10:47 UTC) lee un año de `/new`.
  Cada hilo se clasifica una sola vez (`classes/carquestions/classify.ts`): búsqueda, comparación, ya
  contestada por otra página del sitio, u otra cosa. El modelo devuelve requisitos, nunca texto.
- **Google Uruguay**: `seeds.ts` lista las búsquedas con más volumen, para que tengan página aunque
  nadie las haya preguntado en el foro.

Medido el 22/12/2026 con `--dry-run` sobre producción: 882 hilos, 500 clasificados (34 búsquedas, 21
comparaciones, 33 ya contestadas por otra página, 412 otra cosa) → 55 preguntas distintas, 39 con
avisos suficientes para indexarse. Costó unos US$ 0,06; los días siguientes sólo se clasifican los hilos nuevos.

## Una página por intención

Una página por hilo sería contenido repetido a escala. Los montos y los kilómetros se llevan al escalón
más cercano (`PRICE_STEPS`, `KM_STEPS`) y el slug sale de los requisitos en un orden fijo, así que dos
hilos que piden lo mismo caen en la misma URL. Si el único requisito es un presupuesto o un modelo, ya
hay página (`/hasta-<monto>-dolares`, `/precios/<modelo>`) y no se abre otra: `coveredBy`.

## Qué dice cada página

Todo se calcula una vez por día sobre el catálogo entero, leído una vez, y se guarda en `carquestions`:

- Cuántos avisos cumplen todo y su precio del medio.
- Los modelos con tres avisos o más (o los años, si la pregunta es por un modelo), con consumo y
  repuestos del asesor de compra.
- Las automotoras con más avisos que cumplen. Nunca un particular por su nombre.
- **Qué cambia al aflojar un requisito**: el tope siguiente, tres años más viejo, cualquier caja.
- Avisos con foto, repartidos entre modelos (`spreadByModel`).

Quedan afuera los avisos con moneda deducida y los que declaran deuda, choque o problemas de papeles.
Las comparaciones usan el mismo motor que `/comparar-autos-usados-uruguay` (`loadCarComparison`).

Los textos son plantillas sobre esas cifras (`app/utils/carQuestions.ts`). Ninguna frase la escribe un
modelo y ninguna página cita, nombra o enlaza a quien preguntó.

## Índice de Google

Entra una búsqueda con 8 avisos o más y dos modelos (o dos años) con precio propio; una comparación, si
los dos modelos tienen datos en el asesor. El resto existe con `noindex, follow` y fuera del sitemap.
Una página cuya respuesta tiene más de 10 días también queda fuera hasta que el job vuelva a correr.
Son páginas sólo en español; la portada existe en los tres idiomas. Se mide con la fila
`preguntas-de-compra-de-autos-usados` de `docs/seo/experiments.json`.

## Reddit

**El job no publica en Reddit.** Las cuentas del sitio están suspendidas desde el 7/10/2026 y crear otra
para seguir publicando es evasión de la suspensión. Lo que hace es dejar en `/oportunidades-reddit` la
página exacta de cada hilo pendiente; ahí «Copiar respuesta» arma el texto con las cifras del día para
quien quiera contestar desde su propia cuenta.

## Probar

```bash
npm run build && node dist/sync_car_questions.js --dry-run --classify-max=30
```

`--dry-run` lee y clasifica pero no escribe. La base del app sólo responde desde el servidor.
Tests: `tests/carquestions/` y `app/tests/unit/carQuestions*.test.ts`.
