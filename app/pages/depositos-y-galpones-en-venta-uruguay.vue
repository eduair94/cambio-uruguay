<!-- La forma, la lista y las cifras son de components/depositos/Page.vue; acá va lo propio de una venta
     (docs/app/DEPOSITOS.md). -->
<template>
  <DepositosPage
    op="venta"
    title="Depósitos y galpones en venta en Uruguay"
    crumb="Depósitos y galpones en venta"
    tiles-heading="Cuánto se pide hoy por comprar un galpón"
    :faq="faq"
    :query="query"
    :payload="payload"
    :loaded="Boolean(data)"
    :pending="pending"
    @update="update"
  >
    <template #lead>
      Galpones, depósitos y locales industriales en venta de InfoCasas, Casasweb y Mercado Libre,
      sin repetidos. Filtrá por zona, tamaño, precio por m², altura, entrada para camiones o los que
      se venden con un inquilino adentro.
    </template>
    <template #guide>
      <section class="cu-gap-above" aria-labelledby="depositos-mirar">
        <h2 id="depositos-mirar" class="cu-section-title mt-0 mb-3">
          Qué mirar antes de comprar un galpón
        </h2>
        <ul class="cu-list cu-measure">
          <li>
            <strong>Qué metros te están vendiendo.</strong> Pedí por separado lo construido, el
            terreno y lo que figura en los planos. Un galpón chico en un terreno grande sale caro
            por m² construido y puede ser buen precio igual.
          </li>
          <li>
            <strong>Para qué se puede usar.</strong> La intendencia dice qué actividades admite ese
            padrón. Consultalo antes de señar, no después.
          </li>
          <li>
            <strong>Las construcciones declaradas.</strong> Un entrepiso o una ampliación sin
            permiso puede trabar la escritura y el crédito.
          </li>
          <li>
            <strong>El techo.</strong> Es el arreglo más caro. Preguntá de qué es, cuántos años
            tiene y si hay chapas de fibrocemento con amianto, que hay que retirar con cuidados
            especiales.
          </li>
          <li>
            <strong>Si se vende con renta.</strong> Pedí el contrato: cuánto paga el inquilino,
            hasta cuándo, cómo ajusta y qué garantía dejó. La renta de un año dividida por el precio
            te dice cuánto rinde antes de gastos.
          </li>
          <li>
            <strong>Las deudas.</strong> Contribución, tributos y saneamiento van con el inmueble:
            el escribano pide los certificados.
          </li>
        </ul>
        <p class="cu-measure mb-0">
          Para sacar la cuenta, compará con lo que se pide por
          <NuxtLink :to="localePath(DEPOSITO_PATHS.alquiler)">alquilar un galpón</NuxtLink> del
          mismo tamaño en la misma zona, y sumá la
          <NuxtLink :to="localePath('/contribucion-inmobiliaria-uruguay')"
            >contribución inmobiliaria</NuxtLink
          >.
        </p>
      </section>
    </template>
  </DepositosPage>
</template>

<script setup lang="ts">
import {
  DEPOSITO_PATHS,
  depositoPriceAnswer,
  depositoPristine,
  depositoTotalAnswer,
} from '~/utils/depositos'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import type { FaqItem } from '~/utils/faqAnswers'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

// Directorio: filtros + grilla con el ancho del marco (`.container_custom--wide`).
definePageMeta({ wide: true })
const localePath = useLocalePath()

const { query, data, pending, payload, update } = await useDepositosDirectory('venta')

const faq = computed<FaqItem[]>(() => [
  {
    id: 'precio-m2',
    question: '¿Cuánto vale el m² de un galpón en venta en Uruguay?',
    answer: depositoPriceAnswer(payload.value.coverage, 'venta'),
  },
  {
    id: 'precio-total',
    question: '¿Cuánto cuesta comprar un galpón?',
    answer: depositoTotalAnswer(payload.value.coverage, 'venta'),
  },
  {
    id: 'renta',
    question: '¿Cómo encuentro galpones que se venden con renta?',
    answer:
      'En el filtro «Condición» elegí «Se vende con renta»: son los avisos que dicen que hay un inquilino adentro. Pedí el contrato antes de avanzar, porque el aviso no siempre dice cuánto paga ni hasta cuándo.',
  },
  {
    id: 'terreno',
    question: '¿El precio incluye el terreno?',
    answer:
      'En general sí, porque se vende el padrón, salvo en un parque industrial o una propiedad horizontal, donde se compra una unidad. Cuando el aviso dice cuánto mide el terreno, la vista rápida lo muestra aparte de lo construido.',
  },
])

// ── SEO: sólo la dirección sin filtros se indexa, y sólo con avisos ─────────
usePageSeo(() => ({
  path: DEPOSITO_PATHS.venta,
  title: 'Galpones y depósitos en venta',
  description:
    'Venta de depósitos, galpones y locales industriales en Uruguay: precio por m² según tamaño y zona, con filtros de altura, camiones y venta con renta.',
  crumb: 'Depósitos y galpones en venta',
  parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
  type: 'website',
  card: { subtitle: 'Precio por m² según el tamaño y la zona', tag: 'DIRECTORIO' },
  robots:
    payload.value.status === 'ok' && depositoPristine(query.value)
      ? ROBOTS_INDEXABLE
      : 'noindex, follow',
}))
</script>
