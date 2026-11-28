# La imagen de cada post (LinkedIn y X)

Todo post que sale por IFTTT (`/feeds/x.xml`, `/feeds/linkedin.xml`) lleva una imagen propia: un
grabado en el registro de los del sitio (viñeta de billete, tinta navy sobre papel, ver
`DESIGN.md`, Engravings) y, encima, el título y las cifras del post puestas en tipografía.

```
post (app)  ──card──▶  URL firmada en <enclosure>  ──IFTTT──▶  LinkedIn / X
                                │
                                ▼
          api.cambio-uruguay.com/social-card/<payload>.<firma>.png   (index.ts → classes/socialcards/route.ts)
                                │  satori + resvg (wasm)
                                ▼
          grabado de `socialbackgrounds` (APP DB)  ◀── currency-social-images (cada hora)
                                                          Claude escribe la escena · OpenAI la dibuja
```

## Quién hace qué

| Parte | Dónde | Qué hace |
|---|---|---|
| Qué dice cada tarjeta | `app/utils/socialCards.ts`, y los constructores de `xPosts.ts`, `linkedinPosts.ts`, `videoPosts.ts` | El dólar, el cierre, la semana y el real llevan sus cifras **ya formateadas, las mismas del texto**. Las guías y los posts de LinkedIn llevan su **primera oración**, escrita a mano. Los videos, su título. |
| Firma | `app/server/utils/socialCardUrl.ts` | HMAC-SHA256 con `SOCIAL_CARD_SECRET` (en `app/.env` y en el `.env` de la raíz, el mismo valor). Sin secreto, el feed vuelve a la OG image de la página. |
| Qué grabados existen | `app/utils/socialBackgrounds.ts` → `GET /api/social/backgrounds` | Uno por guía de X, por post de LinkedIn y por tema de video; 6 por tipo de dato con la escena escrita a mano. |
| Dibujar los grabados | `sync_social_images.ts` (pm2 `currency-social-images`, `34 * * * *`), `classes/socialcards/backgrounds.ts` | Claude (créditos del plan, `classes/llm.ts`) lee el post y escribe QUÉ dibujar; el modelo de imágenes de OpenAI (créditos del plan ChatGPT) lo dibuja a 1536×1024, calidad media, JPEG. Una vez por clave: vuelve a dibujar sólo si cambia el texto del post. |
| Dibujar la tarjeta | `classes/socialcards/render.ts` + `route.ts` | Satori arma el SVG con Open Sans (`assets/fonts/`, OFL) y resvg en WebAssembly lo pasa a PNG 1200×675. ~1,5 s por tarjeta; Cloudflare la guarda un año (la URL es inmutable). |

## Reglas

- **Ninguna palabra de la tarjeta es texto generado.** El modelo sólo dibuja, y Claude sólo decide qué
  dibujar. El título es del post (los de LinkedIn salen con el nombre de una persona y la regla es
  "que no suene a IA", ver `LINKEDIN_FEED.md`); las cifras, del mismo cálculo que el texto.
- **El modelo de imágenes nunca dibuja cifras ni letras**: las escribe mal. El prompt las prohíbe, y el
  test de `socialCards.test.ts` prohíbe dígitos en las escenas de los datos (una escena que decía
  "18 de Julio" invitaba a dibujar un número).
- **La tarjeta viaja en la URL.** Las cifras de la imagen no se recalculan con un dato más nuevo: son
  las del tuit con el que salen. Por eso la URL es inmutable y se puede cachear un año.
- **Sin firma válida, 404.** Nadie puede dibujar "dólar a $ 10" con nuestra marca.
- **El grabado nunca bloquea un post.** Mientras una clave no tiene grabado, la API dibuja la tarjeta
  sobre papel liso (y la cachea una hora, para que aparezca el grabado cuando exista).

## Costo

Medido el 28/11/2026: un grabado US$ 0,035 (1536×1024, calidad media). La primera tanda son unas 140
claves (~US$ 5); después, sólo lo nuevo. Tope mensual `SOCIAL_IMAGES_MONTHLY_USD` (15 por defecto),
contado en `socialimagespends`; `SOCIAL_IMAGES_PER_RUN` (25) por corrida. Si OpenAI contesta
`credit_balance_exhausted`, la corrida corta sin error y las tarjetas siguen saliendo sobre papel.

## Variables

| Dónde | Variable | Para qué |
|---|---|---|
| `.env` de la raíz | `SOCIAL_CARD_SECRET` | verificar la firma (API) |
| `.env` de la raíz | `OPENAI_IMAGES_API_KEY` | dibujar (job). Sin ella el job sale en 0 y no dibuja nada |
| `.env` de la raíz | `SOCIAL_IMAGES_MONTHLY_USD`, `SOCIAL_IMAGES_PER_RUN`, `SOCIAL_IMAGES_MODEL`, `SOCIAL_IMAGES_QUALITY` | opcionales |
| `app/.env` | `SOCIAL_CARD_SECRET` | firmar (feeds). Se lee por `runtimeConfig`: hace falta un build para que la tome |

La clave de OpenAI es `OPENAI_IMAGES_API_KEY` y no `OPENAI_API_KEY` a propósito: el paquete `openai`
que usa `classes/ai_service.ts` lee `OPENAI_API_KEY` solo, y ese cliente habla con otro proveedor.

## Los applets de IFTTT

Para que la imagen salga, cada applet usa la acción **con imagen** y `{{EntryImageUrl}}`:

- LinkedIn (`tRmuXzx6`): "Share an update with image", mensaje `{{EntryContent}}`, imagen `{{EntryImageUrl}}`.
- X (`W2Pzb7FA`): "Post a tweet with image", texto `{{EntryContent}}`, imagen `{{EntryImageUrl}}`, cuenta **cambio_uruguay**.

En X, un tuit con imagen no muestra la tarjeta del enlace: el enlace sigue en el texto.

## Probar

```bash
curl -s https://cambio-uruguay.com/feeds/x.xml | grep -o '<enclosure url="[^"]*"'
curl -sI "<esa URL>" | grep -iE 'content-type|cache-control|cf-cache-status'
curl -s https://cambio-uruguay.com/api/social/backgrounds | head -c 300
# en el VPS
node dist/sync_social_images.js --dry-run --max=3   # escenas de Claude, sin dibujar ni escribir
```
