<template>
  <ContentPage :page="ID_CARD_RENEWAL_PAGE">
    <template #lead>
      Sacás una audiencia —por internet, con Tuapp, al 0900 1080 desde un fijo de Antel o en Abitab,
      Redpagos y el Correo—, vas vos el día y la hora con la cédula que tenés, aunque esté vencida o
      rota, y pagás <strong>{{ pesos(comun.arancel) }}</strong> el común o
      <strong>{{ pesos(urgente.arancel) }}</strong> el urgente. Si la perdiste, llevás la constancia
      de la seccional en su lugar.
    </template>

    <PageSection
      id="paso-a-paso"
      title="El trámite, en cuatro pasos"
      intro="Es el mismo en todo el país y en cualquier oficina de la Dirección Nacional de Identificación Civil (DNIC)."
    >
      <StepList :steps="RENEWAL_STEPS" />
    </PageSection>

    <PageSection
      id="agenda"
      title="Cómo se saca la audiencia"
      intro="Cuatro vías, todas con el mismo arancel. La ficha no publica atención sin audiencia: pide agenda previa."
    >
      <VRow>
        <VCol v-for="channel in BOOKING_CHANNELS" :key="channel.id" cols="12" md="6">
          <SurfaceCard stretch>
            <h3 class="text-subtitle-1 font-weight-bold mb-2 d-flex align-center">
              <VIcon :icon="channel.icon" color="primary" size="small" class="mr-2" />
              {{ channel.title }}
            </h3>
            <p>{{ channel.how }}</p>
            <p v-if="channel.pay" class="text-body-2 text-medium-emphasis">
              <strong>Pago:</strong> {{ channel.pay }}
            </p>
            <a
              v-if="channel.link"
              :href="channel.link.href"
              target="_blank"
              rel="noopener noreferrer nofollow"
              class="cu-link d-inline-block mt-3"
              >{{ channel.link.label }}</a
            >
          </SurfaceCard>
        </VCol>
      </VRow>
      <template #note>
        Atienden pero no venden audiencias: {{ withoutBooking }}. Ahí se llega con la audiencia ya
        sacada por otra vía.
      </template>
    </PageSection>

    <PageSection
      id="que-llevar"
      title="Qué llevar, según tu caso"
      intro="Cada caso tiene su ficha en gub.uy. Estos son los papeles que pide cada una, nada más."
    >
      <VTabs v-model="caseTab" color="primary">
        <VTab
          v-for="item in RENEWAL_CASES"
          :id="`caso-tab-${item.id}`"
          :key="item.id"
          :value="item.id"
          :aria-controls="`caso-${item.id}`"
          >{{ item.tab }}</VTab
        >
      </VTabs>
      <VWindow v-model="caseTab">
        <VWindowItem
          v-for="item in RENEWAL_CASES"
          :id="`caso-${item.id}`"
          :key="item.id"
          :value="item.id"
          eager
          role="tabpanel"
          :aria-labelledby="`caso-tab-${item.id}`"
        >
          <SurfaceCard>
            <h3 class="text-subtitle-1 font-weight-bold mb-3">{{ item.title }}</h3>
            <template v-for="(group, index) in item.groups" :key="index">
              <h4 v-if="group.heading" class="text-body-1 font-weight-bold mt-4 mb-2">
                {{ group.heading }}
              </h4>
              <BulletList>
                <li v-for="line in group.items" :key="line">{{ line }}</li>
              </BulletList>
            </template>
            <p v-if="item.note" class="text-body-2 text-medium-emphasis mt-4">{{ item.note }}</p>
            <p class="cu-links text-body-2 mt-4">
              <a :href="item.fichaUrl" target="_blank" rel="noopener noreferrer">{{
                item.fichaLabel
              }}</a>
              <template v-for="link in item.related ?? []" :key="link.to">
                ·
                <NuxtLink :to="localePath(link.to)">{{ link.label }}</NuxtLink>
              </template>
            </p>
          </SurfaceCard>
        </VWindowItem>
      </VWindow>
    </PageSection>

    <PageSection id="costo" title="Cuánto sale">
      <template #intro>
        Los importes de las fichas de gub.uy, leídos el {{ verificado }}. Se pagan al sacar la
        audiencia.
      </template>
      <IdCardFeesTable />
      <template #note>
        Hay dos casos en que no se paga —la renovación común por hurto o rapiña, y las personas con
        Tarjeta Uruguay Social, atendidas por Uruguay Crece Contigo o en situación de
        vulnerabilidad— y cómo se pide cada uno está en
        <NuxtLink :to="localePath(ID_CARD_PATH)">cuánto sale la cédula</NuxtLink>. Si pagaste y no
        fuiste: {{ lowerFirst(REFUND_NOTE.text) }} La devolución se pide en
        <a :href="REFUND_NOTE.url" target="_blank" rel="noopener noreferrer">Trámites en Línea</a>.
      </template>
    </PageSection>

    <PageSection
      id="vigencia"
      title="Cuántos años dura y qué pasa si está vencida"
      intro="Las fichas no lo dicen; lo dice la ley, por tramos de edad."
    >
      <FactTable :headers="VALIDITY_HEADERS" :items="VALIDITY_BANDS" />
      <BulletList>
        <li v-for="rule in EXPIRED_RULES" :key="rule">{{ rule }}</li>
      </BulletList>
    </PageSection>

    <PageSection id="oficinas" title="Dónde se hace">
      <template #intro>
        La cédula se tramita en cualquier oficina de la DNIC del país. En el interior hay oficina en
        las capitales y en otras ciudades, y casi todas atienden de lunes a viernes de 9:15 a 14:30:
        cada una, con dirección y teléfono, en la
        <a :href="OFFICES_URL" target="_blank" rel="noopener noreferrer">lista oficial</a>. Las de
        Montevideo y Géant, con lo que conviene saber antes de ir:
      </template>
      <FactTable :headers="OFFICE_HEADERS" :items="MONTEVIDEO_OFFICES" />
      <SourceDiscrepancyAlert
        :discrepancy="RINCON_DISCREPANCY"
        data-testid="dnic-office-discrepancy"
      />
      <template #note>
        Consultas a la DNIC: {{ DNIC_CONTACT.phone }}, {{ DNIC_CONTACT.phoneHours }}, o
        {{ DNIC_CONTACT.email }}.
      </template>
    </PageSection>

    <PageSection
      id="exterior"
      title="Si vivís en el exterior"
      intro="Se renueva en el consulado uruguayo que te corresponda. Lo que dicen sus páginas:"
    >
      <BulletList>
        <li v-for="fact in ABROAD_FACTS" :key="fact">{{ fact }}</li>
      </BulletList>
      <template #note>
        Dos ejemplos de página consular:
        <template v-for="(example, index) in ABROAD_EXAMPLES" :key="example.url">
          <template v-if="index">{{ ' · ' }}</template>
          <a :href="example.url" target="_blank" rel="noopener noreferrer">{{ example.label }}</a>
        </template>
      </template>
    </PageSection>

    <PageSection
      title="Lo que acá no se contesta"
      intro="Porque ninguna fuente oficial lo publica, y completarlo de memoria sería inventarlo."
    >
      <BulletList>
        <li v-for="item in ID_CARD_RENEWAL_UNPUBLISHED" :key="item.id">{{ item.text }}</li>
      </BulletList>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import { ID_CARD_BY_KEY, ID_CARD_PATH, idCardDate, idCardPesos } from '~/utils/idCard'
import {
  ABROAD_EXAMPLES,
  ABROAD_FACTS,
  BOOKING_CHANNELS,
  DNIC_CONTACT,
  EXPIRED_RULES,
  ID_CARD_RENEWAL_PAGE,
  ID_CARD_RENEWAL_UNPUBLISHED,
  ID_CARD_VERIFIED_AT,
  MONTEVIDEO_OFFICES,
  OFFICES_URL,
  OFFICES_WITHOUT_BOOKING,
  REFUND_NOTE,
  RENEWAL_CASES,
  RENEWAL_STEPS,
  RINCON_DISCREPANCY,
  VALIDITY_BANDS,
} from '~/utils/idCardRenewal'

const localePath = useLocalePath()

const comun = ID_CARD_BY_KEY['renovacion-comun']!
const urgente = ID_CARD_BY_KEY['renovacion-urgente']!
const pesos = idCardPesos
const verificado = idCardDate(ID_CARD_VERIFIED_AT)
const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

const caseTab = ref(RENEWAL_CASES[0]!.id)
const withoutBooking = `${OFFICES_WITHOUT_BOOKING.slice(0, -1).join(', ')} y ${OFFICES_WITHOUT_BOOKING.at(-1)}`

const VALIDITY_HEADERS = [
  { key: 'who', title: 'Edad' },
  { key: 'lasts', title: 'Cuánto dura' },
  { key: 'source', title: 'Norma' },
]
const OFFICE_HEADERS = [
  { key: 'name', title: 'Oficina' },
  { key: 'address', title: 'Dirección' },
  { key: 'hours', title: 'Horario' },
  { key: 'note', title: 'Antes de ir', prose: true },
]
</script>
