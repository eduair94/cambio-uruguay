# Una página por app de dinero: `/apps-economia-uruguay/<app>`

`/apps-economia-uruguay` es el directorio. Cada app conocida (Prex, MiDinero, bancos, billeteras, redes
de pago) tiene además su página, aunque no publique cotizaciones: es lo que se busca por el nombre.

## Qué contesta cada familia

| Página | Pregunta |
|---|---|
| `/apps-economia-uruguay/<app>` | Para qué sirve la app, cómo se empieza, cuánto cuesta y a quién llamar si no anda |
| `/tarjetas-de-debito-uruguay/<tarjeta>` | Si conviene la tarjeta |
| `/como-sacar-tarjeta/<tarjeta>` | Cómo pedir la tarjeta |

La página de la app muestra de la tarjeta sólo el puesto, el puntaje y el costo de una compra, y enlaza.

## De dónde sale cada cosa

- `app/utils/moneyAppPageSlugs.ts`: qué apps tienen página y con qué ids se cruzan. **Un slug publicado no
  se renombra.** Una app que entra con la cuenta de otro
  emisor (Miredpagos, con la de MiDinero) se declara en `ACCOUNT_OF` de `issuerIncidents.ts`: el incidente
  de esa cuenta la alcanza en todo el sitio.
- `app/server/data/moneyAppFacts.json`: empresa, regulador, costo, registro, contacto, robo o pérdida,
  límites y problemas. **Cada dato lleva la página oficial y la frase literal (`quote`)** de donde salió.
  Sólo sitio del emisor, tiendas de Uruguay, BCU o gub.uy; lo que no se encontró queda en `notFound`.
  `server/utils/moneyAppPages.ts` saca `quote` y `notFound` antes de responder.
- `app/utils/usefulAppsCatalog.ts`: para qué sirve y los botones de las tiendas. La nota y el ícono, del
  job `currency-useful-apps`.
- `app/utils/issuerIncidents.ts`: un incidente abierto cambia el título, la descripción, saca los pasos
  para empezar y manda la app al final de sus hermanas (`INCIDENTES_EMISORES.md`).

## Mantenerlas al día

`npm run apps:facts` (en `app/`) vuelve a leer las páginas y lista las frases que ya no están: un
teléfono, un costo o un límite que pudo cambiar. No corrige nada; se lee la página, se cambia el dato
con su frase y su `checkedOn`. Al abrir o cerrar un incidente se reescriben también las respuestas de
`trouble` y el `block` de ese emisor, que describen el momento.

Sumar una app: entrada en `moneyAppPageSlugs.ts` y en `moneyAppFacts.json` (tiene que existir en
`usefulAppsCatalog.ts`). El sitemap, el buscador y el directorio la toman solos;
`tests/unit/moneyAppPages.test.ts` dice qué falta.
