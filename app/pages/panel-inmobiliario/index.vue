<template>
  <ContentPage :page="PROPERTY_PANEL_PAGE" robots="noindex, follow">
    <ClientOnly>
      <PropertyPanelBoard v-if="signedIn" class="cu-gap-below" />
      <VSkeletonLoader v-else-if="auth.sessionPending" type="heading, table" class="cu-gap-below" />
      <SurfaceCard v-else accent class="cu-gap-below" data-testid="panel-sign-in">
        <h2 class="cu-block-title">Entrá para armar tu panel</h2>
        <p>
          Gratis: diez propiedades y todo lo que publica una inmobiliaria. Pegás el enlace del aviso
          y listo.
        </p>
        <VBtn
          class="mt-3"
          color="primary"
          prepend-icon="mdi-account-circle"
          @click="auth.openDialog('account')"
          >Entrar</VBtn
        >
      </SurfaceCard>
    </ClientOnly>

    <PageSection v-if="!signedIn && example?.homes.length" id="ejemplo" title="Así se ve">
      <p>
        Apartamentos en alquiler en <span translate="no">Pocitos</span>, con los precios de hoy.
        Tocá uno para abrir su informe.
      </p>
      <PropertyPanelHomes :homes="example.homes" :usd-uyu="example.usdUyu" label="el ejemplo" />
    </PageSection>
  </ContentPage>
</template>

<script setup lang="ts">
import type { PanelHome } from '~/utils/propertyPanel'
import { PROPERTY_PANEL_PAGE } from '~/utils/propertyPanelPage'

const auth = useAuthStore()
/** A guest session has no e-mail: its panel would be lost with the browser. */
const signedIn = computed(() => auth.isLoggedIn && !auth.user?.isAnonymous)
const { data: example } = await useFetch<{ homes: PanelHome[]; usdUyu: number | null }>(
  '/api/property-panel/ejemplo',
  { key: 'property-panel-example' }
)
</script>
