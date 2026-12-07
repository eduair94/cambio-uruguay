import { useTheme } from 'vuetify'
import {
  normalizeMode,
  nextMode,
  resolveTheme,
  DEFAULT_THEME_MODE,
  THEME_PENDING_ATTR,
  THEME_STORAGE_KEY,
  type AppliedTheme,
  type ThemeMode,
} from '~/utils/theme'

// Shared singleton state so the app-bar toggle and the drawer toggle stay in
// sync and a single matchMedia listener drives system-theme changes.
const mode = ref<ThemeMode>(DEFAULT_THEME_MODE)
const systemDark = ref(false) // SSR matches the light first-visit theme.
let initialized = false
// Until `init()`, the pre-paint script's dark mark (utils/theme.ts, THEME_PENDING_ATTR) is the
// truth on the client: the head below must not stamp the light default back over it on hydration.
const booted = ref(false)

/**
 * Dark/light theme controller backed by Vuetify's theme + localStorage.
 *
 * `init()` runs on the client after hydration (so the SSR markup keeps the light
 * default and there is no hydration mismatch), reads the persisted preference,
 * applies it and starts following `prefers-color-scheme` while on `system`.
 */
export function useThemeMode() {
  const theme = useTheme()
  const track = useTrack()

  const applied = computed<AppliedTheme>(() => resolveTheme(mode.value, systemDark.value))
  const pendingDark =
    import.meta.client && document.documentElement.hasAttribute(THEME_PENDING_ATTR)
  const headTheme = computed<AppliedTheme>(() =>
    pendingDark && !booted.value ? 'dark' : applied.value
  )

  // Also render the light CSS selectors on the server. Keep these attributes
  // reactive so navigating after choosing dark cannot restore the default.
  useHead(() => ({
    htmlAttrs: { 'data-theme': headTheme.value },
    meta: [{ name: 'theme-color', content: headTheme.value === 'dark' ? '#0a0e1a' : '#f6f7f9' }],
  }))

  function apply() {
    if (!import.meta.client) return
    // Vuetify 4: switch themes via theme.change() (v3's writable
    // theme.global.name.value setter is gone).
    theme.change(applied.value)
    // Mirror the applied theme onto <html> so global CSS (body background,
    // app-bar) that lives outside Vuetify's theme class can react to it.
    document.documentElement.setAttribute('data-theme', applied.value)
  }

  function setMode(next: ThemeMode) {
    mode.value = next
    if (import.meta.client) {
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next)
      } catch {
        /* private mode / quota — preference just won't persist */
      }
      // GA4: do light/dark visitors differ? Cheap signal of toggle usage.
      track('theme_change', { mode: next })
    }
    apply()
  }

  function cycle() {
    setMode(nextMode(mode.value))
  }

  function init() {
    if (initialized || !import.meta.client) return
    initialized = true
    try {
      mode.value = normalizeMode(window.localStorage.getItem(THEME_STORAGE_KEY))
    } catch {
      /* storage blocked — keep the light first-visit default */
    }
    if (window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)')
      systemDark.value = mq.matches
      mq.addEventListener('change', e => {
        systemDark.value = e.matches
        if (mode.value === 'system') apply()
      })
    }
    apply()
    // Vuetify carries the real theme now: the pre-paint palette steps aside.
    document.documentElement.removeAttribute(THEME_PENDING_ATTR)
    booted.value = true
  }

  return { mode: readonly(mode), applied, setMode, cycle, init }
}
