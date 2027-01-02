// The guides written as JSON, one file each. A new one is its file, its line here and its theme in
// `contenido/temas.json`. docs/app/CONTENIDO_SIN_BUILD.md.
//
// A JSON file has no types: `tests/unit/contentCatalog.test.ts` reads every field of each one.
import type { Guide } from '../../utils/guides'
import autosSinPatente from './autos-que-no-pagan-patente-uruguay.json'
import cargarAutoElectrico from './cuanto-sale-cargar-un-auto-electrico-uruguay.json'
import inscripciones from './inscripciones-utu-liceo-y-facultad-uruguay.json'
import lentesBps from './lentes-bps-uruguay.json'
import tarjetaMides from './tarjeta-uruguay-social-mides.json'

/** A JSON file as the guide it is written to be. */
export const guideFile = (file: unknown): Guide => file as Guide

export const jsonGuides: readonly Guide[] = [
  guideFile(autosSinPatente),
  guideFile(cargarAutoElectrico),
  guideFile(inscripciones),
  guideFile(lentesBps),
  guideFile(tarjetaMides),
]
