<template>
  <div class="home-container">
    <!-- Hero Section -->
    <section class="hero-section">
      <VContainer>
        <VRow justify="center" align="center" class="min-height-hero">
          <VCol cols="12" class="hero-col">
            <div class="hero-content">
              <h1 class="hero-title hero-anim">
                {{ t('simpleTitle') }}
              </h1>
              <!-- Second in the HTML; on a phone it is painted after the ranking (`order`). -->
              <p class="hero-subtitle hero-anim">
                {{ t('simpleSubtitle') }}
              </p>

              <!-- The question (sell or buy, how much, which currency) and, next to it, where to do
                   it. On a phone one follows the other and the first casa shows without scrolling. -->
              <div class="hero-desk">
                <VCard
                  class="exchange-card hero-anim pa-4 pa-md-6"
                  role="group"
                  :aria-labelledby="deskTitleId"
                >
                  <h2 :id="deskTitleId" class="d-sr-only">{{ t('quickExchange') }}</h2>

                  <VBtnToggle
                    :model-value="intentIsSellingSubject ? 'sell' : 'buy'"
                    mandatory
                    color="primary"
                    class="cu-btn-grid"
                    :aria-label="t('whereToChange.operation')"
                    data-tour="currencies"
                    @update:model-value="setOperation"
                  >
                    <VBtn value="sell" data-testid="operation-sell">
                      {{ ht(isDollar ? 'sellDollars' : 'sellCode', { code: subjectCode }) }}
                    </VBtn>
                    <VBtn value="buy" data-testid="operation-buy">
                      {{ ht(isDollar ? 'buyDollars' : 'buyCode', { code: subjectCode }) }}
                    </VBtn>
                  </VBtnToggle>

                  <div class="desk-fields">
                    <VTextField
                      :model-value="amountDisplay"
                      hide-details
                      :label="
                        selectedCurrency === subjectCode
                          ? t('whereToChange.amount')
                          : ht('amountIn', { code: selectedCurrency })
                      "
                      type="text"
                      inputmode="decimal"
                      class="amount-input"
                      data-testid="amount-input"
                      data-tour="amount"
                      @update:model-value="onAmountTyped"
                    >
                      <!-- "I have 4.000 pesos": the same operation with the amount written in the
                           other currency. -->
                      <template v-if="counterCode === 'UYU'" #append-inner>
                        <VBtn
                          icon="mdi-swap-horizontal"
                          variant="text"
                          color="link"
                          size="44"
                          class="amount-input__swap"
                          data-testid="swap-btn"
                          :aria-label="ht('writeIn', { code: selectedTargetCurrency })"
                          :title="ht('writeIn', { code: selectedTargetCurrency })"
                          @click="swapAmountCurrency"
                        />
                      </template>
                    </VTextField>
                    <VSelect
                      :model-value="subjectCode"
                      hide-details
                      :items="subjectOptions"
                      :label="t('whereToChange.currency')"
                      class="currency-select"
                      @update:model-value="setSubject"
                    >
                      <template #selection="{ item }">
                        {{ subjectCode }}
                        <span class="d-sr-only">{{ item.title }}</span>
                      </template>
                    </VSelect>
                  </div>

                  <!-- Quick amounts: one row, which fits at 320 px. -->
                  <div class="preset-chips d-flex ga-2">
                    <VChip
                      v-for="preset in presetAmounts"
                      :key="`preset-${preset}`"
                      size="small"
                      variant="outlined"
                      color="link"
                      class="preset-chip"
                      :data-testid="`preset-${preset}`"
                      @click="setPresetAmount(preset)"
                    >
                      {{ formatAmount(preset, 0) }}
                    </VChip>
                  </div>

                  <LoadingState
                    v-if="initialLoading"
                    variant="block"
                    min-height="92px"
                    :label="`${t('loading')}…`"
                  />
                  <!-- The result follows every keystroke, tap and pick (Clarity, 15-29/11/2026: 17 of
                       28 recorded converters tapped the old button after each change). -->
                  <div
                    v-else-if="hasConversionRate"
                    class="conversion-result"
                    aria-live="polite"
                    data-tour="result"
                    data-testid="conversion-result"
                  >
                    <p class="conversion-result__note">
                      {{ resultLabel }}
                      <StaleRateChip :entry="selectedQuoteFrozen" dense class="ml-1" />
                    </p>
                    <div class="conversion-result__line">
                      <strong class="conversion-result__amount" data-testid="result-amount">{{
                        formatConverterAmount(resultAmount, selectedTargetCurrency)
                      }}</strong>
                      <VBtn
                        icon="mdi-content-copy"
                        variant="text"
                        color="link"
                        size="44"
                        class="copy-result-btn"
                        :aria-label="t('quickExchangeCopy')"
                        :title="t('quickExchangeCopy')"
                        @click="copyResult"
                      />
                    </div>
                    <p v-if="showSavings" class="conversion-result__note">{{ savingsText }}</p>
                  </div>
                  <VAlert v-else type="info" density="compact" data-testid="conversion-unavailable">
                    {{ t('whereToChange.noData') }}
                  </VAlert>
                </VCard>

                <div class="hero-ranking">
                  <div
                    v-if="!initialLoading"
                    id="donde-conviene"
                    class="best-rates-grid"
                    data-tour="ranking"
                  >
                    <VBtn
                      ref="filtersButton"
                      variant="text"
                      color="link"
                      prepend-icon="mdi-tune-variant"
                      class="filters-btn"
                      aria-haspopup="dialog"
                      :aria-expanded="filtersOpen"
                      data-testid="home-filters-trigger"
                      data-tour="filters"
                      @click="filtersOpen = true"
                    >
                      {{ activeFilters ? `${ht('filters')} (${activeFilters})` : ht('filters') }}
                    </VBtn>
                    <!-- Both rankings are in the HTML with their links; «Vendo» / «Compro» says which
                         one is on screen. -->
                    <HomeRateRanking
                      v-for="ranking in rankings"
                      v-show="ranking.selling === intentIsSellingSubject"
                      :key="ranking.key"
                      :title="ranking.title"
                      :rates="ranking.rates"
                      :code="subjectCode"
                      :amount="comparisonSubjectAmount"
                      :selling="ranking.selling"
                      :data-testid="`home-ranking-${ranking.key}`"
                    />
                  </div>

                  <VAlert
                    v-if="hasMarketFilter && !initialLoading && !hasRanking"
                    type="info"
                    density="comfortable"
                    class="mt-4"
                    data-testid="home-filter-empty"
                  >
                    {{ marketFilterEmptyText }}
                  </VAlert>
                  <p v-if="hasMarketFilter" class="desk-note" data-testid="home-filter-notice">
                    {{ t('marketFilter.notice', { count: filteredExchangeData.length }) }}
                    <a href="#" class="desk-note__reset" @click.prevent="clearFilters">{{
                      t('marketFilter.reset')
                    }}</a>
                  </p>

                  <RateComparisonContext
                    :amount="comparisonSubjectAmount"
                    :currency="subjectCode"
                    :excluded-count="recommendationExcludedCount"
                    :selected-off-market="selectedQuoteOffMarket"
                  />
                  <p v-if="hasConversionRate" class="desk-note">
                    1 <span data-testid="from-currency">{{ selectedCurrency }}</span> =
                    {{
                      effectiveRate < 1 ? formatAmount(effectiveRate, 4) : fmtRate(effectiveRate)
                    }}
                    <span data-testid="to-currency">{{ selectedTargetCurrency }}</span>
                    · {{ t('converterLive.hint') }}
                  </p>
                </div>
              </div>

              <HomeMarketFilters
                v-model:open="filtersOpen"
                :channel="channelFilter"
                :department="departmentFilter"
                :departments="departmentOptions"
                :house="selectedExchangeHouseInput"
                :houses="exchangeHouseOptions"
                :counter="counterCode"
                :counters="counterOptions"
                :hide-frozen="hideFrozen"
                :frozen-count="frozenInView"
                @channel="onChannelChange"
                @department="onDepartmentChange"
                @house="selectedExchangeHouseInput = $event || 'best'"
                @counter="setCounter"
                @frozen="toggleHideFrozen"
                @clear="clearFilters"
              />

              <!-- Copy confirmation snackbar -->
              <VSnackbar v-model="copySnackbar" color="success" :timeout="2000" location="bottom">
                <VIcon start>mdi-check-circle</VIcon>
                {{ t('quickExchangeCopied') }}
              </VSnackbar>

              <!-- What used to stand above the converter (provenance, the dollar's day, the tour) and
                   what already stood below it. -->
              <div class="hero-more">
                <!-- La Rambla de Montevideo grabada como la viñeta de un billete
                     (public/img/grabados/, DESIGN.md → Engraving). Decoration only: a CSS mask
                     painted in the theme's link ink, behind the copy, sized and placed in px from the
                     top of this band so no change in its height ever moves it. -->
                <div class="hero-engraving" aria-hidden="true" />

                <!-- Trust signals: BCU source, coverage, freshness, Trustpilot -->
                <TrustBar class="hero-trust hero-anim" />

                <div class="hero-more__pair">
                  <!-- Live USD rate band: momentum chip + sparkline. The server renders the card's
                       skeleton in its place, so the card does not pop in after hydration. The
                       entrance animation sits on this wrapper, which survives hydration: on the
                       swapped node it would run twice. -->
                  <div class="hero-live hero-anim">
                    <ClientOnly>
                      <DollarMomentum />
                      <template #fallback>
                        <DollarMomentumSkeleton />
                      </template>
                    </ClientOnly>
                  </div>

                  <!-- SSR-visible live answer to "¿a cuánto está el dólar hoy?" — plain
                       text (not hidden in the FAQ accordion) so AI Overviews/Gemini can
                       extract and cite the figure. -->
                  <p v-if="usdHeadline" class="hero-answer text-body-1">
                    {{ usdHeadline }}
                  </p>
                </div>

                <!-- Server-rendered: it reads only the shared rates the page already awaits, and
                     inside <ClientOnly> it appeared after hydration and pushed everything below. -->
                <SavingsHighlight class="hero-savings" />

                <div class="hero-actions">
                  <!-- Guided tour: loaded and started only from this button (driver.js is
                       imported inside start(), so the button itself renders on the server). -->
                  <SiteTour />
                  <ShareButtons />
                  <VBtn
                    :to="localePath('/avanzado')"
                    color="secondary"
                    variant="outlined"
                    size="large"
                    class="advanced-btn"
                  >
                    <VIcon start>mdi-cog</VIcon>
                    {{ t('viewAdvanced') }}
                  </VBtn>
                </div>
              </div>
            </div>
          </VCol>
        </VRow>
      </VContainer>
    </section>

    <!-- Top Exchange Houses Section -->
    <section class="top-exchanges-section">
      <VContainer>
        <VRow>
          <VCol cols="12" class="section-head mb-4 mb-sm-8">
            <h2 class="section-title">
              {{ t('topExchangeHouses') }}
            </h2>
            <p class="section-subtitle">
              {{ t('subtitle') }}
            </p>
          </VCol>
        </VRow>

        <VRow v-reveal.children>
          <VCol
            v-for="(exchange, i) in topExchanges"
            :key="exchange.origin"
            cols="6"
            sm="6"
            md="4"
            lg="3"
          >
            <nuxt-link
              class="d-flex w-100 h-100 text-decoration-none"
              :to="localePath(canonicalRoutePath(`/historico/${exchange.origin}/${exchange.code}`))"
            >
              <VCard variant="elevated" class="house-card pa-4 h-100 w-100">
                <div class="house-card__top">
                  <span class="house-rank" :class="i < 3 ? `house-rank--${i + 1}` : ''">{{
                    i + 1
                  }}</span>
                  <VChip
                    :color="exchange.isRegulated ? 'success' : 'warning'"
                    size="small"
                    variant="flat"
                    class="house-badge"
                  >
                    <VIcon start size="12">
                      {{ exchange.isRegulated ? 'mdi-shield-check' : 'mdi-alert-outline' }}
                    </VIcon>
                    {{ exchange.isRegulated ? 'BCU' : 'No BCU' }}
                  </VChip>
                </div>
                <h3 class="house-name">{{ exchange.name }}</h3>
                <div class="house-rate">{{ formatCurrency(exchange.rate) }}</div>
                <div class="house-meta">1 {{ exchange.code }}</div>
                <!-- The same warning as the converter's ranking: this list is sorted by price
                     too, so a board that stopped moving climbs it for the same reason. -->
                <StaleRateChip
                  :entry="frozenFor(exchange.origin, exchange.code, exchange.boardType)"
                  dense
                  class="house-stale mt-2"
                />
                <div class="house-cta">
                  {{ t('historico') }}
                  <VIcon size="14">mdi-arrow-right</VIcon>
                </div>
              </VCard>
            </nuxt-link>
          </VCol>
        </VRow>
      </VContainer>
    </section>

    <!-- The homepage's single manual promotion follows the main rate lookup. -->
    <VContainer class="home-slot">
      <!-- Labelled as advertising, so an ad-free account does not get it (utils/adFree.ts). -->
      <ConLaTuyaBanner v-if="viewerShowsAds(adFreeViewer)" />
      <!-- La fila patrocinada: un bloque APARTE del ranking de arriba, nunca dentro de
           topExchanges (el orden lo determina siempre el precio). Sin `sponsorships.homeRow` en
           runtimeConfig no deja ni un nodo en el DOM. -->
      <SponsoredCasaRow class="mt-4" />
    </VContainer>

    <!-- Nearby Casa Finder Banner - flagship tourist tool, links to the
         dedicated smart nearby-finder page. -->
    <section v-reveal class="nearby-finder-banner">
      <VContainer>
        <VCard variant="elevated" class="nearby-finder-card pa-6 pa-md-10" elevation="0">
          <img
            class="nearby-finder-art"
            src="/img/grabados/plano-ciudad-vieja.webp"
            alt=""
            width="720"
            height="480"
            loading="lazy"
            decoding="async"
          />
          <VRow align="center" class="nearby-finder-body">
            <VCol cols="12" md="8">
              <h2 class="nearby-finder-title mb-2">
                {{ t('nearbyCasas.homeBannerTitle') }}
              </h2>
              <p class="text-body-1 mb-0">{{ t('nearbyCasas.homeBannerSubtitle') }}</p>
            </VCol>
            <VCol cols="12" md="4" class="text-center text-md-end">
              <VBtn
                :to="localePath('/casa-de-cambio-cerca-de-mi')"
                color="primary"
                size="large"
                class="px-6"
              >
                <VIcon start>mdi-crosshairs-gps</VIcon>
                {{ t('nearbyCasas.homeBannerCta') }}
              </VBtn>
            </VCol>
          </VRow>
        </VCard>
      </VContainer>
    </section>

    <!-- La única unidad propia de la portada. La densidad de `/` es `light` (utils/ads.ts): una
         unidad. El cierre del layout no se dibuja en la portada (layouts/default.vue), así que ésta
         es esa una, en un corte de sección y no al pie: la portada es la página con más visitas del
         sitio y casi nadie llega hasta el final. Va después de las cotizaciones, el ranking de
         casas y el buscador de casas cercanas —lo que la visita vino a resolver— y nunca entre el
         conversor y su resultado. Reserva su alto y se colapsa si AdSense no tiene qué servir. -->
    <VContainer class="home-slot">
      <AdSlot placement="content-end" class="home-ad" />
    </VContainer>

    <!-- Promo video: the engraved street of exchange houses (PromoVideo.vue), plays once
         when it scrolls into view and rests on its last frame. Sits between the rates and
         the how-it-works steps so it reinforces "compare before you change" organically. -->
    <section v-reveal class="promo-section">
      <VContainer>
        <VRow justify="center">
          <VCol cols="12" md="10" lg="9" class="text-center mb-6">
            <h2 class="section-title">{{ t('promo.heading') }}</h2>
            <p class="section-subtitle">{{ t('promo.subtitle') }}</p>
          </VCol>
        </VRow>
        <PromoVideo :label="t('promo.heading')" />
        <div class="d-flex justify-center flex-wrap ga-3 mt-6 cu-actions">
          <VBtn :to="localePath('/comparar')" color="primary" variant="elevated" size="large">
            <VIcon start>mdi-chart-multiple</VIcon>
            {{ t('promo.cta') }}
          </VBtn>
          <VBtn :to="localePath('/analiticas')" color="primary" variant="outlined" size="large">
            <VIcon start>mdi-chart-timeline-variant-shimmer</VIcon>
            {{ t('rateAnalytics.nav') }}
          </VBtn>
        </div>
      </VContainer>
    </section>

    <!-- How It Works Section -->
    <section class="how-it-works-section section-band">
      <VContainer>
        <VRow>
          <VCol cols="12" class="section-head mb-4 mb-sm-8">
            <h2 class="section-title">
              {{ t('howItWorks') }}
            </h2>
          </VCol>
        </VRow>

        <VRow v-reveal.children class="steps-grid">
          <VCol v-for="(step, index) in steps" :key="index" cols="6" md="3">
            <div class="step-card">
              <div class="step-art">
                <img
                  :src="step.art"
                  alt=""
                  :width="step.artWidth"
                  :height="step.artHeight"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <h3 class="step-title">
                <span class="step-index">{{ index + 1 }}</span>
                {{ step.title }}
              </h3>
            </div>
          </VCol>
        </VRow>
      </VContainer>
    </section>

    <!-- Social proof: real Trustpilot reviews. Lazily mounted and self-removing
         on failure, so a third-party outage never leaves an empty box here. -->
    <TrustpilotReviews />

    <!-- Nos mencionaron en YouTube: el canal que nos citó y algunos de sus videos, con botón para
         suscribirse (utils/creatorVideos.ts). Reproductores diferidos: nada de YouTube hasta el play. -->
    <HomeCreatorMention />

    <!-- AI Insights Section -->
    <AIInsights />

    <!-- ¿Dónde cambiar? — AI-assisted "where to exchange" recommendation -->
    <WhereToChange />

    <!-- Donation Card Component -->
    <DonationCard />

    <!-- Pillar Content Section: SEO-rich content about dólar en Uruguay -->
    <section class="pillar-content-section section-band">
      <VContainer>
        <VRow>
          <VCol cols="12" md="10" lg="8" class="mx-auto">
            <article class="pillar-article">
              <h2 class="section-title mb-6">
                {{ t('pillar.aboutTitle') }}
              </h2>
              <p class="text-body-1 text-grey-lighten-1 mb-6 pillar-text">
                {{ t('pillar.aboutDescription') }}
              </p>

              <h3 class="text-h5 font-weight-bold mb-4">
                {{ t('pillar.howToCompareTitle') }}
              </h3>
              <p class="text-body-1 text-grey-lighten-1 mb-6 pillar-text">
                {{ t('pillar.howToCompareDescription') }}
              </p>

              <h3 class="text-h5 font-weight-bold mb-4">
                {{ t('pillar.marketOverviewTitle') }}
              </h3>
              <p class="text-body-1 text-grey-lighten-1 mb-6 pillar-text">
                {{ t('pillar.marketOverviewDescription') }}
              </p>

              <h3 class="text-h5 font-weight-bold mb-4">
                {{ t('pillar.tipsTitle') }}
              </h3>
              <ul class="tips-list pa-0 mb-6">
                <li v-for="tipNum in 4" :key="tipNum" class="d-flex align-start mb-3">
                  <VIcon color="success" class="mr-3 mt-1">mdi-check-circle</VIcon>
                  <span class="text-body-1 text-grey-lighten-1">
                    {{ t(`pillar.tip${tipNum}`) }}
                  </span>
                </li>
              </ul>
            </article>
          </VCol>
        </VRow>
      </VContainer>
    </section>

    <!-- FAQ Section - data-grounded FAQ + single FAQPage JSON-LD via FaqBlock -->
    <FaqBlock
      v-if="homeFaqItems.length"
      class="faq-section section-band"
      :items="homeFaqItems"
      :heading="t('faq.title')"
    />

    <!-- Guías más leídas. La portada es la página con más tráfico del sitio y hasta el
         2026-09-30 sólo enlazaba páginas de datos: ni una guía, que es lo que la gente sigue
         leyendo después del dólar. La lista sale del ranking diario de GA4
         (`sitetoppages.guides`, ver docs/analytics/PAGE_RANKING.md), así que se actualiza sola.
         Sólo en español: las guías son páginas en español. En el HTML del servidor, para que los
         enlaces cuenten. -->
    <section v-if="homeGuides.length" class="home-guides-section">
      <VContainer>
        <VRow>
          <VCol cols="12" class="section-head mb-4 mb-sm-8">
            <h2 class="section-title">Las guías más leídas</h2>
            <p class="section-subtitle">
              Lo que más se consulta en Uruguay además del dólar, según las visitas de esta semana.
            </p>
          </VCol>
        </VRow>
        <VRow v-reveal.children>
          <VCol v-for="guide in homeGuides" :key="guide.path" cols="12" sm="6" md="4">
            <NuxtLink :to="guide.path" class="text-decoration-none">
              <VCard variant="elevated" class="internal-link-card pa-5 h-100" elevation="0">
                <h3 class="link-card__title mb-2">{{ prLabel(guide) }}</h3>
                <p class="text-body-2 text-grey-lighten-1 mb-0">
                  {{ topicOf(guide.path, t)?.section }}
                </p>
              </VCard>
            </NuxtLink>
          </VCol>
        </VRow>
        <VRow>
          <VCol cols="12" class="text-center">
            <NuxtLink to="/paginas-mas-visitadas" class="home-guides-more">
              Ver las 100 páginas más visitadas
            </NuxtLink>
          </VCol>
        </VRow>
      </VContainer>
    </section>

    <!-- Internal Linking Section - Topical Cluster Navigation -->
    <section class="internal-links-section">
      <VContainer>
        <VRow>
          <VCol cols="12" class="section-head mb-4 mb-sm-8">
            <h2 class="section-title">
              {{ t('pillar.relatedTitle') }}
            </h2>
          </VCol>
        </VRow>
        <VRow v-reveal.children>
          <VCol cols="12" sm="6" md="4" lg>
            <NuxtLink :to="localePath('/historico')" class="text-decoration-none">
              <VCard variant="elevated" class="internal-link-card pa-5 h-100" elevation="0">
                <h3 class="link-card__title mb-2">
                  <VIcon size="20" class="link-card__icon">mdi-chart-line</VIcon>
                  {{ t('historico') }}
                </h3>
                <p class="text-body-2 text-grey-lighten-1 mb-0">
                  {{ t('pillar.historicalLink') }}
                </p>
              </VCard>
            </NuxtLink>
          </VCol>
          <VCol cols="12" sm="6" md="4" lg>
            <NuxtLink :to="localePath('/sucursales')" class="text-decoration-none">
              <VCard variant="elevated" class="internal-link-card pa-5 h-100" elevation="0">
                <h3 class="link-card__title mb-2">
                  <VIcon size="20" class="link-card__icon">mdi-map-marker</VIcon>
                  {{ t('sucursalesMenu') }}
                </h3>
                <p class="text-body-2 text-grey-lighten-1 mb-0">
                  {{ t('pillar.branchesLink') }}
                </p>
              </VCard>
            </NuxtLink>
          </VCol>
          <VCol cols="12" sm="6" md="4" lg>
            <NuxtLink :to="localePath('/avanzado')" class="text-decoration-none">
              <VCard variant="elevated" class="internal-link-card pa-5 h-100" elevation="0">
                <h3 class="link-card__title mb-2">
                  <VIcon size="20" class="link-card__icon">mdi-cog</VIcon>
                  {{ t('avanzado') }}
                </h3>
                <p class="text-body-2 text-grey-lighten-1 mb-0">
                  {{ t('pillar.advancedLink') }}
                </p>
              </VCard>
            </NuxtLink>
          </VCol>
          <VCol cols="12" sm="6" md="4" lg>
            <NuxtLink :to="localePath('/cotizacion')" class="text-decoration-none">
              <VCard variant="elevated" class="internal-link-card pa-5 h-100" elevation="0">
                <h3 class="link-card__title mb-2">
                  <VIcon size="20" class="link-card__icon">mdi-currency-usd</VIcon>
                  {{ t('moneda') }}
                </h3>
                <p class="text-body-2 text-grey-lighten-1 mb-0">
                  {{ t('pillar.allCurrenciesLink') }}
                </p>
              </VCard>
            </NuxtLink>
          </VCol>
          <VCol cols="12" sm="6" md="4" lg>
            <NuxtLink :to="localePath('/indicadores')" class="text-decoration-none">
              <VCard variant="elevated" class="internal-link-card pa-5 h-100" elevation="0">
                <h3 class="link-card__title mb-2">
                  <VIcon size="20" class="link-card__icon">mdi-finance</VIcon>
                  {{ t('pillar.indicatorsTitle') }}
                </h3>
                <p class="text-body-2 text-grey-lighten-1 mb-0">
                  {{ t('pillar.indicatorsLink') }}
                </p>
              </VCard>
            </NuxtLink>
          </VCol>
        </VRow>
      </VContainer>
    </section>

    <!-- Casa hubs. /casa/[origin] is the page built to win the "cambio {casa}"
         brand query — tens of thousands of impressions — and it had almost no
         inbound internal links. Rendered from the SSR rate rows, so these links
         are in the server HTML, and every origin comes from live localData, so
         none of them can 404. -->
    <section v-if="hubCasas.length" v-reveal class="casa-hubs-section">
      <VContainer>
        <VRow>
          <VCol cols="12" class="text-center mb-6">
            <h2 class="text-h5 font-weight-bold">{{ t('home.casaHubsTitle') }}</h2>
            <p class="text-body-2 text-grey-lighten-1">{{ t('home.casaHubsSubtitle') }}</p>
          </VCol>
        </VRow>
        <div class="casa-hubs">
          <NuxtLink
            v-for="casa in hubCasas"
            :key="casa.origin"
            :to="localePath(`/casa/${casa.origin}`)"
            class="casa-hub-link"
          >
            {{ t('home.casaHubAnchor', { casa: casa.name }) }}
          </NuxtLink>
        </div>
      </VContainer>
    </section>

    <!-- Features Section -->
    <section class="features-section section-band">
      <VContainer>
        <VRow>
          <VCol cols="12" class="section-head mb-4 mb-sm-8">
            <h2 class="section-title">
              {{ t('whyChooseUs') }}
            </h2>
          </VCol>
        </VRow>
        <VRow v-reveal.children>
          <VCol v-for="feature in features" :key="feature.title" cols="12" sm="6" md="4">
            <VCard
              v-if="feature.title === t('feature5Title')"
              variant="elevated"
              class="feature-card pa-5 h-100 cursor-pointer"
              elevation="0"
              href="https://api.cambio-uruguay.com/api-docs"
              target="_blank"
              rel="noopener noreferrer"
              :ripple="true"
            >
              <div>
                <VIcon size="24" class="feature-card__icon mb-3">
                  {{ feature.icon }}
                </VIcon>
                <h3 class="link-card__title mb-2">
                  {{ feature.title }}
                </h3>
                <p class="text-body-2 text-grey-lighten-1 mb-3">
                  {{ feature.description }}
                </p>
                <VBtn color="primary" variant="outlined" size="small">
                  <VIcon start size="small">mdi-open-in-new</VIcon>
                  {{ t('apiDocumentation') }}
                </VBtn>
              </div>
            </VCard>
            <VCard
              v-else-if="feature.title === t('feature6Title')"
              variant="elevated"
              class="feature-card pa-5 h-100 cursor-pointer"
              elevation="0"
              href="https://github.com/eduair94/cambio-uruguay"
              target="_blank"
              rel="noopener noreferrer"
              :ripple="true"
            >
              <div>
                <VIcon size="24" class="feature-card__icon mb-3">
                  {{ feature.icon }}
                </VIcon>
                <h3 class="link-card__title mb-2">
                  {{ feature.title }}
                </h3>
                <p class="text-body-2 text-grey-lighten-1 mb-3">
                  {{ feature.description }}
                </p>
                <VBtn color="primary" variant="outlined" size="small">
                  <VIcon start size="small">mdi-open-in-new</VIcon>
                  {{ t('viewRepository') }}
                </VBtn>
              </div>
            </VCard>
            <VCard v-else variant="elevated" class="feature-card pa-5 h-100" elevation="0">
              <div>
                <VIcon size="24" class="feature-card__icon mb-3">
                  {{ feature.icon }}
                </VIcon>
                <h3 class="link-card__title mb-2">
                  {{ feature.title }}
                </h3>
                <p class="text-body-2 text-grey-lighten-1">
                  {{ feature.description }}
                </p>
              </div>
            </VCard>
          </VCol>
        </VRow>
      </VContainer>
    </section>

    <!-- Our own published assets. Not an "as featured in" claim: no third-party
         editorial mention exists yet. -->
    <EcosystemStrip />

    <!-- CTA Section -->
    <section class="cta-section on-dark">
      <VContainer>
        <VRow justify="center" align="center">
          <VCol cols="12" md="8" class="text-center">
            <h2 class="text-h6 text-sm-h4 font-weight-bold mb-4 text-white">
              {{ t('consultCurrentQuotes') }}
            </h2>
            <VBtn
              :to="localePath('/avanzado')"
              color="white"
              variant="elevated"
              size="x-large"
              class="text-primary font-weight-bold"
            >
              <VIcon start>mdi-chart-line</VIcon>
              {{ t('viewAdvanced') }}
            </VBtn>
          </VCol>
        </VRow>
      </VContainer>
    </section>
  </div>
</template>

<script setup lang="ts">
import { useLocalePath } from '#imports'
import { prLabel } from '~/utils/pageRanking'
import { viewerShowsAds } from '~/utils/adFree'
import { topicOf, type TopPageRow, type TopPagesSnapshot } from '~/utils/topPages'
import { computed, nextTick, onBeforeUnmount, onMounted, onServerPrefetch, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { HOME_FAQ_IDS, type FaqItem } from '~/utils/faqAnswers'
import { quotesForCurrency, rankUsableQuotes, type CurrencyCode } from '~/utils/currencyPages'
import {
  convert as convertAmount,
  formatAmount,
  currencyAmountSavings,
  parseAmount,
  round2,
  type RateRow,
} from '@/utils/conversion'
import { crownable } from '@/utils/marketOutlier'
import type { RankedRate } from '~/components/home/RateRanking.vue'
import { publicRates } from '@/utils/rateSource'
import {
  matchesChannel,
  normalizeChannelFilter,
  servesDepartment,
  type ExchangeChannelFilter,
} from '@/utils/exchangeChannel'
import { dedupeDepartmentNames, sameDepartment } from '@/utils/departments'
import { replaceQueryInPlace } from '@/utils/historyQuery'
import {
  formatConverterAmount,
  formatUyuCurrency,
  isSellingPair,
  keepCurrency,
  pairCounter,
  pairSubject,
  withAmountInOtherCurrency,
  withCounter,
  withOperation,
  withSubject,
  type ConverterPair,
} from '@/utils/homeConverter'

/** Cuántas guías muestra la portada. */
// An ad-free account (/cuenta/sin-publicidad) does not get the promotion labelled as advertising.
const adFreeViewer = useAdFreeViewer()
const HOME_GUIDES = 6

// Scroll reveals use the app-wide `v-reveal` directive (plugins/reveal.ts, on Motion). Until
// 2026-11-28 this page registered @vueuse/motion + popmotion (~30 KB) for itself, and its cards
// started hidden at mount, so a card already on screen blinked out and sprang back in.

// Interfaces
interface ExchangeItem {
  origin: string
  code: string
  buy: number
  sell: number
  type?: string
  isInterBank: boolean
  condition: string
  localData: {
    name?: string
    website?: string
    departments: string[]
    bcu?: boolean
  } | null
}

interface Step {
  title: string
  description: string
  /** An engraved vignette (public/img/grabados/), decorative: the title carries the step. */
  art: string
  artWidth: number
  artHeight: number
}

interface Feature {
  title: string
  description: string
  icon: string
  color: string
}

// Composables
const { t, locale } = useI18n()
/** The words of the converter itself (sell / buy, the result's line). */
const { t: ht } = useI18n({
  useScope: 'local',
  messages: {
    es: {
      sellDollars: 'Vendo dólares',
      buyDollars: 'Compro dólares',
      sellCode: 'Vendo {code}',
      buyCode: 'Compro {code}',
      amountIn: 'Monto en {code}',
      writeIn: 'Escribir el monto en {code}',
      filters: 'Filtros',
      getBest: 'Te dan, en la mejor',
      payBest: 'Pagás, en la mejor',
      needBest: 'Tenés que vender, en la mejor',
      getHouse: 'Te dan en {house}',
      payHouse: 'Pagás en {house}',
      needHouse: 'Tenés que vender en {house}',
      moreThanAverage: '{amount} más que el promedio',
      lessThanAverage: '{amount} menos que el promedio',
    },
    en: {
      sellDollars: 'Sell dollars',
      buyDollars: 'Buy dollars',
      sellCode: 'Sell {code}',
      buyCode: 'Buy {code}',
      amountIn: 'Amount in {code}',
      writeIn: 'Write the amount in {code}',
      filters: 'Filters',
      getBest: 'You get, at the best one',
      payBest: 'You pay, at the best one',
      needBest: 'You have to sell, at the best one',
      getHouse: 'You get at {house}',
      payHouse: 'You pay at {house}',
      needHouse: 'You have to sell at {house}',
      moreThanAverage: '{amount} more than the average',
      lessThanAverage: '{amount} less than the average',
    },
    pt: {
      sellDollars: 'Vendo dólares',
      buyDollars: 'Compro dólares',
      sellCode: 'Vendo {code}',
      buyCode: 'Compro {code}',
      amountIn: 'Valor em {code}',
      writeIn: 'Escrever o valor em {code}',
      filters: 'Filtros',
      getBest: 'Você recebe, na melhor',
      payBest: 'Você paga, na melhor',
      needBest: 'Você precisa vender, na melhor',
      getHouse: 'Você recebe em {house}',
      payHouse: 'Você paga em {house}',
      needHouse: 'Você precisa vender em {house}',
      moreThanAverage: '{amount} a mais que a média',
      lessThanAverage: '{amount} a menos que a média',
    },
  },
})
const deskTitleId = useId()
// Las pizarras que no se mueven, para poder advertirlo en la tarjeta que las publica como #1.
const { frozenFor } = useFrozenQuotes()

// "Ocultar pizarras congeladas": the reader's own choice, kept in this browser only. Off on the
// server and on a first visit, so the shared HTML never depends on it.
const HIDE_FROZEN_KEY = 'cu-hide-frozen'
const hideFrozen = ref(false)
onMounted(() => {
  try {
    hideFrozen.value = localStorage.getItem(HIDE_FROZEN_KEY) === '1'
  } catch {
    // Storage blocked: the filter still works for this visit.
  }
})
const toggleHideFrozen = () => {
  hideFrozen.value = !hideFrozen.value
  try {
    localStorage.setItem(HIDE_FROZEN_KEY, hideFrozen.value ? '1' : '0')
  } catch {
    // Storage blocked: nothing to remember.
  }
}
/** The rows the reader still wants to see: all of them, unless frozen boards are hidden. */
function withoutFrozen<T extends { origin?: string; code?: string; type?: string }>(
  rows: T[]
): T[] {
  if (!hideFrozen.value) return rows
  return rows.filter(row => !frozenFor(row.origin, row.code, row.type))
}
const localePath = useLocalePath()
// Shared, deduped exchange-rates fetch (the home trend modules use the same
// `useExchangeRates` cache key) — the calculator reads from it instead of
// issuing its own second identical request for the dataset.
const {
  rows: sharedRows,
  pending: sharedPending,
  realRows: sharedRealRows,
  ready: ratesReady,
} = useExchangeRates()
const route = useRoute()

// The instant of the server render, taken once and carried in the payload, so the server and the
// hydrating browser print the same date. `/` is cached at the edge for an hour: HTML rendered at
// 23:30 hydrates after midnight, and a `new Date()` read on each side wrote two different days
// into the hero answer (a hydration mismatch) and into the WebPage JSON-LD (unhead then appended a
// second block; see tests/unit/headHydrationParity.test.ts, which allows ONE clock-reading
// useState per page — the hero and the JSON-LD share this one).
const renderedAt = useState('home-rendered-at', () => Date.now()).value

// SSR-rendered, self-contained answer to "¿a cuánto está el dólar hoy?" so the
// figure is visible plain text (not only inside the FAQ accordion / schema),
// which AI Overviews and Gemini extract more readily. Built from the same
// SSR-friendly useExchangeRates data, public quotes only (no BCU/interbank).

// The casas we link to from the homepage. Derived from the SSR rate rows, so
// the links exist in the server HTML — `realExchangeData` is filled by a
// watcher, which would leave a crawler with an empty list. Names come from the
// payload's own localData, so an origin can never 404 the /casa validate hook,
// and publicRates has already dropped the BCU reference (it has no /casa page).
const hubCasas = computed(() => {
  const byOrigin = new Map<string, string>()
  for (const row of sharedRealRows.value ?? []) {
    if (row.code !== 'USD' || byOrigin.has(row.origin)) continue
    const name = (row as { localData?: { name?: string } }).localData?.name
    if (name && name.trim()) byOrigin.set(row.origin, name.trim())
  }
  return Array.from(byOrigin, ([origin, name]) => ({ origin, name })).sort((a, b) =>
    a.name.localeCompare(b.name, 'es')
  )
})

// One source of truth for the market's best public USD quotes. The visible
// headline and the ExchangeRateSpecification JSON-LD are both built from it, so
// the schema can never advertise a price the page does not show.
const usdQuotes = computed(() =>
  rankUsableQuotes(quotesForCurrency(sharedRealRows.value ?? [], 'USD'), 'USD')
)
const usdBestSell = computed(() => usdQuotes.value.find(q => q.bestSell)?.sell ?? null)
const usdBestBuy = computed(() => usdQuotes.value.find(q => q.bestBuy)?.buy ?? null)

// La respuesta del hero, en el idioma de la página (`home.heroAnswer`). Estaba escrita acá en
// castellano y /en y /pt la mostraban tal cual, y decía que los datos "se basan en el registro del
// BCU" cuando son las pizarras de cada casa. El separador decimal y la fecha siguen al idioma, igual
// que el título y la descripción del head.
const usdHeadline = computed<string | null>(() => {
  const quotes = usdQuotes.value
  if (usdBestSell.value === null || usdBestBuy.value === null) return null
  const lang = dateLocale(locale.value)
  const fmt = (n: number) =>
    n.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const date = new Date(renderedAt).toLocaleDateString(lang, {
    timeZone: 'America/Montevideo',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return t('home.heroAnswer', {
    date,
    sell: fmt(usdBestSell.value),
    buy: fmt(usdBestBuy.value),
    count: quotes.length,
  })
})

// Branded OG image with the live USD rate (og-rate route is cached 10 min).
const { data: ogRate } = await useFetch<{ buy: number | null; sell: number | null }>(
  '/api/og-rate',
  { default: () => ({ buy: null, sell: null }) }
)
defineOgImageComponent('Cambio', {
  // title/subtitle omitted → the OgImage component supplies localized defaults.
  rateBuy: ogRate.value?.buy ?? null,
  rateSell: ogRate.value?.sell ?? null,
  locale: locale.value as 'es' | 'en' | 'pt',
})

// Data-grounded FAQ embed (USD live answers + evergreen). FaqBlock renders the
// visible accordion and the single home FAQPage JSON-LD from these same items.
// Las guías más leídas (bloque de arriba). `transform` y no `pick`: la ruta devuelve `null` sin
// documento, y `pick` sobre `null` rompe; así el payload lleva sólo la lista.
const { data: topGuides } = await useFetch('/api/site-top-pages', {
  key: 'home-top-guides',
  transform: (doc: TopPagesSnapshot | null): TopPageRow[] => doc?.guides ?? [],
})
const homeGuides = computed(() =>
  locale.value === 'es' ? (topGuides.value || []).slice(0, HOME_GUIDES) : []
)

const { data: faqData } = await useFetch<{ generatedAt: string; items: FaqItem[] }>('/api/faq', {
  query: { lang: locale },
  default: () => ({ generatedAt: '', items: [] as FaqItem[] }),
})
const homeFaqItems = computed(() =>
  (faqData.value?.items ?? []).filter(i => (HOME_FAQ_IDS as readonly string[]).includes(i.id))
)

// localStorage key for form persistence
const STORAGE_KEY = 'cambio-uruguay-home-form'

// Interface for stored form data
interface StoredFormData {
  from: string
  to: string
  amount: number
  exchangeHouse: string
  dir: boolean
}

// Function to get stored form data
const getStoredFormData = (): StoredFormData | null => {
  if (typeof window === 'undefined') return null
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      return JSON.parse(stored)
    }
  } catch (e) {
    console.error('Error reading localStorage:', e)
  }
  return null
}

// Function to save form data to localStorage
const saveFormData = () => {
  if (typeof window === 'undefined') return
  try {
    const data: StoredFormData = {
      from: selectedCurrency.value,
      to: selectedTargetCurrency.value,
      amount: amount.value,
      exchangeHouse: selectedExchangeHouse.value,
      dir: isForward.value,
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch (e) {
    console.error('Error saving to localStorage:', e)
  }
}

// Initial values come from the query params or the defaults. The form saved in this browser is
// NOT read during setup: the server has no localStorage and its HTML (cached at the edge, shared
// by every visitor) carries the query/default form, so a returning visitor's first client render
// must match it or hydration throws the converter away. The saved form is applied in onMounted
// (`restoreStoredForm`), after hydration, for every field the URL does not set.
const queryString = (value: unknown): string | undefined =>
  typeof value === 'string' && value !== '' ? value : undefined

// The amount the URL asks for, or none.
const queryAmount = (): number | null => {
  const value = Number(route.query.amount)
  return value && value > 0 ? value : null
}

// Use input refs for v-models
const selectedCurrencyInput = ref(queryString(route.query.from) ?? 'USD')
const selectedTargetCurrencyInput = ref(queryString(route.query.to) ?? 'UYU')
// Numeric source of truth for the entered amount (kept as a number so all
// downstream math/toggling stays unchanged).
const amountInput = ref<number>(queryAmount() ?? 100)

// Text-field-facing buffer for the entered amount. Deliberately NOT formatted
// with es-UY thousands separators ("."), and never reformatted while the
// field has focus: any "." inserted into the text is ambiguous downstream,
// since parseAmount treats a lone "." as a decimal point when no "," is
// present (needed so plain JS-number strings like "1234.5" still parse). Two
// different bugs came from adding formatting back in:
//  1. Reformatting on every keystroke ("25000" -> "2.500" once it hit 4
//     digits) meant the next keystroke landed after the inserted dot, so
//     continuing to type got parsed as a decimal ("2.5000" -> 2.5).
//  2. A get/set computed swapped for a ref + `watch(amountDisplay, ...)`
//     still reparsed the text every time the display was reformatted
//     programmatically (blur, presets, direction toggle) - so blurring
//     "25000" produced "25.000", which the watcher immediately reparsed as
//     25 via the same dot-as-decimal ambiguity.
// The fix: never inject grouping into this field at all. Typing only ever
// updates amountInput from the raw, unmodified text (onAmountTyped); this
// import parseAmount handles at most a "," decimal, no grouping to sort out.
// programmatic writes (presets, direction toggle, initial load) set an
// unformatted digit string instead of calling formatAmount, so no "." is ever
// introduced.
const amountDisplay = ref<string>(plainAmountString(amountInput.value))

function plainAmountString(value: number): string {
  return value > 0 ? String(value) : ''
}

// Fired only by the field's own input event (user typing) - never by
// programmatic changes to amountDisplay.value, which don't re-trigger this.
function onAmountTyped(raw: string): void {
  amountDisplay.value = raw
  amountInput.value = parseAmount(raw)
}

// Quick preset amounts the user can tap to fill the field.
const presetAmounts: readonly number[] = [100, 500, 1000, 5000]
const setPresetAmount = (value: number): void => {
  amountInput.value = value
  amountDisplay.value = plainAmountString(value)
  updateExchange()
}

// Exchange house selector - 'best' means show best rate
const selectedExchangeHouseInput = ref(queryString(route.query.house) ?? 'best')
const selectedExchangeHouse = ref(selectedExchangeHouseInput.value)

// selectedCurrency, selectedTargetCurrency, and amount are refs, set manually on button click
const selectedCurrency = ref(selectedCurrencyInput.value)
const selectedTargetCurrency = ref(selectedTargetCurrencyInput.value)
const amount = ref(amountInput.value)

const initialLoading = ref<boolean>(true)
const realExchangeData = ref<any[]>([])
const availableCurrencies = ref<string[]>(['USD', 'ARS', 'BRL', 'EUR', 'UYU'])

// Online / presencial market view. `online` = you must hold an account at the
// institution (eBROU, bank TRANSFERENCIA, Prex, OCA); `presencial` = a counter
// anyone can walk up to, which INCLUDES the branch board of a bank.
// Initialised from the `canal` query param so the choice is shareable.
const channelFilter = ref<ExchangeChannelFilter>(normalizeChannelFilter(route.query.canal))

// Department view. A rate two departments away is noise for someone deciding
// where to walk today, so the whole market view can be narrowed to the houses
// that actually operate where the person is. `TODOS` = the whole country.
const ALL_DEPARTMENTS = 'TODOS'
const departmentFilter = ref<string>(normalizeDepartmentFilter(route.query.dep))

function normalizeDepartmentFilter(value: unknown): string {
  return typeof value === 'string' && value.trim() ? value.trim() : ALL_DEPARTMENTS
}

// Departments the live payload knows about, collapsed to one entry each: the
// houses spell four of them both with and without accents.
const departmentOptions = computed(() => {
  const raw: string[] = []
  for (const item of realExchangeData.value) {
    const depts = item.localData?.departments
    if (depts?.length) raw.push(...depts)
  }
  return [
    { title: t('departmentFilter.all'), value: ALL_DEPARTMENTS },
    ...dedupeDepartmentNames(raw).map(name => ({ title: titleCaseDepartment(name), value: name })),
  ]
})

// A `?dep=` that names no real department would otherwise pin the page to an
// empty market forever, with an empty state blaming a place that does not
// exist. Resolve it against the live list (slug-based, so `?dep=paysandu` and
// `?dep=PAYSANDÚ` both land), and fall back to the whole country if it is junk.
const reconcileDepartmentFilter = (options: typeof departmentOptions.value) => {
  if (options.length <= 1 || departmentFilter.value === ALL_DEPARTMENTS) return
  const match = options.find(
    o => o.value !== ALL_DEPARTMENTS && sameDepartment(o.value, departmentFilter.value)
  )
  departmentFilter.value = match ? match.value : ALL_DEPARTMENTS
}
watch(departmentOptions, reconcileDepartmentFilter)

/** `SAN JOSÉ` -> `San José`; the API stores departments uppercased. */
function titleCaseDepartment(name: string): string {
  return name
    .toLocaleLowerCase('es')
    .replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toLocaleUpperCase('es'))
}

// Every interactive list on the page (best-rates grid, top houses, house
// selector, converter) reads from this so the whole page reflects the active
// channel AND department consistently. The SSR headline/SEO rows use
// `sharedRealRows` instead and are intentionally left unfiltered — they must
// state the true market best for the country.
//
// Channel is matched per ROW (origin + type), not per origin: BROU quotes both
// a walk-in board (type '') and an account-only eBROU price, and they belong to
// different channels.
const filteredExchangeData = computed(() =>
  realExchangeData.value.filter(
    item =>
      matchesChannel(item.origin, item.type, channelFilter.value) &&
      (departmentFilter.value === ALL_DEPARTMENTS ||
        servesDepartment(
          item.origin,
          item.type,
          item.localData?.departments,
          departmentFilter.value
        ))
  )
)

/** True when the active filters left the selected house with nothing to show. */
const selectedHouseSurvivesFilters = () =>
  selectedExchangeHouse.value === 'best' ||
  filteredExchangeData.value.some(item => item.origin === selectedExchangeHouse.value)

/** Fall back to "best" when a specific house drops out of the active view. */
const dropSelectedHouseIfFilteredOut = () => {
  if (!selectedHouseSurvivesFilters()) {
    selectedExchangeHouse.value = 'best'
    selectedExchangeHouseInput.value = 'best'
  }
}

// Reconcile on data arrival too, not only on a filter click: a shared or
// hand-edited URL can carry an impossible combination (`?canal=presencial
// &house=prex` — a fintech has no counter quote), and the selector would sit
// on a house that contributes no rate to the page.
watch(filteredExchangeData, rows => {
  // An empty list means "not loaded yet", not "filtered to nothing"; dropping
  // the house then would clobber a perfectly good deep link on first paint.
  if (rows.length) dropSelectedHouseIfFilteredOut()
})

const trackChannel = useTrack()
// React to a channel change: drop a specific house that no longer has a quote
// in the active channel (falling back to "best") and reflect the choice in the URL; the converter
// and the ranking are computed from the filtered rows.
const onChannelChange = (value: ExchangeChannelFilter | null) => {
  // VBtnToggle emits null when the active button is re-clicked; keep the value.
  channelFilter.value = normalizeChannelFilter(value)
  dropSelectedHouseIfFilteredOut()
  trackChannel('channel_filter', { channel: channelFilter.value })
  updateQueryParams()
}

const onDepartmentChange = (value: string | null) => {
  departmentFilter.value = normalizeDepartmentFilter(value)
  dropSelectedHouseIfFilteredOut()
  trackChannel('department_filter', { department: departmentFilter.value })
  updateQueryParams()
}

/** Any narrowing active? Drives the "showing a slice of the market" notice. */
const hasMarketFilter = computed(
  () => channelFilter.value !== 'all' || departmentFilter.value !== ALL_DEPARTMENTS
)

// Empty state: name whichever filter emptied the view, so "no results" is
// actionable instead of looking like the site is broken.
const marketFilterEmptyText = computed(() => {
  const dept = departmentFilter.value !== ALL_DEPARTMENTS
  if (dept && channelFilter.value !== 'all') {
    return t('marketFilter.emptyBoth', {
      department: titleCaseDepartment(departmentFilter.value),
      channel: t(`channelFilter.${channelFilter.value}`),
    })
  }
  if (dept) {
    return t('marketFilter.emptyDepartment', {
      department: titleCaseDepartment(departmentFilter.value),
    })
  }
  return channelFilter.value === 'online'
    ? t('channelFilter.emptyOnline')
    : t('channelFilter.emptyPresencial')
})

const filtersOpen = ref(false)
// The dialog has no activator, so Vuetify gives the focus back to nothing (the <body>): closing it
// with Esc, the cross or «Ver ranking» puts the reader back on the button that opened it.
const filtersButton = ref<{ $el: HTMLElement } | null>(null)
watch(filtersOpen, (open, was) => {
  if (was && !open) void nextTick(() => filtersButton.value?.$el.focus({ preventScroll: true }))
})
/** How many filters narrow what is on screen: the number on the «Filtros» button. */
const activeFilters = computed(
  () =>
    [
      channelFilter.value !== 'all',
      departmentFilter.value !== ALL_DEPARTMENTS,
      selectedExchangeHouse.value !== 'best',
      counterCode.value !== 'UYU',
      hideFrozen.value,
    ].filter(Boolean).length
)

/** "Ver todo el mercado": every filter off. */
const clearFilters = () => {
  channelFilter.value = 'all'
  departmentFilter.value = ALL_DEPARTMENTS
  selectedExchangeHouse.value = 'best'
  selectedExchangeHouseInput.value = 'best'
  if (hideFrozen.value) toggleHideFrozen()
  if (counterCode.value !== 'UYU') setCounter('UYU')
  else updateQueryParams()
}

// Popular currencies without flags - for autocomplete
const currencyOptions = computed(() => {
  return availableCurrencies.value.map(code => ({
    title: code ? code + ' - ' + t('codes.' + code) : '',
    value: code,
  }))
})

const subjectOptions = computed(() => currencyOptions.value.filter(o => o.value !== 'UYU'))
const counterOptions = computed(() =>
  currencyOptions.value.filter(o => o.value !== subjectCode.value)
)

// Exchange house options for autocomplete
const exchangeHouseOptions = computed(() => {
  // Get unique exchange houses from the data
  const houses = new Map<string, { origin: string; name: string }>()

  filteredExchangeData.value.forEach(item => {
    if (item.localData?.name && !houses.has(item.origin)) {
      houses.set(item.origin, {
        origin: item.origin,
        name: item.localData.name,
      })
    }
  })

  // Create options array with "Best rate" as first option
  const options = [
    {
      title: t('bestRate'),
      value: 'best',
    },
    ...Array.from(houses.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(house => ({
        title: house.name,
        value: house.origin,
      })),
  ]

  return options
})

// Get the name of the selected exchange house
const selectedExchangeHouseName = computed(() => {
  if (selectedExchangeHouse.value === 'best') return t('bestRate')
  const option = exchangeHouseOptions.value.find(opt => opt.value === selectedExchangeHouse.value)
  return option?.title || selectedExchangeHouse.value
})

const topExchanges = computed(() => {
  if (!filteredExchangeData.value.length || !selectedCurrency.value) return []

  const currencyData = filteredExchangeData.value.filter(
    item =>
      (item.code === selectedCurrency.value || item.code === selectedTargetCurrency.value) &&
      item.localData?.name &&
      (item.buy > 0 || item.sell > 0)
  )

  if (currencyData.length === 0) return []

  // Best first among the prices the site crowns (utils/marketOutlier.ts): sorted raw, "UYU → USD"
  // put the board frozen since July at 39,55 first while the converter above named another casa.
  // `type` is the house's side: what it pays (`buy`, the user sells) or charges (`sell`).
  const best = (code: string, type: 'buy' | 'sell') =>
    withoutFrozen(
      crownable(
        currencyData.filter(item => item.code === code),
        marketFor.value(code),
        code,
        type
      )
    ).map(item => ({
      source: item.localData?.name || item.origin,
      rate: item[type],
      type,
      origin: item.origin,
      name: item.localData.name,
      code: item.code,
      isRegulated: item.localData.bcu || false,
      // The board's own variant (counter, eBROU…), which is what the frozen report keys on;
      // `type` above is the side of the price.
      boardType: item.type || '',
    }))

  // The houses of the operation on screen: highest buy for a seller, lowest sell for a buyer.
  // A pair without pesos shows both legs (4 buy + 4 sell).
  const rates =
    counterCode.value === 'UYU'
      ? best(subjectCode.value, rankedSide.value)
      : [
          ...best(selectedCurrency.value, 'buy').slice(0, 4),
          ...best(selectedTargetCurrency.value, 'sell').slice(0, 4),
        ]

  return rates.slice(0, 8)
})

// Steps for how it works
// Each step has its engraving: the coins and notes, the ledger, the board of an exchange
// house, and a casa in the Ciudad Vieja. The intrinsic sizes are the files' own.
const steps = computed<Step[]>(() => [
  {
    title: t('step1'),
    description: t('step1'),
    art: '/img/grabados/paso-monedas.webp',
    artWidth: 375,
    artHeight: 257,
  },
  {
    title: t('step2'),
    description: t('step2'),
    art: '/img/grabados/paso-monto.webp',
    artWidth: 389,
    artHeight: 266,
  },
  {
    title: t('step3'),
    description: t('step3'),
    art: '/img/grabados/paso-pizarra.webp',
    artWidth: 350,
    artHeight: 317,
  },
  {
    title: t('step4'),
    description: t('step4'),
    art: '/img/grabados/paso-casa.webp',
    artWidth: 331,
    artHeight: 400,
  },
])

// Features
const features = computed<Feature[]>(() => [
  {
    title: t('feature1Title'),
    description: t('feature1Description'),
    icon: 'mdi-clock-outline',
    color: 'green',
  },
  {
    title: t('feature2Title'),
    description: t('feature2Description'),
    icon: 'mdi-bank-outline',
    color: 'blue',
  },
  {
    title: t('feature3Title'),
    description: t('feature3Description'),
    icon: 'mdi-currency-usd',
    color: 'orange',
  },
  {
    title: t('feature4Title'),
    description: t('feature4Description'),
    icon: 'mdi-heart-outline',
    color: 'red',
  },
  {
    title: t('feature5Title'),
    description: t('feature5Description'),
    icon: 'mdi-api',
    color: 'indigo',
  },
  {
    title: t('feature6Title'),
    description: t('feature6Description'),
    icon: 'mdi-github',
    color: 'grey',
  },
])

// (removed) legacy helpers replaced by dual sections

// `ExchangeItem` is structurally a superset of `RateRow` (origin/code/buy/sell),
// so the pure conversion module consumes the live data directly.
const rateRows = computed<RateRow[]>(() => filteredExchangeData.value as RateRow[])

// `forward`: the reader gives `amount` of the left currency. Back: they want that amount and the
// result is what it takes of the other one. Initialized from the query param dir=f|r (defaults to
// forward); the saved form, in onMounted.
const isForward = ref(true)
if (typeof route.query.dir === 'string') {
  const lower = route.query.dir.toLowerCase()
  isForward.value = !(lower === 'r' || lower === 'reverse' || lower === '0' || lower === 'false')
}

/** The applied pair, and what the form says about it (utils/homeConverter.ts). */
const pair = computed<ConverterPair>(() => ({
  from: selectedCurrency.value,
  to: selectedTargetCurrency.value,
  forward: isForward.value,
}))
const subjectCode = computed(() => pairSubject(pair.value))
const counterCode = computed(() => pairCounter(pair.value))
const intentIsSellingSubject = computed(() => isSellingPair(pair.value))
const isDollar = computed(() => subjectCode.value === 'USD')

// Core math comes from the pure util (unit-tested). Judged against the whole market: a department
// or a channel alone is too few boards to tell a frozen one (utils/marketOutlier.ts).
const conversion = computed(() =>
  convertAmount(
    rateRows.value,
    Number(amount.value),
    selectedCurrency.value,
    selectedTargetCurrency.value,
    selectedExchangeHouse.value,
    realExchangeData.value as RateRow[]
  )
)
/** Units of the right currency per unit of the left one, at the price of this direction. */
const effectiveRate = computed(() => {
  const { rate, reverseRate } = conversion.value
  if (isForward.value) return rate
  return reverseRate > 0 ? 1 / reverseRate : 0
})
const hasConversionRate = computed(() => effectiveRate.value > 0)
const resultAmount = computed(() => round2(Number(amount.value) * effectiveRate.value))

/** "Te dan", "Pagás" or "Tenés que vender", at the best house or at the one picked. */
const resultLabel = computed(() => {
  const verb = isForward.value
    ? 'get'
    : selectedCurrency.value === subjectCode.value
      ? 'pay'
      : 'need'
  return selectedExchangeHouse.value === 'best'
    ? ht(`${verb}Best`)
    : ht(`${verb}House`, { house: selectedExchangeHouseName.value })
})

// All house comparisons use the same quantity of the foreign currency, whichever side of the
// converter holds the pesos.
const comparisonSubjectAmount = computed(() => {
  if (!hasConversionRate.value || counterCode.value !== 'UYU') return 0
  return selectedCurrency.value === subjectCode.value ? Number(amount.value) : resultAmount.value
})

/** The side the ranking crowns: selling dollars, the houses' buy price. */
const rankedSide = computed<'buy' | 'sell'>(() => (intentIsSellingSubject.value ? 'buy' : 'sell'))

// How many boards of this currency the ranking leaves out (the site's one crown rule,
// utils/marketOutlier.ts), so the reader is told rather than left to wonder.
const recommendationExcludedCount = computed(() => {
  const code = subjectCode.value
  const side = rankedSide.value
  const items = filteredExchangeData.value.filter(
    row => row.code === code && row.localData?.name && (row[side] ?? 0) > 0
  )
  if (!items.length) return 0
  return items.length - crownable(items, marketFor.value(code), code, side).length
})

const selectedHouseQuote = computed(() => {
  if (selectedExchangeHouse.value === 'best') return null
  const side = rankedSide.value
  return (
    filteredExchangeData.value
      .filter(
        row =>
          row.origin === selectedExchangeHouse.value &&
          row.code === subjectCode.value &&
          (row[side] ?? 0) > 0
      )
      .sort((a, b) => (side === 'buy' ? b.buy - a.buy : a.sell - b.sell))[0] ?? null
  )
})
const selectedQuoteFrozen = computed(() => {
  const row = selectedHouseQuote.value
  return row ? frozenFor(row.origin, row.code, row.type) : null
})
const selectedQuoteOffMarket = computed(() => {
  const row = selectedHouseQuote.value
  if (!row) return false
  return !crownable([row], marketFor.value(row.code), row.code, rankedSide.value).length
})

// Savings of the best rate vs. the market average for the subject currency.
// Only meaningful when one side is UYU and there are >= 2 quotes to average.
const savingsInfo = computed(() =>
  currencyAmountSavings(
    rateRows.value,
    subjectCode.value,
    comparisonSubjectAmount.value,
    intentIsSellingSubject.value ? 'sell' : 'buy',
    realExchangeData.value as RateRow[]
  )
)
const showSavings = computed(
  () =>
    savingsInfo.value.savings > 0 &&
    selectedExchangeHouse.value === 'best' &&
    (selectedCurrency.value === 'UYU' || selectedTargetCurrency.value === 'UYU')
)
const savingsText = computed(() => {
  const saved = { amount: formatCurrency(savingsInfo.value.savings) }
  // Next to a figure in pesos, the same figure against the average; next to one in dollars, the
  // pesos saved.
  if (selectedCurrency.value !== subjectCode.value) return t('quickExchangeSavings', saved)
  return ht(intentIsSellingSubject.value ? 'moreThanAverage' : 'lessThanAverage', saved)
})

// Copy-result-to-clipboard with a confirmation snackbar.
const copySnackbar = ref(false)
const copyResult = async (): Promise<void> => {
  const text = formatConverterAmount(resultAmount.value, selectedTargetCurrency.value)
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(text)
    }
    copySnackbar.value = true
  } catch (e) {
    console.error('Clipboard copy failed:', e)
  }
}

// The prices the site refuses to crown (utils/marketOutlier.ts) are judged on the whole market of
// each currency, one board per house, one side at a time: the "best to buy" list put the board
// frozen since July at 39,55 first (2026-11-11), and a department or a channel alone is too few
// boards to tell.
const marketFor = computed(() => {
  const cache = new Map<string, ReturnType<typeof quotesForCurrency>>()
  return (code: string) => {
    if (!cache.has(code)) {
      cache.set(code, quotesForCurrency(realExchangeData.value as any, code as CurrencyCode))
    }
    return cache.get(code)!
  }
})

/** The four best houses of the subject currency on one side of their board. */
const topRates = (side: 'buy' | 'sell'): RankedRate[] => {
  const code = subjectCode.value
  const items = filteredExchangeData.value.filter(
    item => item.code === code && item.localData?.name
  )
  return withoutFrozen(crownable(items, marketFor.value(code), code, side))
    .slice(0, 4)
    .map(item => ({
      origin: item.origin,
      source: item.localData?.name || item.origin,
      rate: item[side],
      // La punta importa: una casa puede tener el mostrador quieto y el eBROU moviendose.
      type: item.type || '',
      frozen: frozenFor(item.origin, code, item.type),
    }))
}

/** Both operations, always rendered: the one the reader did not pick is hidden, not absent. */
const rankings = computed(() =>
  [
    { key: 'sell', selling: true, title: t('bestToSell'), rates: topRates('buy') },
    { key: 'buy', selling: false, title: t('bestToBuy'), rates: topRates('sell') },
  ]
    .filter(ranking => ranking.rates.length)
    .map(ranking => ({ ...ranking, title: `${ranking.title} ${subjectCode.value}` }))
)
const hasRanking = computed(() =>
  rankings.value.some(ranking => ranking.selling === intentIsSellingSubject.value)
)

// How many boards the two rankings would show that have not moved for days: the count on the
// "hide" switch, and the reason the switch appears at all.
const frozenInView = computed(() => {
  const code = subjectCode.value
  if (!code || !filteredExchangeData.value.length) return 0
  const items = filteredExchangeData.value.filter(
    item => item.code === code && item.localData?.name
  )
  const frozen = new Set<string>()
  for (const side of ['buy', 'sell'] as const) {
    for (const row of crownable(items, marketFor.value(code), code, side)) {
      if (frozenFor(row.origin, row.code, row.type)) frozen.add(`${row.origin}|${row.type || ''}`)
    }
  }
  return frozen.size
})

// What the form's controls do to the pair. They apply at once: no button, no wait.
const applyPair = (next: ConverterPair, amountFollows = false) => {
  // The amount is now written in the other currency: same operation, same money.
  if (amountFollows && next.from !== selectedCurrency.value) {
    applyForm() // what was typed a moment ago, still waiting for the live watcher
    if (resultAmount.value > 0) {
      amountInput.value = resultAmount.value
      amountDisplay.value = plainAmountString(amountInput.value)
    }
  }
  selectedCurrencyInput.value = next.from
  selectedTargetCurrencyInput.value = next.to
  isForward.value = next.forward
  updateExchange()
}
const setOperation = (value: unknown) => applyPair(withOperation(pair.value, value === 'sell'))
const setSubject = (code: string) => applyPair(withSubject(pair.value, code))
// Clearing the field is not a choice: the previous currency stays (utils/homeConverter.ts).
const setCounter = (code: string | null) =>
  applyPair(withCounter(pair.value, keepCurrency(code, counterCode.value, 'UYU')), true)
const swapAmountCurrency = () => applyPair(withAmountInOtherCurrency(pair.value), true)

// Methods
// One shared Intl.NumberFormat (utils/homeConverter.ts): the page built a new one on every call,
// ~15 per render, and each converter tap re-renders the whole page.
const formatCurrency = formatUyuCurrency

// Function to update query parameters
const updateQueryParams = () => {
  const query: Record<string, string | undefined> = {
    from: selectedCurrency.value,
    to: selectedTargetCurrency.value,
    amount: amount.value.toString(),
    dir: isForward.value ? undefined : 'r',
    house: selectedExchangeHouse.value === 'best' ? undefined : selectedExchangeHouse.value,
    canal: channelFilter.value === 'all' ? undefined : channelFilter.value,
    dep: departmentFilter.value === ALL_DEPARTMENTS ? undefined : departmentFilter.value,
  }

  // In place, not through the router: a `router.push` per tap recomputed every RouterLink of the
  // page, ran the route hooks and left one history entry per amount tried (utils/historyQuery.ts).
  // Nothing on this page reads `route.query` after setup. It does nothing when the URL already
  // says the same.
  replaceQueryInPlace(query)
}

// Apply the shared exchange dataset to the calculator's local state.
const applyExchangeData = (data: ExchangeItem[]) => {
  // Quote only public-obtainable rates: drop the BCU reference and the
  // interbank/wholesale types (INTERBANCARIO/PROMED.FONDO/CABLE) for every
  // currency — nobody can transact at those.
  realExchangeData.value = publicRates(data)

  // Extract available currencies, always including UYU (the base currency).
  const currencies = new Set<string>()
  data.forEach(item => currencies.add(item.code))
  currencies.add('UYU')
  availableCurrencies.value = Array.from(currencies).sort()
}

// Drive the calculator off the shared `useExchangeRates` fetch: populate when
// the rows arrive, and stop the loading state once the fetch settles (even if
// it returned empty, matching the previous error/finally behavior).
watch(
  [sharedRows, sharedPending] as const,
  ([rows, pending]) => {
    if (rows?.length || !pending) applyExchangeData((rows ?? []) as unknown as ExchangeItem[])
    if (!pending) initialLoading.value = false
  },
  { immediate: true }
)

// On the server that immediate watcher runs exactly once, and it ran before the rates request
// finished whenever that request was the slowest of the render (the three awaited useFetch above
// are other, faster endpoints): the edge-cached HTML then shipped the "Cargando..." spinner, no
// best-rate grid and none of the /historico links, and hydration swapped the whole card. Wait for
// the rows before rendering and apply them the same way the browser will on hydration — the two
// data watchers above (department spelling, a house the filters drop) run in the browser before
// the hydrating render, and a server watcher never re-runs, so they are applied here too.
onServerPrefetch(async () => {
  await ratesReady()
  applyExchangeData((sharedRows.value ?? []) as unknown as ExchangeItem[])
  reconcileDepartmentFilter(departmentOptions.value)
  if (filteredExchangeData.value.length) dropSelectedHouseIfFilteredOut()
  initialLoading.value = false
})

// Add cleanup to prevent memory leaks
onBeforeUnmount(() => {
  clearTimeout(liveTimer)
  // Clear large data arrays to help garbage collection
  if (realExchangeData.value.length > 0) {
    realExchangeData.value = []
  }
  if (availableCurrencies.value.length > 0) {
    availableCurrencies.value = []
  }
})

const trackConvert = useTrack()

// Copy the form into the applied state; the result and the rankings are computed from it. No
// tracking, no URL, no storage — restoring the saved form on mount uses it too, and that is not a
// conversion the visitor asked for.
const applyForm = () => {
  selectedCurrency.value = selectedCurrencyInput.value
  selectedTargetCurrency.value = selectedTargetCurrencyInput.value
  selectedExchangeHouse.value = selectedExchangeHouseInput.value
  amount.value = Number(amountInput.value) || 0
}

// GA4 `convert` once the reader settles, not per keystroke: typing "25000" is one conversion.
const CONVERT_TRACK_IDLE_MS = 1500
let convertTrackTimer: ReturnType<typeof setTimeout> | undefined

const updateExchange = () => {
  applyForm()
  updateQueryParams()
  // GA4: the converter is the core feature — track usage (currencies + whether a
  // specific house was picked) to see what people actually look up. The payload is read now; the
  // gtag call and the localStorage write wait for the next task, out of the tap, so the browser
  // paints the result first (each ran inside the click handler of a 1,072 ms tap at 4x CPU).
  const converted = {
    from: selectedCurrency.value,
    to: selectedTargetCurrency.value,
    house: selectedExchangeHouse.value || 'best',
  }
  setTimeout(() => saveFormData(), 0)
  clearTimeout(convertTrackTimer)
  convertTrackTimer = setTimeout(() => trackConvert('convert', converted), CONVERT_TRACK_IDLE_MS)
}

// The converter is live: every change of amount, currency or house recomputes the result and the
// ranking below it (Clarity 15-29/11/2026: readers typed, tapped the button, typed again; the swap
// button changed the two fields and left the old result on screen). A short debounce keeps a
// typed "25000" from rendering the page five times. Restoring the saved form happens while
// `liveSuspended` is set and is not a conversion: it is lifted after the mount.
let liveSuspended = true
let liveTimer: ReturnType<typeof setTimeout> | undefined
watch(
  [amountInput, selectedCurrencyInput, selectedTargetCurrencyInput, selectedExchangeHouseInput],
  () => {
    if (liveSuspended) return
    clearTimeout(liveTimer)
    liveTimer = setTimeout(updateExchange, 150)
  }
)

// Apply the form saved in this browser, for every field the URL does not set. Only after mount:
// reading it during setup made a returning visitor's first render differ from the shared server
// HTML. Not a conversion: no `convert` event and no URL write.
const restoreStoredForm = () => {
  const stored = getStoredFormData()
  if (!stored) return
  let changed = false
  if (
    queryString(route.query.from) === undefined &&
    stored.from &&
    stored.from !== selectedCurrencyInput.value
  ) {
    selectedCurrencyInput.value = stored.from
    changed = true
  }
  if (
    queryString(route.query.to) === undefined &&
    stored.to &&
    stored.to !== selectedTargetCurrencyInput.value
  ) {
    selectedTargetCurrencyInput.value = stored.to
    changed = true
  }
  if (queryAmount() === null && stored.amount > 0 && stored.amount !== amountInput.value) {
    amountInput.value = stored.amount
    amountDisplay.value = plainAmountString(stored.amount)
    changed = true
  }
  if (
    queryString(route.query.house) === undefined &&
    stored.exchangeHouse &&
    stored.exchangeHouse !== selectedExchangeHouseInput.value
  ) {
    selectedExchangeHouseInput.value = stored.exchangeHouse
    changed = true
  }
  // A URL that names its currencies says its direction too: «Vendo» is the one that writes no `dir`,
  // and it must not open as «Compro» because that was this browser's last operation.
  const urlHasPair =
    queryString(route.query.from) !== undefined || queryString(route.query.to) !== undefined
  if (!urlHasPair && typeof route.query.dir !== 'string' && typeof stored.dir === 'boolean') {
    changed ||= isForward.value !== stored.dir
    isForward.value = stored.dir
  }
  if (!changed) return
  applyForm()
  // A saved house that no longer quotes in the active view falls back to "best", as it did when
  // the saved form was read before the rates arrived.
  if (filteredExchangeData.value.length) dropSelectedHouseIfFilteredOut()
}
onMounted(restoreStoredForm)
// After the restore above: its writes are flushed (and skipped by the live watcher) before this.
onMounted(() => {
  void nextTick(() => {
    liveSuspended = false
  })
})

// SEO Configuration - Comprehensive JSON-LD Schema Markup
// The day of the server render, from `renderedAt` (payload). `/` is cached at the edge for an
// hour, so HTML rendered at 23:30 UTC hydrates after midnight: with `new Date()` here the WebPage
// block read another day, unhead could not match the server's <script> and appended a second one
// (see pages/cotizacion/[moneda].vue and tests/unit/headHydrationParity.test.ts).
const currentDate = new Date(renderedAt).toISOString().split('T')[0]

// 1. WebApplication Schema
const webApplicationSchema = computed(() => ({
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: t('seo.homeTitle'),
  description: t('seo.homeDescription'),
  url: 'https://cambio-uruguay.com',
  applicationCategory: 'FinanceApplication',
  operatingSystem: 'All',
  browserRequirements: 'HTML5, CSS3, JavaScript',
  softwareVersion: '3.0',
  inLanguage: ['es', 'en', 'pt'],
  // No `offers` block. A free comparison site sells nothing, and an Offer with
  // price 0 + InStock made this the only rich result the site earned: a Product
  // snippet (11,852 impressions, 0.07% CTR) advertising a $0 price on currency
  // queries. It is also a Merchant-listing eligibility trap.
  author: {
    '@type': 'Person',
    name: 'Eduardo Airaudo',
    url: 'https://www.linkedin.com/in/eairaudo/',
    jobTitle: 'Founder & Developer',
  },
  publisher: {
    '@type': 'Organization',
    name: 'Cambio Uruguay',
    url: 'https://cambio-uruguay.com',
    logo: {
      '@type': 'ImageObject',
      url: 'https://cambio-uruguay.com/img/logo.png',
    },
    sameAs: [
      'https://twitter.com/cambio_uruguay',
      'https://www.linkedin.com/company/cambio-uruguay/',
      'https://github.com/eduair94/cambio-uruguay',
    ],
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Montevideo',
      addressLocality: 'Montevideo',
      addressRegion: 'Montevideo',
      postalCode: '11000',
      addressCountry: 'UY',
    },
  },
  featureList: [
    'Cotización del dólar en Uruguay en tiempo real',
    'Comparación de más de 40 casas de cambio',
    'Cotizaciones de compra y venta actualizadas cada 10 minutos',
    'Histórico de cotizaciones con gráficos',
    'Directorio de sucursales con ubicación en mapa',
    'Análisis de mercado con inteligencia artificial',
    'API REST para desarrolladores',
  ],
  screenshot: 'https://cambio-uruguay.com/img/banner.png',
  // NOTE: a self-declared aggregateRating (4.8 / 150) was removed here. Google's
  // structured-data policy disallows self-serving ratings not backed by verifiable
  // on-page reviews and can trigger a manual action. Re-add only when sourced from a
  // real provider (e.g. live Trustpilot count via widget/API), never hardcoded.
}))

// 2. BreadcrumbList Schema. Single entry: the home page has no parent to
// list, and a 2-item list pointing both entries at the same URL is an
// invalid/duplicate breadcrumb per Google's structured-data guidance.
const breadcrumbSchema = computed(() => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Inicio',
      item: 'https://cambio-uruguay.com',
    },
  ],
}))

// 4. CurrencyConversionService Schema (FinancialProduct subtype)
const currencyServiceSchema = computed(() => ({
  '@context': 'https://schema.org',
  '@type': 'WebPage',
  name: 'Cotización del Dólar en Uruguay Hoy',
  description: t('seo.homeDescription'),
  url: 'https://cambio-uruguay.com',
  dateModified: currentDate,
  datePublished: '2023-01-01',
  inLanguage: 'es',
  isPartOf: {
    '@type': 'WebSite',
    name: 'Cambio Uruguay',
    url: 'https://cambio-uruguay.com',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: 'https://cambio-uruguay.com/buscar?q={search_term_string}',
      },
      'query-input': 'required name=search_term_string',
    },
  },
  mainEntity: {
    '@type': 'FinancialProduct',
    name: 'Servicio de Comparación de Cotizaciones de Cambio',
    description:
      'Comparador de cotizaciones del dólar y divisas en Uruguay. Más de 40 casas de cambio comparadas en tiempo real.',
    provider: {
      '@type': 'Organization',
      name: 'Cambio Uruguay',
      url: 'https://cambio-uruguay.com',
      logo: {
        '@type': 'ImageObject',
        url: 'https://cambio-uruguay.com/img/logo.png',
      },
      sameAs: [
        'https://twitter.com/cambio_uruguay',
        'https://www.linkedin.com/company/cambio-uruguay/',
        'https://github.com/eduair94/cambio-uruguay',
      ],
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Montevideo',
        addressLocality: 'Montevideo',
        addressRegion: 'Montevideo',
        postalCode: '11000',
        addressCountry: 'UY',
      },
    },
    areaServed: {
      '@type': 'Country',
      name: 'Uruguay',
      sameAs: 'https://es.wikipedia.org/wiki/Uruguay',
    },
    serviceType: 'Currency Exchange Rate Comparison',
    category: 'Currency Exchange',
  },
  speakable: {
    '@type': 'SpeakableSpecification',
    cssSelector: [
      '.hero-title',
      '.hero-subtitle',
      '.hero-description',
      '.hero-answer',
      '.faq-section',
    ],
  },
}))

// 5. ExchangeRateSpecification for live rates (dynamic).
//
// Derived from `sharedRealRows` (a computed over the blocking useAsyncData) and
// NOT from `realExchangeData`, which a watcher fills — a watcher has not run by
// the time the server renders the head, so this schema silently never shipped.
// `dateModified` is the scrape timestamp the API returns, never `new Date()`:
// claiming freshness the data does not have is worse than claiming none.
const exchangeRateSchema = computed(() => {
  const sell = usdBestSell.value
  const buy = usdBestBuy.value
  if (sell === null || buy === null) return null

  // Latest scrape timestamp the API reported. Never `new Date()`: claiming a
  // freshness the data does not have is worse than claiming none.
  const dates = sharedRealRows.value
    .filter(r => r.code === 'USD' && r.date)
    .map(r => new Date(r.date as string).getTime())
    .filter(Number.isFinite)

  return {
    '@context': 'https://schema.org',
    '@type': 'ExchangeRateSpecification',
    name: 'Cotización del Dólar en Uruguay',
    url: 'https://cambio-uruguay.com',
    currency: 'USD',
    // The best price to BUY a dollar — the lowest sell across the casas, which
    // is the number the headline above renders as "se vende desde $X".
    currentExchangeRate: {
      '@type': 'UnitPriceSpecification',
      price: sell,
      priceCurrency: 'UYU',
      unitText: 'Venta',
    },
    // No `exchangeRateSpread`. It means one broker's own bid-ask gap; across an
    // aggregate of 40 houses the cheapest seller and the highest buyer are
    // different casas, so best-sell minus best-buy is cross-house arbitrage and
    // routinely goes negative (today: 39,55 − 40,20 = −0,65).
    ...(dates.length ? { dateModified: new Date(Math.max(...dates)).toISOString() } : {}),
  }
})

// Dataset schema — positions the site as a structured data source (rich results
// + AI/GEO citations). Static so it is always present in SSR HTML.
const datasetSchema = {
  '@context': 'https://schema.org',
  '@type': 'Dataset',
  name: 'Cotizaciones de casas de cambio en Uruguay',
  description:
    'Cotizaciones de compra y venta del dólar, euro, real y peso argentino en más de 40 casas de cambio y bancos de Uruguay, actualizadas cada 10 minutos. Datos basados en el registro oficial del Banco Central del Uruguay (BCU).',
  url: 'https://cambio-uruguay.com',
  keywords: [
    'cotización dólar Uruguay',
    'casas de cambio Uruguay',
    'tipo de cambio Uruguay',
    'dólar BROU',
    'precio del dólar',
  ],
  isAccessibleForFree: true,
  creator: {
    '@type': 'Organization',
    name: 'Cambio Uruguay',
    url: 'https://cambio-uruguay.com',
  },
  spatialCoverage: { '@type': 'Place', name: 'Uruguay' },
  distribution: [
    {
      '@type': 'DataDownload',
      encodingFormat: 'application/json',
      contentUrl: 'https://api.cambio-uruguay.com/',
    },
  ],
}

useHead({
  script: [
    {
      type: 'application/ld+json',
      innerHTML: computed(() => JSON.stringify(webApplicationSchema.value)),
    },
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify(datasetSchema),
    },
    {
      type: 'application/ld+json',
      innerHTML: computed(() => JSON.stringify(breadcrumbSchema.value)),
    },
    {
      key: 'home-webpage-jsonld',
      type: 'application/ld+json',
      innerHTML: computed(() => JSON.stringify(currencyServiceSchema.value)),
    },
    // Reactive, like its siblings above. A `...(schema.value ? [...] : [])`
    // spread is evaluated once, during synchronous setup — before useAsyncData
    // resolves — so on the server it always collapsed to [] and this schema
    // never reached Googlebot. Empty string only when the API returned nothing.
    {
      type: 'application/ld+json',
      innerHTML: computed(() =>
        exchangeRateSchema.value ? JSON.stringify(exchangeRateSchema.value) : ''
      ),
    },
  ],
  // Canonical per locale (2026-11-30): /en and /pt are the whole home in English and Portuguese,
  // so each is the canonical of itself; the Spanish one keeps its URL without a trailing slash.
  link: [
    {
      rel: 'canonical',
      href: computed(() =>
        locale.value === 'es'
          ? 'https://cambio-uruguay.com'
          : `https://cambio-uruguay.com${localePath('/')}`
      ),
    },
  ],
})

// Un solo formato para las dos cifras del head. Lo comparten el título y la
// descripción a propósito: son la misma pregunta contestada dos veces en el mismo
// snippet, y si cada una redondeara por su cuenta el resultado se contradiría solo.
//
// El separador SÍ sigue al idioma. La descripción en castellano escribe "$40,65", igual que la
// pizarra y la imagen OG; pero servir esa misma coma en /en da "$40,65", que un lector anglo lee
// como cuarenta mil seiscientos cincuenta. Portugués comparte la coma con el castellano.
const fmtRate = (value: number) =>
  value.toLocaleString(dateLocale(locale.value), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

/**
 * Meta description carrying today's two numbers.
 *
 * The home is the site's biggest surface in Search Console — 127.897
 * impressions at position 8,8 — and converts 0,41% of them. Every page here
 * whose description states the actual buy/sell runs 3–4× that CTR from the same
 * positions, and the home was the last big one still shipping a static sentence.
 *
 * Falls back to the translated copy whenever the market payload is missing, so
 * an upstream outage degrades to the old description rather than to a stub.
 *
 * La plantilla vive en i18n (`seo.homeDescriptionLive`), como el título. Estuvo escrita acá en
 * castellano y /en y /pt la servían tal cual —"se vende desde $40.63" en la página inglesa, con
 * un "$" pelado que un lector anglo toma por dólares—, y decía "Datos del BCU" cuando las cifras
 * son las pizarras de las casas: el BCU no publica la cotización de ninguna. Cada idioma pone su
 * símbolo y entra en 160 con cifras de tres dígitos (`homeDescriptionLive.test.ts`).
 */
const homeDescription = computed(() => {
  if (usdBestSell.value === null || usdBestBuy.value === null) return t('seo.homeDescription')
  return t('seo.homeDescriptionLive', {
    sell: fmtRate(usdBestSell.value),
    buy: fmtRate(usdBestBuy.value),
    count: usdQuotes.value.length,
  })
})

/**
 * El título también lleva las cifras de hoy, no sólo la descripción.
 *
 * La home junta 126.314 impresiones a 0,18% de CTR en posición 9,55 y Search Console la marca
 * en BAJA (−88 clics). Google la puso en "dolar hoy" —de 2.652 a 31.786 impresiones en dos
 * meses— y contestaba con un genérico de 35 caracteres sin una sola cifra, teniendo los números
 * renderizados en el servidor y publicados en la descripción de acá arriba desde siempre. Es la
 * misma lección que 65f2aa5 dejó en /indicadores: el valor es lo que gana el clic.
 *
 * VA UNA SOLA CIFRA, y es la de venta. Con las dos —"venta $40,65 y compra $40,00"— el título se
 * lee como la pizarra de UNA casa, y no lo es: son el mínimo de venta y el máximo de compra de ~40
 * casas distintas, que es justo lo que dice la descripción con "desde" y "hasta". Poner esos dos
 * calificadores en el título son 66 caracteres y no entran, y sin ellos el par puede además salir
 * cruzado (el que vende más barato no tiene por qué ser el que compra más caro) y quedar absurdo.
 * El que busca "dolar hoy" quiere a cuánto lo consigue: una cifra bien encuadrada gana más clics
 * que dos ambiguas. La comparación entre casas la cuenta la descripción, que Google muestra debajo.
 *
 * Entra en 52 con el " | Cambio Uruguay" que agrega el titleTemplate de app.vue, muy por debajo del
 * corte del SERP; la marca NO va en el mensaje (el "|" de un mensaje de i18n es el separador de
 * plurales y t() se come todo lo que venga después — es el bug que este título tuvo desde febrero).
 *
 * LA GUARDA: la cifra sale de `usdBestSell`, la MISMA que arma la descripción, así que las dos
 * mitades del snippet no pueden discrepar; y cuando la lectura no vino (SSR sin payload, API caída)
 * vuelve al título traducido en vez de estampar un "$ NaN", que es peor que el genérico.
 */
const homeTitle = computed(() => {
  if (usdBestSell.value === null) return t('seo.homeTitle')
  // El símbolo vive en el mensaje, como en `seo.historicalDetailDescriptionLive`: acá va la cifra
  // sola para que cada idioma ponga el suyo — "$" en castellano, "$U" en /en y /pt, donde un "$"
  // pelado se lee como dólar y el número es en pesos uruguayos.
  return t('seo.homeTitleLive', { sell: fmtRate(usdBestSell.value) })
})

useSeoMeta({
  title: () => homeTitle.value,
  description: () => homeDescription.value,
  keywords: () => t('seo.homeKeywords'),
  ogTitle: () => homeTitle.value,
  ogDescription: () => homeDescription.value,
  ogType: 'website',
  ogUrl: 'https://cambio-uruguay.com',
  ogLocale: 'es_UY',
  ogLocaleAlternate: ['en_US', 'pt_BR'],
  twitterCard: 'summary_large_image',
  twitterTitle: () => homeTitle.value,
  // La misma descripción viva que `description`/`ogDescription`, no la estática. Estaba escrita a
  // mano con `t('seo.homeDescription')` mientras sus dos hermanas ya usaban `homeDescription`, así
  // que la tarjeta de X/Twitter era la única superficie del sitio que seguía anunciando la home sin
  // el precio del día — justo la cifra por la que se hizo el cambio. El fallback lo trae
  // `homeDescription`, que vuelve al texto traducido si no llegó la lectura del mercado.
  twitterDescription: () => homeDescription.value,
})
</script>

<style scoped>
/* ============================================================
   Cambio Uruguay — Home. "La Mesa de Mercado" (DESIGN.md): one calm
   canvas, the figures in front, and the only ornament an engraving
   in the manner of a banknote vignette (public/img/grabados/), drawn
   in the theme's own link ink. No aurora, no glass, no gradient text:
   the design system bans all three, and the home had all three.
   The converter and its ranking (utils/homeConverter.ts, components/home/) come first; the
   ranking's own rules live in RateRanking.vue.
   ============================================================ */
.home-container {
  position: relative;
  min-height: 100vh;
  /* Design tokens (dark values; the light theme block at the end redefines them) */
  --ink: #f2f5fb;
  --ink-soft: #b3bdcc;
  --ink-muted: #818da0;
  --hairline: rgba(255, 255, 255, 0.1);
  --surface: #121a2e;
  --tint: rgba(255, 255, 255, 0.03);
  --engraving-ink: rgb(100, 181, 246);
  --good: #2bd47d;
  --radius-lg: 16px;
  --radius-md: 12px;
  /* One section rhythm for the whole page: every block at its top level pads itself by this, so
     two neighbours stand 2 × pad apart — 48 px on a phone, 80 px from 1143 px up. Until
     2026-11-30 the page mixed three systems: this token at up to 104 px (208 px between two
     bands), Vuetify's `py-8 py-sm-12` on the sections components bring, and `py-4` containers that
     kept their 32 px when the promotion they hold rendered nothing; measured gaps ran 46–112 px
     on a phone and 55–196 px on a desktop. */
  --section-pad: clamp(24px, 3.5vw, 40px);

  background-color: rgb(var(--v-theme-background));
}

/* ---- Hero ---- */
/* The hero used to paint an indigo spotlight here (and before that a `::before` sized in percent
   of the hero, CLS 0.78 on a phone). The only ornament now is `.hero-engraving`, an element of its
   own whose box is set in px from its band's top, so a taller or shorter band never resizes it. */
.hero-section {
  position: relative;
  overflow: hidden;
  /* The container brings 16 px: the title starts 20 px under the bar on a phone. */
  padding-top: clamp(4px, 2vw, 32px);
}

/* La Rambla, engraved. The file is ink-only alpha (navy lines, transparent paper), used as a MASK
   over the theme's link ink, so one asset serves both themes. On a phone it is a strip of its own
   that opens the band under the ranking (`.hero-more` pads for it); from 600 px it stands at the
   right, below the trust line, behind solid cards, and a second, linear mask fades it out toward
   the left. Never behind a line of text. Every coordinate is px from the band's top. */
.hero-engraving {
  position: absolute;
  z-index: -1;
  left: calc(50% - 50vw);
  right: calc(50% - 50vw);
  top: 0px;
  height: 96px;
  pointer-events: none;
  background-color: var(--engraving-ink);
  opacity: 0.24;
  -webkit-mask-image: url('/img/grabados/rambla-800.webp');
  mask-image: url('/img/grabados/rambla-800.webp');
  -webkit-mask-size: auto 100%;
  mask-size: auto 100%;
  -webkit-mask-position: center bottom;
  mask-position: center bottom;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
}

@media (min-width: 600px) {
  .hero-engraving {
    top: 112px;
    height: 320px;
    opacity: 0.2;
    -webkit-mask-image:
      url('/img/grabados/rambla.webp'), linear-gradient(90deg, transparent 0 60%, #000 78% 100%);
    mask-image:
      url('/img/grabados/rambla.webp'), linear-gradient(90deg, transparent 0 60%, #000 78% 100%);
    -webkit-mask-size:
      auto 100%,
      100% 100%;
    mask-size:
      auto 100%,
      100% 100%;
    -webkit-mask-position:
      calc(50% + 240px) bottom,
      0 0;
    mask-position:
      calc(50% + 240px) bottom,
      0 0;
    -webkit-mask-composite: source-in;
    mask-composite: intersect;
  }
}

.min-height-hero {
  min-height: auto;
}

.hero-content {
  display: flex;
  flex-direction: column;
  max-width: 720px;
  margin: 0 auto;
}

/* The desk: the form, and the ranking that answers it. Side by side from `md`. */
.hero-desk {
  display: grid;
  gap: 16px;
}

.hero-desk > *,
.hero-more > * {
  min-width: 0;
}

@media (max-width: 599.98px) {
  .hero-subtitle,
  .hero-more {
    order: 1;
  }
}

@media (min-width: 960px) {
  .hero-content {
    max-width: 1180px;
  }

  .hero-desk {
    grid-template-columns: minmax(0, 400px) minmax(0, 1fr);
    gap: 40px;
    align-items: start;
  }
}

/* Staggered hero entrance — pure CSS so it runs on first paint (SSR-safe, no
   hydration mismatch, never leaves content stuck hidden). Reduced-motion is
   handled globally in critical.css. */
.hero-anim {
  animation: fadeInUp 0.6s ease-out both;
}

/* The H1, the subtitle and the converter are the LCP candidates: they rise but never start
   transparent, so the largest paint is the first paint (it waited for the fade: 1,388 ms against a
   load of 810). */
.hero-title.hero-anim {
  animation-name: heroRise;
  animation-delay: 0.12s;
}
.hero-subtitle.hero-anim {
  animation-name: heroRise;
  animation-delay: 0.2s;
}
.hero-trust.hero-anim {
  animation-delay: 0.28s;
}
.hero-live.hero-anim {
  animation-delay: 0.36s;
}
.exchange-card.hero-anim {
  animation-name: heroRise;
  animation-delay: 0.2s;
}

.hero-title {
  font-size: clamp(1.5rem, 4vw, 2.75rem);
  line-height: 1.25;
  font-weight: 700;
  letter-spacing: -0.02em;
  text-wrap: balance;
  margin: 0 0 16px;
  color: var(--ink);
}

.hero-subtitle {
  font-size: clamp(1rem, 1.6vw, 1.18rem);
  line-height: 1.6;
  font-weight: 400;
  color: var(--ink-soft);
  max-width: 72ch;
  text-wrap: pretty;
  margin: 0 0 24px;
}

@media (max-width: 599.98px) {
  .hero-subtitle {
    margin: 24px 0 0;
  }
}

/* Under the ranking: provenance, the dollar's day, the SEO answer, savings and share. */
.hero-more {
  position: relative;
  isolation: isolate;
  display: grid;
  gap: 24px;
  margin-top: 24px;
  padding-top: 112px;
}

@media (min-width: 600px) {
  .hero-more {
    margin-top: 40px;
    padding-top: 0;
  }
}

@media (min-width: 960px) {
  .hero-engraving {
    top: 68px;
  }
}

.hero-more__pair {
  display: grid;
  gap: 24px;
}

.hero-live,
.hero-answer {
  min-width: 0;
}

/* The bar is centred on the pages that open with it; here it starts where everything starts. */
.hero-trust {
  margin-bottom: 0;
}
.hero-trust :deep(.trust-bar) {
  justify-content: flex-start;
  margin-inline: 0;
}

/* Over the engraving, the dollar's card stands on the same solid surface as the others. */
.hero-live :deep(.dollar-momentum) {
  height: 100%;
  background: var(--surface);
  border-color: var(--hairline);
}

@media (min-width: 960px) {
  .hero-more__pair {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.hero-answer {
  color: var(--ink-soft);
  font-size: 0.92rem;
  line-height: 1.7;
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: 12px;
  padding: 16px;
  margin: 0;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
}

.advanced-btn {
  text-transform: none;
  font-weight: 700;
}

@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(24px);
  }

  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes heroRise {
  from {
    transform: translateY(24px);
  }

  to {
    transform: translateY(0);
  }
}

/* ---- Exchange (converter) card: the desk itself ---- */
.exchange-card {
  display: grid;
  gap: 20px;
  background: var(--surface) !important;
  border: 1px solid var(--hairline);
}

.exchange-card > * {
  min-width: 0;
}

/* The currency says only its code, so the amount takes the rest of the line. */
.desk-fields {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 128px;
  gap: 12px;
}

.amount-input :deep(.v-field__input) {
  font-size: 1.125rem;
  font-weight: 500;
}

/* The glyph ends on the field's own 12 px, as the select's arrow does. */
.amount-input__swap {
  /* The site caps a button at 100% of its box, and the field's slot is narrower than a finger. */
  min-width: 44px;
  margin-inline-end: -12px;
}

/* Quick amounts */
.preset-chip {
  cursor: pointer;
  overflow: visible;
  transition: transform 0.2s ease;
}

.preset-chip:hover {
  transform: translateY(-1px);
}

/* 26 px tall chips get a 44 px tall hit area from an out-of-flow, transparent `::before`, so the chip
   and the row keep their size.
   - VChip ships `overflow: hidden`, which would clip the pseudo-element for hit-testing too, so it is
     lifted. That clip was also what rounded its hover/focus overlay and underlay (absolute, 100 %
     box, NO inherited radius); `border-radius: inherit` keeps those highlights inside the pill.
   - The row wraps with an 8 px gap (`ga-2`): the area is asymmetric, 8 px up (exactly the gap) and the
     rest down, where the next row's chip comes later in the DOM and stays on top for hit-testing. */
.preset-chip :deep(.v-chip__overlay),
.preset-chip :deep(.v-chip__underlay) {
  border-radius: inherit;
}

.preset-chip::before {
  content: '';
  position: absolute;
  top: -8px;
  left: 50%;
  width: max(100%, 44px);
  height: max(100%, 44px);
  transform: translateX(-50%);
  pointer-events: auto;
  background: transparent;
}

/* ---- The result, written once ---- */
.conversion-result__note {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--ink-soft);
}

.conversion-result__line {
  display: flex;
  align-items: center;
  gap: 8px;
}

.conversion-result__amount {
  min-width: 0;
  font-size: 2rem;
  font-weight: 700;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
  color: rgb(var(--v-theme-success));
}

/* ---- The ranking's frame: its title and «Filtros» share a line (RateRanking.vue) ---- */
/* A link to #donde-conviene lands here; the fixed app bar is 64 px (56 under 768). */
.best-rates-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  column-gap: 8px;
  scroll-margin-top: 80px;
}

/* Its label ends on the rows' right edge; the padding stays for the hover box. */
.filters-btn {
  grid-column: 2;
  grid-row: 1;
  align-self: start;
  z-index: 1;
  min-height: 44px;
  /* Its column is 16 px narrower than the button because of the margin below. */
  max-width: none;
  margin-inline-end: -16px;
  font-weight: 600;
  letter-spacing: normal;
  text-transform: none;
}

.desk-note {
  margin: 8px 0 0;
  font-size: 0.875rem;
  line-height: 1.5;
  color: var(--ink-soft);
}

.desk-note__reset {
  color: rgb(var(--v-theme-link));
  font-weight: 600;
  text-decoration: var(--cu-link-line);
}

/* The house card is a flex column that stretches its children; the chip keeps its own width. */
.house-stale {
  align-self: flex-start;
}

@media (max-width: 599.98px) {
  /* The home's own grids (houses, steps, guides, links, features): 12 px between stacked cards
     instead of 24, and the head row 16 px above them instead of 56. */
  .home-container > section:not(.hero-section) .v-row {
    --v-col-gap-x: 12px;
    --v-col-gap-y: 12px;
  }
}

/* ---- Section rhythm: one canvas, optional translucent bands ---- */
/* Every section at the top level of the page, the ones child components render included (their
   root carries this page's scope), takes the one padding. `!important` because those components
   bring Vuetify's `py-8 py-sm-12`, which are !important utilities, and keep them on other pages. */
.home-container > section:not(.hero-section) {
  padding-block: var(--section-pad) !important;
}

/* ...and the section is the only thing that pads: Vuetify's VContainer adds 16 px above and below
   its content, which put every gap at 2 × pad + 32 (81 px on a phone, 113 on a desktop, measured).
   Its side padding stays: that is the page gutter. */
.home-container > section:not(.hero-section) > :deep(.v-container:not(.donation-card)),
.home-container > .home-slot {
  padding-top: 0;
  padding-bottom: 0;
}

/* Two blocks that brought 24 px of their own to the gap: the donation strip's margin (its
   hairline and the 24 px under it stay; nothing sits below its text) and the pillar article's
   closing list (`mb-6`, an !important utility). */
.home-container > section > :deep(.donation-card) {
  margin-block: 0;
  padding-bottom: 0;
}
.pillar-article > :last-child,
.pillar-article > :last-child > li:last-child {
  margin-bottom: 0 !important;
}
.home-container > .home-slot {
  padding-block: var(--section-pad) !important;
}

/* A promotion or ad slot that renders nothing leaves no gap behind (an ad-free account, no
   paid row booked): its children are then only Vue's comment placeholders, which `:empty` ignores. */
.home-container > .home-slot:empty {
  display: none;
}

.top-exchanges-section,
.how-it-works-section,
.features-section,
.internal-links-section,
.pillar-content-section,
.cta-section {
  position: relative;
  background: transparent;
}

/* Alternating sections get a flat tonal band between hairlines. */
.section-band {
  background: var(--tint);
  border-top: 1px solid var(--hairline);
  border-bottom: 1px solid var(--hairline);
}

/* Shared section headings. Left-aligned on the column's edge, like the rest of the site: only the
   hero is centred, so the page stops reading as a stack of centred posters. */
.section-head {
  text-align: left;
}

.section-title {
  font-size: clamp(1.5rem, 3vw, 2rem);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: -0.015em;
  text-wrap: balance;
  color: var(--ink);
  margin: 0 0 8px;
}

.section-subtitle {
  color: var(--ink-soft);
  font-size: 1rem;
  line-height: 1.6;
  max-width: 60ch;
  margin: 0;
}

.text-center > .section-subtitle {
  margin-inline: auto;
}

/* ---- Top Exchange Houses: rate-forward ranked cards ---- */
.house-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: var(--surface) !important;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md) !important;
  box-shadow: none !important;
  transition:
    transform 0.2s cubic-bezier(0.2, 0, 0, 1),
    box-shadow 0.2s cubic-bezier(0.2, 0, 0, 1),
    border-color 0.2s cubic-bezier(0.2, 0, 0, 1);
}

/* Quiet Lift: interactive cards rise 3 px (DESIGN.md → Elevation). */
.house-card:hover {
  transform: translateY(-3px);
  border-color: rgba(var(--v-theme-primary), 0.45);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35) !important;
}

.house-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.85rem;
}

/* The rank is a figure, not a badge: tabular, on a quiet tile. Only the podium carries color,
   and the color is the tier (gold, silver, bronze), never decoration. */
.house-rank {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  font-weight: 800;
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
  color: var(--ink-soft);
  background: var(--tint);
  border: 1px solid var(--hairline);
}

.house-rank--1,
.house-rank--2,
.house-rank--3 {
  color: #0a0e1a;
  border-color: transparent;
}

.house-rank--1 {
  background: #ffd54a;
}

.house-rank--2 {
  background: #cfd8e3;
}

.house-rank--3 {
  background: #e8a06a;
}

.house-badge {
  font-weight: 700;
  letter-spacing: 0.02em;
}

.house-name {
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--ink);
  line-height: 1.25;
  margin-bottom: 0.55rem;
  min-height: 2.4em;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.house-rate {
  font-size: 1.6rem;
  font-weight: 800;
  letter-spacing: -0.01em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}

.house-meta {
  margin-top: 0.3rem;
  font-size: 0.8rem;
  color: var(--ink-muted);
}

.house-cta {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: auto;
  padding-top: 0.9rem;
  color: rgb(var(--v-theme-link));
  font-size: 0.75rem;
  font-weight: 700;
  opacity: 0;
  transform: translateX(-4px);
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.house-card:hover .house-cta {
  opacity: 1;
  transform: none;
}

/* ---- How It Works: four engraved vignettes ---- */
/* The art is navy ink on transparency: as an <img> it reads directly on the light canvas; on the
   dark one it is turned to light ink (brightness(0) invert(1)) and dimmed. Lazy, decorative. */
.step-card {
  display: flex;
  flex-direction: column;
  height: 100%;
}

.step-art {
  display: flex;
  align-items: flex-end;
  justify-content: flex-start;
  height: clamp(112px, 16vw, 168px);
  margin-bottom: 16px;
}

.step-art img {
  display: block;
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  filter: brightness(0) invert(1);
  opacity: 0.55;
}

.step-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-size: 1rem;
  font-weight: 700;
  color: var(--ink);
  line-height: 1.4;
  margin: 0;
}

.step-index {
  flex: none;
  font-size: 0.875rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--v-theme-link));
}

/* ---- Pillar prose ---- */
.pillar-article {
  line-height: 1.85;
  color: var(--ink-soft);
}

.pillar-article :deep(h3) {
  color: var(--ink);
  margin-bottom: 0.9rem;
}

.pillar-text {
  font-size: 1.05rem;
  line-height: 1.85;
  color: var(--ink-soft);
}

.tips-list {
  list-style: none;
}

/* ---- Internal-link + feature cards ---- */
/* Left-aligned records with the icon at text size in the link ink. They were centred tiles with
   a 48 px icon in five unrelated colors: the icon-tile grid DESIGN.md names as a substitute for
   information. Tonal at rest; only the ones that are links lift. */
.internal-link-card,
.feature-card {
  background: var(--surface) !important;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-md) !important;
  transition:
    transform 0.2s cubic-bezier(0.2, 0, 0, 1),
    box-shadow 0.2s cubic-bezier(0.2, 0, 0, 1),
    border-color 0.2s cubic-bezier(0.2, 0, 0, 1);
}

.internal-link-card:hover,
.feature-card.cursor-pointer:hover {
  transform: translateY(-3px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.35);
  border-color: rgba(var(--v-theme-primary), 0.45);
}

.link-card__title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.35;
  color: var(--ink);
}

.link-card__icon,
.feature-card__icon {
  flex: none;
  color: rgb(var(--v-theme-link));
}

.cursor-pointer {
  cursor: pointer;
}

/* Casa hub links: a wrapped list of text links, not cards. They exist to pass
   link equity to /casa/[origin] and to be readable, so they stay light. */
.casa-hubs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
  justify-content: center;
}

.casa-hub-link {
  border: 1px solid var(--hairline);
  border-radius: 8px;
  color: inherit;
  font-size: 0.875rem;
  padding: 0.375rem 0.75rem;
  text-decoration: none;
  transition:
    border-color 0.2s ease,
    background-color 0.2s ease;
}

.casa-hub-link:hover,
.casa-hub-link:focus-visible {
  background: rgba(var(--v-theme-primary), 0.08);
  border-color: rgba(var(--v-theme-primary), 0.45);
}

/* ---- CTA: the closing slab ---- */
/* Navy Surface in both themes (`.on-dark` keeps its text light), with the Rambla engraved again
   along its foot in Link Sky: the page closes on the same view it opened with. */
.cta-section {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  text-align: center;
  background: #121a2e;
  border-radius: 16px;
  margin: 0 16px var(--section-pad);
  box-shadow: 16px 24px 48px rgba(0, 0, 0, 0.28);
}

.cta-section::before {
  content: '';
  position: absolute;
  z-index: -1;
  left: 0;
  right: 0;
  bottom: -8px;
  height: 200px;
  background-color: #64b5f6;
  opacity: 0.22;
  -webkit-mask: url('/img/grabados/rambla.webp') center bottom / auto 100% no-repeat;
  mask: url('/img/grabados/rambla.webp') center bottom / auto 100% no-repeat;
  pointer-events: none;
}

/* ---- Accessibility ---- */
.house-card:focus-within {
  outline: 2px solid #42a5f5;
  outline-offset: 2px;
}

/* ---- Responsive ---- */

@media (max-width: 600px) {
  .house-rate {
    font-size: 1.25rem;
  }

  /* No hover on touch: keep the "ver histórico" hint visible. */
  .house-cta {
    opacity: 1;
    transform: none;
  }

  .cta-section {
    margin-inline: 8px;
    border-radius: 16px;
  }
}

/* The nearby finder carries the engraved plan of the Ciudad Vieja at its right edge, under the
   button: an <img> so it loads lazily, faded out toward the text by a mask. */
.nearby-finder-card {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  background: var(--surface) !important;
  border: 1px solid var(--hairline);
  border-radius: var(--radius-lg) !important;
}

.nearby-finder-art {
  position: absolute;
  z-index: -1;
  right: -48px;
  top: 50%;
  width: min(560px, 90%);
  height: auto;
  transform: translateY(-50%);
  filter: brightness(0) invert(1);
  opacity: 0.22;
  -webkit-mask-image: linear-gradient(90deg, transparent 0%, #000 45%);
  mask-image: linear-gradient(90deg, transparent 0%, #000 45%);
  pointer-events: none;
}

.nearby-finder-title {
  font-size: clamp(1.35rem, 3vw, 1.75rem);
  font-weight: 700;
  line-height: 1.2;
  text-wrap: balance;
  max-width: 24ch;
  color: var(--ink);
}

/* Below md the card stacks: the plan sits under the button row only, fading in from above so
   it never reaches the copy. */
@media (max-width: 959.98px) {
  .nearby-finder-art {
    top: auto;
    bottom: -16px;
    transform: none;
    width: 280px;
    opacity: 0.18;
    -webkit-mask-image: linear-gradient(180deg, transparent 0%, transparent 35%, #000 75%);
    mask-image: linear-gradient(180deg, transparent 0%, transparent 35%, #000 75%);
  }
}

/* ============================================================
   LIGHT THEME (the default on a first visit, DESIGN.md)
   The tokens at the top are the dark values; this block swaps
   them for paper, navy ink and AA-contrast text, and prints the
   engravings in navy instead of light ink.
   ============================================================ */
.v-theme--light .home-container {
  --ink: #16233b;
  --ink-soft: #45556e;
  --ink-muted: #5f6c82;
  --hairline: rgba(15, 23, 42, 0.1);
  --surface: #ffffff;
  --tint: rgba(15, 23, 42, 0.025);
  --engraving-ink: rgb(21, 101, 192);
}

/* Light ground: the engravings print in navy directly. */
.v-theme--light .home-container .hero-engraving {
  opacity: 0.24;
}

@media (min-width: 600px) {
  .v-theme--light .home-container .hero-engraving {
    opacity: 0.2;
  }
}

.v-theme--light .home-container .step-art img {
  filter: none;
  opacity: 0.85;
}

.v-theme--light .home-container .nearby-finder-art {
  filter: none;
  opacity: 0.28;
}

@media (max-width: 959.98px) {
  .v-theme--light .home-container .nearby-finder-art {
    opacity: 0.16;
  }
}

/* Quiet Lift, light variant (DESIGN.md → Elevation). */
.v-theme--light .home-container .house-card:hover,
.v-theme--light .home-container .internal-link-card:hover,
.v-theme--light .home-container .feature-card.cursor-pointer:hover {
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15) !important;
}

/* Text/icons hardcoded light for the dark canvas. */
.v-theme--light .home-container .house-rate {
  color: var(--ink);
}
</style>
