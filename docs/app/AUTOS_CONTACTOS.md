# Teléfonos de vendedores de autos

Implementado el 2026-09-21 a pedido del usuario: "una base de datos de los números de los
vendedores, mostrada en el sitio". De las tres opciones que se le presentaron eligió **el número
comercial de las automotoras + el número que el propio vendedor escribió en el texto público de su
aviso**, con resguardos. Extiende a autos la política de viviendas
([PROPERTY_ADVERTISERS.md](PROPERTY_ADVERTISERS.md)).

## Qué dice cada fuente (medido el 2026-09-21, sin sesión)

| Fuente | Avisos | Contacto del portal | Número en el texto del aviso |
|---|---|---|---|
| Mercado Libre | 16.712 (8.008 de automotoras) | "Ver teléfono" sin `href`, con reCAPTCHA v3 y login | 1 de 40 descripciones |
| Facebook Marketplace | 1.276 | Messenger, con sesión | excluido de `carcontacts` (ver abajo) |
| Clasiautos | 206 | chat y formulario; el sitio aconseja no dar datos personales | 18 de 100 |
| Dueño Directo | 21 | "Para contactarse con el anunciante debes estar registrado" | 16 de 30 |
| Julio, Shopping de Autos, Carper, Fidocar, Car One, Motorlider | ~690 | número comercial en su propia `/contacto` | 0 de 90 |

Los portales de particulares esconden el número **a propósito**. Lo que queda a la vista sin cuenta
es el número de las automotoras y el que algunos vendedores escriben igual en su propio aviso.

## Qué se publica y qué no

**Sí**
- `advert_text`: un teléfono uruguayo escrito en el título o la descripción pública del aviso,
  leído sin sesión. Cualquier fuente menos Facebook, que va por `advertcontacts`.
- `dealer_site`: el número de la página de contacto de la automotora en **su** web (`contactPage` en
  `classes/autos/sources/registry.ts`, espejado en `app/utils/cars.ts`). Sólo para avisos de esa
  automotora y sólo si el aviso no trae número propio. Incluye los avisos de **Mercado Libre** de las
  cuentas que son de esa automotora (ver abajo).
- `dealer_branch` como último recurso para un aviso de automotora de ML sin otro contacto.
  La ficha identifica la sucursal y enlaza la página donde publicó su línea comercial.

## Cuentas de Mercado Libre de las automotoras (`classes/autos/contacts/accounts.ts`)

Una cuenta de ML se reconoce como de una automotora por su **inventario**, nunca por el nombre: si
publica al menos 10 autos idénticos (`carTwins`, el mismo criterio del dedupe) a los de la web de la
automotora, esos son al menos el 30 % de sus avisos de automotora, y ninguna otra web le disputa
la mitad de esa cifra, sus avisos llevan el número de la `contactPage` de esa automotora. Se
recalcula en cada corrida, antes del dedupe (que descarta justamente a esos gemelos). La respuesta
pública trae `accountTwins` y la ficha lo explica ("ofrece 61 de los mismos autos que la web de
Carper"); la API rechaza un número de automotora en un aviso de ML que no trae esa evidencia.

Medido el 2026-09-21: Shopping de Autos publica desde 3 cuentas (44, 25 y 19 gemelos), Carper
desde 2 (61 y 33), Fidocar y Motorlider desde una (47 y 35). Cualquier otra cuenta comparte entre
1 y 4 autos con esas webs, que es el azar de un mercado chico. Julio y Car One no tienen una cuenta
dominante. Son ~450 avisos de ML con número comercial.

**Nunca**
- Saltear un control con una técnica propia: nada de resolver captchas por fuera ni de inventar
  sesiones. La excepción es la cuenta del dueño en Mercado Libre, que es una sesión de verdad y usa
  el gesto real del sitio (sección `ml_session`).
- Nada de WhatsApp del portal como botón propio, formularios, chat o Messenger.
- Nada de Facebook en `carcontacts`. Desde el 23/12/2026, por decisión del dueño, el número que el
  vendedor escribió en su aviso de Marketplace se ofrece en ese mismo aviso, con un clic, y en la mesa
  de autos: sale de `advertcontacts` ([PRODUCT_LEADS.md](PRODUCT_LEADS.md), «Autos y alquileres de
  Facebook»). Nunca un dato del perfil ni de Messenger.
- Nada de JSON interno, `data-*` ocultos, tarjetas recomendadas ni pies de página ajenos.
- Ninguna unión por número: no hay "avisos de este teléfono", ni búsqueda por número, ni
  exportación. La base es por **aviso**, no por persona.

## Medir la cobertura de la API oficial de Mercado Libre

Para comprobar qué devuelve una integración autorizada, ejecutá
`npx ts-node scripts/oneoff/ml_contacts_api.ts <ID_MLU> [otros_ID_MLU]` con el token OAuth en la
variable de entorno `ML_ACCESS_TOKEN`. Usá únicamente publicaciones para las que tengas permiso
de consultar los datos de contacto. El script hace una consulta, sin navegador ni escrituras.

[Multiget](https://developers.mercadolibre.com.uy/items-y-busquedas) permite consultar hasta 20
publicaciones distintas por lote. El script pide el ID y `seller_contact`, comprueba el resultado
de cada publicación e imprime sólo cantidades y tiempo. Una publicación sin lectura puede ser
un error de permisos. Una leída sin teléfono válido puede tener el campo omitido o enmascarado.
Que el concesionario deba [informar un número al publicar](https://developers.mercadolibre.com.uy/publica-vehiculos)
no garantiza que otra aplicación pueda leerlo. El diagnóstico no guarda datos en la mesa.

## Evitar desbloqueos cuando hay una sucursal verificada

En cada publicación, `sync_autos.ts` conserva primero los contactos del aviso, de la automotora
por inventario y de la sesión. Para las claves restantes, `branchContacts.ts` cruza las fichas
vigentes con las líneas de ventas que publican las empresas. El conteo de respaldo usa todo el
catálogo deduplicado, incluidos los avisos con teléfono. Así la próxima corrida conserva la evidencia.

El resultado se guarda como `dealer_branch` en `carcontacts` y el catálogo sólo recibe
`hasContact`. La cola de Mercado Libre excluye esas claves antes de limitar los resultados.
Si el catálogo cambia con un aviso ya en espera, `mlContactStillPending` vuelve a comprobar la clave,
el enlace, la marca de contacto y los números de sesión recién guardados antes del clic.
El comando `npx ts-node sync_ml_contacts.ts --dry-run` sólo cuenta los candidatos de ambos rubros
sin abrir sesiones, revelar números ni guardar datos.

La primera sincronización de autos lee las webs disponibles. Las siguientes reutilizan cada
lectura durante un día desde `carharvestmetas` con la clave `uy-cars-ml-branches`.
Una caída transitoria conserva la lectura anterior con su fecha original y se reintenta en la
próxima corrida. Si la página deja de publicar la línea, se retira. La fecha del contacto es
la más antigua entre ficha y web, con un máximo de 21 días. `--analyze-only` usa lo guardado.
`AUTOS_ML_BRANCHES_ENABLED=0` desactiva el cruce a partir de la siguiente publicación.

La API exige que la clave, el nombre, el departamento, la zona, el tipo de vendedor, la fuente y
la evidencia concuerden con la regla de sucursal. Comprueba las bajas por cada teléfono.
La línea se ofrece en la ficha individual y su vista rápida. Queda fuera de la mesa de contactos,
sus descargas, sus alertas y su consulta de WhatsApp.

### Comprobar la cobertura

Con acceso de lectura a la base de la app (`APP_MONGO_URI`), desde la raíz del proyecto se puede
medir cuántos avisos de automotoras sin contacto tienen una línea comercial candidata.

```sh
npx ts-node scripts/oneoff/ml_dealer_web.ts
npx ts-node scripts/oneoff/ml_dealer_web.ts MLU1234567890
```

El primer comando muestra los avisos que cumplen las reglas ahora, los que ya llevan la marca
y el desglose por sucursal. El segundo
acepta el ID de **un** aviso y permite comprobar la sucursal, el motivo, la fuente y sus líneas
comerciales. El ID de arriba es ilustrativo. El diagnóstico usa el catálogo y las fichas ya leídas.
Lee una página por empresa y su robots.txt, sin entrar a ML ni abrir WhatsApp. No escribe en la base,
no interviene en la publicación y no exporta listas de teléfonos.

- [G. Arispe](https://garispe.com/) enlaza su catálogo de ML. Se exige el mismo identificador
  de vendedor, el nombre comercial y la zona. El WhatsApp debe coincidir con el número visible.
- [Usados Fidocar](https://www.usadosfidocar.com.uy/contacto) y [Silca](https://silca.uy/usados/)
  tienen varias sucursales. Cada aviso debe nombrar la empresa y la dirección o ruta del local
  de ventas y coincidir en departamento y zona. Se requieren al menos diez avisos distintos
  de esa cuenta con la misma sucursal. No se asigna el contacto al resto de la cuenta.

Se excluyen las fichas inactivas, vencidas, con datos contradictorios o con un contacto existente,
y se respetan las bajas. Las líneas son las que cada comercio ofrece en su web. Una coincidencia
no demuestra que ML muestre ese teléfono para el vehículo. Un sitio sin lectura o con formato
nuevo puede reducir el resultado. Ver `classes/autos/contacts/dealerWeb.ts` y
`tests/autos/dealerWeb.test.ts`.

## Extracción (`classes/autos/contacts/phones.ts`)

Precisión antes que cobertura. Celular con el `0` o el `598`, en cualquier agrupación
(`099 123 456`, `(094) 44 22 99`, `+598 99 123 456`). Los fijos (`2901 2345`) sólo cuentan con una
palabra de contacto cerca ("cel", "tel", "whatsapp", "wsp", "llamar", "consultas"…) o con 📞, 📱, 📲 o
☎️ justo antes, y nunca detrás de una moneda, porque ocho dígitos también son un monto en pesos. Un
fijo con otra agrupación (4-2-2, 1-3-2-2, 3-5) exige el ícono, «teléfono», «tel.», «T» o «fijo» justo antes.

**Un celular escrito como un precio** (`99.123.456`, `99123456`, `99 123 456`, sin el `0`) cuenta también
sin palabra de contacto desde el 2/1/2027, y sólo si el aviso no anuncia otro número. No cuenta si termina en
`000`, si lo nombra una moneda, si es un año con sus kilómetros («Corsa 99 145300») ni si es el código de una
pieza («Intel E97379-003», «Filtro GM 93185674»). Tres o más son una lista de códigos. Se leen además el cero escrito como letra
(`O99 123 456`, `🅾️99123456`) y el número separado dígito por dígito. El limpiador del texto publicado ya
sacaba esos números y nadie los guardaba. Medido ese día sobre 415.000 textos guardados: unos
770 ganan un teléfono, son cerca de 50 números distintos (revisados uno por uno) y sólo deja de leerse «2017 1000 cc».

La ficha HTML de ML se lee en el bloque de descripción del aviso y se descartan las etiquetas y los
atributos. Nunca un par de años. Los 0800 se aceptan siempre. Máximo 3 por aviso; más de 5 distintos en
un mismo texto es una lista y no se publica ninguno. Contra 100 avisos reales de Clasiautos: 18
con número, cero que un patrón más laxo viera y este no.

## La base

- `carcontacts` (APP DB, privada): un documento por aviso del catálogo publicado,
  `{ key, source, sellerType, origin, phones: [{ value, mobile }], sourceUrl, observedAt, updatedAt }`.
  La escribe `sync_autos.ts` (diaria y horaria) en el mismo paso que publica `carcatalog`, y sólo si
  el catálogo se publica. Se reescribe entera: lo que salió del catálogo (vendido, retirado, no visto
  en 4 días) se borra.
- `carcatalog` lleva sólo `hasContact: true`. El número no está en el catálogo, ni en `/api/cars`,
  ni en el HTML de ninguna página.
- **Vencimiento**: 21 días desde la lectura PROPIA (`detail.readAt` de la ficha, o la lectura de la
  página de la automotora). Por eso `currency-autos-detail` relee fichas de más de 14 días
  (`AUTOS_DETAIL_REFRESH_DAYS`, antes 0 = nunca): ~1.400 lecturas por día sobre una capacidad de
  9.600.
- **Automotoras**: una lectura por corrida diaria de cada `contactPage` (6 pedidos, con el mismo
  proxy de `AUTOS_PROXY_SOURCES`; una fuente apagada con `AUTOS_<FUENTE>_ENABLED=0` tampoco se
  consulta), guardada en `carharvestmetas` `uy-cars-dealer-contact-<fuente>` con `lastAttemptAt`,
  `note` y `failingSince`. Una lectura fallida conserva lo anterior con su fecha vieja, que vence sola.

## Bajas

"¿Es tu número? Sacalo de este sitio" en la ficha (`POST /api/cars/contact/<key>/optout`): borra el
documento del aviso y guarda en `carcontactoptouts` el SHA-256 de `car-contact:` + número, que el
job lee en cada corrida para no volver a publicarlo en ningún aviso. El hash no es secreto (un
celular uruguayo se recupera por fuerza bruta); sólo evita que la lista de bajas sea legible. No se
piden pruebas de titularidad: sacar un número de la vista es el lado seguro de equivocarse. También
se atiende por correo (`/privacidad`).

## API y página

- `GET /api/cars/contact/<key>`: exige un aviso vigente del catálogo y rearma la respuesta campo
  por campo (`app/server/utils/carContacts.ts`): número válido, `sourceUrl` exacto (el permalink del
  aviso, el `contactPage` de la fuente o la página verificada de la sucursal), 21 días, bajas, Facebook nunca, WhatsApp sólo si el
  número es celular. `cache-control: private, no-store`, `x-robots-tag: noindex, nofollow`, fuera de
  `robots.txt` y con 30 lecturas cada 10 minutos por IP (en memoria, por proceso).
- La ficha (`/autos-usados-uruguay/<key>`, ya `noindex`) muestra "Ver teléfono del vendedor"; al
  hacer clic pide la API y muestra llamar + WhatsApp, la procedencia con enlace y fecha, una línea
  de seguridad y la baja (`app/components/cars/SellerPhone.vue`). Desde el 2026-12-09 también la
  vista rápida del directorio (`components/cars/QuickView.vue`), y el botón, los números y la baja
  son la pieza compartida `components/ContactReveal.vue`, la misma del teléfono de las viviendas
  (`PROPERTY_ADVERTISERS.md`). La tarjeta del directorio dice "· con teléfono". GA4: `car_contact_reveal`, `car_contact_channel`, `car_contact_optout`, `car_contact_profile`, nunca
  el número.
- **«Ver quién es»** (desde el 2026-12-12, pedido del dueño): al lado de cada celular revelado, un
  botón abre el popup de WhatsApp de las mesas de contactos (`components/LeadWhatsappDialog.vue`)
  con lo que la cuenta muestra a cualquiera que la agende —nombre, foto, «info» y su historial,
  perfil de empresa— más «Llamar» y «Escribir por WhatsApp». Lo arma
  `GET /api/cars/contact/<key>/whatsapp?phone=<número>` con lo que guardó `currency-wa-check` en
  `phonewachecks` (`docs/app/CONTACTOS_WHATSAPP.md`). El número tiene que ser un celular que la
  ficha YA publica de ese aviso (`carContactMobile`, misma carga y mismas reglas que el teléfono:
  `server/utils/carContactLookup.ts`), así que no abre nada que la ficha no muestre y no sirve
  para consultar un número cualquiera; mismo límite por IP, `no-store`, `noindex`. **El perfil va
  completo a cualquiera** porque sigue la regla de las mesas («el perfil tiene el permiso del
  número») y en la ficha el número ya es público; nunca el análisis facial. Una baja del número
  lo saca también de acá (404).

## Mercado Libre con la sesión del dueño (`ml_session`)

Implementado el 2026-12-07. El dueño dejó sus cookies en `ml-cookies.json` (raíz, gitignored, 600 en
el VPS) y autorizó usarlas: es **su cuenta**, la sesión no se saltea con un captcha resuelto sino
usando el gesto real del sitio.

Qué se midió con esas cookies: la ficha llega con `"isGuest":false`; el número no está en el HTML;
tocar WhatsApp dispara `GET /p/api/items/<id>/contact-info/whatsapp` con un token de reCAPTCHA
Enterprise que mintea el propio widget, y la respuesta trae `whatsapp.target` (`https://wa.me/598…`).
Mintear el token por fuera da 403 (probado con y sin `x-requested-with`, y con todas las acciones):
se toca el botón y se lee la respuesta. El muro `/captcha/wall/web-risk-verification` aparece por
volumen y se abre solo en segundos si se sale por el proxy de autos.

- `currency-ml-contacts` (`sync_ml_contacts.ts`, a los :07, :27 y :47 de cada hora desde el
  12/12/2026) revela avisos ya publicados sin teléfono, particulares primero, para autos Y para
  viviendas (`PROPERTY_LEADS.md`); hasta `ML_CONTACTS_MAX` (40) candidatos por vertical. Autos se
  guarda en **`carcontactml`** con
  `origin: "ml_session"`, el permalink como `sourceUrl` y su `observedAt`. `sync_autos.ts` los
  mezcla al publicar (el texto propio y la automotora ganan) y la app los sirve con la misma regla
  de 21 días, las mismas bajas y sólo para avisos de Mercado Libre.
- **El cupo es de la CUENTA y rueda: UN número cada 24 h** (medido del 9 al 12/12/2026 con las
  horas exactas de cada revelación). La corrida que llega antes cobra "Superaste el límite de
  contactos diarios". Hasta el 12/12 había dos corridas fijas (autos 09:17, viviendas 09:37):
  viviendas se quedaba siempre con el número y autos llegaba 20 minutos antes de que se liberara,
  así que autos no reveló nada desde el 9/12.
- **Varias cuentas** (`classes/autos/contacts/mlAccounts.ts`): cada archivo de cookies es una
  cuenta, `ml-cookies.json` (la principal, puesta a mano) y `ml-cookies-<N>.json` (N = 2…9), que
  llegan por CI: el secreto del repo `ML_COOKIES_<N>` (base64 del JSON de cookies; `deploy.yml`
  manda hoy 2 a 4) viaja en la entrada de `scripts/deploy-backend.sh`, que lo valida y lo escribe
  0600 en la raíz. Cada cuenta guarda en `carharvestmetas{key:"uy-ml-contacts-accounts"}` cuándo
  reveló y cuándo cobró el límite, y no se abre Chrome con ella hasta que su ventana se libera
  (`accountFreeAt`: 24 h y 5 min desde la primera revelación de su última corrida, o 2 h desde un
  límite que ninguna revelación nuestra explica). Una corrida sin cuenta libre termina sin abrir
  Chrome. Un aviso que cobró el límite vuelve a la cola para la cuenta siguiente.
- **Autos y viviendas se turnan**: cada revelación va al vertical que hace más que no recibe una
  (`pickVertical`). `--ignore-window` prueba a mano una cuenta recién cargada;
  `ML_CONTACTS_ENABLED=0` lo apaga.
- La sesión caída se reconoce por `"isGuest":true` (no es un aviso sin número) y se anota
  `sessionInvalidAt` en esa cuenta, que queda afuera hasta que su archivo cambie. Rotar cookies =
  reemplazar el archivo (o el secreto y un deploy), nada más.
- `contact-info/show-phones` (el fijo) pide un segundo captcha con otra clave; no se usa todavía: el
  celular ya habilita llamar y WhatsApp.

## Para ampliar sin cruzar el límite

- **Más automotoras**: los avisos de automotoras en ML son 8.009 y vienen de 422 cuentas (las 100
  más grandes suman 4.383; las 200, 6.400). Cada automotora que se sume como fuente con su web
  (stock + `contactPage`) se reconoce sola en ML por los autos que comparte. La alternativa, una
  tabla cuenta → web, tiene que salir de evidencia verificable, nunca de un nombre parecido.
- **Más clasificados** donde el número está en el aviso y a la vista sin cuenta.
- **Más cuentas de Mercado Libre**: el cupo es un número por cuenta cada 24 h; cada cuenta suma el
  suyo (`ml-cookies-<N>.json`, arriba). No hay cupo pago conocido. Nunca la misma cuenta en dos
  perfiles a la vez.
- Meta sólo con su autorización escrita (como El País en alquileres).

## Pruebas

`tests/autos/{phones,dealerContacts,contacts,store,project,contracts}.test.ts` y
`app/tests/unit/{carContacts,carSourcesParity}.test.ts`. Los números de los tests son sintéticos:
este repositorio es público.
