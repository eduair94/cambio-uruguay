# Acceso a la cuenta de un lector (OAuth)

Una aplicación, por ejemplo Claude o ChatGPT, entra a la cuenta de una persona con su permiso.
Diseño: `docs/superpowers/specs/2026-12-31-mcp-oauth-cuenta-design.md`.

## Las dos puertas

| recurso (`resource`)                        | para qué                                     |
| ------------------------------------------- | -------------------------------------------- |
| `https://mcp.cambio-uruguay.com/mcp/cuenta` | el servidor MCP con la cuenta                |
| `https://cambio-uruguay.com/api/me`         | la API de la cuenta, para un programa propio |

Una renovación no cambia la puerta. El MCP usa el mismo token contra `/api/me`: los permisos y `OAUTH_ROUTES` son el límite. `/mcp` y la API pública siguen abiertas, sin cuenta.

## El recorrido

1. La aplicación pide `/mcp/cuenta` sin token. Recibe 401 y la dirección del documento
   `/.well-known/oauth-protected-resource/mcp/cuenta`.
2. Ese documento nombra al servidor de permisos: `https://cambio-uruguay.com`. Sus direcciones están en
   `/.well-known/oauth-authorization-server`.
3. La aplicación se registra sola (`POST /api/oauth/register`).
4. Abre `/cuenta/autorizar` en el navegador. La persona entra con su cuenta y toca «Permitir» o «No permitir».
5. La aplicación cambia el código por los tokens (`POST /api/oauth/token`), con PKCE S256.

## Permisos

| permiso         | qué permite                                                                                              |
| --------------- | -------------------------------------------------------------------------------------------------------- |
| `account:read`  | ver el panel de propiedades, avisos guardados y de precio, favoritos, tarjetas, carrito, nombre y correo |
| `account:write` | además, crear, cambiar y borrar avisos, seguir propiedades, cambiar favoritos y tarjetas                 |

La persona puede dar sólo el primero. `OAUTH_ROUTES` (`app/utils/oauth.ts`) dice qué ruta acepta un token y con qué
permiso. **Una ruta que no está ahí contesta 403.** Los pagos, las claves de la API, las conversaciones y la
administración quedan afuera a propósito.

## Plazos

| qué                           | cuánto                                                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| código                        | 2 minutos, un solo uso                                                                                             |
| token de acceso (`cuat_…`)    | 1 hora                                                                                                             |
| token para renovar (`curt_…`) | 90 días, cambia en cada uso                                                                                        |
| aplicación registrada         | 7 días. Pasa a 180 días cada vez que recibe un token. Hay lugar para 20.000: una nueva saca a la que vence primero |

- La base guarda el hash de cada código y token, nunca el valor.
- Un token para renovar usado dos veces, fuera de 60 segundos de gracia, termina ese acceso.
- La persona termina un acceso en `/cuenta?tab=api#aplicaciones`. El sitio lo rechaza en el pedido siguiente.
- Cerrar todas las sesiones de la cuenta también termina los accesos anteriores.

## Dónde vive cada cosa

| qué                                            | dónde                                                                                                    |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| reglas: permisos, rutas, direcciones de vuelta | `app/utils/oauth.ts`                                                                                     |
| registro, códigos, tokens                      | `app/server/utils/oauthStore.ts`, colecciones `oauthclients`, `oauthcodes`, `oauthgrants`, `oauthtokens` |
| pedido con token                               | `app/server/utils/oauthSession.ts`, llamado por `requireUser` y por los avisos                           |
| página de permiso                              | `app/pages/cuenta/autorizar.vue`                                                                         |
| aplicaciones conectadas                        | `app/components/account/ConnectedAppsPanel.vue`, `/api/me/connected-apps`                                |
| puerta del MCP                                 | `mcp/src/account/`                                                                                       |

`MCP_PUBLIC_URL` cambia la dirección pública del MCP. Tiene que coincidir con `OAUTH_MCP_RESOURCE`.

## Sumar una ruta de la cuenta

1. Agregá la línea en `OAUTH_ROUTES`, con su permiso. Si la ruta muestra plata, claves o textos privados, no la agregues.
2. Agregá la herramienta en `mcp/src/account/tools.ts` y `mcp/src/register/account.ts`.
3. Agregala en `AI_ACCOUNT` (`app/utils/aiSearch.ts`): `aiSearch.test.ts` compara las dos listas.
4. Si muestra un dato nuevo, decilo en la página de permiso.
