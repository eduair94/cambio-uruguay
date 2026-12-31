<!-- The agencies somebody follows, with what Google Maps says of each one. -->
<template>
  <div class="panel-agencies">
    <SurfaceCard v-for="agency in agencies" :key="keyOf(agency)" padding="compact" stretch>
      <div class="panel-agencies__head">
        <h3 class="cu-block-title" translate="no">{{ agency.name }}</h3>
        <VBtn
          icon="mdi-close"
          variant="text"
          size="small"
          aria-label="Dejar de seguir"
          title="Dejar de seguir"
          @click="emit('remove', agency)"
        />
      </div>
      <p class="text-body-2">
        <span>{{ OPERATION[agency.operation ?? 'all'] }}</span> ·
        <span v-if="agency.department" translate="no">{{
          panelPlace({ department: agency.department, neighborhood: agency.neighborhood ?? '' })
        }}</span>
        <span v-else>todo el país</span>
      </p>
      <p v-if="agency.gone" class="text-body-2">Hoy no tiene avisos en los portales que leemos.</p>
      <template v-else>
        <p>
          <strong>{{ formatNumber(agency.homes, 0) }}</strong>
          <span>{{ agency.homes === 1 ? ' propiedad publicada' : ' propiedades publicadas' }}</span>
        </p>
        <p class="text-body-2 text-medium-emphasis" translate="no">
          {{ agency.portals.map(portalName).join(' · ') }}
        </p>
        <p v-if="agency.deduced" class="text-body-2 text-medium-emphasis">
          <span>Reconocidas por el mismo aviso en otro portal:</span>&#32;
          {{ formatNumber(agency.deduced, 0) }}
        </p>
      </template>
      <template v-if="agency.business">
        <p v-if="agency.business.rating !== null">
          <DirectoryGoogleRating
            :google="{ rating: agency.business.rating, count: agency.business.reviews }"
          />
        </p>
        <p class="text-body-2" translate="no">{{ agency.business.address }}</p>
        <div class="cu-actions">
          <VBtn
            v-if="agency.business.website"
            :href="agency.business.website"
            target="_blank"
            rel="noopener noreferrer nofollow"
            variant="tonal"
            size="small"
            prepend-icon="mdi-web"
            >Sitio web</VBtn
          >
          <VBtn
            v-if="agency.business.mapsUrl"
            :href="agency.business.mapsUrl"
            target="_blank"
            rel="noopener noreferrer nofollow"
            variant="tonal"
            size="small"
            prepend-icon="mdi-map-marker-outline"
            >Ver en Google Maps</VBtn
          >
        </div>
      </template>
    </SurfaceCard>
  </div>
</template>

<script setup lang="ts">
import { formatNumber } from '~/utils/format'
import { panelPlace, type PanelAgencyFollow } from '~/utils/propertyPanel'
import { RENTAL_SOURCE_LABEL } from '~/utils/rentals'

defineProps<{ agencies: readonly PanelAgencyFollow[] }>()
const emit = defineEmits<{ remove: [agency: PanelAgencyFollow] }>()

const OPERATION = { all: 'Alquiler y venta', rent: 'Alquiler', sale: 'Venta' } as const
const keyOf = (agency: PanelAgencyFollow): string =>
  [agency.node, agency.operation, agency.department, agency.neighborhood].join('|')
const portalName = (source: string): string =>
  (RENTAL_SOURCE_LABEL as Record<string, string>)[source] ?? source
</script>

<style scoped>
.panel-agencies {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: 12px;
}
.panel-agencies__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
</style>
