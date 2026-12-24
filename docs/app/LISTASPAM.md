# ListaSpam: quién llama a un número

`classes/listaspam/` + `npm run listaspam` leen la ficha pública de un teléfono en
listaspam.com: si lo denunciaron, como qué, cuántas veces, quién figura como dueño
y qué escribieron los usuarios. Es la base para saber si el número de un anuncio o
de una mesa de contactos ya está marcado como estafa.

## Primero: ¿hay otra fuente? No.

Buscado el 2026-12-24, y medido número por número contra el 620395918 (35 denuncias,
9 de ellas «presunta estafa», 8 «suplantación de identidad»):

| fuente                                                   | qué contesta                                                                                     |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| **unknownphone.com** (misma red, otros países)           | su propia base, **separada y flaca**: `REPORTS 0`, 1 búsqueda, página en inglés. No es listaspam |
| tellows.es                                               | página del número y operador, **sin una sola valoración**; además detrás del mismo Cloudflare    |
| dialo.es                                                 | 200 sin challenge, pero **0 valoraciones** («nadie ha escrito todavía»)                          |
| telefonospam.com                                         | 200 y **0 denuncias** para el mismo número                                                       |
| quienes.es, nocall.io                                    | 404 para el número (y nocall caído)                                                              |
| truecaller / sync.me                                     | requieren sesión o app                                                                           |
| API propia (`api.unknownphone.com`, `api.listaspam.com`) | no existen (NXDOMAIN): el sitio no expone JSON, sólo `busca.php`                                 |

listaspam es el único que tiene el contenido. Y sus hermanos por país
(`ar./br./cz.unknownphone.com`…) son bases aparte, no una copia.

## El bloqueo, medido

El sitio está detrás de Cloudflare y el bloqueo es de **huella**, en dos escalones:

- **Nuestros pools de proxies están prohibidos enteros**: `proxy.txt` y los 2 500 de
  `proxy_scrape.json` (mismo proveedor, ASN de datacenter) contestan
  `error code: 1005` — Cloudflare banea la IP/ASN, ni siquiera hay challenge.
- Con otra salida de datacenter (la del propio servidor) el sitio sirve el
  interstitial, pero el widget interactivo se queda en «Verifying…» para siempre:
  medido en 104, 147 y 83, con Chrome 117, 146 y 158, con WebGL, sin QUIC, con y sin
  aislamiento de sitios, y con `brunhild.challenges.cloudflare.com` mapeado a IPv4
  (en un server resuelve sólo AAAA y no hay ruta v6).
- Tampoco lo resuelven FlareSolverr, crawl4ai ni Chrome headless.

Lo que **sí** pasa: un Chrome real **con ventana** desde una IP **residencial**
(13–17 s). Con el `cf_clearance` que deja, el mismo cliente sigue leyendo mientras
el pase viva (20 minutos).

Y una trampa aparte, medida: con las mismas cookies y la misma IP, un `curl` desde
la casa que resolvió entra (200) y el `fetch` de Node o un `curl` **desde otro
cliente** recibe el captcha (403). El pase está atado al cliente que lo ganó (IP,
User-Agent y huella TLS), así que **la lectura también va por el navegador**
(`browser.ts`): es una navegación de 3 s y elimina la variable.

## Cómo se usa en un servidor

El servidor pone todo menos la salida: el proceso, el Chrome, el pase y la lectura.
La salida residencial se toma de la casa por **dos túneles inversos** desde la
máquina que tiene el navegador y la conexión (la OMEN 15), uno para el proxy y otro
para el CDP:

```bash
# en la máquina de casa
npm run listaspam_proxy -- 8899                          # proxy CONNECT local
ssh -f -N -R 127.0.0.1:8899:127.0.0.1:8899  <servidor> # la salida de casa
ssh -f -N -R 127.0.0.1:19222:127.0.0.1:19222 <servidor> # el Chrome de casa
```

```bash
# en el servidor — navegador en el servidor, salida por el túnel
export LISTASPAM_CHROME=/opt/google/chrome/chrome
export LISTASPAM_PROXY=http://127.0.0.1:8899
export LISTASPAM_PROFILE=/root/.listaspam/profile
npm run listaspam -- --clearance        # una vez cada 20 minutos
npm run listaspam -- 620395918 59899660996
```

Con el perfil persistido, el segundo comando no vuelve a resolver: las cookies del
perfil ya traen el pase. `LISTASPAM_CDP_URL` (por defecto
`http://127.0.0.1:19222`) usa un Chrome que ya está corriendo en vez de lanzar uno:
es el modo de esta máquina, sin túneles.

El Chrome que lanza el módulo va con ventana dentro de `xvfb-run`, con WebGL por
SwiftShader (Turnstile se cuelga sin WebGL) y con QUIC apagado (en un servidor el
UDP suele estar cerrado y el widget espera ahí para siempre); el perfil, el proxy y
la ventana quedan entre corridas para que el pase sobreviva.

`LISTASPAM_TRANSPORT=curl` cambia el navegador por `curl` + `LISTASPAM_PROXY`: es más
barato y sirve cuando el cliente que pide es el mismo que resolvió (la máquina de
casa). Desde un servidor, con el pase emitido para la casa, `curl` recibe 403.

## Qué devuelve

`ListaspamReport`: teléfono normalizado, formato que muestra el sitio, tipo de
línea, operador, país y prefijo, valoración global 1–5 (Peligroso…Seguro), el aviso
propio del sitio («Número sospechoso.»), búsquedas y última búsqueda, cantidad de
denuncias, palabras más usadas, los tipos de llamada denunciados con su conteo y
los comentarios (fecha, valoración, tipo y «dueño» declarado, texto).

El veredicto sale de la valoración; cuando el sitio sólo muestra su aviso sin
valoración el veredicto es `suspicious`, y sin ninguna de las dos cosas es `unknown`
—un número sin datos no es un número limpio—.

## Reglas

- Una hoja de desafío nunca se parsea como ficha: `readPage` devuelve `null`, el
  lector resuelve y reintenta una vez; a la segunda hay `ListaspamBlockedError` con
  el motivo.
- Los números van con código de país si no son españoles (`598…`); el sitio busca el
  número tal cual.
- Un número cada 1,5 s (`THROTTLE_MS`), secuencial; el navegador se desconecta solo
  a los 60 s sin uso.
- El parseo es puro y está probado contra tres hojas reales en
  `tests/listaspam/fixtures/` (una denunciada, una sólo con aviso y el captcha).

## Nota de verificación

`npx tsc -p tsconfig.check.json --noEmit` es el chequeo de tipos con los árboles de
sesión (`.claude/`, `.wt-*`, `.scratch`) fuera: sin eso el `tsc` entero se queda sin
memoria en esta máquina, y el único error esperado es el `sheet_key.json` de
`sync_sheet.ts`. `classes/listaspam` + `tests/listaspam` compilan limpios solos (el
`tsconfig.production.json` no cubre `scripts/oneoff`).
