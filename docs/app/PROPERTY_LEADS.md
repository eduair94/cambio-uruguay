# Contactos para leads B2B (viviendas, autos y productos)

Tres mesas con la misma cáscara (`components/LeadDesk.vue`): `/contactos-inmobiliarios-uruguay`,
`/contactos-autos-uruguay` y, desde el 22/12/2026, `/contactos-productos-uruguay`
([PRODUCT_LEADS.md](PRODUCT_LEADS.md)). Las rutas de lista y descarga de las tres salen de
`server/utils/leadDeskRoutes.ts`: cada mesa pone sólo su consulta, sus columnas y su nombre. La de autos cambia filtros y columnas (marca, modelo, año, km,
combustible, carrocería, vendedor) y su fuente es `carcontacts` (`advert_text`, `dealer_site`,
`ml_session`, vencimiento 21 días), servida por `/api/car-leads` con la misma censura y el mismo CSV.

## Mercado Libre en viviendas

`currency-ml-contacts` usa las mismas sesiones de Mercado Libre para los avisos de vivienda de ML y
salta lo que ya tiene cualquier número (InfoCasas primero). El cupo (un número por cuenta cada 24 h)
lo comparte con la mesa de autos, y cada revelación va al vertical que hace más que no recibe una
(`docs/app/AUTOS_CONTACTOS.md`). Hasta el 12/12/2026 era su propio job, `currency-ml-contacts-properties`,
a las 09:37: se quedaba con todo el cupo. Lo revelado entra como origen «Mercado Libre» y se filtra
como cualquier otro. Es un goteo, no un barrido.

La cola de ML sólo recorre alquileres. Hoy las ventas provienen de InfoCasas y Casasweb.

Desde el 23/12/2026 las mesas de autos y de viviendas suman los avisos de Facebook Marketplace cuyo
vendedor escribió su número (origen «Facebook Marketplace»), que viven en `advertcontacts`: ver
[PRODUCT_LEADS.md](PRODUCT_LEADS.md), «Autos y alquileres de Facebook».
Por vivienda se elige el aviso de ML visto más recientemente entre los últimos 10 días, con ID
y enlace coincidentes. De `propertycontacts` sólo se leen metadatos. Un contacto de hasta
30 días cubre la vivienda si todavía coinciden el aviso, el portal y la vivienda. Si el aviso
de ML cambió de grupo, se evita volver a consultarlo durante ese plazo y el teléfono queda
donde se leyó.

Dentro de cada página de 300 viviendas se dejan para el final las que ya muestran un teléfono
o WhatsApp comercial de Casasweb o El País. Se valida el enlace del aviso vigente, su referencia
y el canal público de hasta 21 días. Esto sólo cambia el orden de consulta. El canal sigue
en la oferta que lo publicó y nunca se guarda como contacto de ML.

Abajo, lo propio de la mesa de viviendas.

`/contactos-inmobiliarios-uruguay` — página pública, fuera de la navegación y del sitemap (pero
enlazada desde los directorios: ver «Enlaces desde el sitio»), con la
tabla de teléfonos que escribe `currency-property-contacts` (ver «Con la sesión del dueño» en
`PROPERTY_ADVERTISERS.md`).

## Qué es

Un escritorio de leads sobre los avisos de InfoCasas: teléfono, operación, inmobiliaria, aviso,
zona, tipo, dormitorios, precio y fecha de lectura, con el enlace al aviso original. Columnas y
filtros pensados para trabajo comercial, no para navegar el directorio.

## El número está censurado salvo que se aporte

La página se comparte y el número completo es lo que se paga. Sin aporte, el teléfono viaja
**enmascarado desde el servidor** (`+598 97 *** 772`: prefijo y final, suficiente para reconocer un
número que ya se tiene). Con el plan **Completo** del aporte o más (desde el 9/12/2026: $ 590 o
US$ 15 en 12 meses, `tierAtLeast(tier, 'completo')` en `server/utils/propertyLeadAccess.ts`; el plan
Lector sólo quita anuncios), o una cuenta del equipo por `NUXT_ADMIN_EMAILS` / `AD_FREE_EMAILS`, se
ven completos, con copiar y WhatsApp. Ver `SIN_PUBLICIDAD.md`, «Planes».

**Muestra gratis**: uno de cada `LEAD_SAMPLE_ONE_IN` (20) números se ve completo para todos, con la
ficha «Muestra gratis» (`isLeadSample`/`presentLeadRow` en `utils/propertyLeads.ts`, `sample: true`
en la fila). Decide un hash fijo del NÚMERO, no del aviso: el mismo teléfono es muestra en todas sus
filas y en todas las mesas, y recorrer filtros no destapa más que esa fracción. Sirve de prueba de que
los datos existen antes de pagar.

La censura es de la API, no de la plantilla: el HTML trae el número ya tapado. El CSV también baja
censurado sin aporte, con la columna `censurado = si`.

**Uno por clic, gratis (desde el 2026-12-09):** la ficha, la vista rápida y el panel del mapa de cada
vivienda revelan el número de ESE aviso con un clic («Ver teléfono del anunciante», llamar y
WhatsApp), igual que la ficha de un auto. Lo que se paga es la mesa: muchos números juntos, filtros,
descargas y avisos diarios. Ver `PROPERTY_ADVERTISERS.md`, «El teléfono de un aviso». Una baja pedida
desde una ficha borra el número de `propertycontacts`, así que también sale de esta mesa.

## Filtros y descarga

- Buscar (inmobiliaria, título, barrio), operación, departamento, barrio, tipo, dormitorios, precio
  desde/hasta, moneda, inmobiliaria, anunciante, cómo se obtuvo el número, antigüedad de la lectura y
  WhatsApp (con, sin, sin verificar; ver `CONTACTOS_WHATSAPP.md`).
- Orden por fecha, precio, inmobiliaria o departamento; el desempate es siempre la más reciente.
- `GET /api/property-leads` (tabla, 120 lecturas por minuto por IP) y
  `GET /api/property-leads/export` (CSV `;`, BOM para Excel, hasta 5.000 filas, 10 descargas por hora
  por IP). Los dos usan la MISMA tubería (`server/utils/propertyLeadQuery.ts`): lo que se descarga es
  exactamente lo filtrado.

## Descargas (desde el 9/12/2026)

El botón «Descargar» de la mesa abre tres formatos, los tres sobre las MISMAS filas filtradas
(`format=` en `/export`, armado en `server/utils/leadExport.ts`, mismo tope de 10 por hora por IP y
5.000 filas; con el plan Empresa del aporte, 50 por hora y 20.000 filas, `LEAD_EXPORT_LIMITS`, ver
`SIN_PUBLICIDAD.md`):

- **Un aviso por fila** (`csv`, por defecto): lo de siempre.
- **Un anunciante por fila** (`advertisers`): una fila por TELÉFONO, del que más avisos publica al que
  menos, con nombres, cuántos avisos, qué publica (alquiler/venta, o las marcas), departamentos, el
  rango de precios en la moneda que más usa (nunca mezcla pesos y dólares) y su aviso más reciente.
  Es la lista de prospección: quién mueve el mercado filtrado. Sin aporte baja censurado, agrupado
  por el número real.
- **Libreta para el celular** (`vcf`, vCard 3.0, una tarjeta por anunciante, con la etiqueta de la
  mesa en el nombre y en `CATEGORIES`): se importa en iOS, Android o Google Contacts. **Sólo con
  el plan Completo o más**: un número censurado no sirve en una libreta, así que la API contesta 403 y la mesa abre la
  oferta en su lugar.

Cada descarga manda `lead_download` a GA4 (`lead_vertical`, `lead_format`, `lead_full`).

## El gancho del aporte

La mesa es la vidriera del aporte sin anuncios. Sin números completos muestra qué se abre (números,
descargas completas, libreta, 12 meses sin anuncios) y el precio del plan Completo, al que llevan
todas (`?plan=completo`, preseleccionado), con entradas medidas
como la promoción de GA4 de siempre (`select_promotion`, `creative_slot`): `lead-desk` (el panel, que
además manda `view_promotion` al verse), `lead-desk-row` (el candado al lado de cada número
censurado), `lead-desk-whatsapp` (el «Ver los números» del popup de WhatsApp) y `lead-desk-download`
(la libreta). El botón de WhatsApp de cada fila es verde aunque el número esté censurado: saber que
tiene WhatsApp es parte de lo que se compra; el popup muestra el perfil y el botón para escribir sólo
con el número completo. Después del pago, la confirmación
de `/cuenta/sin-publicidad` enlaza las tres mesas.

## Aviso diario de contactos nuevos (desde el 9/12/2026)

«Avisarme de contactos nuevos» guarda los filtros de la mesa como alerta `lead-search`: un correo por
día con los contactos nuevos, números completos. Sólo con el plan Completo (3 búsquedas; 20 con el
plan Empresa). Ver `RENTAL_ALERTS.md`, «Contactos nuevos de una mesa».

## Enlaces desde el sitio

Las mesas siguen fuera del menú y del sitemap (`EXCLUDED_ROUTES`), así que los registros de enlazado
(FamiliaNav, RelatedPages) no las promueven: se enlazan a mano, con `components/LeadsCta.vue`, desde
los directorios cuyo lector puede trabajar del otro lado del aviso:

| Página | Mesa y filtros |
|---|---|
| `/alquileres-uruguay` | viviendas, `operation=rent` + departamento elegido |
| `/venta-viviendas-uruguay` | viviendas, `operation=sale` + departamento elegido |
| `/inmobiliarias-uruguay` | viviendas, departamento y operación elegidos |
| `/autos-usados-uruguay` | autos, marca + departamento + vendedor elegidos |
| `/motos-usadas-uruguay` | productos, rubro moto + departamentos elegidos |
| `/computadoras-usadas-uruguay` | productos, computación + departamentos elegidos |
| `/empresas` | las tres, como uso «Prospección comercial» |

`LeadsCta` muestra conteos vivos de `/api/leads/summary` (total, leídos en 7 días, con WhatsApp
verificado; NUNCA un teléfono): una agregación por filtro sobre la misma tubería de la tabla, caché
de 30 min en el proceso (400 filtros) y `s-maxage=1800` en Cloudflare. Los conteos se piden en el
navegador; el enlace está en el HTML. Sólo en español: la mesa es en español. Clic: `lead_cta_click`
(`lead_placement`).

La mesa lee sus filtros de la URL y los escribe al cambiar (`leadDeskLink` en
`utils/propertyLeads.ts` arma el enlace con las claves que entiende cada vertical, en orden fijo), así
que una búsqueda se comparte copiando la dirección.

## Reglas

- Avisos de InfoCasas, de Mercado Libre con la sesión del dueño y de Marketplace (ver arriba).
- El número se lee de la tabla privada `propertycontacts`; el join trae la zona y el precio del
  aviso (`rentallistings` por `key`, `propertysalelistings` por `id`).
- «Cómo se obtuvo» separa el gesto real (`ui_whatsapp`, `ui_call`) del respaldo del JSON
  (`page_json`): el respaldo difiere del número que sirve el sitio en 3 de 8 medidos.
- Sin scraping en vivo desde la página: todo sale de la base que deja el job horario.

## ¿Tiene WhatsApp?

Desde el 2026-12-08 cada fila de las mesas trae `whatsapp` (`true`/`false`/`null` = sin consultar
todavía) y las APIs aceptan `wa=yes|no|unknown`; el CSV suma la columna `whatsapp`. Lo llena el job
`currency-wa-check` con la API del WhatsApp Checker en APP DB `phonewachecks`. Desde el 2026-12-09
el botón de WhatsApp de cada fila abre un popup con el perfil de la cuenta (nombre, foto, «info» y
el perfil comercial de las empresas) y el botón para escribir, con el mismo permiso que el teléfono
(`/api/lead-whatsapp`), y la mesa filtra por veredicto. Ver [`CONTACTOS_WHATSAPP.md`](CONTACTOS_WHATSAPP.md).
