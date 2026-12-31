<template>
  <VContainer class="ai-page py-6">
    <PageCrumbs
      class="px-0 pb-2"
      :items="[
        { title: 'Inicio', to: localePath('/') },
        { title: 'Conectar', to: localePath('/conectar') },
        { title: 'Buscar con IA', disabled: true },
      ]"
    />

    <div class="text-overline text-medium-emphasis mb-2">Asistentes de IA · MCP</div>
    <h1 class="cu-page-title mb-3">Buscá alquiler, auto o productos con tu IA</h1>
    <p class="text-body-1 mb-4">
      Conectá Claude, ChatGPT o tu editor a los datos de este sitio y pedile lo que necesitás con
      tus palabras: «somos dos, trabajamos en el Centro, tenemos un perro y hasta $ 35.000». La IA
      cruza tu presupuesto, tus ingresos, dónde trabaja o estudia cada uno y tus requisitos con las
      viviendas, los autos y los precios que relevamos cada día, y te devuelve una lista corta con
      los links a cada aviso.
    </p>
    <VAlert type="success" variant="tonal" density="comfortable" class="mb-4 on-dark">
      <p class="text-body-2 mb-2">
        ¿No usás Claude ni ChatGPT? Probá el <strong>asistente con IA</strong> acá mismo: tocás un
        botón, entrás con tu cuenta de Google y listo. Gratis y sin instalar nada.
      </p>
      <VBtn
        :to="localePath('/asistente-ia')"
        color="primary"
        size="small"
        prepend-icon="mdi-chat-processing-outline"
      >
        Abrir el asistente
      </VBtn>
    </VAlert>
    <div class="d-flex flex-wrap ga-2 mb-8 cu-actions">
      <VBtn color="primary" prepend-icon="mdi-connection" href="#conectar">Conectar mi IA</VBtn>
      <VBtn variant="tonal" prepend-icon="mdi-download" :href="SKILL_ZIP_PATH" download>
        Descargar la skill para Claude
      </VBtn>
    </div>

    <AssistantDirectories class="mb-8" />

    <h2 class="cu-block-title mb-3">Qué le podés pedir</h2>
    <VRow class="mb-6">
      <VCol v-for="group in exampleGroups" :key="group.id" cols="12" md="4">
        <VCard variant="flat" class="ai-card pa-4 h-100">
          <div class="d-flex align-center ga-2 mb-2">
            <VIcon :icon="group.icon" color="primary" />
            <span class="text-subtitle-1 font-weight-bold">{{ group.title }}</span>
          </div>
          <p class="text-body-2 text-medium-emphasis mb-3">{{ group.summary }}</p>
          <div v-for="(example, i) in group.examples" :key="i" class="example mb-2">
            <p class="text-body-2 mb-1">«{{ example }}»</p>
            <VBtn
              size="x-small"
              variant="text"
              :prepend-icon="copied === `ex-${group.id}-${i}` ? 'mdi-check' : 'mdi-content-copy'"
              @click="copy(example, `ex-${group.id}-${i}`)"
            >
              {{ copied === `ex-${group.id}-${i}` ? 'Copiado' : 'Copiar' }}
            </VBtn>
          </div>
        </VCard>
      </VCol>
    </VRow>

    <h2 id="conectar" class="cu-block-title mb-2">Cómo conectarlo</h2>
    <p class="text-body-2 mb-3">
      Es un servidor <strong>MCP</strong> (Model Context Protocol), el estándar con el que los
      asistentes de IA usan herramientas externas. Es gratis. Esta dirección no pide cuenta ni clave
      y sólo lee datos públicos:
    </p>
    <div class="snippet-row mb-4">
      <code class="snippet-inline">{{ MCP_ENDPOINT }}</code>
      <VBtn
        size="small"
        variant="tonal"
        :prepend-icon="copied === 'endpoint' ? 'mdi-check' : 'mdi-content-copy'"
        @click="copy(MCP_ENDPOINT, 'endpoint')"
      >
        {{ copied === 'endpoint' ? 'Copiado' : 'Copiar' }}
      </VBtn>
    </div>
    <VExpansionPanels variant="accordion" class="mb-6">
      <VExpansionPanel v-for="client in AI_CONNECTORS" :key="client.id">
        <VExpansionPanelTitle>
          <VIcon :icon="client.icon" class="mr-2" size="small" />
          {{ client.title }}
        </VExpansionPanelTitle>
        <VExpansionPanelText>
          <StepList :steps="client.steps" class="text-body-2 mb-3" />
          <template v-if="client.snippet">
            <pre class="snippet mb-2">{{ client.snippet }}</pre>
            <VBtn
              size="small"
              variant="text"
              :prepend-icon="copied === client.id ? 'mdi-check' : 'mdi-content-copy'"
              @click="copy(client.snippet, client.id)"
            >
              {{ copied === client.id ? 'Copiado' : 'Copiar' }}
            </VBtn>
          </template>
        </VExpansionPanelText>
      </VExpansionPanel>
    </VExpansionPanels>

    <section id="tu-cuenta" class="mb-8">
      <h2 class="cu-block-title mb-2">Con tu cuenta: lo que seguís y tus avisos</h2>
      <p class="text-body-2 mb-3">
        Hay otra dirección, que trae todo lo anterior y además tu cuenta de este sitio:
      </p>
      <div class="snippet-row mb-4">
        <code class="snippet-inline">{{ AI_ACCOUNT.url }}</code>
        <VBtn
          size="small"
          variant="tonal"
          :prepend-icon="copied === 'account' ? 'mdi-check' : 'mdi-content-copy'"
          @click="copy(AI_ACCOUNT.url, 'account')"
        >
          {{ copied === 'account' ? 'Copiado' : 'Copiar' }}
        </VBtn>
      </div>
      <VRow>
        <VCol cols="12" md="6">
          <VCard variant="flat" class="ai-card pa-4 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">Cómo se conecta</h3>
            <StepList :steps="AI_ACCOUNT.steps" class="text-body-2" />
          </VCard>
        </VCol>
        <VCol cols="12" md="6">
          <VCard variant="flat" class="ai-card pa-4 h-100">
            <h3 class="text-subtitle-1 font-weight-bold mb-2">Qué le podés pedir</h3>
            <BulletList class="text-body-2">
              <li v-for="example in AI_ACCOUNT.examples" :key="example">«{{ example }}»</li>
            </BulletList>
          </VCard>
        </VCol>
      </VRow>
      <p class="text-body-2 mt-4 mb-0">
        El asistente nunca ve tus pagos, tus claves ni tus conversaciones. Lo que lee de tu cuenta
        llega a la empresa que lo hace. Le quitás el acceso cuando quieras, en
        <NuxtLink :to="connectedApps" class="cu-link">tu cuenta</NuxtLink>.
      </p>
    </section>

    <h2 class="cu-block-title mb-2">Sólo lo que usás</h2>
    <p class="text-body-2 mb-3">
      La dirección de arriba trae las {{ AI_TOOL_COUNT }} herramientas. Si tu asistente se confunde
      con tantas, conectá sólo la parte que te sirve:
    </p>
    <VTable density="compact" class="cu-mobile-cards mb-6">
      <thead>
        <tr>
          <th>Parte</th>
          <th>Dirección</th>
          <th class="text-right">Herramientas</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="set in AI_TOOLSETS" :key="set.id">
          <td data-label="">{{ set.title }}</td>
          <td data-label="Dirección" class="cu-cell-prose">
            <code>{{ set.url }}</code>
          </td>
          <td data-label="Herramientas" class="text-right">{{ set.tools.length }}</td>
        </tr>
      </tbody>
    </VTable>
    <p class="text-body-2 mb-6">
      Las estadísticas oficiales del INE —inflación, salarios, desempleo, ingresos, pobreza— salen
      de un servidor de código abierto que se puede usar solo. Cómo funciona, qué datos tiene y una
      prueba en vivo de sus cinco pasos, en
      <NuxtLink :to="localePath('/mcp-ine-uruguay')">el MCP del INE Uruguay</NuxtLink>.
    </p>

    <h2 class="cu-block-title mb-2">La skill para Claude</h2>
    <p class="text-body-2 mb-3">
      La skill le enseña a Claude cómo buscar bien en Uruguay: qué preguntarte antes (sin
      interrogatorios), qué herramienta usar para cada pedido, que el total de un alquiler incluye
      los gastos comunes, qué garantías existen, qué revisar antes de señar un auto. Si Claude no
      tiene el conector, la skill usa la API pública del sitio directamente.
    </p>
    <StepList class="text-body-2 mb-4">
      <StepListItem :n="1">Descargá el archivo.</StepListItem>
      <StepListItem :n="2">
        En Claude: Configuración → Capacidades → Skills → subir el zip. En Claude Code:
        descomprimilo en <code>~/.claude/skills/</code>.
      </StepListItem>
      <StepListItem :n="3">Pedí lo que buscás; Claude la usa sola cuando corresponde.</StepListItem>
    </StepList>
    <div class="d-flex flex-wrap ga-2 mb-8 cu-actions">
      <VBtn
        color="primary"
        variant="tonal"
        prepend-icon="mdi-download"
        :href="SKILL_ZIP_PATH"
        download
      >
        buscador-uruguay-skill.zip
      </VBtn>
      <VBtn
        variant="text"
        prepend-icon="mdi-github"
        :href="SKILL_SOURCE_URL"
        target="_blank"
        rel="noopener noreferrer"
      >
        Ver el código
      </VBtn>
    </div>

    <h2 class="cu-block-title mb-3">Todas las herramientas</h2>
    <VRow class="mb-6">
      <VCol v-for="set in AI_TOOLSETS" :key="set.id" cols="12" sm="6">
        <VCard variant="flat" class="ai-card pa-4 h-100">
          <div class="d-flex align-center ga-2 mb-2">
            <VIcon :icon="set.icon" color="primary" size="small" />
            <span class="text-subtitle-2 font-weight-bold">{{ set.title }}</span>
          </div>
          <ul class="tools">
            <li v-for="tool in set.tools" :key="tool.name" class="text-body-2">
              <code>{{ tool.name }}</code> — {{ tool.what }}
            </li>
          </ul>
        </VCard>
      </VCol>
      <VCol cols="12" sm="6">
        <VCard variant="flat" class="ai-card pa-4 h-100">
          <div class="d-flex align-center ga-2 mb-2">
            <VIcon icon="mdi-account-key-outline" color="primary" size="small" />
            <span class="text-subtitle-2 font-weight-bold">Tu cuenta (con tu permiso)</span>
          </div>
          <ul class="tools">
            <li v-for="tool in AI_ACCOUNT.tools" :key="tool.name" class="text-body-2">
              <code>{{ tool.name }}</code> — {{ tool.what }}
            </li>
          </ul>
        </VCard>
      </VCol>
    </VRow>

    <h2 class="cu-block-title mb-2">Qué hace con tus datos y qué no puede hacer</h2>
    <ul class="limits mb-6">
      <li class="text-body-2">
        Sin tu cuenta, sólo lee datos públicos del sitio. Con tu cuenta, ve lo que le permitiste y
        cambia sólo lo que le pidas. Nunca contacta a nadie en tu nombre.
      </li>
      <li class="text-body-2">
        Ingresos y direcciones se usan únicamente para calcular el ranking de esa consulta; no se
        guardan ni se registran.
      </li>
      <li class="text-body-2">
        Son precios pedidos en avisos, no de cierre. Una «oportunidad» es un aviso por debajo de
        otros parecidos, no una tasación: visitá, revisá y confirmá antes de pagar nada.
      </li>
      <li class="text-body-2">
        Las distancias son en línea recta. Los destinos se ubican con Google Maps: sirve una
        dirección, una esquina o el nombre del lugar («Facultad de Ingeniería»).
      </li>
      <li class="text-body-2">
        El ranking por hogar admite unas diez consultas por minuto y la primera puede tardar hasta
        un minuto.
      </li>
    </ul>
    <p class="text-body-2 text-medium-emphasis">
      Código abierto. Más:
      <NuxtLink :to="localePath('/desarrolladores')" class="cu-link">API pública</NuxtLink>
      ·
      <NuxtLink :to="localePath('/conectar')" class="cu-link">otras formas de conectarte</NuxtLink>
    </p>
  </VContainer>
</template>

<script setup lang="ts">
import {
  AI_ACCOUNT,
  AI_CONNECTORS,
  AI_PROMPT_EXAMPLES,
  AI_TOOL_COUNT,
  AI_TOOLSETS,
  MCP_ENDPOINT,
  SKILL_SOURCE_URL,
  SKILL_ZIP_PATH,
} from '~/utils/aiSearch'

const localePath = useLocalePath()
const connectedApps = computed(() => `${localePath('/cuenta')}?tab=api#aplicaciones`)

const exampleGroups = AI_TOOLSETS.filter(set => set.id !== 'cambio').map(set => ({
  id: set.id,
  title: set.title,
  icon: set.icon,
  summary: set.summary,
  examples: AI_PROMPT_EXAMPLES.filter(example => example.vertical === set.id).map(e => e.text),
}))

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

const canonicalUrl = 'https://cambio-uruguay.com/buscar-con-ia'
const title = 'Buscá alquiler, auto o productos con tu IA'
const description =
  'Conectá Claude o ChatGPT a los alquileres, autos usados y precios de Uruguay: ranking por presupuesto y traslados, barrios y oportunidades. Gratis.'

defineOgImageComponent('Cambio', {
  title: 'Buscar con IA',
  subtitle: 'Alquileres, autos y productos de Uruguay en tu asistente',
  tag: 'MCP',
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
              { '@type': 'ListItem', position: 3, name: 'Buscar con IA', item: canonicalUrl },
            ],
          },
          {
            '@type': 'HowTo',
            name: 'Conectar un asistente de IA al buscador de cambio-uruguay.com',
            description,
            step: AI_CONNECTORS.slice(0, 3).map((client, i) => ({
              '@type': 'HowToStep',
              position: i + 1,
              name: client.title,
              text: client.steps.join(' '),
            })),
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.ai-card {
  border: 1px solid rgba(var(--v-border-color), 0.16);
  border-radius: 12px;
}
.example {
  border-left: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding-left: 10px;
}
.snippet-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.snippet-inline,
.snippet {
  font-size: var(--cu-font-list);
  background: rgba(var(--v-theme-on-surface), 0.06);
  border-radius: 8px;
  padding: 6px 10px;
  overflow-wrap: anywhere;
}
.snippet {
  white-space: pre-wrap;
  overflow-x: auto;
}
.tools,
.limits {
  padding-left: 1.2rem;
}
.tools li,
.limits li {
  margin-bottom: 4px;
}
</style>
