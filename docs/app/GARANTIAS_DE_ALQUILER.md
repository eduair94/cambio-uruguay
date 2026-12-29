# Mejores garantías de alquiler

`/mejores-garantias-de-alquiler-uruguay` (tier list) y `/mejores-garantias-de-alquiler-uruguay/<garantia>`
(trece fichas). Diseño: `docs/superpowers/specs/2026-12-29-garantias-de-alquiler-tierlist-design.md`.

| Qué                                             | Dónde                                              |
| ----------------------------------------------- | -------------------------------------------------- |
| Datos de cada garantía y puntaje                | `app/utils/rentGuarantees.ts`                      |
| Textos de las fichas, hilos y fuentes           | `app/utils/rentGuaranteeCopy.ts`                   |
| Título, preguntas y armado de cada ficha        | `app/utils/rentGuaranteeRanking.ts`                |
| Slugs (rutas, sitemap y 404)                    | `app/utils/entityPageSlugs.ts`                     |
| Tablero con el alquiler y el sueldo del lector  | `app/components/rentGuarantees/Ranking.vue`        |
| Grabados de «La respuesta corta»                | `app/public/img/grabados/garantias/`               |

**El puntaje no se escribe.** Sale de `SCORERS`, que lee los datos. Para mover un puesto se corrige un dato
con su fuente, nunca la nota. Los pesos de cada prioridad están en `GUARANTEE_PRIORITIES`.

## Volver a leer los datos

Al cambiar cualquiera, actualizar `RENT_GUARANTEES_VERIFIED_AT` y los casos de
`tests/unit/rentGuaranteeRanking.test.ts`, que fijan lo que daba cada simulador.

- **Precios.** Porto: `portoseguro.com.uy/cotizador-alquiler` (hay que abrirlo en un navegador). SBI: el
  simulador de su página. BSE: el cotizador de su página, que da el precio regular y el bonificado.
  Sancor: escrito en su página. ANDA: 3 % más la cuota social de su simulador. SURA, Mapfre, Surco, Zurich
  Santander y San Cristóbal no lo publican: `basis: 'corredores'` y la página pone «≈».
  En una frase va siempre `yearlyText()`, que agrega «según corredores»: nunca como precio de la empresa.
- **Avisos que nombran cada una** (`adShare`, `GUARANTEE_ADS`): `npm run guarantee_ads` en el servidor. Sólo
  lee. Mira 90 caracteres antes y 160 después de «garantía», igual que `classes/rentals/guarantees.ts`, y
  descarta la publicidad de la inmobiliaria («somos corredores de Porto»).
- **Reddit** (`reddit`): una opinión por persona, sin los dueños, clasificada con IA y revisada por muestra.
- **Clearing**: `app/utils/rentClearing.ts` es la fuente; las dos páginas tienen que decir lo mismo.

## Lo que se decidió

- Lo que cuenta la gente se parafrasea, con enlace al hilo y sin nombrar a nadie: son opiniones.
- No hay `Review` ni `AggregateRating` en los datos estructurados: las estrellas son de Google y de toda la
  empresa, no del seguro de alquiler.
- Con menos de 20 opiniones, la garantía no entra en el gráfico de Reddit y su nota queda cerca del medio.
