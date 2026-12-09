# Contactos para leads B2B (viviendas y autos)

Dos mesas con la misma cáscara (`components/LeadDesk.vue`): `/contactos-inmobiliarios-uruguay` y
`/contactos-autos-uruguay`. La de autos cambia filtros y columnas (marca, modelo, año, km,
combustible, carrocería, vendedor) y su fuente es `carcontacts` (`advert_text`, `dealer_site`,
`ml_session`, vencimiento 21 días), servida por `/api/car-leads` con la misma censura y el mismo CSV.

## Mercado Libre en viviendas

`currency-ml-contacts-properties` usa la misma sesión del dueño para los avisos de vivienda de ML
(`--vertical=properties`), con el cupo diario que también gasta la mesa de autos: por eso corre 20
minutos después y salta lo que ya tiene cualquier número (InfoCasas primero). Lo revelado entra como
origen «Mercado Libre» y se filtra como cualquier otro. Es un goteo, no un barrido.

Abajo, lo propio de la mesa de viviendas.

`/contactos-inmobiliarios-uruguay` — página pública, fuera de la navegación y del sitemap, con la
tabla de teléfonos que escribe `currency-property-contacts` (ver «Con la sesión del dueño» en
`PROPERTY_ADVERTISERS.md`).

## Qué es

Un escritorio de leads sobre los avisos de InfoCasas: teléfono, operación, inmobiliaria, aviso,
zona, tipo, dormitorios, precio y fecha de lectura, con el enlace al aviso original. Columnas y
filtros pensados para trabajo comercial, no para navegar el directorio.

## El número está censurado salvo que se aporte

La página se comparte y el número completo es lo que se paga. Sin aporte, el teléfono viaja
**enmascarado desde el servidor** (`+598 97 *** 772`: prefijo y final, suficiente para reconocer un
número que ya se tiene). Con el aporte único sin anuncios (`adFreeUntil` vigente, o una cuenta del
equipo por `NUXT_ADMIN_EMAILS` / `AD_FREE_EMAILS`) se ven completos, con copiar y WhatsApp.

La censura es de la API, no de la plantilla: el HTML trae el número ya tapado. El CSV también baja
censurado sin aporte, con la columna `censurado = si`.

## Filtros y descarga

- Buscar (inmobiliaria, título, barrio), operación, departamento, barrio, tipo, dormitorios, precio
  desde/hasta, moneda, inmobiliaria, anunciante, cómo se obtuvo el número y antigüedad de la lectura.
- Orden por fecha, precio, inmobiliaria o departamento; el desempate es siempre la más reciente.
- `GET /api/property-leads` (tabla, 120 lecturas por minuto por IP) y
  `GET /api/property-leads/export` (CSV `;`, BOM para Excel, hasta 5.000 filas, 10 descargas por hora
  por IP). Los dos usan la MISMA tubería (`server/utils/propertyLeadQuery.ts`): lo que se descarga es
  exactamente lo filtrado.

## Reglas

- Sólo avisos de InfoCasas: es la única fuente con teléfono revelable hoy en viviendas.
- El número se lee de la tabla privada `propertycontacts`; el join trae la zona y el precio del
  aviso (`rentallistings` por `key`, `propertysalelistings` por `id`).
- «Cómo se obtuvo» separa el gesto real (`ui_whatsapp`, `ui_call`) del respaldo del JSON
  (`page_json`): el respaldo difiere del número que sirve el sitio en 3 de 8 medidos.
- Sin scraping en vivo desde la página: todo sale de la base que deja el job horario.

## ¿Tiene WhatsApp?

Desde el 2026-12-08 cada fila de las dos mesas trae `whatsapp` (`true`/`false`/`null` = sin consultar
todavía) y las APIs aceptan `wa=yes|no|unknown`; el CSV suma la columna `whatsapp`. Lo llena el job
`currency-wa-check` con la API del WhatsApp Checker en APP DB `phonewachecks`. Ver
[`CONTACTOS_WHATSAPP.md`](CONTACTOS_WHATSAPP.md).
