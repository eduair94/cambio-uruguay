<template>
  <ContentPage :page="CV_PAGE" share>
    <PageSection id="armar" title="Armalo acá" free><CvBuilder /></PageSection>

    <PageSection
      id="que-pongo"
      title="Qué pongo si…"
      intro="Lo que más traba a la gente frente a la hoja en blanco, y cómo se escribe sin mentir."
    >
      <FactTable
        :headers="SITUATION_HEADERS"
        :items="[...CV_SITUATIONS]"
        caption="Qué escribir en cada caso"
      />
      <KeyNote icon="mdi-alert-outline" label="Lo que no conviene inventar" tone="warning">
        Un empleo inventado se descubre: al contratarte pueden pedirte la historia laboral del BPS,
        donde figura cada trabajo en regla. Nombrar bien lo que sí hiciste rinde más.
      </KeyNote>
    </PageSection>

    <PageSection id="ya-esta" title="Ya lo tenés: mandalo hoy">
      <RowList>
        <RowItem
          :to="localePath('/donde-dejar-el-curriculum-uruguay')"
          icon="mdi-store-search-outline"
        >
          A las empresas
          <template #subtitle>Más de cien, con su formulario oficial</template>
        </RowItem>
        <RowItem :to="localePath('/llamados-publicos-uruguay')" icon="mdi-bullhorn-outline">
          Al Estado
          <template #subtitle>Los llamados abiertos, según los estudios que piden</template>
        </RowItem>
        <RowItem
          :to="localePath('/conseguir-trabajo-uruguay#contactos')"
          icon="mdi-message-text-outline"
        >
          A tus conocidos
          <template #subtitle>Un mensaje listo para WhatsApp</template>
        </RowItem>
      </RowList>
      <p>
        Los llamados públicos usan además un
        <!-- eslint-disable-next-line vue/max-attributes-per-line -->
        <a href="https://www.gub.uy/tramites/cv-digital" target="_blank" rel="noopener noreferrer"
          >CV digital</a
        >
        propio, que se carga una vez en su portal.
      </p>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { CV_PAGE, CV_SITUATIONS } from '~/utils/cvPage'

const localePath = useLocalePath()
const SITUATION_HEADERS = [
  { key: 'situation', title: 'Tu caso', lead: true },
  { key: 'write', title: 'Qué poner', prose: true },
]
</script>
