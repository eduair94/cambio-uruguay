/**
 * What the Vue compiler keeps of every component once the build no longer needs it.
 *
 * `@vitejs/plugin-vue` stores each parsed component and its compiled script in caches that live as
 * long as the process, for hot reload. In a build nobody reads them again after Vite finishes, and
 * Nitro then bundles the server with all of it still in memory: 2.5 GB of the 14 GB heap, measured on
 * 2026-12-29 over the whole site (see docs/app/BUILD_MEMORY.md).
 */
interface CompiledScript {
  scriptAst?: unknown
  scriptSetupAst?: unknown
}

interface Descriptor {
  template?: { ast?: unknown } | null
}

export interface SfcCompiler {
  parse: (...args: any[]) => { descriptor: Descriptor }
  compileScript: (...args: any[]) => CompiledScript
  /** The compiler's own cache of parsed files, by source. */
  parseCache?: { clear: () => void }
}

/**
 * Wraps the compiler and returns the function that empties what is left. The script's syntax tree is
 * dropped at once (only hot reload compares it); the rest is still used by the second Vite build, so
 * it waits for the call.
 */
export function trimCompilerCaches(compiler: SfcCompiler): () => number {
  const { parse, compileScript } = compiler
  const descriptors = new Set<Descriptor>()
  const scripts = new Set<CompiledScript>()

  compiler.parse = (...args) => {
    const result = parse(...args)
    descriptors.add(result.descriptor)
    return result
  }
  compiler.compileScript = (...args) => {
    const script = compileScript(...args)
    script.scriptAst = undefined
    script.scriptSetupAst = undefined
    scripts.add(script)
    return script
  }

  return () => {
    const released = descriptors.size
    for (const held of [...descriptors, ...scripts]) {
      for (const field of Object.keys(held)) (held as Record<string, unknown>)[field] = undefined
    }
    descriptors.clear()
    scripts.clear()
    // Otherwise a later parse of the same source would answer with one of the emptied descriptors.
    compiler.parseCache?.clear()
    compiler.parse = parse
    compiler.compileScript = compileScript
    return released
  }
}
