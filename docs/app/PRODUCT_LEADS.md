# Contactos de productos (leads de Marketplace, motos y computadoras)

Desde el 22/12/2026, a pedido del dueño: «el número de contacto tiene valor para leads; almacenarlo y
darle trato acorde, como se hace para autos y viviendas». Es la tercera fuente de contactos, junto a
`carcontacts` ([AUTOS_CONTACTOS.md](AUTOS_CONTACTOS.md)) y `propertycontacts`
([PROPERTY_LEADS.md](PROPERTY_LEADS.md)).

## Por qué existe

Los limpiadores de texto público (`publicTitle` en `classes/publicText.ts`, `rentalDescription` en
`classes/rentals/details.ts`) sacan el teléfono que el vendedor escribió en su aviso. Eso está bien
para la página, pero hasta ese día el número se perdía: el 22/12 se limpiaron 113 títulos guardados
sin copiar antes su contacto.

**La regla: guardar antes de limpiar.** Quien lee el texto crudo de un aviso llama a
`saveAdvertContacts` antes de escribir la versión pública:

| Lector | Qué texto | Dónde |
|---|---|---|
| `currency-equipar`, `currency-movilidad`, `currency-cortacesped` | título de Marketplace | `recordTitleContacts` |
| `currency-fb-photos` | título y descripción de la ficha, de todos los directorios | `storeContact` |
| repaso de títulos guardados | título | `repairStoredFacebookTitles`: si no pudo guardar, no reescribe |
| `currency-advert-contacts` (:36) | textos que otros jobs guardan crudos | `STORED_TEXTS` |

## La colección `advertcontacts` (APP DB, privada)

Un documento por aviso (`advertId`: `fb:<id>` o `ml:<MLU…>`), con `phone` (el primero), `phones`
(hasta 3), `source`, `url`, `observedAt`, `vertical` y `listing` (título limpio, rubro, precio,
moneda, condición, tipo de vendedor, departamento y último día visto), que se copia del directorio que
publica el aviso (`classes/advertcontacts/directories.ts`).

- Los números **se suman**: la tarjeta trae sólo el título y la ficha también la descripción, así que
  una lectura más pobre nunca borra lo que encontró otra (`mergedContact`).
- Sólo teléfonos uruguayos, con el extractor de autos (`phonesInText`, precisión antes que
  cobertura), después de pasar a dígitos los que se escriben con emojis o letras raras.
- **Vence** a los 30 días de la última vez que se vio el aviso.
- **Bajas**: la misma lista de autos y viviendas (`carcontactoptouts`). Un número dado de baja no se
  guarda, y la pasada horaria borra los avisos que lo tenían.
- WhatsApp: `currency-wa-check` consulta los números de los rubros de la mesa (`DESK_VERTICALS`).

Medido el 22/12/2026: 707 avisos con teléfono y 321 números distintos en 56.876 textos, 2,2 s.

## Autos y alquileres de Facebook

Se guardan, pero **no se muestran**. La mesa de autos deja afuera a Facebook por decisión escrita en
`AUTOS_CONTACTOS.md`; sumarlos ahí es una decisión del dueño, no un detalle técnico.

## Avisos pendientes

`pending: true` marca un aviso que tenía teléfono pero cuyo número no tenemos.
`currency-fb-photos` lee uno cada diez fichas (`spreadPending`), separados a propósito: muchos ya no
existen, y cuatro fichas seguidas sin aviso cortan la corrida. Se borra al leerlo, tenga número o no.
