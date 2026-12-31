# MCP con cuenta: OAuth, datos del lector y cobertura de todo el sitio

Pedido del dueño (31/12/2026):

- un MCP lo más completo posible, con acceso a todo el sitio.
- OAuth para leer lo propio de cada persona: las propiedades que sigue, sus avisos, sus guardados.
- la regla de que cada servicio nuevo se suma al MCP y a la API.

## Qué se construye

1. **OAuth 2.1 en el sitio.** `https://cambio-uruguay.com` emite los permisos. El lector entra con su
   cuenta de siempre y acepta en `/cuenta/autorizar`.
2. **`https://mcp.cambio-uruguay.com/mcp/cuenta`.** Todas las herramientas más las de la cuenta. Pide
   sesión. `/mcp` sigue abierto y no cambia.
3. **Aplicaciones conectadas** en `/cuenta`: qué aplicación tiene acceso y un botón para cortarlo.
4. **Listas que hoy viven sólo en el navegador** (alquileres, ventas, autos guardados) pasan a la cuenta.
5. **Cobertura.** Los servicios públicos que faltan en el MCP, y un test que falla si aparece uno nuevo
   sin herramienta y sin motivo escrito.

Sale en tres PR: 1–3, 4 y 5.

## Alternativas descartadas

- **Un servidor OAuth de terceros** (Auth0, Clerk): otra cuenta y otro costo. Las sesiones ya son de Firebase.
- **La clave de API como credencial**: no identifica permisos y obliga a copiar un secreto en el asistente.
- **Pedir sesión en `/mcp`**: rompe a todos los que ya lo usan sin cuenta.

## Reglas de seguridad

- Un token de OAuth sirve sólo en las rutas de `OAUTH_ROUTES` (`app/utils/oauth.ts`). Lo que no está en
  la lista contesta 403. Afuera quedan pagos, claves de API, chats, Telegram, contactos y administración.
- Dos permisos: `account:read` y `account:write`. El lector puede sacar el segundo al aceptar.
- PKCE S256 obligatorio. El código dura dos minutos y vale una vez. Usarlo dos veces corta el acceso.
- En la base se guarda el hash de cada token, nunca el token. Dura 1 hora.
- La renovación dura 90 días y cambia en cada uso. Una renovación vieja usada otra vez corta el acceso (con 60 s de gracia por reintentos).
- Cada uso mira que la cuenta siga activa y que no se hayan cerrado sus sesiones después de aceptar.
- La vuelta va a una dirección registrada: `https`, la propia computadora, o un esquema de la lista.
  La página de permiso muestra ese destino: el nombre de la aplicación lo escribe quien la registra.
- El MCP acepta sólo tokens emitidos para él, no los guarda y nunca comparte una respuesta de la cuenta
  entre personas. El MCP y `/api/me` son un mismo servicio con dos puertas: por eso le pasa el token.

## Fuera de alcance

- Client ID Metadata Documents: obliga a bajar una URL ajena, y el registro dinámico alcanza.
- Que `/asistente-ia` lea la cuenta: los datos irían al proveedor de IA del lector, y eso pide otro permiso.
