<!--
  One money app: what it is for, how to start, what it costs and who answers when it does not open.
  Data of /api/money-apps/<slug>; the texts, in utils/moneyAppPage.ts. Whether its card is worth it is
  the debit ranking's question, and this page links it. docs/app/PAGINAS_DE_APPS.md.
-->
<template>
  <ContentPage v-if="data" :page="meta">
    <template #after>
      <div class="money-app">
        <UsefulAppsIcon :name="data.page.name" :src="icon" :size="64" />
        <div>
          <p class="text-subtitle-1 font-weight-bold mb-1">{{ data.app.name }}</p>
          <p
            v-if="data.app.organization !== data.app.name"
            class="text-body-2 text-medium-emphasis mb-3"
          >
            {{ data.app.organization }}
          </p>
          <div class="cu-actions">
            <VBtn
              v-for="button in store.buttons"
              :key="button.store"
              :href="button.href"
              target="_blank"
              rel="noopener noreferrer nofollow"
              color="primary"
              variant="tonal"
              :prepend-icon="button.icon"
              :aria-label="button.ariaLabel"
            >
              {{ button.label }}
            </VBtn>
          </div>
          <p v-for="line in store.unavailable" :key="line" class="text-body-2 mt-2 mb-0">
            {{ line }}
          </p>
        </div>
      </div>
      <IssuerIncidentAlert :issuer-id="data.page.id" class="mt-5" />
      <!-- Its users sign in with the account of another issuer: that one's trouble is theirs too. -->
      <IssuerIncidentAlert
        v-if="data.page.loginOf"
        :issuer-id="data.page.loginOf"
        compact
        class="mt-5"
      />
    </template>

    <PageSection
      v-if="stats.length"
      id="nota"
      title="Qué nota tiene"
      note="Las votan quienes la instalaron en Uruguay, en cada tienda."
      free
    >
      <StatRow :stats="stats" />
    </PageSection>

    <PageSection
      id="para-que-sirve"
      :title="incident ? 'Para qué sirve cuando funciona' : 'Para qué sirve'"
    >
      <BulletList :items="data.app.uses" />
      <p v-if="data.app.note">{{ data.app.note }}</p>
    </PageSection>

    <PageSection v-if="!incident && data.facts.signup.length" id="empezar" title="Cómo se empieza">
      <p v-if="data.app.needs?.length">
        <strong>Te va a hacer falta:</strong> <span>{{ data.app.needs.join('. ') }}.</span>
      </p>
      <StepList :steps="steps" />
    </PageSection>

    <PageSection
      v-if="data.facts.cost || data.facts.limits || data.card"
      id="costo"
      :title="data.facts.cost ? 'Cuánto cuesta' : 'Límites y costos'"
    >
      <p v-if="data.facts.cost">{{ data.facts.cost.text }}</p>
      <template v-if="data.facts.limits">
        <h3 class="cu-block-title">Los límites</h3>
        <p>{{ data.facts.limits.text }}</p>
      </template>
      <SurfaceCard v-if="data.card">
        <p class="text-body-2 text-medium-emphasis mb-1">
          De más en una compra de US$ 50 en el exterior con <strong>{{ data.card.name }}</strong>
        </p>
        <p class="money-app__figure mb-3">{{ data.card.abroad }}</p>
        <p class="mb-3">
          Puesto <strong>{{ data.card.rank }}</strong> de {{ data.card.of }} en nuestra tier list de
          tarjetas de débito, con {{ data.card.score }} puntos de 100.
        </p>
        <VBtn
          :to="localePath(data.card.path)"
          color="primary"
          variant="tonal"
          append-icon="mdi-arrow-right"
        >
          Ver la tarjeta
        </VBtn>
      </SurfaceCard>
    </PageSection>

    <PageSection id="ayuda" title="Si no anda o necesitás ayuda">
      <RowList v-if="support.length" stack>
        <RowItem
          v-for="row in support"
          :key="`${row.label}-${row.value}`"
          :href="row.href"
          :icon="row.icon"
          :target="row.external ? '_blank' : undefined"
          :rel="row.external ? 'noopener noreferrer nofollow' : undefined"
        >
          {{ row.label }}: <strong>{{ row.value }}</strong>
          <template v-if="row.hours" #subtitle>{{ row.hours }}</template>
        </RowItem>
      </RowList>
      <KeyNote
        v-if="data.facts.block"
        icon="mdi-credit-card-lock-outline"
        tone="warning"
        label="Si perdiste la tarjeta o el celular"
      >
        {{ data.facts.block.text }}
      </KeyNote>
      <p>
        Si la empresa no te contesta, mirá
        <NuxtLink :to="localePath('/a-quien-le-reclamo-uruguay')" class="cu-link">
          a quién le podés reclamar
        </NuxtLink>
      </p>
    </PageSection>

    <RedditEntityBlock
      v-if="data.page.redditId"
      :entity-id="data.page.redditId"
      note="Comentarios de uruguayos en Reddit sobre la empresa, sin editar."
    />
  </ContentPage>
</template>

<script setup lang="ts">
import { formatNumberEs, formatRating } from '~/utils/entityPages'
import { activeIncident } from '~/utils/issuerIncidents'
import {
  moneyAppPageMeta,
  storeStats,
  supportRows,
  type MoneyAppPagePayload,
} from '~/utils/moneyAppPage'
import { moneyAppPagePath } from '~/utils/moneyAppPageSlugs'
import { usefulAppsIconFor } from '~/utils/usefulAppsStores'
import { usefulAppStoreButtons } from '~/utils/usefulAppsView'

// `validate` travels in the entry chunk of every page, so the map is imported inside.
definePageMeta({
  validate: async route => {
    const { moneyAppPageBySlug } = await import('~/utils/moneyAppPageSlugs')
    return moneyAppPageBySlug(String(route.params.app ?? '').toLowerCase()) !== undefined
  },
})

const route = useRoute()
const localePath = useLocalePath()
const rawSlug = String(route.params.app ?? '')
const slug = rawSlug.toLowerCase()

// One address per app, whatever the capitals of the link.
if (rawSlug !== slug) await navigateTo(localePath(moneyAppPagePath(slug)), { redirectCode: 301 })

const { data } = await useFetch<MoneyAppPagePayload>(`/api/money-apps/${slug}`, {
  key: `money-app-${slug}`,
})
if (!data.value) {
  throw createError({ statusCode: 503, statusMessage: 'No pudimos cargar la app', fatal: true })
}

const meta = computed(() => moneyAppPageMeta(data.value!))
const incident = computed(() => activeIncident(data.value!.page.id))
const icon = computed(() => usefulAppsIconFor(data.value!.stores))
const store = computed(() => usefulAppStoreButtons(data.value!.app, data.value!.stores, null))
const support = computed(() => supportRows(data.value!.facts))
const steps = computed(() => data.value!.facts.signup.map(({ title, text }) => ({ title, text })))
const stats = computed(() =>
  storeStats(data.value!.stores).map(read => ({
    label: read.store,
    value: `${formatRating(read.rating)} de 5`,
    note: `${formatNumberEs(read.votes)} opiniones`,
  }))
)
</script>

<style scoped>
.money-app {
  display: flex;
  align-items: flex-start;
  gap: var(--cu-space-4);
}
.money-app__figure {
  font-size: var(--cu-font-stat);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  line-height: 1.2;
}
</style>
