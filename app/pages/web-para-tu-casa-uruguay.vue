<template>
  <ContentPage :page="HOLIDAY_HOME_SITE_PAGE">
    <template #lead>
      Una página sólo de tu casa: fotos, precios, fechas y un recorrido 3D para caminarla. Sale
      <strong>US$&nbsp;250 en total</strong>, con el dominio .uy del primer año.
    </template>

    <PageSection
      id="ejemplo"
      title="Mirá una terminada"
      intro="Casa Allegra se alquila en Punta del Este. Tocá una foto y entrá a su web."
    >
      <PhotoTiles :items="HOLIDAY_HOME_SITE_EXAMPLE" icon="mdi-home-heart" />
    </PageSection>

    <PageSection id="pedir" title="Pedí la tuya" free>
      <HolidayHomeSiteRequestForm />
    </PageSection>

    <PageSection id="como" title="Cómo se hace">
      <StepList :steps="HOLIDAY_HOME_SITE_STEPS" />
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import {
  HOLIDAY_HOME_SITE_EXAMPLE,
  HOLIDAY_HOME_SITE_PAGE,
  HOLIDAY_HOME_SITE_STEPS,
} from '~/utils/holidayHomeSite'
</script>
