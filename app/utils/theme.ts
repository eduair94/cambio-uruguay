// Pure theme-mode helpers shared by the theme composable + its tests.
//
// The site ships a `dark` and a `light` Vuetify theme. A user can pin one or
// stay on `system` (follow `prefers-color-scheme`). These helpers are pure (no
// Vue/Nuxt/DOM) so the resolution logic is unit-testable; the composable
// (`composables/useThemeMode.ts`) wires them to Vuetify + localStorage.

/** Theme preference: a pinned theme, or `system` to follow the OS. */
export type ThemeMode = 'light' | 'dark' | 'system'

/** A concrete Vuetify theme name. */
export type AppliedTheme = 'light' | 'dark'

/** First visits stay light; following the OS requires an explicit preference. */
export const DEFAULT_THEME_MODE: AppliedTheme = 'light'

/** localStorage key holding the persisted preference. */
export const THEME_STORAGE_KEY = 'cu_theme'

/** Coerce arbitrary stored input into a valid mode, defaulting to light. */
export function normalizeMode(raw: unknown): ThemeMode {
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : DEFAULT_THEME_MODE
}

/** Resolve the concrete theme to apply from a mode + the current OS preference. */
export function resolveTheme(mode: ThemeMode, systemPrefersDark: boolean): AppliedTheme {
  if (mode === 'system') return systemPrefersDark ? 'dark' : 'light'
  return mode
}

/** Cycle order for the toggle button: system → light → dark → system. */
export function nextMode(mode: ThemeMode): ThemeMode {
  if (mode === 'system') return 'light'
  if (mode === 'light') return 'dark'
  return 'system'
}

/**
 * Set on <html> by the pre-paint script (nuxt.config.ts, PREPAINT_THEME_SCRIPT) when the saved
 * preference resolves to dark, and removed by `useThemeMode().init()` once Vuetify has switched.
 * The edge caches ONE light HTML per URL, so until hydration the page is light by construction;
 * this attribute is what lets the first paint be dark anyway.
 */
export const THEME_PENDING_ATTR = 'data-theme-pending'

/**
 * The dark palette, applied to the light theme while `THEME_PENDING_ATTR` is on <html>.
 *
 * Vuetify renders the SSR markup with `.v-theme--light` (and the light variables on `:root`), and
 * only `theme.change('dark')` after hydration swaps them. Re-targeting Vuetify's OWN generated
 * `.v-theme--dark` block — nothing copied by hand — makes the light classes paint dark until then.
 * Unlayered, so it wins over Vuetify's `@layer` rules regardless of order. Empty when the block is
 * not found, which leaves the old behavior (a light flash), never a broken page.
 */
export function darkPrepaintCss(vuetifyStyles: string): string {
  const start = vuetifyStyles.search(/\.v-theme--dark\s*\{/)
  if (start < 0) return ''
  const open = vuetifyStyles.indexOf('{', start)
  const close = vuetifyStyles.indexOf('}', open)
  if (close < 0) return ''
  const body = vuetifyStyles.slice(open + 1, close).trim()
  const root = `html[${THEME_PENDING_ATTR}]`
  return `${root},${root} .v-theme--light{${body}}`
}
