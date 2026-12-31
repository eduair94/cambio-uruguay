# Panel de propiedades

Diseño: `docs/superpowers/specs/2026-12-30-panel-propietarios-design.md`. En construcción: todavía no lo usa ninguna
página.

## Una inmobiliaria en todos sus portales

`classes/propertypanel/agencies.ts`, sin base de datos. Dos nombres son la misma inmobiliaria si dicen lo
mismo sin las palabras del rubro **y** tienen dos avisos o más en común, uno por portal. Las parejas de
nombres distintos con muchos avisos en común no se unen: salen en `review` para que las mire una persona.

Un aviso de Mercado Libre sin nombre toma la inmobiliaria del mismo aviso en otro portal (zona, tipo,
dormitorios, precio y título iguales) si hay una sola candidata. Es una deducción (`basis: "matched"`):
se rotula y nunca se escribe como publicador del aviso.

Medido el 30/12/2026 sobre 53.219 avisos de casas y apartamentos (`npm run panel_agencies_check`, sólo
lee; el cálculo tarda 0,7 s):

| Qué | Cuánto |
|---|---|
| Inmobiliarias, y en dos portales o más | 974 y 90 |
| Avisos de Mercado Libre sin nombre, y atribuidos | 18.109 y 5.458 |
| Acierto, escondiéndole el nombre a los avisos con tienda | 695 de 796 (87,3 %) |
| Errores que son tres parejas de nombres | 97 de 101 |

Las tres parejas: Housi con Yaencontre.uy (79), Kopel Sánchez con Ventura (11) y Caldeyro Victorica con
Casa Victorica (7). «RE/MAX» de InfoCasas junta varias oficinas y no se une a ninguna.

## Cuánto tarda en salir

`classes/propertypanel/time.ts` (sin base de datos) y `spells.ts` (lee las bajas y los avisos). Mide
cuánto tarda un aviso de alquiler en **retirarse y no volver**, que se supone alquilado. Se dice en
semanas: cuándo salió uno de cada cuatro, la mitad y tres de cada cuatro.

- Un aviso que sigue publicado cuenta como «por lo menos tanto»; uno anterior al 1/12/2026 cuenta desde
  ese día, cuando empezó el registro de bajas.
- **Los últimos diez días no cuentan.** Una baja se declara tras diez días sin ver el aviso: en ellos no
  puede haber ninguna, y contarlos alargaba los tiempos.
- **Donde el portal contesta, manda su respuesta** (`closedlistingchecks`): de 3.316 avisos de InfoCasas
  dados por alquilados, 767 seguían publicados. Esas respuestas se borran a los 90 días y cada una pisa a la
  anterior, así que el job las guarda en la propia baja (`rentaldepartures.portal`), con el último día en que
  el portal dijo que seguía. Un aviso sin respuesta clara cuenta por la proporción de su portal. Mercado
  Libre y Facebook no contestan por aviso.
- La probabilidad diaria de salir depende de la edad del aviso en su portal (Mercado Libre vence a los 30
  días), y la mueven el precio, el tipo y los dormitorios, el departamento y el barrio, cada uno con peso
  «como todos» hasta juntar casos.
- **Cada portal se prueba por separado, en cada corrida**: el modelo aprende sin los últimos nueve días y
  los anticipa. Con un error mayor a 5 puntos o a la cuarta parte, los avisos de ese portal salen sin
  semanas; «rápido» y «lento» exigen lo mismo de cada nivel, y en el orden correcto. Se abre sola cuando
  haya más días de bajas: no se aflojan los umbrales.

Medido el 30/12/2026 (`npm run panel_time_check`, sólo lee), 75.285 avisos y 15.305 bajas:

| Portal | Previsto a 9 días | Observado | Semanas | Niveles |
|---|---|---|---|---|
| Mercado Libre | 14,4 % | 16,0 % | sí | sí |
| InfoCasas | 7,1 % | 7,9 % | sí | todavía no |
| Casasweb | 8,4 % | 8,5 % | sí | todavía no |
| Facebook | 18,8 % | 14,8 % | todavía no | no |
| El País | 9,3 % | 16,4 % | todavía no | no |

En InfoCasas, un apartamento de 2 dormitorios a precio de su zona: la mitad sale en unas 9 semanas en
Pocitos, 12 en Carrasco y 13 en Maldonado. Con el precio 25 % arriba, en Pocitos pasa de 9 a 11.

## Las filas del panel

`sync_property_panel.ts` (pm2 `currency-property-panel`, 14:51 UTC) arma una fila por aviso de casa o
apartamento con `rows.ts` (sin base de datos) y la guarda con `store.ts`. Colecciones privadas de la APP DB:

| Colección | Qué guarda |
|---|---|
| `propertypanelrows` | una fila por aviso: estimación, semanas, inmobiliaria, copias, cambios de precio |
| `propertypanelagencies` | cada inmobiliaria con sus nombres; se busca por `names.node`, porque `id` puede cambiar |
| `propertypanelmetas` | `key: "uy"`: conteos, error de las estimaciones y prueba del tiempo |
| `propertysaledepartures` | viviendas en venta que su portal dio de baja, sin vencimiento |

- **La estimación no se mira a sí misma**: esconde la propia vivienda, sus copias y todo lo de su
  inmobiliaria, también lo que retiró en el último mes. Usa las mismas observaciones que la rentabilidad (`classes/propertyyield/observations.ts`).
- **Sin estimación**: un aviso sin zona o sin dormitorios, por temporada, en pozo, con la moneda deducida, con
  pocos parecidos, o que pide tres veces más o menos que ellos (un error de tipeo u otra clase de vivienda).
- **Venta no tiene semanas todavía.** El registro de bajas empieza ahora, y no ver un aviso no alcanza: de
  los que dejamos de ver, el portal contestó que 7.885 seguían y 3.904 no. «Dado de baja» no es «vendido».
- Una corrida con menos del 60 % de los avisos o de las estimaciones de la anterior no escribe y sale con 1.

Medido el 30/12/2026 con `--dry-run` contra producción, 54 s en total (36 s de cálculo):

| | Alquiler | Venta |
|---|---|---|
| Avisos | 53.219 | 22.127 |
| Con estimación | 41.985 | 15.977 |
| Con semanas | 30.343 | — |
| Con inmobiliaria | 26.121 | 21.920 |
| Error mediano, sin ver lo de su inmobiliaria | 12,3 % | 15,0 % |
| El rango contiene lo que se pide | 82,9 % | 79,3 % |
