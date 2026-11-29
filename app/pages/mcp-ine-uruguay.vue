<template>
  <VContainer class="ine-page py-6" style="max-width: 1080px">
    <VBreadcrumbs
      class="px-0 pb-2"
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Conectar', to: localePath('/conectar') },
        { title: 'MCP del INE', disabled: true },
      ]"
    />

    <header class="ine-hero">
      <div class="ine-hero__text">
        <h1 class="ine-title">Las estadísticas del INE, para cualquier asistente de IA</h1>
        <p class="ine-lead">
          El INE de Uruguay publica sus cifras oficiales en planillas: no hay una API que las sirva
          ya calculadas. Este servidor MCP de código abierto las lee en el momento y las sirve en
          cinco pasos: inflación, salarios, desempleo, ingresos, pobreza, alquileres, la UI y la UR,
          población y más, con la planilla oficial de cada dato. Está calcado del que publicó el INE
          de España el 26 de noviembre de 2026.
        </p>
        <div class="ine-hero__actions">
          <VBtn
            color="primary"
            prepend-icon="mdi-github"
            :href="INE_MCP_REPO"
            target="_blank"
            rel="noopener"
          >
            Ver el código
          </VBtn>
          <VBtn variant="tonal" prepend-icon="mdi-connection" href="#conectar">Conectar mi IA</VBtn>
          <VBtn variant="text" prepend-icon="mdi-chat-processing-outline" :to="assistantLink">
            Preguntarle al asistente
          </VBtn>
        </div>
      </div>
      <div class="ine-hero__art" aria-hidden="true">
        <span class="ine-hero__rosette" />
        <span class="ine-hero__machine" />
      </div>
    </header>

    <IneMcpDemo class="ine-section" />

    <section class="ine-section" aria-labelledby="ine-how">
      <h2 id="ine-how" class="ine-h2">Cinco pasos que no se pueden saltear</h2>
      <p class="ine-prose">
        Un asistente que contesta estadísticas de memoria inventa cifras que suenan bien. Acá el
        servidor no se lo permite: cada paso sólo acepta lo que devolvió el anterior, y si la IA se
        apura, la respuesta empieza con <code>BLOCKED</code> y le dice qué paso le falta. Probalo
        arriba con «Saltear pasos».
      </p>
      <IneStepsStrip class="ine-block" />
      <h3 class="ine-h3">Lo que el servidor valida antes de contestar</h3>
      <VDataTable
        :headers="stepHeaders"
        :items="stepRows"
        :mobile="smAndDown"
        :items-per-page="-1"
        item-value="tool"
        density="comfortable"
        class="ine-vt"
        hide-default-footer
      >
        <template #item.tool="{ item }">
          <code class="ine-vt__code">{{ item.tool }}</code>
        </template>
        <template #item.blockedWhen="{ item }">
          <span class="ine-vt__prose">{{ item.blockedWhen }}</span>
        </template>
      </VDataTable>
      <p class="ine-prose ine-prose--small">
        Sin un período, el último paso devuelve el dato más reciente. Cada resultado trae la
        operación, la tabla, el enlace a la planilla del INE, la página de gub.uy, los filtros y el
        período exacto, y el servidor le pide al asistente que los cite.
      </p>
    </section>

    <section class="ine-section" aria-labelledby="ine-data">
      <h2 id="ine-data" class="ine-h2">Qué datos tiene</h2>
      <p class="ine-prose">
        Al {{ INE_CATALOG_DATE }} el catálogo reúne {{ INE_CATALOG_TOTALS.spreadsheets }} planillas
        de {{ INE_CATALOG_TOTALS.operations }} operaciones, y {{ INE_CATALOG_TOTALS.readable }} se
        leen de punta a punta. Las otras quedan listadas con el motivo:
        {{ INE_CATALOG_TOTALS.notSeries }} no son series en el tiempo (diccionarios de variables,
        codificadores, cuadros de un solo año) y {{ INE_CATALOG_TOTALS.brokenLinks }} son enlaces
        que el propio INE devuelve rotos. El catálogo se vuelve a armar cada semana.
      </p>
      <IneCoverageTable class="ine-block" />
      <p class="ine-prose ine-prose--small">
        Cada operación agrupa varias planillas (por región, por división del IPC, por barrio…). Las
        {{ INE_CATALOG_TOTALS.spreadsheets - INE_CATALOG_TOTALS.readable }} que todavía no se leen
        están en el <a v-bind="catalogLink">catálogo completo</a>, con su motivo.
      </p>
    </section>

    <section id="conectar" class="ine-section" aria-labelledby="ine-connect">
      <h2 id="ine-connect" class="ine-h2">Conectalo a tu asistente</h2>
      <p class="ine-prose">
        Gratis, sin cuenta ni clave, y sólo lee datos públicos. La dirección para Claude, ChatGPT,
        Cursor, VS Code o cualquier cliente MCP es:
      </p>
      <div class="ine-snippet-row">
        <code class="ine-snippet-inline">{{ INE_MCP_ENDPOINT }}</code>
        <VBtn
          size="small"
          variant="tonal"
          :prepend-icon="copied === 'endpoint' ? 'mdi-check' : 'mdi-content-copy'"
          @click="copy(INE_MCP_ENDPOINT, 'endpoint')"
        >
          {{ copied === 'endpoint' ? 'Copiado' : 'Copiar' }}
        </VBtn>
      </div>
      <div class="ine-connectors">
        <div v-for="c in INE_CONNECTORS" :key="c.id" class="ine-connector">
          <div class="ine-connector__head">
            <span>{{ c.title }}</span>
            <VBtn
              size="x-small"
              variant="text"
              :prepend-icon="copied === c.id ? 'mdi-check' : 'mdi-content-copy'"
              :aria-label="`Copiar la configuración de ${c.title}`"
              @click="copy(c.snippet, c.id)"
            >
              {{ copied === c.id ? 'Copiado' : 'Copiar' }}
            </VBtn>
          </div>
          <pre class="ine-snippet">{{ c.snippet }}</pre>
        </div>
      </div>
      <p class="ine-prose ine-prose--small">
        El paquete está en <a v-bind="npmLink">npm</a> y el código en
        <a v-bind="repoLink">GitHub</a>, con licencia MIT. Las mismas cinco herramientas están en el
        <NuxtLink :to="localePath('/asistente-ia')">asistente de este sitio</NuxtLink> y en el
        servidor completo de
        <NuxtLink :to="localePath('/buscar-con-ia')">cambio-uruguay.com</NuxtLink>, junto a
        alquileres, autos y cotizaciones.
      </p>
    </section>

    <section class="ine-section" aria-labelledby="ine-origin">
      <h2 id="ine-origin" class="ine-h2">De dónde sale la idea</h2>
      <div class="ine-origin">
        <div class="ine-origin__text">
          <p class="ine-prose">
            El
            <a v-bind="spainLink">servidor MCP del INE de España</a>
            resolvió bien lo difícil: que un asistente no pueda contestar una estadística sin pasar
            por la fuente. Lo copiamos tal cual —los mismos cinco nombres de herramientas, el mismo
            orden obligatorio, las consultas en lote, el último dato por defecto y la fuente en cada
            respuesta— y le pusimos debajo lo que en Uruguay falta: un catálogo armado recorriendo
            el sitio del INE y un lector que entiende sus planillas, incluidos los trimestres
            móviles de la Encuesta Continua de Hogares.
          </p>
          <p class="ine-prose">
            No comparte código con el español: está escrito de nuevo en TypeScript, con licencia
            MIT. Tampoco es un producto del INE de Uruguay; los datos son del INE y de las fuentes
            que el INE cita en cada planilla.
          </p>
        </div>
        <img
          class="ine-origin__emblem"
          src="/img/grabados/guilloche.webp"
          alt=""
          width="560"
          height="560"
          loading="lazy"
          decoding="async"
        />
      </div>
    </section>

    <section class="ine-section" aria-labelledby="ine-alt">
      <h2 id="ine-alt" class="ine-h2">Otras opciones</h2>
      <p class="ine-prose">
        Revisamos una por una las alternativas para llegar a estadísticas uruguayas desde un
        programa o un asistente (al {{ INE_CATALOG_DATE }}). Ninguna lee las tablas que el INE
        publica; varias son mejores que esta en lo suyo.
      </p>
      <IneAlternativesTable class="ine-block" />
      <p class="ine-prose ine-prose--small">
        Para comparar Uruguay con otros países sirven los servidores del Banco Mundial, el FMI o
        DBnomics, sin el detalle por departamento, quintil o tabla del INE.
      </p>
    </section>

    <section class="ine-section" aria-labelledby="ine-faq">
      <h2 id="ine-faq" class="ine-h2">Preguntas frecuentes</h2>
      <dl class="ine-faq">
        <template v-for="f in faq" :key="f.q">
          <dt>{{ f.q }}</dt>
          <dd>{{ f.a }}</dd>
        </template>
      </dl>
    </section>

    <div class="ine-section ine-share">
      <ShareButtons
        :url="canonicalUrl"
        :text="title"
        :description="description"
        variant="tonal"
        color="primary"
      />
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import { useDisplay } from 'vuetify'
import { VDataTable } from 'vuetify/components'
import {
  INE_CATALOG_DATE,
  INE_CATALOG_TOTALS,
  INE_CONNECTORS,
  INE_MCP_ENDPOINT,
  INE_MCP_NPM,
  INE_MCP_REPO,
  INE_SPAIN_MCP,
  INE_STEPS,
} from '~/utils/ineMcp'

const localePath = useLocalePath()
const { smAndDown } = useDisplay()

const stepHeaders = [
  { title: 'Paso', key: 'step', sortable: false, width: 160 },
  { title: 'Herramienta', key: 'tool', sortable: false },
  { title: 'Responde BLOCKED si', key: 'blockedWhen', sortable: false },
]
const stepRows = INE_STEPS.map((s, i) => ({
  step: `${i + 1}. ${s.title}`,
  tool: s.tool,
  blockedWhen: s.blockedWhen,
}))

const spainLink = { href: INE_SPAIN_MCP, target: '_blank', rel: 'noopener' }

const npmLink = { href: INE_MCP_NPM, target: '_blank', rel: 'noopener' }
const repoLink = { href: INE_MCP_REPO, target: '_blank', rel: 'noopener' }

const catalogLink = {
  href: `${INE_MCP_REPO}/blob/main/Resources/Catalogo.md`,
  target: '_blank',
  rel: 'noopener',
}

const assistantLink = computed(
  () =>
    `${localePath('/asistente-ia')}?q=${encodeURIComponent('¿Cuál fue el desempleo el último mes según el INE, y cuánto subió el IPC en 12 meses?')}`
)

const copied = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
async function copy(text: string, key: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = key
    clearTimeout(timer)
    timer = setTimeout(() => (copied.value = ''), 2000)
  } catch {
    copied.value = ''
  }
}

const faq = [
  {
    q: '¿Y la API del catálogo ANDA del INE?',
    a: 'Existe y funciona (www4.ine.gub.uy/anda/index.php/api): devuelve los 393 estudios del catálogo, sus diccionarios de variables y los microdatos, por ejemplo cada persona encuestada en la Encuesta Continua de Hogares. Son datos para procesar, no las cifras publicadas: para llegar a la tasa de desempleo hay que aplicar los ponderadores y la metodología de la encuesta. Este servidor sirve las cifras que el INE ya calculó y publica en sus planillas. La página de datos abiertos de ANDA todavía remite a Google Fusion Tables, un servicio que Google cerró en 2019.',
  },
  {
    q: '¿Es un servicio oficial del INE?',
    a: 'No. Es un proyecto de código abierto de cambio-uruguay.com que lee las planillas que el INE publica en gub.uy. Las cifras son las del INE, con sus revisiones, y cada respuesta enlaza la planilla de donde salen.',
  },
  {
    q: '¿Cuánto cuesta usarlo?',
    a: 'Nada. El servidor hosteado no pide cuenta ni clave. Si preferís no depender de este sitio, se instala local con un comando y lee las planillas directamente del INE.',
  },
  {
    q: '¿Qué tan actualizado está?',
    a: 'Tanto como el INE: el servidor baja la planilla al momento de la consulta y la reusa seis horas. Si el INE cambia el formato de un archivo, esa tabla falla con un error claro hasta que el catálogo semanal la vuelve a leer.',
  },
  {
    q: '¿Por qué cinco pasos y no una sola pregunta?',
    a: 'Porque cada paso obliga al asistente a elegir la tabla y los filtros con lo que el INE realmente publica. Es más lento que adivinar, pero la cifra que devuelve existe y se puede verificar.',
  },
]

const canonicalUrl = 'https://cambio-uruguay.com/mcp-ine-uruguay'
const title = 'MCP del INE Uruguay para cualquier IA'
const description =
  'Servidor MCP abierto con las cifras del INE: IPC, salarios, desempleo, pobreza, alquileres, UI y UR, leídas de sus planillas y con la fuente de cada dato.'

defineOgImageComponent('Cambio', {
  title: 'MCP del INE Uruguay',
  subtitle: 'Las estadísticas oficiales, en cinco pasos y con su fuente',
  tag: 'Código abierto',
})

useSeoMeta({
  title: () => `${title} | Cambio Uruguay`,
  description,
  ogTitle: title,
  ogDescription: description,
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
  twitterTitle: title,
  twitterDescription: description,
})

useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Inicio',
                item: 'https://cambio-uruguay.com/',
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Conectar',
                item: 'https://cambio-uruguay.com/conectar',
              },
              { '@type': 'ListItem', position: 3, name: 'MCP del INE', item: canonicalUrl },
            ],
          },
          {
            '@type': 'SoftwareSourceCode',
            name: 'ine-uruguay-mcp',
            description,
            codeRepository: INE_MCP_REPO,
            programmingLanguage: 'TypeScript',
            license: 'https://opensource.org/licenses/MIT',
            isBasedOn: INE_SPAIN_MCP,
            author: {
              '@type': 'Organization',
              name: 'Cambio Uruguay',
              url: 'https://cambio-uruguay.com',
            },
          },
          {
            '@type': 'FAQPage',
            mainEntity: faq.map(f => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: { '@type': 'Answer', text: f.a },
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.ine-page {
  --engraving-ink: rgb(21, 101, 192);
  --hairline: rgba(var(--v-border-color), 0.12);
}

.v-theme--dark .ine-page {
  --engraving-ink: rgb(100, 181, 246);
}

/* The Text Block Owns Its Top Margin Rule: every gap below is declared. In the reset layer so
   an mt-* utility still wins. */
@layer vuetify-overrides.cu-reset {
  :where(.ine-page) :where(p, h1, h2, ul, ol, pre, dl) {
    margin-top: 0;
  }
}

/* ── Hero ── */
.ine-hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(220px, 340px);
  gap: 40px;
  align-items: center;
}

.ine-title {
  font-size: clamp(1.55rem, 4.4vw, 2.5rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.02em;
  text-wrap: balance;
  max-width: 22ch;
  margin-bottom: 16px;
}

.ine-lead {
  font-size: 1.075rem;
  line-height: 1.65;
  max-width: 68ch;
  color: rgba(var(--v-theme-on-surface), 0.76);
  margin-bottom: 24px;
}

.ine-hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* The census tabulating machine, printed over a banknote guilloche rosette: both are masks over
   the theme's engraving ink, so one file serves light and dark and nothing competes for the LCP.
   The rosette sits behind the drawing only, never behind a line of text. Box in px. */
.ine-hero__art {
  position: relative;
  height: 320px;
  min-width: 0;
}

.ine-hero__rosette,
.ine-hero__machine {
  position: absolute;
  background-color: var(--engraving-ink);
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-size: contain;
  mask-size: contain;
}

.ine-hero__rosette {
  inset: 0;
  opacity: 0.14;
  -webkit-mask-image: url('/img/grabados/guilloche.webp');
  mask-image: url('/img/grabados/guilloche.webp');
}

.ine-hero__machine {
  inset: 32px;
  opacity: 0.85;
  -webkit-mask-image: url('/img/grabados/ine-tabuladora.webp');
  mask-image: url('/img/grabados/ine-tabuladora.webp');
}

.v-theme--dark .ine-hero__machine {
  opacity: 0.7;
}

/* Tablet and phone: the art moves under the actions as a band, smaller, still not behind text. */
@media (max-width: 959px) {
  .ine-hero {
    grid-template-columns: minmax(0, 1fr);
    gap: 24px;
  }
  .ine-hero__art {
    height: 200px;
    max-width: 320px;
    width: 100%;
    justify-self: center;
  }
  .ine-hero__machine {
    inset: 16px;
  }
}

/* ── Sections ── */
.ine-section {
  margin-top: 64px;
}

@media (max-width: 599px) {
  .ine-section {
    margin-top: 48px;
  }
}

.ine-block {
  margin-top: 24px;
}

:deep(.ine-h2),
.ine-h2 {
  font-size: clamp(1.35rem, 3vw, 1.75rem);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.01em;
  margin-bottom: 8px;
  text-wrap: balance;
}

.ine-h3 {
  font-size: 1.25rem;
  font-weight: 500;
  line-height: 1.4;
  margin: 40px 0 16px;
}

.ine-prose {
  max-width: 68ch;
  line-height: 1.6;
  margin-bottom: 16px;
}

.ine-prose--small {
  font-size: 0.95rem;
  color: rgba(var(--v-theme-on-surface), 0.76);
  margin-top: 16px;
}

.ine-prose a,
.ine-prose :deep(a) {
  color: rgb(var(--v-theme-link));
  text-underline-offset: 3px;
}

.ine-prose code {
  font-size: 0.8rem;
}

/* ── The validation table (steps) ── */
.ine-vt {
  border: 1px solid rgba(var(--v-border-color), 0.12);
  border-radius: 12px;
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
}

.ine-vt :deep(th) {
  font-size: 0.75rem !important;
  font-weight: 700 !important;
  letter-spacing: 0.0333em;
  color: rgba(var(--v-theme-on-surface), 0.6) !important;
  white-space: nowrap;
}

.ine-vt :deep(td) {
  vertical-align: top;
  padding-top: 12px !important;
  padding-bottom: 12px !important;
}

.ine-vt__code {
  font-size: 0.8rem;
  color: rgb(var(--v-theme-link));
  background: none;
  overflow-wrap: anywhere;
}

.ine-vt__prose {
  display: block;
  font-size: 0.875rem;
  line-height: 1.45;
}

.ine-vt :deep(.v-data-table__tr--mobile) {
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
}

.ine-vt :deep(.v-data-table__tr--mobile > td) {
  display: grid !important;
  /* Vuetify's mobile cell is a two-column grid (label | value); prose needs one column. */
  grid-template-columns: minmax(0, 1fr) !important;
  gap: 4px;
  height: auto !important;
  padding-top: 8px !important;
  padding-bottom: 8px !important;
}

.ine-vt :deep(.v-data-table__tr--mobile .v-data-table__td-value) {
  text-align: left;
}

/* ── Where the idea comes from: prose beside the rosette, an emblem not a background ── */
.ine-origin {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 200px;
  gap: 40px;
  align-items: center;
}

.ine-origin__text {
  min-width: 0;
}

.ine-origin__emblem {
  width: 200px;
  height: 200px;
  opacity: 0.3;
}

.v-theme--dark .ine-origin__emblem {
  filter: brightness(0) invert(1);
  opacity: 0.2;
}

@media (max-width: 759px) {
  .ine-origin {
    grid-template-columns: minmax(0, 1fr);
  }
  .ine-origin__emblem {
    display: none;
  }
}

/* ── Connect ── */
.ine-snippet-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 24px;
}

.ine-snippet-inline {
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(var(--v-theme-on-surface), 0.05);
  font-size: 0.875rem;
  overflow-wrap: anywhere;
}

.ine-connectors {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
}

.ine-connector {
  min-width: 0;
  border: 1px solid var(--hairline);
  border-radius: 12px;
  overflow: hidden;
}

.ine-connector__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 8px 8px 8px 16px;
  font-size: 0.875rem;
  font-weight: 600;
  border-bottom: 1px solid var(--hairline);
}

.ine-snippet {
  margin: 0;
  padding: 12px 16px;
  font-size: 0.8rem;
  line-height: 1.5;
  overflow-x: auto;
  background: rgba(var(--v-theme-on-surface), 0.03);
}

/* ── FAQ ── */
.ine-faq {
  max-width: 68ch;
  margin-bottom: 0;
}

.ine-faq dt {
  font-weight: 700;
  margin-top: 24px;
}

.ine-faq dt:first-child {
  margin-top: 0;
}

.ine-faq dd {
  margin: 8px 0 0;
  line-height: 1.6;
  color: rgba(var(--v-theme-on-surface), 0.82);
}
/* Mobile card labels at the Label step, so the value leads. */
.ine-vt :deep(.v-data-table__tr--mobile .v-data-table__td-title) {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.0333em;
  color: rgba(var(--v-theme-on-surface), 0.6);
}
</style>
