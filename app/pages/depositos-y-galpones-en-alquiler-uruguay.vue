<!-- La forma, la lista y las cifras son de components/depositos/Page.vue; acá va lo propio de un alquiler
     (docs/app/DEPOSITOS.md). -->
<template>
  <DepositosPage
    op="alquiler"
    title="Depósitos y galpones en alquiler en Uruguay"
    crumb="Depósitos y galpones en alquiler"
    tiles-heading="Cuánto se pide hoy por alquilar un galpón"
    :faq="faq"
    :query="query"
    :payload="payload"
    :loaded="Boolean(data)"
    :pending="pending"
    @update="update"
  >
    <template #lead>
      Galpones, depósitos, locales industriales y bauleras en alquiler de InfoCasas, Casasweb y
      Mercado Libre, sin repetidos. Filtrá por zona, tamaño, precio por m², altura, entrada para
      camiones, trifásica, oficinas o vigilancia.
    </template>
    <template #guide>
      <section class="cu-gap-above" aria-labelledby="depositos-mirar">
        <h2 id="depositos-mirar" class="cu-section-title mt-0 mb-3">
          Qué mirar antes de alquilar un galpón
        </h2>
        <ul class="cu-list cu-measure">
          <li>
            <strong>La altura que sirve.</strong> Preguntá la altura libre en el punto más bajo,
            bajo vigas y luces. La de la cumbrera, que es la que suele decir el aviso, no alcanza
            para saber cuántos niveles de estantería entran.
          </li>
          <li>
            <strong>La entrada.</strong> Ancho y alto del portón, y si el camión puede girar adentro
            o tiene que maniobrar en la calle.
          </li>
          <li>
            <strong>La luz.</strong> Que diga «trifásica» no dice cuánta potencia tiene contratada.
            Pedí una factura de UTE y compará con lo que consumen tus máquinas.
          </li>
          <li>
            <strong>El piso.</strong> Para estanterías altas o un autoelevador importa cuánto peso
            aguanta y si está nivelado.
          </li>
          <li>
            <strong>Las habilitaciones.</strong> Preguntá si tiene la autorización de Bomberos
            vigente y para qué uso la sacó. El
            <a
              href="https://www.gub.uy/tramites/autorizacion-medidas-proteccion-contra-incendios-certificacion"
              target="_blank"
              rel="noopener"
              >trámite</a
            >
            lo declaran el dueño y un técnico registrado, así que dejá escrito quién lo paga.
            Consultá también en la intendencia si tu rubro se permite en ese padrón.
          </li>
          <li>
            <strong>Lo que se paga aparte.</strong> Gastos comunes, vigilancia, tributos y seguro.
            En un parque logístico pueden sumar bastante al precio del aviso.
          </li>
        </ul>
        <p class="cu-measure mb-0">
          Si lo que querés es guardar pocas cosas, mirá las
          <NuxtLink :to="{ path: localePath(DEPOSITO_PATHS.alquiler), query: { tipo: 'baulera' } }"
            >bauleras</NuxtLink
          >
          o un
          <NuxtLink :to="localePath('/contenedores-uruguay')">contenedor</NuxtLink>. Para llevarlas,
          están los precios de
          <NuxtLink :to="localePath('/fletes-mudanzas-uruguay')">fletes y mudanzas</NuxtLink>.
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

const { query, data, pending, payload, update } = await useDepositosDirectory('alquiler')

const faq = computed<FaqItem[]>(() => [
  {
    id: 'precio-m2',
    question: '¿Cuánto sale el m² de un galpón en alquiler en Uruguay?',
    answer: depositoPriceAnswer(payload.value.coverage, 'alquiler'),
  },
  {
    id: 'precio-total',
    question: '¿Cuánto cuesta alquilar un galpón por mes?',
    answer: depositoTotalAnswer(payload.value.coverage, 'alquiler'),
  },
  {
    id: 'iva',
    question: '¿El alquiler de un galpón paga IVA?',
    answer:
      'El arrendamiento de un inmueble está exonerado de IVA (artículo 60 del Decreto 220/998), y la DGI lo confirmó para galpones y locales en la consulta 6.069. Algunos avisos igual publican «más IVA»: preguntá qué servicio están cobrando, porque depositar mercadería en el galpón de otro no es alquilarlo.',
  },
  {
    id: 'deposito-galpon',
    question: '¿Qué diferencia hay entre un depósito, un galpón y un local industrial?',
    answer:
      'En los avisos se usan casi como sinónimos. «Depósito» suele ser un lugar para guardar, «galpón» una nave de techo alto y «local industrial» uno pensado para producir. Acá se clasifican por cómo los nombra el título, así que conviene elegir los tres y filtrar por altura, luz y entrada.',
  },
])

// ── SEO: sólo la dirección sin filtros se indexa, y sólo con avisos ─────────
usePageSeo(() => ({
  path: DEPOSITO_PATHS.alquiler,
  title: 'Galpones y depósitos en alquiler',
  description:
    'Alquiler de depósitos, galpones y locales industriales en Uruguay: precio por m² según tamaño y zona, con filtros de altura, camiones y trifásica.',
  crumb: 'Depósitos y galpones en alquiler',
  parents: [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }],
  type: 'website',
  card: { subtitle: 'Precio por m² según el tamaño y la zona', tag: 'DIRECTORIO' },
  robots:
    payload.value.status === 'ok' && depositoPristine(query.value)
      ? ROBOTS_INDEXABLE
      : 'noindex, follow',
}))
</script>
