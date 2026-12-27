<template>
  <VContainer class="family-page py-6 py-md-10 cu-prose">
    <header class="mb-8">
      <ShareButtons corner />
      <h1 class="cu-page-title mb-3" translate="no">{{ FAMILY_NAME }}</h1>
      <p class="family-page__lead">
        Cuatro sitios independientes sobre Uruguay, con información pública y código abierto.
      </p>
    </header>

    <ul class="family-page__sites cu-list-reset">
      <li class="family-page__site">
        <h2 class="cu-section-title" translate="no">Cambio Uruguay</h2>
        <p class="family-page__question">¿Cuánto cuesta?</p>
        <p>
          Compara el dólar en más de 40 casas de cambio y bancos, y precios de autos, viviendas y
          supermercado.
        </p>
        <NuxtLink :to="localePath('/')" translate="no">cambio-uruguay.com</NuxtLink>
      </li>
      <li class="family-page__site">
        <h2 class="cu-section-title" translate="no">Con la tuya, contribuyente</h2>
        <p class="family-page__question">¿En qué gasta el Estado?</p>
        <p>
          Permite buscar las compras públicas desde 2002 y leer qué se dijo en el Parlamento, sesión
          por sesión.
        </p>
        <a href="https://conlatuya.checkleaked.cc/" translate="no">conlatuya.checkleaked.cc</a>
      </li>
      <li class="family-page__site">
        <h2 class="cu-section-title" translate="no">Trama</h2>
        <p class="family-page__question">¿Cómo está la salud mental?</p>
        <p>
          Reúne noticias, datos y dónde pedir ayuda, y sigue en el tiempo lo que se prometió: quién,
          qué y para cuándo.
        </p>
        <a href="https://tramasalud.uy/" translate="no">tramasalud.uy</a>
      </li>
      <li class="family-page__site">
        <h2 class="cu-section-title" translate="no">Antojo</h2>
        <p class="family-page__question">¿Dónde comer?</p>
        <p>
          Busca cada plato en las cartas de los restaurantes y muestra dónde lo venden, a qué precio
          y qué tan cerca.
        </p>
        <a href="https://antojate.uy/" translate="no">antojate.uy</a>
      </li>
    </ul>

    <PageSection id="donde-se-cruzan" title="Dónde se cruzan">
      <ul class="family-page__crossings cu-list-reset">
        <li>
          <h3 class="cu-block-title">Lo que el Parlamento decide sobre salud mental</h3>
          <p>
            <span translate="no">Con la tuya</span> lee
            <a href="https://conlatuya.checkleaked.cc/parlamento">las sesiones</a>.
            <span translate="no">Trama</span> las usa como fuente de
            <a href="https://tramasalud.uy/noticias">sus noticias</a>.
          </p>
        </li>
        <li>
          <h3 class="cu-block-title">Los recursos del Estado para prevenir el suicidio</h3>
          <p>
            <a href="https://conlatuya.checkleaked.cc/investigaciones/suicidios-recursos"
              >La investigación sobre el presupuesto</a
            >
            está en <span translate="no">Con la tuya</span>, y
            <a href="https://tramasalud.uy/datos">los datos oficiales</a>, en
            <span translate="no">Trama</span>. Si necesitás hablar con alguien ahora,
            <a href="https://tramasalud.uy/ayuda">acá están los teléfonos de ayuda</a>.
          </p>
        </li>
        <li>
          <h3 class="cu-block-title">Elegir dónde atenderse</h3>
          <p>
            <span translate="no">Cambio Uruguay</span> explica
            <NuxtLink :to="localePath('/cambiar-de-mutualista-uruguay')"
              >cómo cambiar de mutualista</NuxtLink
            >. <span translate="no">Trama</span> tiene un
            <a href="https://tramasalud.uy/psiquiatras">directorio de psiquiatras</a>.
          </p>
        </li>
        <li>
          <h3 class="cu-block-title">Cocinar o salir a comer</h3>
          <p>
            <span translate="no">Cambio Uruguay</span> compara
            <NuxtLink :to="localePath('/precios-de-supermercado-uruguay')"
              >los precios del supermercado</NuxtLink
            >
            y reúne
            <NuxtLink :to="localePath('/descuentos-con-tarjeta-uruguay/rubro/restaurantes')"
              >los descuentos con tarjeta en restaurantes</NuxtLink
            >. <span translate="no">Antojo</span> muestra
            <a href="https://antojate.uy/platos">cuánto sale cada plato</a> en cada lugar.
          </p>
        </li>
      </ul>
    </PageSection>

    <PageSection id="quien-los-hace" title="Quién los hace">
      <p>
        Los hace
        <NuxtLink :to="localePath('/acerca') + '#autor'" translate="no">{{ AUTHOR_NAME }}</NuxtLink
        >. El código de los cuatro está en GitHub:
        <a href="https://github.com/eduair94/cambio-uruguay" translate="no">Cambio Uruguay</a>,
        <a href="https://github.com/eduair94/gastos-gub-uy" translate="no">Con la tuya</a>,
        <a href="https://github.com/eduair94/trama" translate="no">Trama</a> y
        <a href="https://github.com/eduair94/antojo" translate="no">Antojo</a>.
      </p>
    </PageSection>
  </VContainer>
</template>

<script setup lang="ts">
import { AUTHOR_NAME, authorReference } from '~/utils/authorEntity'
import { pageUrl } from '~/utils/pageSeo'
import { FAMILY_NAME, FAMILY_PAGE, FAMILY_SITES } from '~/utils/siteFamily'

const localePath = useLocalePath()

usePageSeo({
  path: FAMILY_PAGE,
  title: `${FAMILY_NAME}: Cambio Uruguay, Con la tuya, Trama y Antojo`,
  description:
    'Cuatro sitios independientes sobre Uruguay: cuánto cuestan las cosas, en qué gasta el Estado, cómo está la salud mental y dónde comer cada plato.',
  crumb: FAMILY_NAME,
  type: 'website',
  card: {
    title: FAMILY_NAME,
    subtitle: 'Cambio Uruguay, Con la tuya, Trama y Antojo',
    tag: 'CUATRO SITIOS',
  },
  graph: [
    {
      '@type': 'CollectionPage',
      name: FAMILY_NAME,
      url: pageUrl(FAMILY_PAGE),
      inLanguage: 'es-UY',
      author: authorReference(),
      hasPart: FAMILY_SITES.map(site => ({
        '@type': 'WebSite',
        name: site.name,
        url: site.href,
        author: authorReference(),
      })),
    },
  ],
})
</script>

<style scoped>
.family-page__lead {
  max-width: 65ch;
  font-size: var(--cu-font-lead);
  line-height: 1.6;
}

.family-page__sites {
  display: grid;
  gap: 16px;
  margin-bottom: 40px;
}

/* Four of the same size: none of them is the main one. */
.family-page__site {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 20px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
  background: rgb(var(--v-theme-surface));
}

.family-page__site > :not(a) {
  margin: 0;
}

.family-page__question {
  font-weight: 700;
}

.family-page__site > a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin-top: auto;
  color: rgb(var(--v-theme-link));
  font-weight: 700;
  overflow-wrap: anywhere;
}

.family-page__crossings {
  display: grid;
  gap: 24px;
}

.family-page__crossings p {
  margin: 4px 0 0;
}

@media (min-width: 600px) {
  .family-page__sites {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
