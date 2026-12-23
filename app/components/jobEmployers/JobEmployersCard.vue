<!-- An employer of the directory: what it takes people for, how it receives applications and the way in. -->
<template>
  <SurfaceCard stretch padding="compact">
    <p class="cu-eyebrow employer-card__sector">{{ sectorLabel(employer.sector) }}</p>
    <h3 class="employer-card__name">{{ employer.name }}</h3>
    <p class="employer-card__meta">{{ zonesText(employer.zones) }}</p>
    <p class="employer-card__roles">Toma para {{ employer.roles }}.</p>
    <p class="employer-card__note">{{ employer.note }}</p>
    <ul class="employer-card__facts cu-list-reset">
      <li>
        <VIcon :icon="channel.icon" size="18" aria-hidden="true" />
        <a v-if="employer.email" :href="`mailto:${employer.email}`">{{ employer.email }}</a>
        <span v-else>{{ channel.text }}</span>
      </li>
      <li v-if="employer.traits.includes('sin-experiencia')">
        <VIcon icon="mdi-check" size="18" color="success" aria-hidden="true" />
        <span>No pide experiencia</span>
      </li>
    </ul>
    <template #footer>
      <div class="cu-actions">
        <VBtn
          color="primary"
          variant="tonal"
          :href="employer.url"
          target="_blank"
          rel="noopener noreferrer"
          append-icon="mdi-open-in-new"
          :aria-label="`${channel.action}: ${employer.name}`"
        >
          {{ channel.action }}
        </VBtn>
        <JobSearchTrackButton
          v-if="employer.kind !== 'tramite'"
          :id="`empresa:${employer.id}`"
          :name="employer.name"
          :href="employer.url"
        />
      </div>
    </template>
  </SurfaceCard>
</template>

<script setup lang="ts">
import { EMPLOYER_CHANNELS, sectorLabel, zonesText, type JobEmployer } from '~/utils/jobEmployers'

const props = defineProps<{ employer: JobEmployer }>()
const channel = computed(() => EMPLOYER_CHANNELS[props.employer.kind])
</script>

<style scoped>
.employer-card__sector {
  margin: 0;
}
.employer-card__name {
  margin-block: var(--cu-space-1) 0;
  font-size: var(--cu-font-body);
  font-weight: 700;
  line-height: 1.35;
}
.employer-card__meta {
  margin: 0;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--cu-font-meta);
}
.employer-card__roles,
.employer-card__note {
  margin-block: var(--cu-space-2) 0;
  font-size: var(--cu-font-list);
  line-height: 1.5;
}
.employer-card__roles {
  font-weight: 600;
}
.employer-card__facts {
  display: grid;
  gap: var(--cu-space-1);
  margin-block: var(--cu-space-3);
  font-size: var(--cu-font-list);
}
.employer-card__facts li {
  display: flex;
  align-items: flex-start;
  gap: var(--cu-space-2);
  overflow-wrap: anywhere;
}
</style>
