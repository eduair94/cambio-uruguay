#!/usr/bin/env node
/**
 * One-off repair of the machine-translation memory, after the checks of 2026-11-30
 * (lib/machine-translate.mjs: `CURRENCY_SIGNS`, `spelledFigures`).
 *
 * 1. Peso signs turned into dollars. A bare "$" is the Uruguayan peso; Google read it as the US
 *    dollar and the memory held 24.563 such translations ("$ {1} por mes" → "US$ {1}" in
 *    Portuguese, "{1} đô la Mỹ" in Vietnamese). Every stored translation of a source with a bare
 *    "$" that does not keep a bare "$", or that names the US dollar, is deleted: the job asks for
 *    it again, now with the sign shielded.
 * 2. Refusals. Segments refused by the old figure check (Spanish numbers past ten, ordinals and
 *    months, written as digits in ja/ko/zh/vi) wait 30 days before being asked again. Their
 *    failure records are deleted so the next runs retry them under the new check.
 *
 * Dry run by default; `--apply` writes. Runs from app/ with its .env (MONGO_URI).
 *   node scripts/i18n/repair-memory.mjs [--apply] [--locales=en,pt]
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import mongoose from 'mongoose'

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const envFile = resolve(APP, '.env')
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const at = line.indexOf('=')
    if (at < 1) continue
    const key = line.slice(0, at).trim()
    if (!/^[A-Z0-9_]+$/.test(key) || key in process.env) continue
    process.env[key] = line
      .slice(at + 1)
      .trim()
      .replace(/^["']|["']$/g, '')
  }
}
const APPLY = process.argv.includes('--apply')
// `--locales=en,pt`: repair in waves, so the coverage of every page does not drop at once
// (83.620 translations on 2026-11-30, ~8 M characters for the job to ask again).
const LOCALES = (process.argv.find(arg => arg.startsWith('--locales=')) ?? '')
  .slice('--locales='.length)
  .split(',')
  .filter(Boolean)
const inScope = locale => !LOCALES.length || LOCALES.includes(locale)

// A "$" that is not part of US$, U$S or $U.
const BARE_PESO = /(?:^|[^SsU])\$(?!U)/
const NAMES_DOLLAR = /US\$|U\$S|USD|d[oó]lar/i
const US_DOLLAR_OUT =
  /US\$|U\$S|\bUSD\b|đô la Mỹ|美元|米ドル|미국 달러|dólar(?:es)? americano|dollars? américains?|US-Dollar|dollari? (?:statunitensi|USA)/i

async function main() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not configured')
  await mongoose.connect(process.env.MONGO_URI, { maxPoolSize: 3 })
  const db = mongoose.connection.db
  const sources = db.collection('autotranslationsources')
  const memory = db.collection('autotranslations')
  const failures = db.collection('autotranslationfailures')

  const pesoSources = (
    await sources.find({ s: { $regex: '\\$' } }, { projection: { s: 1 } }).toArray()
  ).filter(row => BARE_PESO.test(row.s) && !NAMES_DOLLAR.test(row.s))
  const hashes = pesoSources.map(row => row._id)

  const bad = []
  const byLocale = {}
  const cursor = memory.find({ h: { $in: hashes } }, { projection: { l: 1, t: 1 } })
  for await (const row of cursor) {
    if (!inScope(row.l)) continue
    if (BARE_PESO.test(row.t) && !US_DOLLAR_OUT.test(row.t)) continue
    bad.push(row._id)
    byLocale[row.l] = (byLocale[row.l] ?? 0) + 1
  }
  const failureScope = LOCALES.length ? { _id: { $regex: `^(?:${LOCALES.join('|')})\\|` } } : {}
  const failureCount = await failures.countDocuments(failureScope)
  console.log(
    `peso sources ${hashes.length}; translations that lost the peso sign ${bad.length}`,
    JSON.stringify(byLocale)
  )
  console.log(`failure records to release ${failureCount}`)

  if (APPLY) {
    for (let start = 0; start < bad.length; start += 5000) {
      await memory.deleteMany({ _id: { $in: bad.slice(start, start + 5000) } })
    }
    await failures.deleteMany(failureScope)
    console.log('applied')
  } else {
    console.log('dry run: pass --apply to write')
  }
}

main()
  .catch(error => {
    console.error(error.message)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect().catch(() => {}))
