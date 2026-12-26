# Residenciales para adultos mayores

`/residenciales-para-adultos-mayores-uruguay` y doce páginas de zona. Publicado el 26/12/2026. Por qué se
hizo así: `docs/superpowers/specs/2026-12-25-residenciales-design.md`.

## De dónde sale

El job `currency-residenciales` (`sync_residenciales.ts`, lunes 08:19 UTC) lee tres listas oficiales y nada
más (`classes/residenciales/sources.ts`):

| Lista | Dónde | Leído el 26/12/2026 |
| --- | --- | --- |
| Habilitados (MSP) | Un PDF por edición, enlazado desde un comunicado | junio de 2026: 212; enero de 2026: 202; julio de 2024: 207 |
| Certificado social (MIDES) | Una página por departamento | 279, al 12/1/2026. El MIDES habla de 319 y sus páginas nombran 279 |
| Certificado de registro (MSP) | Planilla de datos abiertos | 852 filas, de julio de 2024. No se actualizó |

Unidas dan 757 fichas: 212 habilitados, 89 con certificado social, 35 que estuvieron habilitados y 421
que sólo están en el registro. Todo entra en un documento (`residencialessnapshots`, APP DB, `key: "uy"`),
que `GET /api/residenciales` filtra y pagina.

## Reglas

- **El estado es la lista más avanzada que nombra al establecimiento**, con las palabras del ministerio.
  «Estuvo habilitado» quiere decir que figuraba en una edición anterior y no en la vigente: puede haber
  vencido, cerrado o cambiado de nombre. La página lo explica y no elige.
- **Unir dos filas pide la dirección además del nombre o del teléfono** (`merge.ts`). Un teléfono solo no
  alcanza, porque las listas repiten el mismo en casas sin relación. Con dudas quedan separadas; repetir
  una ficha es menos grave que darle a uno la habilitación de otro.
- **Lo que no se puede saber no se publica.** Una fila que estuvo habilitada y se parece a una de la lista
  vigente puede ser la misma casa, mudada o renombrada: sale, también del registro.
- **En una misma puerta manda la lista más nueva.** Una fila vieja con otro nombre no se publica.
- **Una lista corta o vieja no pisa lo publicado** (`listsAreThin`, sale con 1). La misma edición puede
  bajar dos filas y una nueva hasta 10 %; una más vieja no entra. En la del MIDES, además, ningún
  departamento con varios certificados puede quedar vacío.
- **El barrio** se busca sólo para Montevideo, por la dirección y una vez por dirección (`barrio.ts`).
  396 de 412 direcciones lo tienen. Si el servicio no contesta, la ficha sale sin barrio.
- No se publican directores técnicos, correos ni nada de los residentes. Ocho filas del registro no traen
  nombre o traen a quien hizo el trámite: salen con el nombre entre paréntesis, si lo hay, o como «Residencial sin nombre comercial».
- No visitamos ninguno ni lo recomendamos. Tampoco van reseñas ni puntajes de Google.

`--dry-run` lee sin escribir; `--json=<archivo>` guarda el documento. pm2 corre el job al registrarlo.

## Pedidos de baja

Llegan por `/contacto`. El id de la ficha va a `RESIDENCIAL_OPT_OUT` (`classes/residenciales/build.ts`) y
sale en la corrida siguiente al deploy. El id sale del nombre y la dirección: si la lista oficial los cambia,
hay que anotar el nuevo.

## Las zonas

`RESIDENCIAL_ZONES` (`app/utils/residenciales.ts`), sólo en español. Se eligieron por búsquedas mensuales
en Uruguay (DataForSEO, 25/12/2026): residencial 2.900, residenciales Montevideo 1.300, geriátrico 590,
hogar de ancianos 480, Ciudad de la Costa 320, Las Piedras 260, Prado, Maldonado y Paysandú 140 cada una,
Carrasco 110, Salto 70, Colonia 50, Pocitos y Malvín 40. Con menos de 4 fichas una zona no se indexa.
Una búsqueda, un filtro o la página 2 van `noindex, follow`.

## Qué revisar

- **Cuando el MSP publique otra edición** el job la toma sola: se fija en la fecha del enlace. Si cambia la
  forma del PDF y no se reconoce, sale con 1 y queda la anterior.
- **Los textos fijos** (`app/utils/residencialesContent.ts`) dicen cuándo se verificaron: artículos del
  Decreto 356/016, teléfonos del MIDES y el MSP, cupo cama del BPS y precios de la Red de Residenciales
  (agosto de 2026). Los precios son lo que antes envejece.
- `classes/freshness/registry.ts` avisa si el documento pasa de 10 días.
