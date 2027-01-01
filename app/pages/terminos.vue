<!-- app/pages/terminos.vue -->
<template>
  <div class="legal-page">
    <VContainer>
      <PageHead
        :eyebrow="t('legal.termsNav')"
        icon="mdi-file-document-outline"
        :title="t('legal.terms.h1')"
      >
        <template #after>
          <p class="text-caption text-medium-emphasis mb-0">
            Última actualización: {{ lastUpdatedDisplay }}
          </p>
        </template>
      </PageHead>

      <VRow justify="center">
        <VCol cols="12" md="9" lg="8">
          <section class="mb-8">
            <p class="legal-prose text-body-1 text-grey-lighten-1">
              Al usar Cambio Uruguay aceptás estos términos. Si no estás de acuerdo, por favor no
              utilices el sitio.
            </p>
          </section>

          <section class="mb-8">
            <h2 class="cu-section-title mb-3">1. Qué es Cambio Uruguay</h2>
            <p class="legal-prose text-body-1 text-grey-lighten-1">
              Cambio Uruguay es una plataforma informativa y gratuita que reúne y compara
              cotizaciones de divisas publicadas por el Banco Central del Uruguay y por casas de
              cambio. No somos una casa de cambio, no operamos divisas ni intermediamos
              transacciones.
            </p>
          </section>

          <section class="mb-8">
            <h2 class="cu-section-title mb-3">2. Las cotizaciones son informativas</h2>
            <p class="legal-prose text-body-1 text-grey-lighten-1">
              Las cotizaciones, indicadores y cálculos que mostramos tienen carácter exclusivamente
              informativo y de referencia. Pueden tener demoras o diferencias respecto del precio
              real de cada entidad en el momento de operar. No constituyen asesoramiento financiero,
              de inversión ni de ningún otro tipo. Verificá siempre el precio final directamente con
              la casa de cambio o entidad antes de operar.
            </p>
          </section>

          <section class="mb-8">
            <h2 class="cu-section-title mb-3">3. Limitación de responsabilidad</h2>
            <p class="legal-prose text-body-1 text-grey-lighten-1">
              El sitio se ofrece «tal cual». En la medida que la ley lo permita, no nos
              responsabilizamos por decisiones tomadas en base a la información del sitio, ni por
              errores, interrupciones o falta de disponibilidad del servicio.
            </p>
          </section>

          <section class="mb-8">
            <h2 class="cu-section-title mb-3">4. Uso aceptable</h2>
            <p class="legal-prose text-body-1 text-grey-lighten-1">
              Te comprometés a no usar el sitio de forma que afecte su funcionamiento, vulnere
              derechos de terceros o infrinja la ley, incluido el raspado masivo que degrade el
              servicio. Para acceso a datos de forma programática ofrecemos una API pública.
            </p>
          </section>

          <section class="mb-8">
            <h2 class="cu-section-title mb-3">5. Propiedad intelectual</h2>
            <p class="legal-prose text-body-1 text-grey-lighten-1">
              La marca, el diseño y el contenido editorial de Cambio Uruguay pertenecen a sus
              autores. Las cotizaciones provienen de sus fuentes respectivas. Podés compartir
              enlaces al sitio y usar nuestro widget de cotización con la atribución
              correspondiente.
            </p>
          </section>

          <section class="mb-8">
            <h2 class="cu-section-title mb-3">6. Publicidad y enlaces de terceros</h2>
            <p class="legal-prose text-body-1 text-grey-lighten-1">
              El sitio puede mostrar publicidad (por ejemplo, Google AdSense) y enlaces a sitios de
              terceros. No controlamos ni respaldamos su contenido y no somos responsables de ellos.
            </p>
            <p class="legal-prose text-body-1 text-grey-lighten-1 mt-3">
              <strong>Aporte para navegar sin anuncios.</strong> Desde
              <!-- eslint-disable-next-line vue/max-attributes-per-line -->
              <NuxtLink :to="localePath('/cuenta/sin-publicidad')" class="legal-link cu-link"
                >Navegá sin anuncios</NuxtLink
              >
              podés hacer un aporte único o uno mensual. El beneficio queda en una cuenta del sitio
              (no de invitado) y vale en todos los dispositivos donde inicies sesión con ella. Esa
              página detalla el precio y qué incluye cada plan.
            </p>
            <BulletList class="legal-prose text-body-1 text-grey-lighten-1 mt-3">
              <li>
                <strong>Aporte único:</strong> dura {{ AD_FREE_MONTHS }} meses desde que se acredita
                (o desde que termina el período anterior, si todavía tenías uno), o
                {{ AD_FREE_FOUNDER_ONCE.months }} si lo hiciste con la oferta de socio fundador. No
                se renueva y no hay cobros automáticos.
              </li>
              <li>
                <strong>Aporte mensual:</strong> es una suscripción. Mercado Pago o PayPal te cobra
                el plan que elegiste todos los meses hasta que la canceles. Podés cancelarla cuando
                quieras, desde esa misma página o desde el medio de pago: no se te cobra más y lo
                que ya pagaste sigue hasta el final de su mes.
              </li>
            </BulletList>
            <p class="legal-prose text-body-1 text-grey-lighten-1 mt-3">
              El pago lo procesan Mercado Pago o PayPal con sus propios términos. Un aporte devuelto
              o desconocido ante el banco termina su período.
            </p>
            <p id="arrepentimiento" class="legal-prose text-body-1 text-grey-lighten-1 mt-3">
              <strong>Si te arrepentís.</strong> Podés solicitar la devolución completa con el
              <!-- eslint-disable-next-line vue/max-attributes-per-line -->
              <NuxtLink :to="localePath(WITHDRAWAL_PATH)" class="legal-link cu-link"
                ><span lang="es" translate="no">{{ WITHDRAWAL_LABEL }}</span></NuxtLink
              >
              o escribiendo a contacto (Ley 17.250, artículo 16). Tenés 10 días corridos si pagaste
              desde el 1/1/2027, o 5 días hábiles si pagaste antes. Una persona revisa la solicitud
              de devolución y hace el reembolso a mano.
            </p>
          </section>

          <section class="mb-8">
            <h2 class="cu-section-title mb-3">7. Privacidad</h2>
            <p class="legal-prose text-body-1 text-grey-lighten-1">
              El tratamiento de tus datos se rige por nuestra
              <!-- eslint-disable-next-line vue/max-attributes-per-line -->
              <NuxtLink :to="localePath('/privacidad')" class="legal-link cu-link"
                >Política de Privacidad</NuxtLink
              >.
            </p>
          </section>

          <section class="mb-8">
            <h2 class="cu-section-title mb-3">8. Cambios y ley aplicable</h2>
            <p class="legal-prose text-body-1 text-grey-lighten-1">
              Podemos actualizar estos términos; los cambios se publican en esta página. Estos
              términos se rigen por las leyes de la República Oriental del Uruguay.
            </p>
          </section>
        </VCol>
      </VRow>
    </VContainer>
  </div>
</template>

<script setup lang="ts">
import { AD_FREE_FOUNDER_ONCE, AD_FREE_MONTHS } from '~/utils/adFree'
import { WITHDRAWAL_LABEL, WITHDRAWAL_PATH } from '~/utils/withdrawal'

const { t, locale } = useI18n()
const localePath = useLocalePath()

const LAST_UPDATED = '2026-12-31'
const lastUpdatedDisplay = computed(() =>
  new Date(LAST_UPDATED).toLocaleDateString(dateLocale(locale.value), {
    timeZone: siteTimeZone(LAST_UPDATED),
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
)

const canonicalUrl = 'https://cambio-uruguay.com/terminos'

defineOgImageComponent('Cambio', {
  title: () => t('legal.terms.h1'),
  subtitle: 'Cambio Uruguay',
  tag: 'TERMINOS',
  locale: locale.value as 'es' | 'en' | 'pt',
})

useSeoMeta({
  title: () => t('legal.terms.metaTitle'),
  description: () => t('legal.terms.metaDescription'),
  ogTitle: () => t('legal.terms.metaTitle'),
  ogDescription: () => t('legal.terms.metaDescription'),
  ogType: 'website',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
})

// Same gap as /privacidad: canonical present, structured data missing. The
// `dateModified` matters here too — terms without a visible last-changed date
// read as abandoned.
useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebPage',
            '@id': canonicalUrl,
            url: canonicalUrl,
            name: t('legal.terms.h1'),
            description: t('legal.terms.metaDescription'),
            dateModified: LAST_UPDATED,
            inLanguage: locale.value,
            isPartOf: { '@type': 'WebSite', url: 'https://cambio-uruguay.com' },
          },
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Cambio Uruguay',
                item: 'https://cambio-uruguay.com',
              },
              { '@type': 'ListItem', position: 2, name: t('legal.terms.h1'), item: canonicalUrl },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
.legal-prose {
  line-height: 1.75;
}
.legal-link:hover {
  text-decoration: var(--cu-link-hover, underline);
}
</style>
