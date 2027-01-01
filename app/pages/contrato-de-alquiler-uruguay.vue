<template>
  <ContentPage :page="RENTAL_CONTRACT_PAGE">
    <template #lead>
      Lo que más plata cuesta es lo que el contrato no dice. Si no describe cómo estaba la casa, la
      ley supone que la recibiste <strong>en buen estado</strong>, y lo roto lo pagás vos al irte.
      Si no dice cómo te podés ir antes, pagás <strong>los meses que faltan</strong>. Abajo tenés la
      lista para marcar durante la visita y qué mirar en cada cláusula.
    </template>
    <template #after>
      <OwnVideoHook page="/contrato-de-alquiler-uruguay" />
    </template>

    <PageSection
      id="lista"
      title="La lista para llevar en el celular"
      intro="Cinco momentos, en orden. Lo que marcás queda guardado en este navegador, no en nuestros servidores."
      free
    >
      <TickChecklist
        :groups="RENTAL_CHECKLIST"
        :storage-key="RENTAL_CHECKLIST_STORAGE"
        open="visita"
        copy-heading="Me falta revisar antes de firmar el alquiler:"
        :path="RENTAL_CONTRACT_PAGE.path"
      />
    </PageSection>

    <PageSection
      id="inventario"
      title="El inventario, que es tu defensa"
      intro="Es la lista de cómo recibís la casa. Lleva una hora y es lo que define quién paga cada daño cuando devolvés las llaves."
    >
      <StepList :steps="INVENTORY_STEPS" />
      <VRow>
        <VCol v-for="norm in INVENTORY_NORMS" :key="norm.article" cols="12" md="6">
          <NormCard v-bind="norm" />
        </VCol>
      </VRow>
      <template #note>
        Con garantía de Contaduría el inventario es obligatorio: lo hacen sus inspectores o lo
        completan ustedes dos en el formulario.
        <a :href="CGN_INVENTORY.url" target="_blank" rel="noopener noreferrer">{{
          CGN_INVENTORY.cite
        }}</a
        >.
      </template>
    </PageSection>

    <PageSection
      id="que-ley"
      title="Qué ley rige tu contrato"
      intro="No todos los alquileres tienen las mismas reglas. Depende de cuándo se empezó a tramitar el permiso de construcción (antes o después del 2 de junio de 1968) y de si hay garantía."
    >
      <FactTable :headers="REGIME_HEADERS" :items="REGIME_ROWS" />
      <template #note>
        <template v-for="(source, index) in REGIME_SOURCES" :key="source.cite">
          <template v-if="index"> · </template>
          <a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.cite }}</a>
        </template>
      </template>
    </PageSection>

    <PageSection
      id="clausulas"
      title="Seis cláusulas para leer dos veces"
      intro="En cada una, qué pasa si el contrato no dice nada o lo dice en tu contra, y qué pedir antes de firmar."
    >
      <VRow>
        <VCol v-for="clause in CONTRACT_CLAUSES" :key="clause.id" cols="12" md="6">
          <SurfaceCard stretch>
            <div class="d-flex align-center ga-3 mb-2">
              <VIcon :icon="clause.icon" color="primary" aria-hidden="true" />
              <h3 class="text-subtitle-1 font-weight-bold mb-0">{{ clause.title }}</h3>
            </div>
            <p>{{ clause.risk }}</p>
            <p><strong>Pedí:</strong> {{ clause.ask }}</p>
            <template #footer>
              <p class="text-body-2">
                <a :href="clause.url" target="_blank" rel="noopener noreferrer">{{
                  clause.cite
                }}</a>
              </p>
            </template>
          </SurfaceCard>
        </VCol>
      </VRow>
      <template #note>
        Para el aumento de cada año, mirá
        <NuxtLink :to="localePath('/coeficiente-de-reajuste-de-alquileres-uruguay')">
          el coeficiente legal de reajuste, mes por mes</NuxtLink
        >.
      </template>
    </PageSection>

    <PageSection
      id="clausulas-nulas"
      title="Lo que no vale aunque lo firmes"
      intro="La ley anula estas cláusulas, pero no en todos los contratos: fijate en qué caso cada una."
    >
      <FactTable :headers="NULL_CLAUSE_HEADERS" :items="NULL_CLAUSES">
        <template #item.cite="{ item }">
          <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.cite }}</a>
        </template>
      </FactTable>
      <template #note>
        En un edificio posterior a 1968 con garantía casi todo se rige por lo que firmaste: ahí
        conviene discutir la cláusula antes, porque después no hay una lista que la anule.
      </template>
    </PageSection>

    <PageSection
      id="quien-paga"
      title="Quién paga cada arreglo"
      intro="La regla general: lo que hace a la casa es del dueño; lo que se rompe por el uso de quienes viven ahí, del inquilino."
    >
      <FactTable :headers="WHO_PAYS_HEADERS" :items="WHO_PAYS">
        <template #item.who="{ value }">
          <VChip size="small" variant="tonal" :color="PAYER_COLOR[value as WhoPays['who']]">
            {{ value }}
          </VChip>
        </template>
        <template #item.cite="{ item }">
          <a :href="item.url" target="_blank" rel="noopener noreferrer">{{ item.cite }}</a>
        </template>
      </FactTable>
      <template #note>
        El contrato puede repartir algunos arreglos de otra manera: por eso conviene que los nombre
        uno por uno.
      </template>
    </PageSection>

    <PageSection
      id="cuanta-plata"
      title="Cuánta plata te piden al firmar"
      intro="En alquileres, para que lo multipliques por el tuyo."
    >
      <FactTable :headers="ENTRY_COST_HEADERS" :items="ENTRY_COSTS">
        <template #item.note="{ item }">
          {{ item.note }}
          <NuxtLink :to="localePath(item.to)">{{ item.label }}</NuxtLink
          >.
        </template>
      </FactTable>
    </PageSection>

    <PageSection id="estafas" title="Antes de mandar una seña">
      <KeyNote tone="warning" icon="mdi-shield-alert-outline" title="Frená si ves algo de esto">
        <template #block>
          <BulletList>
            <li v-for="sign in SCAM_SIGNS" :key="sign">{{ sign }}</li>
          </BulletList>
        </template>
      </KeyNote>
      <p>
        La Policía recomienda no mandar plata antes de ver la casa en persona o en una videollamada,
        y pagar por un medio que deje registro.
        <a :href="SCAM_SOURCE.url" target="_blank" rel="noopener noreferrer">{{
          SCAM_SOURCE.cite
        }}</a
        >.
      </p>
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import {
  CGN_INVENTORY,
  CONTRACT_CLAUSES,
  ENTRY_COSTS,
  ENTRY_COST_HEADERS,
  INVENTORY_NORMS,
  INVENTORY_STEPS,
  NULL_CLAUSES,
  NULL_CLAUSE_HEADERS,
  REGIME_HEADERS,
  REGIME_ROWS,
  REGIME_SOURCES,
  RENTAL_CHECKLIST,
  RENTAL_CHECKLIST_STORAGE,
  RENTAL_CONTRACT_PAGE,
  SCAM_SIGNS,
  SCAM_SOURCE,
  WHO_PAYS,
  WHO_PAYS_HEADERS,
  type WhoPays,
} from '~/utils/rentalContract'

const localePath = useLocalePath()

const PAYER_COLOR: Partial<Record<WhoPays['who'], string>> = {
  Dueño: 'success',
  Inquilino: 'warning',
}
</script>
