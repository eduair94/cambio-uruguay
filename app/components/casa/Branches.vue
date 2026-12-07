<template>
  <!--
    «Dónde ir»: las sucursales de una entidad con estado, dirección, horario, teléfono y mapa. Sale
    dentro de «Cómo cambiar en <casa>» (components/casa/HowItWorks.vue) y, en la página de una
    moneda, en su pestaña «Sucursales».
  -->
  <div class="chw-part" data-testid="casa-how-branches">
    <h3 class="chw__subtitle">
      {{ t('branches.title') }}
      <span v-if="branches.total > branches.shown.length" class="chw__count">
        · {{ t('branches.count', { shown: branches.shown.length, total: branches.total }) }}
      </span>
    </h3>
    <ul class="chw__branches">
      <li v-for="branch in branches.shown" :key="branch.slug" class="chw__branch">
        <div class="chw__branch-head">
          <NuxtLink :to="localePath(`/sucursal/${branch.slug}`)" class="chw__link">
            {{ branch.name }}
          </NuxtLink>
          <span
            v-if="statusOf(branch)"
            class="chw__status"
            :class="`chw__status--${statusOf(branch)}`"
          >
            {{ t(`branches.${statusOf(branch)}`) }}
          </span>
        </div>
        <p class="chw__branch-line">
          {{ branch.address }}
          <template v-if="branchPlace(branch)">· {{ branchPlace(branch) }}</template>
        </p>
        <p v-if="branch.hours" class="chw__branch-line">{{ branch.hours }}</p>
        <p v-if="branch.phone || branch.mapUrl || branch.whatsapp" class="chw__branch-actions">
          <a v-if="branch.tel" :href="branch.tel" class="chw__link chw__action">
            <VIcon size="16" aria-hidden="true">mdi-phone-outline</VIcon>
            {{ branch.phone }}
          </a>
          <span v-else-if="branch.phone" class="chw__action">
            <VIcon size="16" aria-hidden="true">mdi-phone-outline</VIcon>
            {{ branch.phone }}
          </span>
          <a
            v-if="branch.whatsapp"
            :href="branch.whatsapp.href"
            target="_blank"
            rel="noopener noreferrer"
            class="chw__link chw__action"
            :aria-label="t('whatsapp.branch', { branch: branch.name })"
            :data-cta="`casa-how-branch-whatsapp-${origin}`"
          >
            <VIcon size="16" aria-hidden="true">mdi-whatsapp</VIcon>
            WhatsApp
          </a>
          <a
            v-if="branch.mapUrl"
            :href="branch.mapUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="chw__link chw__action"
          >
            <VIcon size="16" aria-hidden="true">mdi-directions</VIcon>
            {{ t('branches.directions') }}
          </a>
        </p>
      </li>
    </ul>
    <p class="chw__branch-more">
      <NuxtLink
        v-if="branches.total > branches.shown.length"
        :to="localePath(`/sucursales/${origin}`)"
        class="chw__link chw__action"
        :data-cta="`casa-how-branches-${origin}`"
      >
        {{ t('branches.all', { n: branches.total }) }}
      </NuxtLink>
      <NuxtLink
        v-if="branches.total > 1"
        :to="localePath('/casa-de-cambio-cerca-de-mi')"
        class="chw__link chw__action"
        :data-cta="`casa-how-nearest-${origin}`"
      >
        {{ t('branches.nearest') }}
      </NuxtLink>
    </p>
    <p class="chw__note">{{ t('branches.note') }}</p>
  </div>
</template>

<script setup lang="ts">
import type { CasaBranchCard, CasaProfile } from '~/utils/casaProfile'
import { branchPlace, openStatus } from '~/utils/casaHowItWorks'
import { casaHowItWorksMessages } from '~/utils/casaHowItWorksMessages'

defineProps<{
  /** Id de la entidad (`prex`, `brou`). */
  origin: string
  branches: CasaProfile['branches']
}>()

const { t } = useI18n({ useScope: 'local', messages: casaHowItWorksMessages })
const localePath = useLocalePath()

// «Abierto ahora» depende de la hora del lector: el servidor no lo sabe y la página se guarda en
// el borde, así que se calcula recién en el navegador.
const now = ref<Date | null>(null)
onMounted(() => {
  now.value = new Date()
})
const statusOf = (branch: CasaBranchCard) =>
  now.value ? openStatus(branch.windows, now.value) : null
</script>

<style scoped src="./howItWorksShared.css"></style>
<style scoped>
.chw__count {
  font-size: 0.875rem;
  font-weight: 400;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* Sucursales: nombre y estado en una línea, dirección, horario, y las dos acciones. */
.chw__branches {
  display: grid;
  gap: 16px;
  margin-top: 8px;
  padding: 0;
  list-style: none;
}
.chw__branch-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 12px;
}
.chw__branch-line {
  font-size: 0.95rem;
  line-height: 1.5;
}
.chw__branch-actions,
.chw__branch-more {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 24px;
}
.chw__branch-more {
  margin-top: 8px;
}
.chw__status {
  font-size: 0.8rem;
  font-weight: 700;
}

/* El tono se mezcla hacia la tinta de la superficie para llegar a contraste AA en los dos temas;
   la primera declaración queda para un navegador sin `color-mix`. */
.chw__status--open {
  color: rgb(var(--v-theme-success));
  color: color-mix(in srgb, rgb(var(--v-theme-success)) 62%, rgb(var(--v-theme-on-surface)));
}
.chw__status--closed {
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
