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

## Una inmobiliaria con varios nombres

Lo anterior no alcanza cuando los avisos están escritos distinto o hay dos cuentas en un portal. Para esos casos
`links.ts` arma los pares en duda y Claude busca en internet si son la misma.

**Qué pares se preguntan** (`linkCandidates`): los que se llaman igual, los que tienen un nombre dentro del otro con
una palabra que usan 3 inmobiliarias o menos, los que comparten un teléfono o un sitio, y los que tienen casi todas
las viviendas en común. Nunca las oficinas de una marca (RE/MAX).

**Cuándo se unen** (`provenBy`): Claude cita una página y una frase. El código abre la página, busca la frase y exige
que muestre el teléfono o el sitio propio de cada una que tenga alguno. El nombre solo nunca prueba nada. Si una no
tiene contactos y su nombre es parte del otro («Haus», «Maro Haus»), hace falta también una vivienda en común. Sin esa
página vale un «sí» de Claude con nombres parecidos y 3 viviendas o más que publican las dos. Lo demás queda «en
duda» y sigue separado: unir dos inmobiliarias distintas es peor que repetir una.

«Meikle» de Mercado Libre es Meikle Bienes Raíces, de Carrasco. «Alejandra Meikle» de InfoCasas trabaja en El Pinar,
con otro sitio, otro teléfono y otra ficha de Google. Son dos.

- La primera tanda está leída y versionada en `reviewedLinks.json` (`npm run panel_agency_links`, con el Claude CLI y
  sin clave de API). Cada respuesta se guarda antes de comprobarla.
- Después pregunta el job `currency-agency-business`, sólo por los pares nuevos: 10 por corrida, con el plan
  (`askWork`). Guarda cada respuesta en `propertypanelagencyanswers` apenas llega y el veredicto en
  `propertypanelagencylinks`. La unión se ve en la corrida siguiente del panel.
- Si la página citada no carga, no hay veredicto: se vuelve a mirar cada día, hasta 14, sin preguntar de nuevo.
- Un «sí» o un «no» vale un año; una duda se vuelve a preguntar a los 120 días.
- Un «no» manda sobre todo lo demás: ni una cadena de pares, ni Google, ni los avisos en común las unen.

Medido el 31/12/2026 sobre 1.045 inmobiliarias: 124 pares preguntados, 32 son la misma, 59 no y 33 quedan en duda. Cinco
de los 32 los decidió quien leyó la tanda: Brickell, Tu Dupla (5 viviendas en común) y los tres nombres de Guerra.uy.

El 1/1/2027 El País estrenó otra cuenta de Tu Dupla, «Tu Dupla Inmobiliaria», además de «TU DUPLA SAS». El job preguntó por
ella y la dejó en duda, porque sólo un aviso tenía el mismo título en los dos portales. Leídos a mano, los tres están también en
InfoCasas a nombre de Tu Dupla, con la misma zona y el mismo precio. Un par resuelto a mano el mismo día manda sobre la duda.

## Qué negocio de Google Maps es cada una

`sync_agency_business.ts` (pm2 `currency-agency-business`, 15:21 UTC, después del panel) pregunta todos los
días por todas las inmobiliarias al proxy de Google (`:2221`, sin tope) y guarda en
`propertypanelbusinesses` su web, puntaje, reseñas, teléfono, horario, dirección y sucursales.

**El nombre solo no alcanza**: «Meikle» son dos inmobiliarias distintas. Las reglas están en `business.ts`,
sin base de datos:

1. Es la suya si tiene un teléfono o un sitio que los portales muestran en sus avisos y que no usa
   ninguna otra inmobiliaria.
2. Si no, tiene que llamarse igual (sin el rubro, la forma legal ni la ciudad), ser del rubro y estar en un
   departamento donde publica. «Foti Carrasco» no es «Foti», ni «RE/MAX» una de sus oficinas.
3. Con dos negocios posibles y sin prueba, no se vincula ninguno (`status: "ambiguous"`). Los homónimos se
   guardan en `placeIds` y se releen siempre: que una búsqueda omita a uno no hace dueño al otro.
4. Una marca de muchas oficinas (RE/MAX, Century 21) nunca se vincula sólo por el nombre, y un homónimo con
   un sitio propio distinto del de los avisos no es ella.
5. Un departamento cuenta con el 10 % de los avisos, sin un mínimo en cantidad: así unir dos nombres no
   cambia dónde publican y la unión no se deshace al día siguiente.

Medido el 30/12/2026 (`npm run panel_google_check`, sólo lee, 45 s):

| Qué | Cuánto |
|---|---|
| Inmobiliarias consultadas, y vinculadas | 1.094 y 522 |
| Avisos con nombre que son de una vinculada | 28.310 de 42.745 (66 %) |
| Vinculadas por teléfono | 160 |
| Esas 160, vinculadas de nuevo sólo por el nombre | 141 al mismo negocio, 19 a ninguno, 0 a otro |
| Con web, y con puntaje | 450 y 444 |

Las que faltan casi todas no están en Google Maps de Uruguay con su nombre.

- Dos nombres de los portales que Google toma por el mismo negocio pasan a ser una inmobiliaria en la
  corrida siguiente del panel (ONEX en dos portales, por ejemplo).
- Que Google no conteste no es «no está»: esa inmobiliaria conserva lo anterior. Si contesta por menos del
  70 %, o si las vinculadas caen por debajo del 60 % de las anteriores, no se guarda nada y sale con 1.
- Un teléfono dado de baja en el sitio (`carcontactoptouts`) no se guarda. Los de los portales sólo sirven
  de prueba y no se copian.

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
  haya más días de bajas: no se aflojan los umbrales. Un portal cambia de estado con tres corridas iguales,
  para que sus semanas no aparezcan un día y falten al otro.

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

## Estimador

`GET /property-estimate` (API pública) contesta cuánto se pediría por una vivienda que nadie publicó: alquiler
de todo el año, temporada o venta. `GET /property-estimate/zones` da las zonas que se pueden elegir.

- El job guarda los avisos con que compara (`propertypanelhomes`) y lo aprendido de todo el país
  (`propertypanelmetas`, `key: "estimator"`). Una pregunta lee sólo su zona y da **la misma cifra que el modelo
  entero**: lo comprueba `tests/propertypanel/estimator.test.ts`.
- Temporada es lo que piden los dueños por enero, febrero y Réveillon en InfoCasas, con el mismo tipo y
  dormitorios. No usa el modelo. Dos veranos nunca van en la misma cifra: contesta el próximo que tenga
  avisos suficientes y, si no, el último que pasó, siempre con su año. `readAt` dice cuándo se leyó (una vez
  por semana, hasta 45 días).
- En alquiler dice además las semanas de cada portal si se pide 10 % menos, lo estimado, 10 % y 20 % más.
- Con pocos parecidos contesta `too_few`. Si el modelo tiene más de 4 días no contesta: nunca una cifra vieja.

La página es `/cuanto-vale-mi-propiedad-uruguay` (`components/propertyEstimate/`). La pregunta vive en la
dirección, así un resultado se guarda y se manda; con pregunta va `noindex, follow`. `/api/property-estimate`
le pone foto, precio y enlace a los comparables desde la base del app y saca los que ya no están.

Medido el 30/12/2026 (`npm run panel_estimator_check`, sólo lee): 40.334 avisos, 346 zonas, entre 1 y 21 ms de
cálculo por pregunta (Cordón, la zona más grande, lee 1.540 avisos).

## Las filas del panel

`sync_property_panel.ts` (pm2 `currency-property-panel`, 14:51 UTC) arma una fila por aviso de casa o
apartamento con `rows.ts` (sin base de datos) y la guarda con `store.ts`. Colecciones privadas de la APP DB:

| Colección | Qué guarda |
|---|---|
| `propertypanelrows` | una fila por aviso: estimación, semanas, inmobiliaria, copias, cambios de precio |
| `propertypanelagencies` | cada inmobiliaria con sus nombres; se busca por `names.node`, porque `id` puede cambiar |
| `propertypanelzones` | un resumen por operación, barrio y tipo (`zones.ts`): viviendas, qué entró, bajó de precio y se fue en 30 días, lo que se pide por dormitorios y quién publica más |
| `propertypanelhomes` | los avisos con que compara el estimador |
| `propertypanelmetas` | `key: "uy"`: conteos, error de las estimaciones y prueba del tiempo. `key: "estimator"`: lo aprendido y las zonas |
| `propertysaledepartures` | viviendas en venta que su portal dio de baja, sin vencimiento |

- **La estimación no se mira a sí misma**: esconde la propia vivienda, sus copias y todo lo de su
  inmobiliaria, también lo que retiró en el último mes. Usa las mismas observaciones que la rentabilidad (`classes/propertyyield/observations.ts`).
- **La zona cuenta viviendas, no avisos** (`homes.ts`): son la misma los avisos que el directorio reunió en una
  ficha y el mismo aviso en dos portales. Un edificio publica unidades iguales: dos viviendas que ya comparten un
  portal nunca se unen, así que una copia en otro no convierte cinco apartamentos en uno. Primero se juntan las
  copias de una misma inmobiliaria: dos con el mismo apartamento lo cuentan una vez cada una.
- `lead` marca el aviso que representa a la vivienda dentro de una inmobiliaria: una cartera se cuenta con esos.
  `homeSince`, `homeLastPct` y `homeChangedOn` son de la vivienda, estén en el aviso que estén.
- `entered` son las que salieron en 30 días **y siguen publicadas**. `left` son avisos de alquiler que se fueron, y
  corre unos once días atrás, porque un aviso se da por ido a los diez de no verlo. `leftDays` dice cuántos días
  cubre: el registro empezó el 1/12/2026, así que llega a 30 el 10/1/2027. En venta es `null`.
- `changedPct` compara el precio de hoy con el primero que leímos en la misma moneda; `lastPct`, con el anterior.
  Bajó o subió se dice con `lastPct`. Un primer cambio posterior al registro del día (13:03 UTC) aparece al día
  siguiente. Un precio partido en tres o triplicado era un error de tipeo: cuenta como
  cambio y no da porcentaje.
- `zoneAgeDays` es cuánto lleva publicada la mitad de lo que hoy se ofrece en la zona, y `late` marca a la otra
  mitad. No es lo que tarda en alquilarse: eso es `time`.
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

## La página

`/panel-inmobiliario` (sin anuncios; se indexa en su dirección limpia, con filtros es la vista de una cuenta y va
`noindex`) y `/panel-inmobiliario/informe/<id>` (siempre `noindex`). Sin sesión muestra un ejemplo
real de Pocitos, sin nombrar inmobiliarias. Una sesión de invitado no tiene panel: se perdería con el navegador.

| Plan | Propiedades sueltas | Inmobiliarias | Cartera de una inmobiliaria |
|---|---|---|---|
| Gratis | 10 | 1 | las 10 más lejos de lo estimado, con los totales de todas |
| Completo | 100 | 5 | entera, competencia por zona y descarga |
| Empresa | 1.000 | 30 | entera, competencia por zona y descarga |

- **Lo que alguien sigue** está en `propertypanels`: un documento por cuenta con avisos (por `id` de fila),
  inmobiliarias (por su nombre en un portal, más operación, departamento y barrio) y estimaciones guardadas. Una
  inmobiliaria se guarda con el PRIMER nombre de su documento, así no se sigue dos veces por dos portales.
- **El tope se controla en la misma escritura** (`$expr` sobre el tamaño de la lista): 25 pedidos a la vez dejan 10.
  Bajar de plan no borra nada: lo que sobra queda en pausa (`paused`).
- **Un solo filtro** (`panelFilters`) alimenta la tabla, los totales, las zonas y la descarga.
- **«Por encima»** es pedir 15 % más que las parecidas o más (`PANEL_GAP_PCT`): el error mediano del cálculo es de
  12 % en alquiler y 15 % en venta.
- **Fuera de escala** (`PANEL_UNLIKE`): más de 60 % por encima o de 40 % por debajo. Es otra clase de vivienda (un
  penthouse frente al mar) o un aviso con los metros mal. No cuenta como cara ni como barata y va al final: con el orden
  por diferencia, ocupaba el principio de la tabla de cualquier inmobiliaria. Son 5 % de los avisos (31/12/2026).
- **«Llevan mucho más que su zona»** es más de una vez y media la mediana (`LATE_TIMES`). Con la mediana sola era la mitad
  de los avisos por definición; así es un tercio en alquiler y un cuarto en venta.
- **«Para revisar primero»** es por encima y además `late`. Entre 343 inmobiliarias con 20 viviendas o más, la mitad tiene
  dos o menos y una de cada diez, doce o más. Medido el mismo día: 87 % de esos alquileres y 96 % de esas ventas nunca
  bajaron el precio. Un aviso caro no baja más que los demás (12 % contra 19 % a los 30 días): el que ya bajó dejó de estar
  por encima. No escribir que «los caros terminan bajando».
- **El informe** se abre con el enlace, sin sesión: la inmobiliaria se lo manda al dueño. La cifra es la de la fila,
  que se calculó sin ver los avisos de su propia inmobiliaria; del estimador salen sólo las semanas y las parecidas.
- Los cambios de precio son de la vivienda: si dos inmobiliarias la publican, el que bajó puede ser el aviso de la otra.
  Por eso el texto dice «Bajó» y nunca «bajaste».
- **El resumen de los lunes** (planes pagos, apagado hasta que la persona lo activa) lo manda la tarea del app
  `panel:weekly` a las 15:22 UTC, y lo reintenta a las 17:22 si falló. Cada envío se reserva 10 minutos
  (`weeklyClaimedAt`) y se marca recién cuando salió; un corte después de que el servidor de correo lo aceptó puede
  repetirlo una vez. Va a la dirección verificada de la cuenta
  (`weeklyEmail`), mira otra vez el plan antes de cada envío y no sale con datos de más de 36 horas. La baja es
  `/api/property-panel/baja?token=…`: el enlace pregunta y sólo el botón actúa.
- **En cada ficha** de alquiler y de venta, «Cuánto tarda en irse» (en venta, «Cuánto lleva publicada», sin semanas hasta irse) sale de `/api/property-panel/aviso/<operación>/<clave>`:
  las filas de una misma página son la misma vivienda en varios portales, y las semanas las trae el que las tenga.
- `/api/property-panel/inmobiliarias` guarda los nombres en memoria 10 minutos y nunca guarda una lista vacía.
