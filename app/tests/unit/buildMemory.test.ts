import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { trimCompilerCaches, type SfcCompiler } from '../../modules/build-memory/compilerCaches'

const real = createRequire(import.meta.url)('vue/compiler-sfc')
const SOURCE = `<script setup lang="ts">
const total = 3
</script>
<template><p>{{ total }}</p></template>`

describe('build-memory', () => {
  it('compiles the same code, without the syntax tree of the script', () => {
    const compiler = { ...real }
    const plain = real.compileScript(real.parse(SOURCE, { filename: 'a.vue' }).descriptor, {
      id: 'a',
    })
    expect(plain.scriptSetupAst).toBeTruthy()

    trimCompilerCaches(compiler as SfcCompiler)
    const { descriptor } = compiler.parse(SOURCE, { filename: 'b.vue' })
    const script = compiler.compileScript(descriptor, { id: 'a' })
    expect(script.content.replace(/b'/, "a'")).toBe(plain.content)
    expect(script.bindings).toEqual(plain.bindings)
    expect(script.scriptSetupAst).toBeUndefined()
    // The second Vite build still needs the template.
    expect(descriptor.template.ast).toBeTruthy()
  })

  it('empties everything it saw, once, and leaves the compiler as it was', () => {
    const compiler = { ...real }
    const release = trimCompilerCaches(compiler as SfcCompiler)
    const { descriptor } = compiler.parse(SOURCE, { filename: 'c.vue' })
    const script = compiler.compileScript(descriptor, { id: 'c' })

    expect(release()).toBe(1)
    expect(descriptor.template).toBeUndefined()
    expect(script.content).toBeUndefined()
    expect(compiler.parse).toBe(real.parse)
    expect(compiler.compileScript).toBe(real.compileScript)
    expect(release()).toBe(0)
    // The compiler caches by source: the same file must not come back empty.
    expect(real.parse(SOURCE, { filename: 'c.vue' }).descriptor.template.content).toContain('total')
  })

  it('finds in plugin-vue only the hot-reload reader of those trees', async () => {
    // If a new version reads them during a build, dropping them early stops being safe.
    const { readFileSync } = await import('node:fs')
    const code = readFileSync(createRequire(import.meta.url).resolve('@vitejs/plugin-vue'), 'utf8')
    const readers = code.split('\n').filter(line => /\.script(?:Setup)?Ast\b/.test(line))
    expect(readers).toHaveLength(2)
    expect(readers.every(line => line.includes('isEqualAst(prevScript'))).toBe(true)
    expect(code).toContain('options.compiler.compileScript(')
  })
})
