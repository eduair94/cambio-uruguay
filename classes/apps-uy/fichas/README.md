# Fichas de /apps-hechas-en-uruguay versionadas

Un archivo `<slug>.json` por app, con la forma de `AppUyInput` (`../types.ts`) y las reglas de
`../validate.ts`. El deploy del backend las carga en la base (`sync_apps_uy.js --seed-only`) y
`tests/appsuy/fichas.test.ts` las valida en la CI. El archivo manda: editar la ficha con
`apps_uy_upsert` no sirve, el próximo deploy la vuelve a lo que dice acá, salvo si está oculta.

## Juegos

- `category: "juegos"` lleva la ficha a `/juegos-hechos-en-uruguay` y exige `genre` (la lista está
  en `../types.ts`). Todo lo demás va a `/apps-hechas-en-uruguay`.
- Con `steam: { "id": "<número>" }`, el precio de lista en pesos, la fecha de salida, las reseñas, la
  portada y las capturas se leen de Steam en el deploy y cada semana: no se escriben en el archivo.

## Retirar y republicar

- Una ficha que se ocultó con `npm run apps_uy_upsert -- --hide <slug> --write` sigue oculta
  tanto en el próximo deploy como en la tarea semanal, incluso si el archivo del repositorio
  dice `published`. Si está versionada, dejá el archivo en `hidden` para que quede registrada
  la baja también en el repositorio.
- Para republicarla, revisá su JSON, dejalo en `published` en el repositorio si está versionada,
  y cargalo expresamente con `npm run apps_uy_upsert -- <archivo.json> --write`. Cambiar el
  archivo no alcanza para reactivar una ficha oculta en la base.
