# Los avisos guardados, en la cuenta

Quien entra con su cuenta ve los mismos avisos guardados en todos sus dispositivos. El asistente de IA los lee
con `my_saved_listings`, si la persona le dio permiso (`docs/api/OAUTH.md`). Sin cuenta, o con una sesión de
invitado, todo sigue sólo en el navegador.

## Qué listas

| lista            | dónde vive en el navegador   | tope |
| ---------------- | ---------------------------- | ---- |
| `alquileres`     | `cu_rentals_saved_v1`        | 60   |
| `ventas`         | `cu_property_sale_favorites` | 48   |
| `mi-lista-hogar` | `cu_equipar_lista`           | 60   |
| `<directorio>`   | `cu_saved_v1:<directorio>`   | 60   |

Un directorio que usa `useDirectoryReview` sin favoritos propios entra solo. Los avisos **ocultos** y las búsquedas
guardadas de alquileres no salen del navegador.

## Cómo funciona

- Las páginas leen y escriben `localStorage`, igual que antes. Después de escribir, llaman a `announceSavedList`.
- `app/services/accountListSync.ts` se carga al entrar con la cuenta. Manda los cambios y trae los de los otros
  dispositivos. Escribe `localStorage` y avisa a la página con un evento `storage`.
- `cu_account_lists_v1` recuerda de quién son las listas, lo último que confirmó la cuenta (`lists`) y lo que
  todavía no confirmó (`unsent`). Con eso se sabe qué sacó la persona: estaba confirmado y ya no está en la lista.
- `sending` recuerda lo que se mandó y todavía no tiene respuesta. Si la conexión se corta después de guardar, la
  cuenta ya tiene el cambio y el navegador no lo sabe: el cambio siguiente tiene que ganarle.
- Cada respuesta trae el número de cambio de la lista (`rev`). Una respuesta más vieja que la última no se usa.
- Al cerrar la sesión, los últimos cambios se mandan antes. La salida espera 3 segundos como mucho.
- Sin conexión, los cambios quedan en el navegador. Se mandan cuando vuelve la conexión o con el cambio siguiente.
- `app/utils/accountLists.ts` tiene las reglas. Las usan el navegador y el servidor.

## Reglas

- **Gana el cambio más nuevo de cada aviso.** Sacar un aviso también es un cambio: se guarda sin `item` durante
  180 días. Sin eso, un dispositivo viejo lo volvería a poner.
- **Una lista que no se puede leer no es una lista vacía.** No se manda, porque borraría la de la cuenta.
- **Un aviso guardado que esta versión del sitio no sabe leer no es un aviso sacado.**
- Si el navegador no puede guardar la lista, no se recuerda como confirmada.
- Una página lee de nuevo lo guardado al abrirse y antes de cada cambio. Con una copia vieja borraría avisos de la
  cuenta.
- El servidor guarda sólo los campos que cada lista sabe dibujar, y ninguna fecha posterior a la suya.
- Si entra otra cuenta en el mismo navegador, los avisos de la anterior salen de la pantalla. Los confirmados siguen
  en la cuenta de quien los guardó.
- Límite conocido: si la persona guarda un aviso sin conexión, cierra la sesión y después entra otra cuenta, ese
  aviso se pierde. Es mejor que pasarlo a la cuenta de otra persona.

## API

| pedido                    | qué hace                                                                      |
| ------------------------- | ----------------------------------------------------------------------------- |
| `GET /api/me/lists`       | todas las listas, con el enlace de cada aviso. Abierta a un token de OAuth    |
| `PUT /api/me/lists/:list` | manda los cambios de una lista y devuelve la lista entera. Sólo para el sitio |

Datos: colección `accountlists`, un documento por cuenta y lista. `rev` evita perder un cambio cuando dos
dispositivos escriben a la vez.

## Sumar una lista

Una lista con forma propia va en `OWN` (`accountLists.ts`), con su página en `PAGES`
(`app/server/utils/accountListStore.ts`) y su `announceSavedList` después de escribir.
