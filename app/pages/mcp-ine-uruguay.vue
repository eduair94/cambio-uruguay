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
          El INE de Uruguay publica sus cifras en planillas, sin una API que un asistente pueda
          consultar. Este servidor MCP de código abierto las lee en el momento y las sirve en cinco
          pasos: inflación, salarios, desempleo, ingresos, pobreza, alquileres, la UI y la UR,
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
      <div class="ine-hero__art" aria-hidden="true" />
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
      <div class="ine-table-wrap">
        <table class="ine-table cu-mobile-cards">
          <thead>
            <tr>
              <th scope="col">Paso</th>
              <th scope="col">Herramienta</th>
              <th scope="col">Qué hace</th>
              <th scope="col">Se bloquea si</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(step, i) in INE_STEPS" :key="step.tool">
              <td data-label="Paso">{{ i + 1 }}. {{ step.title }}</td>
              <td data-label="Herramienta">
                <code>{{ step.tool }}</code>
              </td>
              <td data-label="Qué hace">{{ step.what }}</td>
              <td data-label="Se bloquea si">{{ step.blockedWhen }}</td>
            </tr>
          </tbody>
        </table>
      </div>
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
      <div class="ine-table-wrap">
        <table class="ine-table cu-mobile-cards">
          <thead>
            <tr>
              <th scope="col">Operación</th>
              <th scope="col">Desde</th>
              <th scope="col">Hasta</th>
              <th scope="col" class="num">Tablas</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="op in INE_COVERAGE" :key="op.code">
              <td data-label="Operación">
                {{ op.name }} <span class="ine-code">{{ op.code }}</span>
              </td>
              <td data-label="Desde">{{ op.from }}</td>
              <td data-label="Hasta">{{ op.to }}</td>
              <td data-label="Tablas" class="num">{{ op.tables }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="ine-prose ine-prose--small">
        También construcción de viviendas, series históricas en bases anteriores, censos, energía,
        turismo y permisos de construcción.
        <a v-bind="catalogLink">Ver el catálogo completo</a>.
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
        Las mismas cinco herramientas están en el
        <NuxtLink :to="localePath('/asistente-ia')">asistente de este sitio</NuxtLink> y en el
        servidor completo de
        <NuxtLink :to="localePath('/buscar-con-ia')">cambio-uruguay.com</NuxtLink>, junto a
        alquileres, autos y cotizaciones.
      </p>
    </section>

    <section class="ine-section" aria-labelledby="ine-origin">
      <h2 id="ine-origin" class="ine-h2">De dónde sale la idea</h2>
      <div class="ine-origin">
        <p class="ine-prose">
          El
          <a :href="INE_SPAIN_MCP" target="_blank" rel="noopener">servidor MCP del INE de España</a>
          resolvió bien lo difícil: que un asistente no pueda contestar una estadística sin pasar
          por la fuente. Lo copiamos tal cual —los mismos cinco nombres de herramientas, el mismo
          orden obligatorio, las consultas en lote, el último dato por defecto y la fuente en cada
          respuesta— y le pusimos debajo lo que en Uruguay falta: un catálogo armado recorriendo el
          sitio del INE y un lector que entiende sus planillas, incluidos los trimestres móviles de
          la Encuesta Continua de Hogares.
        </p>
        <p class="ine-prose">
          No comparte código con el español: está escrito de nuevo en TypeScript, con licencia MIT.
          Tampoco es un producto del INE de Uruguay; los datos son del INE y de las fuentes que el
          INE cita en cada planilla.
        </p>
      </div>
    </section>

    <section class="ine-section" aria-labelledby="ine-alt">
      <h2 id="ine-alt" class="ine-h2">Otras opciones</h2>
      <p class="ine-prose">
        Revisamos una por una las alternativas para llegar a estadísticas uruguayas desde un
        programa o un asistente (al {{ INE_CATALOG_DATE }}). Ninguna lee las tablas que el INE
        publica; varias son mejores que esta en lo suyo.
      </p>
      <div class="ine-table-wrap">
        <table class="ine-table ine-table--alt cu-mobile-cards cu-roomy">
          <thead>
            <tr>
              <th scope="col">Proyecto</th>
              <th scope="col">Qué cubre</th>
              <th scope="col">Dónde es mejor</th>
              <th scope="col">Qué le falta</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="alt in INE_ALTERNATIVES" :key="alt.url">
              <td data-label="Proyecto">
                <a :href="alt.url" target="_blank" rel="noopener">{{ alt.name }}</a>
                <span class="ine-alt-kind">{{ alt.kind }}</span>
              </td>
              <td data-label="Qué cubre" class="cu-cell-prose">{{ alt.covers }}</td>
              <td data-label="Dónde es mejor" class="cu-cell-prose">{{ alt.strength }}</td>
              <td data-label="Qué le falta" class="cu-cell-prose">{{ alt.limit }}</td>
            </tr>
          </tbody>
        </table>
      </div>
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
import {
  INE_ALTERNATIVES,
  INE_CATALOG_DATE,
  INE_CATALOG_TOTALS,
  INE_CONNECTORS,
  INE_COVERAGE,
  INE_MCP_ENDPOINT,
  INE_MCP_REPO,
  INE_SPAIN_MCP,
  INE_STEPS,
} from '~/utils/ineMcp'

const localePath = useLocalePath()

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
  grid-template-columns: minmax(0, 1fr) 240px;
  gap: 40px;
  align-items: center;
}

@media (max-width: 759px) {
  .ine-hero {
    grid-template-columns: minmax(0, 1fr);
  }
  .ine-hero__art {
    display: none;
  }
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

/* The card catalogue with one drawer open: the engraving of a catalogue of statistics. */
.ine-hero__art {
  height: 232px;
  background-color: var(--engraving-ink);
  opacity: 0.3;
  -webkit-mask: url('/img/grabados/archivo.webp') no-repeat center / contain;
  mask: url('/img/grabados/archivo.webp') no-repeat center / contain;
}

/* ── Sections ── */
.ine-section {
  margin-top: 56px;
}

:deep(.ine-h2),
.ine-h2 {
  font-size: clamp(1.35rem, 3vw, 1.75rem);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.01em;
  margin-bottom: 8px;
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

.ine-origin {
  display: grid;
  gap: 0;
}

/* ── Tables ── */
.ine-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--hairline);
  border-radius: 12px;
}

.ine-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
}

.ine-table th {
  text-align: left;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.0333em;
  color: rgba(var(--v-theme-on-surface), 0.6);
  padding: 12px 16px;
  border-bottom: 1px solid var(--hairline);
  white-space: nowrap;
}

.ine-table td {
  padding: 12px 16px;
  border-bottom: 1px solid var(--hairline);
  vertical-align: top;
}

.ine-table tbody tr:last-child td {
  border-bottom: 0;
}

.ine-table .num {
  text-align: right;
}

.ine-table code,
.ine-prose code {
  font-size: 0.8rem;
  overflow-wrap: anywhere;
}

.ine-table a {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  text-underline-offset: 3px;
}

.ine-code {
  margin-left: 8px;
  font-size: 0.75rem;
  font-weight: 700;
  color: rgb(var(--v-theme-link));
  white-space: nowrap;
}

.ine-alt-kind {
  display: block;
  margin-top: 4px;
  font-size: 0.8rem;
  color: rgba(var(--v-theme-on-surface), 0.6);
}

.ine-table--alt td:first-child {
  min-width: 180px;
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
</style>
