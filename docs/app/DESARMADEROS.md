# Desarmaderos de autos

`/desarmaderos-de-autos-uruguay`: a quién llamar por una pieza usada, por departamento. Publicado el
22/12/2026, junto con la guía `/guias/dar-de-baja-un-vehiculo-uruguay`. Completa
`/repuestos-de-autos-uruguay` (`REPUESTOS.md`), que junta avisos de piezas y sólo lee a los negocios que
publican su catálogo.

## De dónde sale

El job `currency-desarmaderos` (`sync_desarmaderos.ts`, 1 y 15 de cada mes, 08:27 UTC) pregunta a Google
Places por el proxy `:2221`, con el lector de armadores (`classes/armadores/sources/google.ts`): tres
formulaciones por 31 centros, 93 consultas. El proxy no reenvía `pagetoken`, así que la cobertura sale de
cruzar formulaciones con centros.

Medido el 22/12/2026: 196 fichas, 61 negocios en 15 departamentos (Canelones 17, Montevideo 15).

- **Entra lo que se llama a sí mismo** desarmadero, autopartes o repuestos usados. Una casa de repuestos
  nuevos sale en las mismas búsquedas y no entra. Bares, motos, tractores y maquinaria, tampoco.
- **El departamento sale de la dirección**, nunca de la zona buscada: en la frontera Google contesta con
  negocios argentinos y brasileños.
- `kind` sale del nombre y la página lo dice: «autopartes» también puede ser pieza nueva.
- **La ausencia no es un cierre.** Una ficha sale a los 45 días sin verla. Una lectura con menos del 60 %
  de lo publicado no escribe nada.
- pm2 lanza el job al registrarlo o recrearlo: si la última lectura tiene menos de 7 días, no lee.

Colección `desarmaderossnapshots` (APP DB), un documento `key: "uy"`. La sirve `GET /api/desarmaderos`.

## Lo que la página no hace

- **No guarda el teléfono.** «Ver teléfono» consulta Place Details en vivo
  (`app/server/utils/googlePlaceContact.ts`, compartido con armadores), sólo para los place ids
  publicados, con 10 consultas por minuto por visitante y sin tope del sitio.
- **No recomienda ni verifica.** El orden por defecto es la cantidad de reseñas, no el puntaje. Las
  reseñas de Google no van en el schema.org.
- No dice que un negocio esté habilitado: no encontramos un registro nacional publicado.

Para sacar un negocio que lo pide por `/contacto`: su place id va a `DESARMADERO_OPT_OUT`
(`classes/desarmaderos/build.ts`), y sale en la corrida siguiente al deploy (`--force` si hace falta ya).

## La guía de baja

Datos en `app/utils/bajaVehiculo.ts`, con la fecha en que se leyeron. Cinco intendencias publican una
ficha; las otras catorce no están en la tabla y la guía lo dice. Los importes de chapas son del Texto
Ordenado del SUCIVE y cambian cada enero: revisar `CHAPAS_2026`/`CHAPAS_2027` y el costo de Lavalleja.
