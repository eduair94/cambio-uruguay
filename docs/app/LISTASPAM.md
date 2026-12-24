# ListaSpam: quién llama a un número

`classes/listaspam/` + `npm run listaspam` leen la ficha pública de un teléfono en
listaspam.com: si lo denunciaron, como qué, cuántas veces, quién figura como dueño
y qué escribieron los usuarios. Es la base para saber si el número de un anuncio o
de una mesa de contactos ya está marcado como estafa.

## El bloqueo, medido

listaspam.com está detrás de un desafío de Cloudflare que **no es de IP: es de
huella**, y la huella que acepta es la de un Chrome real con ventana desde una IP
residencial. Todo lo demás se midió el 2026-12-24 y no pasa:

| intento                                            | resultado                                                                      |
| -------------------------------------------------- | ------------------------------------------------------------------------------ |
| `curl` con UA de Chrome, desde casa y desde el VPS | `403`, `Cf-Mitigated: challenge` (la hoja "¡Hola! Completa el captcha")        |
| `curl` a través del proxy de `proxy.txt`           | `403` igual: el proxy sale por su propia IP de datacenter (`104.140.209.93`)   |
| FlareSolverr (nodo de 147), con y sin ese proxy    | `Error solving the challenge. Timeout` a los 50-60 s                           |
| crawl4ai (147, IP de datacenter)                   | se queda en el interstitial (`403`, "Just a moment…")                          |
| Chrome headless nuevo, desde casa                  | se queda en "Un momento…" 40 s                                                 |
| **Chrome con ventana, desde casa**                 | **pasa en 13 s**                                                               |
| Chrome con ventana a través de `proxy.txt`         | dibuja el Turnstile, el clic lo deja en "Stuck looping", no pasa en 7 intentos |
| `proxy_scrape.json` (2 500 proxies, puerto 1081)   | el TCP abre y la autenticación pasa, pero se cuelgan antes de responder        |

Con el `cf_clearance` del navegador se puede seguir por HTTP simple desde la misma
IP, y ahí hay otra trampa medida: **con las mismas cookies, `curl` recibe la ficha
(200) y el `fetch` de Node y el módulo `https` reciben el captcha (403)**. Cloudflare
mira también la huella TLS, así que el lector pide por `curl` (y sólo cae a `fetch`
si el binario no existe).

## Cómo se usa

```bash
npm run listaspam -- 620395918 59899660996
npm run listaspam -- --jsonl --file numeros.txt > salida.jsonl
```

El primer número de cada proceso puede pagar el desafío (~15 s); después sale por
HTTP con el jar guardado en `.scratch/data/listaspam/clearance.json`
(`LISTASPAM_COOKIES_FILE` para moverlo). El jar vale 20 minutos (`CLEARANCE_TTL_MS`)
y sólo para la misma IP pública y el mismo User-Agent: si cambia cualquiera de los
dos, se vuelve a resolver.

El navegador es un Chrome **con ventana** en una IP residencial. Por defecto el de
la OMEN 15 por el túnel de CDP (`LISTASPAM_CDP_URL`, `http://127.0.0.1:19222`); con
el túnel caído el comando falla con un mensaje que lo dice. **No sirve un Chrome
lanzado en el VPS**: ahí el desafío no se resuelve ni por proxy.

## Qué devuelve

`ListaspamReport`: teléfono normalizado, formato que muestra el sitio, tipo de
línea, operador, país y prefijo, valoración global 1–5 (Peligroso…Seguro), el aviso
propio del sitio ("Número sospechoso."), búsquedas y última búsqueda, cantidad de
denuncias, palabras más usadas, los tipos de llamada denunciados con su conteo y
los comentarios (fecha, valoración, tipo y "dueño" declarado, texto).

El veredicto sale de la valoración; cuando el sitio sólo muestra su aviso sin
valoración el veredicto es `suspicious`, y sin ninguna de las dos cosas es `unknown`
—un número sin datos no es un número limpio—.

## Reglas

- Una hoja de desafío nunca se parsea como ficha: `parseNumberPage` devuelve `null` y
  el que llama resuelve y reintenta una vez; a la segunda negativa hay
  `ListaspamBlockedError` con el motivo.
- Los números van con código de país si no son españoles (`598…`); el sitio busca el
  número tal cual.
- Un pedido cada 1,5 s (`THROTTLE_MS`), secuencial.
- El parseo es puro y está probado contra tres hojas reales en
  `tests/listaspam/fixtures/` (una denunciada, una sólo con aviso y el captcha).

## Lo que falta para un job

El lector necesita el túnel a la OMEN 15, así que un `currency-listaspam` de pm2 en
el VPS tendría que pedirle el HTML a la casa (como `currency-tiktok-demand` hace con
su colector) y no salir él mismo. Mientras tanto el comando corre a mano desde esta
máquina, que es donde el túnel existe.

## Nota de verificación

`npx tsc -p tsconfig.check.json --noEmit` es el chequeo de tipos con los árboles de
sesión (`.claude/`, `.wt-*`, `.scratch`) fuera: sin eso el `tsc` entero se queda sin
memoria en esta máquina, y el único error esperado es el `sheet_key.json` de
`sync_sheet.ts`. `classes/listaspam` + `tests/listaspam` compilan limpios solos (el
`tsconfig.production.json` no cubre `scripts/oneoff`).
