# Descuentos con tarjeta: tope y vigencia

Página: `/descuentos-con-tarjeta-uruguay`. Job: `currency-bank-benefits` (`sync_bank_benefits.ts`,
`classes/bankbenefits/`). Colección: APP DB `bankbenefitsnapshots` (un documento).

## Por qué existe

El mapa sale de Bankos, que trae el porcentaje y los días de cada descuento. Lo que el lector
pregunta después es «¿hasta cuánto?» y «¿hasta cuándo?», y ninguno de los 277 textos distintos de
beneficio del catálogo lo dice (medido 18/12/2026: 260 traen un porcentaje, 0 un tope, 0 una fecha
de fin). Esos dos datos los publica cada banco en las bases de su página de beneficios.

## Qué bancos se leen

Medido el 18/12/2026, cruzando por nombre igual contra nuestro catálogo:

| Banco | Qué publica | Cruza con nuestras marcas | Estado |
|---|---|---|---|
| Scotiabank | Una página HTML con todos los beneficios; `desde`/`hasta` como fecha y las bases en texto | 190 de 261 | **Se lee** |
| BBVA | Una página por comercio, con «Vigencia:» y topes por tipo de tarjeta | 130 de 273 | No: contesta 403 a nuestra UA identificada |
| BROU | Una página por beneficio, con «Vigencia» y «Tope de descuento:» | 22 de 640 | No: publica programas («Gastronomía Verano»), no comercios |
| OCA | JSON de su CMS, con fecha de fin | 10 de 584 | No: campañas, no comercios; y el pedido lleva un token de su página |
| Itaú | Un XML de campañas; sus bases dicen «sin tope de devolución» | 4 de 239 | No: casi no hay cruce |
| Santander | Sin tope ni fecha en sus 325 beneficios permanentes | — | No lo publica |
| Club El País | Descuento en caja, sin tope en plata ni fecha | — | No aplica |
| Mercado Pago | Las bases están en `api.mercadopago.com`, con `Disallow: /` | — | A mano: `app/utils/mercadoPagoPromos.ts` |

Sumar un banco es escribir un `BenefitSource` (`classes/bankbenefits/types.ts`) y agregarlo a
`BENEFIT_SOURCES` en `refresh.ts`. Para BROU y OCA hace falta antes otra cosa: leer la lista de
comercios de cada programa, porque el tope es del programa.

## Reglas

**La vigencia** es el campo `hasta` del banco. Scotiabank carga «sin fecha de fin» como un año
lejano (`3200-02-28`, `2030-12-18`): un `hasta` a más de dos años se guarda como `null`. Sólo entran los
beneficios vigentes el día de la corrida (día de Uruguay).

**El tope** es la frase de las bases (`classes/bankbenefits/caps.ts`), sin el monto repetido en
letras. Precisión antes que cobertura:

- El monto se guarda sólo si la frase trae uno. Dos montos (uno por tipo de tarjeta) quedan como
  frase y la página dice «Con tope», con la frase entera en el detalle.
- «Tope de compra» (hasta qué monto de compra aplica el descuento) y «tope de descuento» (cuánto
  devuelve) son cosas distintas. Se guarda cuál dice el banco; si no lo dice («Tope de $10.000 por
  compra»), queda sin especificar y el rótulo de la página tampoco lo dice.
- Un párrafo de bases de más de 200 caracteres que nombra un tope no se publica: cortarlo cambia lo
  que dice.
- Nunca se evalúa el JavaScript de la página: los literales se leen campo por campo.

**El cruce** (`match.ts`) es por nombre igual, normalizado (sin tildes ni mayúsculas), dentro del
mismo banco. Dos beneficios vigentes del mismo nombre que no coinciden en tope y fecha no publican
ninguno.

**Lo que no se pisa** (`refresh.ts`): una fuente que no contesta, que trae menos beneficios
vigentes que su mínimo, o que cruza menos del 60 % de lo guardado, conserva lo anterior con la
fecha de su última lectura buena. Si ninguna fuente contesta, el job no escribe y sale con 1.

## En el app

- `GET /api/bankos/terms` → `{ generatedAt, terms: { [bankId]: { [brandId]: … } } }`, armado campo
  por campo en `app/utils/bankosTerms.ts`.
- Lo vigente se decide en cada pedido: no viaja un beneficio cuya fecha de fin pasó, ni uno leído
  hace más de 7 días (`BANK_TERMS_MAX_AGE_DAYS`: la fuente está caída y ya no sabemos si sigue
  igual).
- La página lo pide desde el navegador, como `brand-info`: no cambia el HTML que se sirve.
- En `/descuentos-con-tarjeta-uruguay`: una línea debajo del comercio («Tope de compra $ 10.000
  por mes y por cuenta · hasta el 31 de enero»), con el nombre del banco adelante si el comercio
  tiene más de un emisor; en el globo del mapa, la frase textual del banco, la fecha de fin y el
  enlace a su página con el día en que se leyó. Un comercio del que el banco no publica nada no
  lleva línea: la ausencia no es «sin tope».

## Probarlo

```bash
# Lee la página del banco y cruza contra un JSON de /api/bankos/brands; no escribe nada.
curl -s https://cambio-uruguay.com/api/bankos/brands > /tmp/brands.json
npx ts-node sync_bank_benefits.ts --dry-run --brands-json=/tmp/brands.json
```

Tests: `tests/bankbenefits/` (lector de topes, página de Scotiabank, cruce, guardas) y
`app/tests/unit/bankosTerms.test.ts` (vigencia y rótulos). En pantalla:
`app/tests/e2e/bankos-terms.spec.ts` (API simulada).
