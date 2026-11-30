<template>
  <div v-if="show" class="lang-hint" role="region" aria-label="Idioma de la página">
    <p class="lang-hint-body">
      <span class="lang-hint-text">Esta página también está en español.</span>
      <a :href="spanishUrl" class="lang-hint-link" data-cta="lang_hint_es" @click="remember">
        Ver en español
      </a>
    </p>
    <button type="button" class="lang-hint-close" aria-label="Cerrar" @click="dismiss">
      <VIcon size="18" aria-hidden="true">mdi-close</VIcon>
    </button>
  </div>
</template>

<script setup lang="ts">
// El aviso de "esta página también está en español" (regla y porqué en utils/languageHint.ts).
//
// Sólo en el navegador y sólo después de montar: el HTML es el mismo para todos y lo guarda el
// borde, así que lo que depende de quién mira no puede estar en el render del servidor. El texto
// va en español a propósito — es para quien lee español y está mirando otra cosa.
import { LANGUAGE_HINT_DISMISS_KEY, shouldSuggestSpanish } from '~/utils/languageHint'
import { isLocalizedRoute } from '~/utils/localizedRoutes'

const { locale } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const show = ref(false)
const spanishUrl = computed(() => switchLocalePath('es') || '/')
// Lo que dejó el plugin de traducción (plugins/auto-translate.ts): en qué idiomas está el cuerpo.
const translation = useState<{ path: string; translated: readonly string[] } | null>(
  'auto-translate',
  () => null
)

/** El cuerpo está en el idioma de la URL: vue-i18n entera, o traducida por máquina. */
function bodyInLocale(): boolean {
  const state = translation.value
  if (!state) return true
  if (isLocalizedRoute(state.path)) return true
  return state.translated.includes(locale.value)
}

function evaluate(): void {
  let dismissed = false
  try {
    dismissed = localStorage.getItem(LANGUAGE_HINT_DISMISS_KEY) === '1'
  } catch {
    // Sin almacenamiento se pregunta, y la respuesta dura lo que dure la página.
  }
  show.value = shouldSuggestSpanish({
    locale: locale.value,
    languages: navigator.languages?.length ? navigator.languages : [navigator.language],
    dismissed,
    bodyInLocale: bodyInLocale(),
  })
}

function remember(): void {
  try {
    localStorage.setItem(LANGUAGE_HINT_DISMISS_KEY, '1')
  } catch {
    // Nada que hacer: la navegación sigue igual.
  }
}

function dismiss(): void {
  remember()
  show.value = false
}

onMounted(evaluate)
watch(locale, evaluate)
watch(() => translation.value?.translated, evaluate)
</script>

<style scoped>
/* Una franja fina, no un bloque: el texto y el enlace en una línea (o dos en un teléfono
   angosto) y la X siempre a la derecha de esa misma franja, nunca sola en un renglón. */
.lang-hint {
  display: flex;
  align-items: center;
  gap: 4px;
  max-width: 1200px;
  margin: 0 auto;
  padding: 2px 4px 2px 16px;
  font-size: 0.8125rem;
  line-height: 1.35;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.lang-hint-body {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 10px;
  row-gap: 0;
  margin: 0;
  padding: 6px 0;
}

.lang-hint-text {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.lang-hint-link {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  white-space: nowrap;
  text-underline-offset: 3px;
}

.lang-hint-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  cursor: pointer;
}

.lang-hint-close:hover {
  color: rgb(var(--v-theme-on-surface));
}

.lang-hint-link:focus-visible,
.lang-hint-close:focus-visible {
  outline: 2px solid rgb(var(--v-theme-link));
  outline-offset: 2px;
  border-radius: 4px;
}
</style>
