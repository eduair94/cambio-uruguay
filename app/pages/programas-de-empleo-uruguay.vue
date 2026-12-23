<template>
  <ContentPage :page="PROGRAMMES_PAGE" share>
    <PageSection
      id="programas"
      title="Cuál es para vos"
      intro="Primero van los que podés usar hoy. Los que cerraron quedan con la época en que suelen abrir."
      free
    >
      <JobProgrammesDirectory />
      <template #note>
        Los concursos del Estado abren todas las semanas y van aparte:
        <NuxtLink :to="localePath('/llamados-publicos-uruguay')"
          >llamados públicos abiertos</NuxtLink
        >.
      </template>
    </PageSection>

    <PageSection
      id="subsidio"
      title="El Estado le paga a la empresa por tomarte"
      intro="Desde noviembre de 2026 rige un subsidio nuevo que muchos comercios no conocen. Fijate si te toca y contalo en la entrevista."
      free
    >
      <JobProgrammesSubsidy />
      <template #note>
        Para que valga, vos y la empresa se registran en el Ministerio de Trabajo, que autoriza cada
        contrato (consultas gratis al <a href="tel:08007171">0800 7171</a>). La empresa tiene que
        estar al día y no haber despedido a nadie en ese puesto el mes anterior.
      </template>
    </PageSection>

    <PageSection
      id="ya-no-existen"
      title="Los que ya no existen"
      intro="Muchas páginas todavía los recomiendan. No pierdas tiempo buscándolos."
    >
      <FactTable
        :headers="GONE_HEADERS"
        :items="[...GONE_PROGRAMMES]"
        caption="Programas que terminaron y qué los reemplazó"
      />
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { GONE_PROGRAMMES, PROGRAMMES_PAGE } from '~/utils/jobProgrammes'

const localePath = useLocalePath()
const GONE_HEADERS = [
  { key: 'name', title: 'Se llamaba', lead: true },
  { key: 'now', title: 'Qué pasa hoy', prose: true },
]
</script>
