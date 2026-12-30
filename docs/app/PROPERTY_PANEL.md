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
  dados por alquilados, 767 seguían publicados. Mercado Libre y Facebook no contestan por aviso.
- La probabilidad diaria de salir depende de la edad del aviso en su portal (Mercado Libre vence a los 30
  días), y la mueven el precio, el tipo y los dormitorios, el departamento y el barrio, cada uno con peso
  «como todos» hasta juntar casos.
- «Rápido» y «lento» se publican sólo si esa corrida, sin mirar los últimos nueve días, los anticipa a 5
  puntos o menos, con un error menor a la cuarta parte y en el orden correcto.

Medido el 30/12/2026 (`npm run panel_time_check`, sólo lee; 0,6 s de cálculo), 75.285 avisos y 14.592
bajas:

| Nivel | Avisos | Previsto a 9 días | Observado |
|---|---|---|---|
| Rápido | 5.807 | 20,0 % | 18,4 % |
| Normal | 25.108 | 13,7 % | 13,6 % |
| Lento | 14.908 | 7,8 % | 8,7 % |

En InfoCasas, un apartamento de 2 dormitorios a precio de su zona: la mitad sale en unas 9 semanas en
Pocitos, 12 en Carrasco y 15 en Maldonado. Con el precio 25 % arriba, en Pocitos pasa de 9 a 11.
