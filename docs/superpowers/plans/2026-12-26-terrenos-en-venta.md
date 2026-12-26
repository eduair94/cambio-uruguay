# Plan: terrenos en venta

Diseño: `docs/superpowers/specs/2026-12-26-terrenos-en-venta-design.md`.

## PR 1: datos (`classes/terrenos/`, `sync_terrenos.ts`)

- [x] Lector de superficie y precio (unidad, por hectárea, entrega, «desde») con avisos reales como prueba.
- [x] Lectores de InfoCasas y Casasweb; lectura entera y lectura de lo nuevo.
- [x] Fila pública, zonas, punto compartido, título en otro lugar, avisos repetidos.
- [x] Comparación con lotes parecidos, caso «construir y alquilar», crecimiento, suelo oficial, veredicto.
- [x] Guardado incremental, bajas a la segunda ausencia, freno a corridas flacas.
- [x] Job `currency-terrenos`, vigía de datos viejos, documentación.
- [ ] Primera corrida en producción, mirada: cobertura, oportunidades, tiempos.

## PR 2: páginas (`app/`)

- [ ] Modelos, consultas y API: lista, mapa, tarjetas, oportunidades, ficha.
- [ ] Directorio con filtros múltiples, lista y mapa (foto aérea y suelo oficial como capas).
- [ ] Ficha con la comparación explicada y la lista de control antes de comprar.
- [ ] Página de oportunidades con el método.
- [ ] Páginas por zona; navegación, buscador, sitemap, relacionados, guía rehecha, traducciones.
- [ ] Prueba en pantalla: 360, 740, 885 y escritorio; claro y oscuro; letra al 130 %; `/fr/` y `/ar/`.
- [ ] Fila en `docs/seo/experiments.json`; mirada en producción después del deploy.
