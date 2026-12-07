// Empaqueta el módulo de Odoo de integrations/odoo/cambio_uruguay_rates en
// public/descargas/odoo-cambio-uruguay.zip, el descargable de /odoo-tipo-de-cambio-uruguay.
// Uso: node scripts/pack-odoo-module.mjs   (tests/unit/odooRates.test.ts verifica que el zip
// tenga exactamente los archivos fuente, así que un cambio al módulo sin volver a empaquetar
// pone la CI en rojo).
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zipSync } from 'fflate'

const APP = join(fileURLToPath(new URL('.', import.meta.url)), '..')
const SRC = join(APP, 'integrations', 'odoo')
const MODULE = 'cambio_uruguay_rates'
const OUT = join(APP, 'public', 'descargas', 'odoo-cambio-uruguay.zip')
// Fecha fija: el mismo módulo produce el mismo zip byte por byte.
const MTIME = new Date('2026-11-29T00:00:00Z')

function walk(dir) {
  return readdirSync(dir)
    .filter(name => name !== '__pycache__')
    .flatMap(name => {
      const path = join(dir, name)
      return statSync(path).isDirectory() ? walk(path) : [path]
    })
}

const entries = {}
for (const file of walk(join(SRC, MODULE)).sort()) {
  const name = relative(SRC, file).split(sep).join('/')
  entries[name] = [new Uint8Array(readFileSync(file)), { mtime: MTIME }]
}
writeFileSync(OUT, zipSync(entries, { level: 9 }))
console.log(`${Object.keys(entries).length} archivos -> ${relative(APP, OUT)}`)
