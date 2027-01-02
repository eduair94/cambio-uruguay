<template>
  <ContentPage :page="HEALTH_WAIT_TIMES_PAGE">
    <PageSection id="calcular" title="Mirá si se pasaron" free>
      <HealthWaitTimesCalculator />
    </PageSection>

    <PageSection id="plazos" title="El máximo para cada cosa" free>
      <PhotoTiles :items="WAIT_TILES" icon="mdi-hospital-box-outline" />
      <CollapsibleSection class="mt-4" title="Ver los doce plazos" icon="mdi-table">
        <FactTable
          caption="Plazo máximo de espera por tipo de consulta, estudio o cirugía"
          :headers="WAIT_TABLE_HEADERS"
          :items="WAIT_RULES"
        />
      </CollapsibleSection>
    </PageSection>

    <PageSection id="que-hacer" title="Qué hacer si se pasaron">
      <StepList :steps="WAIT_STEPS" />
      <template #note>
        El cambio por demora es una de las salidas fuera de fecha. Las otras están en
        <NuxtLink :to="localePath('/cambiar-de-mutualista-uruguay')"
          >cuándo podés cambiar de mutualista</NuxtLink
        >.
      </template>
    </PageSection>

    <PageSection id="que-no-entra" title="Lo que no tiene estos plazos">
      <ul>
        <li v-for="item in WAIT_EXCLUDED" :key="item">{{ item }}</li>
      </ul>
      <KeyNote tone="warning" icon="mdi-ambulance" title="Si te sentís peor, no esperes la fecha">
        Andá a la puerta de emergencia más cercana o llamá a tu emergencia móvil.
      </KeyNote>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import {
  HEALTH_WAIT_TIMES_PAGE,
  WAIT_EXCLUDED,
  WAIT_RULES,
  WAIT_STEPS,
  WAIT_TABLE_HEADERS,
  WAIT_TILES,
} from '~/utils/healthWaitTimes'

const localePath = useLocalePath()
</script>
