<template>
  <div>
    <!-- Dev-hub header: open-source + integration entry points, site-chromed. -->
    <VContainer class="py-8">
      <div class="d-flex align-center ga-2 mb-1">
        <VIcon color="indigo" size="32">mdi-code-tags</VIcon>
        <h1 class="text-h4 font-weight-bold">{{ t('dev.title') }}</h1>
      </div>
      <p class="text-body-1 text-medium-emphasis mb-6" style="max-width: 760px">
        {{ t('dev.subtitle') }}
      </p>

      <VRow>
        <!-- Open source -->
        <VCol cols="12" sm="6" md="4">
          <VCard variant="outlined" class="pa-4 h-100 d-flex flex-column">
            <div class="d-flex align-center ga-2 mb-2">
              <VIcon color="grey-darken-1">mdi-github</VIcon>
              <span class="text-subtitle-1 font-weight-bold">{{ t('dev.openSource') }}</span>
            </div>
            <p class="text-body-2 mb-4 flex-grow-1">{{ t('dev.openSourceText') }}</p>
            <div class="d-flex flex-wrap ga-2">
              <VBtn
                :href="REPO_URL"
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                variant="flat"
                color="grey-darken-3"
                prepend-icon="mdi-github"
              >
                {{ t('dev.viewOnGithub') }}
              </VBtn>
              <VBtn
                :href="`${REPO_URL}/issues`"
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                variant="tonal"
                prepend-icon="mdi-bug-outline"
              >
                {{ t('dev.reportIssue') }}
              </VBtn>
            </div>
          </VCard>
        </VCol>

        <!-- Public API -->
        <VCol cols="12" sm="6" md="4">
          <VCard variant="outlined" class="pa-4 h-100 d-flex flex-column">
            <div class="d-flex align-center ga-2 mb-2">
              <VIcon color="indigo">mdi-api</VIcon>
              <span class="text-subtitle-1 font-weight-bold">{{ t('dev.api') }}</span>
            </div>
            <p class="text-body-2 mb-3 flex-grow-1">{{ t('dev.apiText') }}</p>
            <VTextField
              :model-value="API_BASE"
              readonly
              density="compact"
              variant="outlined"
              hide-details
              class="mb-2 dev-mono"
              append-inner-icon="mdi-content-copy"
              @click:append-inner="copy(API_BASE)"
            />
            <div class="d-flex flex-wrap ga-2">
              <VBtn
                :href="SPEC_URL"
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                variant="tonal"
                color="indigo"
                prepend-icon="mdi-file-code-outline"
              >
                {{ t('dev.openapiJson') }}
              </VBtn>
              <VBtn
                size="small"
                variant="text"
                :prepend-icon="copied ? 'mdi-check' : 'mdi-content-copy'"
                @click="copy(SPEC_URL)"
              >
                {{ copied ? t('dev.copied') : t('dev.copyUrl') }}
              </VBtn>
            </div>
          </VCard>
        </VCol>

        <!-- Local setup -->
        <VCol cols="12" sm="6" md="4">
          <VCard variant="outlined" class="pa-4 h-100 d-flex flex-column">
            <div class="d-flex align-center ga-2 mb-2">
              <VIcon color="teal">mdi-console</VIcon>
              <span class="text-subtitle-1 font-weight-bold">{{ t('dev.runLocally') }}</span>
            </div>
            <p class="text-body-2 mb-3 flex-grow-1">{{ t('dev.runLocallyText') }}</p>
            <pre class="dev-codeblock"><code>git clone {{ REPO_URL }}.git
cd cambio-uruguay
npm install &amp;&amp; cd app &amp;&amp; npm install
npm run dev</code></pre>
          </VCard>
        </VCol>
      </VRow>

      <VCard variant="tonal" color="indigo" class="pa-4 mt-6">
        <div class="d-flex flex-column flex-md-row align-md-center ga-3">
          <div class="flex-grow-1">
            <div class="d-flex align-center ga-2 mb-1">
              <VIcon>mdi-domain</VIcon>
              <span class="text-subtitle-1 font-weight-bold">{{ t('dev.business') }}</span>
            </div>
            <p class="text-body-2 mb-0">{{ t('dev.businessText') }}</p>
          </div>
          <VBtn
            :to="localePath('/empresas')"
            color="indigo"
            variant="flat"
            prepend-icon="mdi-key-plus"
          >
            {{ t('dev.businessCta') }}
          </VBtn>
        </div>
      </VCard>

      <VCard variant="tonal" color="teal" class="pa-4 mt-6">
        <div class="d-flex flex-column flex-md-row align-md-center ga-3">
          <div class="flex-grow-1">
            <div class="d-flex align-center ga-2 mb-1">
              <VIcon>mdi-database-export-outline</VIcon>
              <h2 class="text-subtitle-1 font-weight-bold">{{ t('openData.nav') }}</h2>
            </div>
            <code class="text-body-2 dev-wrap">GET /api/datos/mercado/actual?mercado=alquiler</code>
          </div>
          <VBtn
            :to="localePath('/datos-abiertos-uruguay')"
            color="teal"
            variant="flat"
            prepend-icon="mdi-arrow-right"
          >
            {{ t('openData.nav') }}
          </VBtn>
        </div>
      </VCard>

      <!-- Integración lista para un ERP: el módulo de Odoo de integrations/odoo/. -->
      <VCard variant="tonal" color="deep-purple" class="pa-4 mt-4">
        <div class="d-flex flex-column flex-md-row align-md-center ga-3">
          <div class="flex-grow-1">
            <div class="d-flex align-center ga-2 mb-1">
              <VIcon>mdi-swap-horizontal-circle-outline</VIcon>
              <h2 class="text-subtitle-1 font-weight-bold">Tipo de cambio en Odoo</h2>
            </div>
            <p class="text-body-2 mb-0">
              Un módulo gratuito que guarda cada día en Odoo la cotización del BROU o de la casa de
              cambio que elijas, y un script para Odoo Online.
            </p>
          </div>
          <VBtn
            :to="localePath('/odoo-tipo-de-cambio-uruguay')"
            color="deep-purple"
            variant="flat"
            prepend-icon="mdi-arrow-right"
          >
            Ver la integración
          </VBtn>
        </div>
      </VCard>

      <!-- Agent Skill: skills/cambio-uruguay (script) y plugins/cambio-uruguay (directorio). -->
      <VCard variant="tonal" color="teal" class="pa-4 mt-4">
        <div class="d-flex align-center ga-2 mb-1">
          <VIcon>mdi-puzzle-outline</VIcon>
          <h2 class="text-subtitle-1 font-weight-bold">Agent Skill para Claude y otros agentes</h2>
        </div>
        <p class="text-body-2 mb-3">
          Un skill con un script en Python, sin clave ni dependencias: le enseña a Claude, Codex,
          Gemini CLI o Cursor a contestar cotizaciones y la mejor casa de cambio, la oficial del
          BCU, alquileres, autos, nafta y las guías del sitio, con los mismos datos de esta página.
        </p>
        <pre
          class="dev-codeblock mb-3"
        ><code>/plugin marketplace add eduair94/cambio-uruguay   # Claude Code
npx skills add eduair94/cambio-uruguay           # Codex, Gemini CLI, Cursor…</code></pre>
        <div class="d-flex flex-wrap ga-2">
          <VBtn :href="SKILL_ZIP_URL" color="teal" variant="flat" prepend-icon="mdi-download">
            Descargar el .zip
          </VBtn>
          <VBtn
            href="https://github.com/eduair94/cambio-uruguay/tree/main/skills/cambio-uruguay"
            target="_blank"
            rel="noopener noreferrer"
            variant="text"
            prepend-icon="mdi-github"
          >
            Ver en GitHub
          </VBtn>
        </div>
        <p class="text-caption text-medium-emphasis mt-2 mb-0">
          En Claude.ai o Claude Desktop: Configuración → Capacidades → Skills → subir el .zip, y
          permitir los dominios api.cambio-uruguay.com y cambio-uruguay.com.
        </p>
      </VCard>

      <!-- Feeds RSS públicos: salen del registro utils/publicFeeds.ts (docs/app/RSS_FEEDS.md). -->
      <VCard id="rss" variant="outlined" class="rss-card pa-4 mt-4">
        <div class="d-flex align-center ga-2 mb-1">
          <VIcon color="deep-orange-darken-2">mdi-rss</VIcon>
          <h2 class="text-subtitle-1 font-weight-bold">Feeds RSS</h2>
        </div>
        <p class="text-body-2 mb-3">
          Para enterarte de lo nuevo sin entrar al sitio: en un lector de RSS (Feedly, Inoreader,
          NetNewsWire, Thunderbird), en un canal de Slack o Discord, en Zapier, IFTTT o n8n, o en tu
          propia app. RSS 2.0, sin clave, con CORS abierto y el texto completo de cada ítem.
        </p>
        <VList density="compact" bg-color="transparent" class="py-0 mb-3">
          <VListItem v-for="feed in PUBLIC_FEEDS" :key="feed.id" class="px-0">
            <VListItemTitle class="font-weight-medium text-wrap">{{ feed.title }}</VListItemTitle>
            <p class="text-body-2 text-medium-emphasis mb-1">
              {{ feed.description }} Frecuencia: {{ feed.cadence }}.
            </p>
            <div class="d-flex flex-wrap align-center ga-2">
              <code class="text-body-2 dev-wrap">{{ feedUrl(feed) }}</code>
              <VBtn
                size="small"
                variant="text"
                prepend-icon="mdi-content-copy"
                @click="copy(feedUrl(feed))"
              >
                {{ t('dev.copyUrl') }}
              </VBtn>
            </div>
          </VListItem>
        </VList>
        <div class="d-flex flex-wrap ga-2">
          <VBtn
            :href="FEEDS_OPML_PATH"
            color="deep-orange-darken-4"
            variant="flat"
            prepend-icon="mdi-download"
          >
            Todos en OPML
          </VBtn>
        </div>
        <p class="text-caption text-medium-emphasis mt-2 mb-0">
          ¿No sabés la URL? Pegá la de cualquier página del sitio en tu lector: cada página anuncia
          sus feeds en el encabezado y el lector los encuentra solo.
        </p>
      </VCard>

      <!-- Casos reales: quién ya muestra estos datos (utils/dataShowcase.ts). -->
      <VCard variant="tonal" color="indigo" class="pa-4 mt-4">
        <div class="d-flex flex-column flex-md-row align-md-center ga-3">
          <div class="flex-grow-1 d-flex align-center ga-2">
            <VIcon>mdi-account-group-outline</VIcon>
            <h2 class="text-subtitle-1 font-weight-bold">{{ t('showcase.nav') }}</h2>
          </div>
          <VBtn
            :to="localePath('/quienes-usan-cambio-uruguay')"
            color="indigo"
            variant="flat"
            prepend-icon="mdi-arrow-right"
          >
            {{ t('showcase.nav') }}
          </VBtn>
        </div>
      </VCard>

      <VCard variant="outlined" class="preferential-api-card pa-4 mt-6">
        <div class="d-flex flex-column flex-md-row align-md-center ga-3">
          <div class="flex-grow-1">
            <div class="d-flex align-center ga-2 mb-1">
              <VIcon color="teal">mdi-layers-triple</VIcon>
              <h2 class="text-subtitle-1 font-weight-bold">
                {{ t('preferentialRates.developerTitle') }}
              </h2>
            </div>
            <p class="text-body-2 text-medium-emphasis mb-2">
              {{ t('preferentialRates.developerText') }}
            </p>
            <div class="text-caption font-weight-medium mb-1">
              {{ t('preferentialRates.developerExample') }}
            </div>
            <code class="preferential-endpoint">{{ PREFERENTIAL_URL }}</code>
          </div>
          <div class="d-flex flex-wrap ga-2">
            <VBtn
              :href="PREFERENTIAL_URL"
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              color="teal"
              variant="tonal"
              prepend-icon="mdi-open-in-new"
            >
              JSON
            </VBtn>
            <VBtn
              size="small"
              variant="text"
              prepend-icon="mdi-content-copy"
              @click="copy(PREFERENTIAL_URL)"
            >
              {{ t('dev.copyUrl') }}
            </VBtn>
          </div>
        </div>
      </VCard>

      <!-- MCP server config (reuses the shared card used on /conectar). -->
      <div class="mt-6" style="max-width: 640px">
        <p class="text-subtitle-2 font-weight-bold mb-2">
          <VIcon size="18" color="deep-purple" class="mr-1">mdi-robot-happy</VIcon>
          {{ t('dev.mcp') }}
        </p>
        <p class="text-body-2 text-medium-emphasis mb-3">{{ t('dev.mcpText') }}</p>
        <McpConfigCard />
      </div>

      <VDivider class="my-8" />

      <h2 class="text-h5 font-weight-bold mb-1">{{ t('dev.reference') }}</h2>
      <p class="text-body-2 text-medium-emphasis mb-0">{{ t('dev.referenceText') }}</p>
    </VContainer>

    <!-- Scalar API reference, full-bleed. Client-only: @scalar/api-reference pulls
         in a web-worker syntax highlighter that can't be imported under Node SSR,
         so we defer it with Lazy + ClientOnly (the header above stays SSR'd for
         SEO). Suspense handles the component's async setup (it fetches the spec).
         Scalar manages its own light/dark toggle, seeded from the site theme. -->
    <div class="dev-scalar">
      <ClientOnly>
        <Suspense>
          <LazyScalarApiReference :configuration="scalarConfig" />
          <template #fallback>
            <div class="py-12 text-center">
              <VProgressCircular indeterminate color="indigo" />
              <p class="text-body-2 text-medium-emphasis mt-3">{{ t('cargando') }}…</p>
            </div>
          </template>
        </Suspense>
        <template #fallback>
          <div class="py-12 text-center">
            <VProgressCircular indeterminate color="indigo" />
            <p class="text-body-2 text-medium-emphasis mt-3">{{ t('cargando') }}…</p>
          </div>
        </template>
      </ClientOnly>
    </div>
  </div>
</template>

<script setup lang="ts">
import { FEEDS_OPML_PATH, PUBLIC_FEEDS, feedUrl } from '~/utils/publicFeeds'

definePageMeta({
  alias: ['/developers'],
})

const { t } = useI18n()
const config = useRuntimeConfig()

const REPO_URL = 'https://github.com/eduair94/cambio-uruguay'
const API_BASE = (config.public as { apiBase?: string }).apiBase || 'https://api.cambio-uruguay.com'
const SITE_URL = (config.public as { siteUrl?: string }).siteUrl || 'https://cambio-uruguay.com'
const SPEC_URL = `${SITE_URL}/openapi.json`
const PREFERENTIAL_URL = `${API_BASE}/preferential-rates?provider=santander&currency=USD&amount=5000`
// Lo reconstruye .github/workflows/skill.yml en cada cambio de skills/: la URL no cambia nunca.
const SKILL_ZIP_URL = `${REPO_URL}/releases/download/skill/cambio-uruguay-skill.zip`

// Seed Scalar's dark mode from the site theme. Scalar keeps its own toggle
// afterwards; SSR default is dark, matching the site's dark-first default.
const { applied } = useThemeMode()
const scalarConfig = computed(() => ({
  url: '/openapi.json',
  darkMode: applied.value === 'dark',
  hideClientButton: false,
  layout: 'modern' as const,
}))

const copied = ref(false)
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    setTimeout(() => (copied.value = false), 1800)
  } catch {
    /* clipboard blocked — no-op */
  }
}

defineOgImageComponent('Cambio', {
  title: () => t('dev.title'),
  subtitle: () => t('dev.subtitle'),
  tag: 'API',
})

// `dev.subtitle` runs to ~250 characters, so Google truncated it mid-sentence
// and the visible half named no endpoint, no format and no product. The snippet
// below is written for the SERP: what you get, in what shape, at what price.
const SEO_TITLE = 'API pública del dólar en Uruguay: sin key'
const SEO_DESCRIPTION =
  'API REST gratis y sin autenticación con las cotizaciones uruguayas: api.cambio-uruguay.com, OpenAPI 3.1, servidor MCP y el código en GitHub.'

// The page answers at two URLs — `/desarrolladores` and the `/developers` alias
// declared above — plus one per locale. Without a canonical they were four
// indexable copies of the same document competing with each other.
const localePath = useLocalePath()
const canonicalUrl = computed(() => `https://cambio-uruguay.com${localePath('/desarrolladores')}`)

useSeoMeta({
  title: `${SEO_TITLE} | Cambio Uruguay`,
  description: SEO_DESCRIPTION,
  ogTitle: SEO_TITLE,
  ogDescription: SEO_DESCRIPTION,
  ogType: 'website',
  ogUrl: () => canonicalUrl.value,
  twitterCard: 'summary_large_image',
  twitterTitle: SEO_TITLE,
  twitterDescription: SEO_DESCRIPTION,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl.value }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Cambio Uruguay',
            item: 'https://cambio-uruguay.com',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: t('dev.title'),
            item: canonicalUrl.value,
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.dev-wrap {
  overflow-wrap: anywhere;
}
.dev-codeblock {
  background: rgba(127, 127, 127, 0.12);
  border-radius: 8px;
  padding: 12px 14px;
  font-size: 0.8rem;
  line-height: 1.5;
  overflow-x: auto;
  white-space: pre;
}
.dev-codeblock code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.rss-card {
  border-color: rgba(230, 81, 0, 0.45);
  background:
    linear-gradient(135deg, rgba(230, 81, 0, 0.08), transparent 60%), rgb(var(--v-theme-surface));
}
.preferential-api-card {
  border-color: rgba(0, 150, 136, 0.4);
  background:
    linear-gradient(135deg, rgba(0, 121, 107, 0.1), transparent 60%), rgb(var(--v-theme-surface));
}
.preferential-endpoint {
  display: block;
  max-width: 100%;
  overflow-x: auto;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(127, 127, 127, 0.12);
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.78rem;
  white-space: nowrap;
}
:deep(.dev-mono input) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 0.8rem;
}
/* Give Scalar room; it renders its own full sidebar + content layout. */
.dev-scalar {
  min-height: 70vh;
}

/* Scalar's own LIGHT theme uses muted greys (#9ca3af ≈ 2.5:1 on white) for
   sidebar/secondary labels that fail AA. Darken its muted-text design tokens
   (they cascade to Scalar's internals) and hard-override the sidebar label
   class as a fallback in case token names drift between Scalar versions. */
.v-theme--light .dev-scalar {
  --scalar-color-2: #4b5563;
  --scalar-color-3: #5b6472;
  --scalar-sidebar-color-2: #4b5563;
  --scalar-color-disabled: #6b7280;
}
.v-theme--light .dev-scalar :deep(.text-sidebar-c-2),
.v-theme--light .dev-scalar :deep(.text-c-2),
.v-theme--light .dev-scalar :deep(.text-c-3) {
  color: #4b5563 !important;
}
</style>
