<!--
  Where the «Botón de arrepentimiento» of every page leads (components/WithdrawalLink.vue): the form
  that asks to undo a purchase made on this site, and what happens after. Noindex: someone who looks
  for the button of another shop must not send us their request.
-->
<template>
  <VContainer>
    <PageHead align="start">
      <template #title>
        <span lang="es" translate="no">{{ WITHDRAWAL_LABEL }}</span>
      </template>
      ¿Te arrepentiste de una compra hecha en este sitio? Podés solicitar la devolución acá. No
      necesitás una cuenta ni dar un motivo.
    </PageHead>

    <div class="withdrawal-page">
      <WithdrawalForm />

      <SurfaceCard stretch>
        <h2 class="cu-block-title mb-4">Qué pasa después</h2>
        <StepList :steps="STEPS" />
        <VAlert type="info" variant="tonal" density="compact" class="mt-4">
          Esta solicitud no cancela tu aporte mensual. Podés cancelarlo en
          <NuxtLink :to="localePath('/cuenta/sin-publicidad')">la página de tu aporte</NuxtLink>.
        </VAlert>
      </SurfaceCard>

      <SurfaceCard stretch>
        <h2 class="cu-block-title mb-3">Tu plazo</h2>
        <p class="mb-3">
          Tenés 10 días corridos si pagaste desde el 1/1/2027, o 5 días hábiles si pagaste antes.
        </p>
        <p class="mb-0">
          Desde el 1 de enero de 2027, una solicitud hecha con este botón es una notificación válida
          a la tienda. Lo dice la
          <!-- eslint-disable-next-line vue/max-attributes-per-line -->
          <a :href="WITHDRAWAL_LAW_URL" class="cu-link" target="_blank" rel="noopener noreferrer"
            >Ley 17.250, artículo 16</a
          >.
        </p>
      </SurfaceCard>

      <SurfaceCard stretch>
        <h2 class="cu-block-title mb-3">¿Compraste en otra tienda?</h2>
        <p class="mb-3">
          Este formulario es sólo para compras hechas en cambio-uruguay.com. Si compraste en otra
          tienda, usá el botón de su sitio o escribile.
        </p>
        <p class="mb-0">
          <!-- eslint-disable-next-line vue/max-attributes-per-line -->
          <NuxtLink :to="localePath('/derechos-consumidor-compras-online')" class="cu-link"
            >Tus derechos al comprar por internet</NuxtLink
          >
        </p>
      </SurfaceCard>
    </div>
  </VContainer>
</template>

<script setup lang="ts">
import { WITHDRAWAL_LABEL, WITHDRAWAL_LAW_URL, WITHDRAWAL_PATH } from '~/utils/withdrawal'

const localePath = useLocalePath()

const STEPS = [
  {
    title: 'Guardamos tu solicitud de devolución',
    text: 'Te mostramos el número, la fecha y la hora. También te los mandamos por correo.',
  },
  {
    title: 'Una persona de nuestro equipo busca tu compra',
    text: 'Usa tu correo o la referencia del pago. Si falta un dato, te escribimos.',
  },
  {
    title: 'Hacemos el reembolso a mano',
    text: 'Este formulario no devuelve el dinero automáticamente ni cambia tu plan.',
  },
]

usePageSeo({
  path: WITHDRAWAL_PATH,
  title: WITHDRAWAL_LABEL,
  description:
    'Solicitá la devolución de una compra hecha en Cambio Uruguay. Sin cuenta y sin dar un motivo.',
  type: 'website',
  robots: 'noindex, follow',
})
</script>

<style scoped>
.withdrawal-page {
  display: grid;
  gap: 16px;
}
@media (min-width: 960px) {
  .withdrawal-page {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
