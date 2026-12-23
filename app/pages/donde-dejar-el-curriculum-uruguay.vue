<template>
  <ContentPage :page="EMPLOYERS_PAGE" share>
    <template #after><StatRow :stats="stats" /></template>

    <PageSection
      id="empresas"
      title="Elegí por rubro o por zona"
      intro="Cuando mandes uno, tocá «Ya lo mandé»: queda anotado en este navegador y te avisamos cuándo conviene insistir."
      free
    >
      <JobEmployersDirectory />
      <template #note>
        La zona es la que figura en su web o donde sabemos que tienen locales. Si vivís en otro
        lado, abrí la página igual. Lo que ya mandaste está en
        <NuxtLink :to="localePath('/conseguir-trabajo-uruguay#tu-busqueda')">tu búsqueda</NuxtLink>.
      </template>
    </PageSection>

    <PageSection
      id="mandar-diez"
      title="Cómo mandar diez en una tarde"
      intro="Los formularios piden siempre lo mismo. Con esto preparado, cada uno lleva unos cinco minutos."
    >
      <StepList title-tag="h3" :steps="SEND_TEN_STEPS" />
      <KeyNote icon="mdi-shield-alert-outline" label="Antes de mandar un dato" tone="warning">
        Ninguna empresa de esta lista te pide plata. Si alguien te escribe en su nombre y te pide un
        pago, una foto de la cédula o un código que te llegó por mensaje,
        <NuxtLink :to="localePath('/conseguir-trabajo-uruguay#es-confiable')"
          >fijate acá si es confiable</NuxtLink
        >.
      </KeyNote>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { EMPLOYERS_PAGE, SEND_TEN_STEPS } from '~/utils/jobEmployers'
import { JOB_EMPLOYERS } from '~/utils/jobEmployersData'

const localePath = useLocalePath()
const count = (trait: (typeof JOB_EMPLOYERS)[number]['traits'][number]) =>
  String(JOB_EMPLOYERS.filter(employer => employer.traits.includes(trait)).length)

const stats = [
  {
    label: 'Lugares para postularte',
    value: String(JOB_EMPLOYERS.length),
    note: 'abiertos uno por uno',
  },
  { label: 'Reciben sin aviso', value: count('sin-aviso'), note: 'dejás el currículum igual' },
]
</script>
