# Fichas de /apps-hechas-en-uruguay versionadas

Un archivo `<slug>.json` por app, con la forma de `AppUyInput` (`../types.ts`) y las reglas de
`../validate.ts`. El deploy del backend las carga en la base (`sync_apps_uy.js --seed-only`) y
`tests/appsuy/fichas.test.ts` las valida en la CI. El archivo manda: editar la ficha con
`apps_uy_upsert` no sirve, el próximo deploy la vuelve a lo que dice acá.
