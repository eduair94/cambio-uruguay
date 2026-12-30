# Panel de propiedades

Diseño: `docs/superpowers/specs/2026-12-30-panel-propietarios-design.md`. En construcción: hoy existe la
identidad de inmobiliarias, que todavía no usa ninguna página.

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
