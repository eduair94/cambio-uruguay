<template>
  <VContainer fluid>
    <LoadError v-if="error && !loading" class="mb-6" @retry="refresh()" />
    <LoadingState
      v-else-if="!evolutionData"
      variant="block"
      min-height="240px"
      :label="$t('cargandoDatosHistoricos')"
    />

    <!-- Encabezado con el precio, y a su lado (debajo en el teléfono) las pestañas: Histórico, Cómo
         cambiar y Sucursales. Las tres van enteras en el HTML del servidor (`eager`, `v-show`): lo
         que no se ve igual se indexa. Cada contenedor de una pestaña lleva `data-history-tab`, que
         es como un ancla (#historico, #como-cambiar-brou…) sabe cuál abrir. -->
    <div v-if="evolutionData?.localData" class="cu-hist" @click="onAnchorClick">
      <div class="cu-hist__grid">
        <header class="cu-hist__head">
          <div>
            <ShareButtons corner />
            <h1 class="cu-section-title">
              {{
                isBcu
                  ? bcuText.detailHeading(currencyLabel)
                  : $t('historical.heading', {
                      currency: currencyLabel,
                      origin: exchangeHouseName,
                    })
              }}
            </h1>
          </div>

          <!-- Una casa con dos precios (BROU: pizarra y eBROU): se mira uno por vez, y todo lo de
               la página —cifras, gráfico, récords, cambios y tabla— es de ése. -->
          <VBtnToggle
            v-if="series.length > 1"
            v-model="pickedType"
            color="primary"
            class="cu-btn-grid"
            mandatory
            role="group"
            :aria-label="tx('pickSeries')"
            data-testid="history-series"
          >
            <VBtn
              v-for="type in series"
              :key="type"
              :value="type"
              :aria-pressed="type === activeType"
            >
              {{ seriesLabel(type) }}
            </VBtn>
          </VBtnToggle>
          <p v-else-if="!isBcu && activeType" class="cu-hist__soft">
            {{ seriesLabel(activeType) }}
          </p>

          <!-- The answer, in server-rendered plain text: the figure the search query asked for,
               before any chart or selector. Suppressed entirely when the payload is incomplete: a
               finance page states no rate rather than a partial one. -->
          <template v-if="answerFacts && !isBcu">
            <!-- Un solo bloque: los precios y sus renglones van juntos, y el gráfico entra en la
                 primera pantalla del teléfono (tests/e2e/historico-detail-tabs.spec.ts). -->
            <div class="cu-hist__quote">
              <dl class="cu-hist__now" data-testid="history-now">
                <div>
                  <dt>{{ tx('sellsAt') }}</dt>
                  <dd>$ {{ formatRate(answerFacts.sell, localeTag) }}</dd>
                </div>
                <div>
                  <dt>{{ tx('buysAt') }}</dt>
                  <dd>$ {{ formatRate(answerFacts.buy, localeTag) }}</dd>
                </div>
              </dl>
              <p class="cu-hist__soft" data-testid="history-move">
                {{ moveSentence }}
                <strong v-if="!quoteIsFromToday" class="cu-hist__stale">
                  {{ tx('stale', { date: asOfDate }) }}
                </strong>
              </p>
              <!-- Quien busca «cotización brou» quiere los dos precios del banco, no elegir uno: el
                   que no se está mirando va en una línea, del mismo día y sin tocar nada. -->
              <p
                v-for="other in otherQuotes"
                :key="other.type"
                class="cu-hist__soft"
                data-testid="history-other-series"
              >
                {{
                  tx('otherSeries', {
                    channel: seriesLabel(other.type),
                    sell: formatRate(other.sell, localeTag),
                    buy: formatRate(other.buy, localeTag),
                  })
                }}
              </p>
              <!-- Las demás monedas de la casa están en su página de marca, y el enlace estaba sólo
                   al pie, quince pantallas más abajo. Sólo con precio de hoy: sin él la página de
                   marca puede no existir (ver `brandHubPath`) y «hoy» sería mentira. -->
              <NuxtLink
                v-if="quoteIsFromToday"
                :to="localePath(brandHubPath)"
                class="cu-hist__link cu-link"
                data-testid="history-all-rates"
              >
                {{ tx('allRates', { origin: exchangeHouseName }) }}
              </NuxtLink>
            </div>
          </template>

          <template v-if="isBcu">
            <p v-if="answerFacts" class="mb-0">
              {{ answerSentence }}
              <time :datetime="answerFacts.asOf" class="cu-hist__soft">
                {{ `${bcuText.recordDate}: ${asOfDate}` }}
              </time>
            </p>
            <p v-else class="mb-0">{{ bcuText.empty }}</p>
            <div class="d-flex flex-row flex-wrap ga-2">
              <VBtn :href="BCU_HISTORY_SOURCE" target="_blank" variant="outlined">
                <VIcon start>mdi-web</VIcon>
                {{ bcuText.source }}
              </VBtn>
            </div>
          </template>
        </header>

        <div class="cu-hist__main">
          <VTabs
            v-if="tabs.length > 1"
            v-model="tab"
            color="link"
            grow
            class="cu-hist__tabs"
            :aria-label="tx('tabs.label')"
          >
            <VTab v-for="item in tabs" :key="item.value" :value="item.value">
              {{ item.label }}
            </VTab>
          </VTabs>

          <!-- Sin deslizar con el dedo (el gráfico usa ese gesto) y sin transición: los paneles miden
               miles de píxeles distinto y animar el alto movía la página bajo el ancla. -->
          <VTabsWindow v-model="tab" :touch="false">
            <VTabsWindowItem
              value="historico"
              eager
              :transition="false"
              :reverse-transition="false"
            >
              <section
                id="historico"
                class="cu-hist__panel"
                data-history-tab="historico"
                :aria-label="tx('tabs.historico')"
              >
                <VBtnToggle
                  v-model="selectedPeriod"
                  color="primary"
                  class="cu-btn-grid cu-hist__periods"
                  mandatory
                  role="group"
                  :aria-label="tx('period.label')"
                  data-testid="history-period"
                  @update:model-value="onPeriodChange"
                >
                  <VBtn
                    v-for="months in periodChoices(selectedPeriod)"
                    :key="months"
                    :value="months"
                    :aria-pressed="months === selectedPeriod"
                  >
                    {{ periodLabel(months) }}
                  </VBtn>
                </VBtnToggle>

                <h2 class="d-sr-only">{{ chartLabel }}</h2>
                <!-- The name goes on the <canvas role="img"> that vue-chartjs renders, not on this
                     wrapper: a named div around an unnamed img role is what axe flagged. -->
                <div class="chart-container" :aria-busy="loading">
                  <VProgressLinear v-if="loading" indeterminate color="link" absolute />
                  <Line
                    v-if="chartType === 'line'"
                    ref="chartRef"
                    :data="chartData"
                    :options="chartOptions"
                    :aria-label="chartLabel"
                  />
                  <Bar
                    v-else
                    ref="chartRef"
                    :data="chartData"
                    :options="chartOptions"
                    :aria-label="chartLabel"
                  />
                </div>
                <div class="cu-hist__under">
                  <ul class="cu-hist__legend">
                    <li
                      v-for="dataset in chartData.datasets.filter(d => !('cuProjection' in d))"
                      :key="dataset.label"
                    >
                      <span
                        class="cu-hist__key"
                        :style="{ backgroundColor: dataset.borderColor }"
                        aria-hidden="true"
                      />
                      {{ dataset.label }}
                    </li>
                    <li v-if="projectionOn">
                      <span
                        class="cu-hist__key cu-hist__key--dashed"
                        :style="{ borderColor: palette.sell }"
                        aria-hidden="true"
                      />
                      {{ tx('scenario.legend') }}
                    </li>
                    <template v-if="movesOnChart.length">
                      <li>
                        <span
                          class="cu-hist__dot"
                          :style="{ backgroundColor: MOVE_COLORS.up }"
                          aria-hidden="true"
                        />
                        {{ tx('jumps.up') }}
                      </li>
                      <li>
                        <span
                          class="cu-hist__dot"
                          :style="{ backgroundColor: MOVE_COLORS.down }"
                          aria-hidden="true"
                        />
                        {{ tx('jumps.down') }}
                      </li>
                    </template>
                  </ul>
                  <VBtnToggle
                    v-model="chartType"
                    mandatory
                    density="default"
                    color="primary"
                    role="group"
                    :aria-label="tx('chartType')"
                    class="cu-trail"
                  >
                    <VBtn value="line" :aria-label="$t('chartTypeLine')">
                      <VIcon>mdi-chart-line</VIcon>
                    </VBtn>
                    <VBtn value="bar" :aria-label="$t('chartTypeBar')">
                      <VIcon>mdi-chart-bar</VIcon>
                    </VBtn>
                  </VBtnToggle>
                </div>

                <div v-if="chartRows.length" class="cu-hist__zoom">
                  <span class="cu-hist__soft">{{ tx('chartZoom.hint') }}</span>
                  <VBtn
                    v-if="zoomed"
                    size="small"
                    variant="tonal"
                    prepend-icon="mdi-magnify-minus-outline"
                    data-testid="history-zoom-reset"
                    @click="resetZoom"
                  >
                    {{ tx('chartZoom.reset') }}
                  </VBtn>
                </div>

                <ScenarioPanel
                  v-if="projectionAvailable && chartType === 'line' && chartRows.length"
                  v-model:enabled="projectionEnabled"
                  :scenario="projectionScenario"
                  :status="projectionStatus"
                  :excluded="projectionExcluded"
                  :driver-labels="driverLabels"
                  @toggle-event="toggleProjectionEvent"
                />

                <!-- Los puntos del gráfico, como lista: elegir un día es un toque en una ficha, no
                     apuntarle a un círculo de 5 px. Del día elegido, lo que se sabe de ese salto. -->
                <section
                  v-if="movesOnChart.length"
                  class="cu-hist__jumps"
                  aria-labelledby="cu-hist-jumps-title"
                  data-testid="history-jumps"
                >
                  <h3 id="cu-hist-jumps-title" class="text-subtitle-1 font-weight-bold">
                    {{ tx('jumps.title') }}
                  </h3>
                  <p class="cu-hist__soft">{{ tx('jumps.about', { ref: jumpRef }) }}</p>
                  <VChipGroup
                    :model-value="selectedMove"
                    column
                    :aria-label="tx('jumps.list')"
                    @update:model-value="pickMove($event, true)"
                  >
                    <VChip
                      v-for="move in jumpList"
                      :key="move.date"
                      :value="move.date"
                      class="cu-hist__jump"
                      size="small"
                      variant="tonal"
                      filter
                      :color="move.direction === 'down' ? 'error' : 'success'"
                    >
                      {{ formatDate(move.date) }}
                      <span class="cu-hist__jump-pct">
                        {{ formatChangePct(move.pctChange, localeTag) }}&nbsp;%
                      </span>
                    </VChip>
                  </VChipGroup>
                  <VCard
                    v-if="pickedMove"
                    ref="jumpDetail"
                    variant="flat"
                    class="cu-panel cu-hist__jump-detail"
                    data-testid="history-jump-detail"
                  >
                    <p class="font-weight-medium mb-2">{{ pickedSentence }}</p>
                    <MoveExplanation
                      :move="pickedMove"
                      :driver-series="driverSeriesArr"
                      :driver-labels="driverLabels"
                    />
                    <NuxtLink
                      v-if="currencyUpper === 'USD'"
                      :to="localePath('/por-que-sube-el-dolar')"
                      class="cu-link d-inline-block mt-3"
                    >
                      {{ tx('jumps.more') }}
                    </NuxtLink>
                  </VCard>
                </section>

                <p v-if="answerFacts && !isBcu" class="cu-hist__answer">
                  {{ answerSentence }}
                  <time :datetime="answerFacts.asOf" class="cu-hist__soft">
                    {{ $t('historical.asOf', { date: asOfDate }) }}
                  </time>
                </p>

                <!-- Espejo de otra pizarra: en vez de repetir los récords de la fuente, se publica
                     por qué no los hay. Texto único de esta URL, y el dato que el lector vino a
                     buscar cuando compara cuatro casas con el mismo precio. -->
                <VAlert v-if="answerFacts && mirror" type="info" density="comfortable">
                  <div class="font-weight-medium mb-1">
                    {{ $t('mirror.title', { source: mirror.sourceName }) }}
                  </div>
                  <p class="mb-2 text-body-2">
                    {{ $t('mirror.body', { casa: exchangeHouseName, source: mirror.sourceName }) }}
                  </p>
                  <VBtn :to="localePath(mirrorSourcePath(mirror))" variant="tonal">
                    {{ $t('mirror.cta', { source: mirror.sourceName }) }}
                  </VBtn>
                </VAlert>

                <template v-if="isBcu">
                  <p v-if="bcuScope" class="cu-hist__soft mt-0">{{ bcuScope }}</p>
                  <p class="mt-0 mb-0">{{ bcuExplanation }}</p>
                  <NuxtLink :to="localePath('/cotizacion-del-bcu')" class="cu-hist__link cu-link">
                    {{ bcuText.methodologyLink }}
                  </NuxtLink>
                </template>
              </section>
            </VTabsWindowItem>

            <!-- Cómo se toma este precio. Las tarjetas de la portada («#1 Prex $ 40,95») traen acá, y
                 quien hace clic en el nombre de una casa pregunta también cómo se accede a ese
                 precio. El BCU no es una casa donde se cambie: ahí no hay pestaña. -->
            <VTabsWindowItem
              v-if="!isBcu"
              value="como"
              eager
              :transition="false"
              :reverse-transition="false"
            >
              <div class="cu-hist__panel" data-history-tab="como">
                <CasaHowItWorks
                  :origin="String(route.params.origin)"
                  :casa="exchangeHouseName"
                  :code="currencyName"
                  :rows="howItWorksRows"
                  :type="activeType || null"
                  :fresh="quoteIsFromToday"
                  :as-of-label="asOfDate"
                  :website="evolutionData.localData.website"
                  :bcu="evolutionData.localData.bcu"
                  :maps="evolutionData.localData.maps"
                  :show-branches="false"
                  history-anchor="historico"
                  @update:type="pickedType = $event"
                />
              </div>
            </VTabsWindowItem>

            <VTabsWindowItem
              v-if="hasBranches"
              value="sucursales"
              eager
              :transition="false"
              :reverse-transition="false"
            >
              <section
                id="sucursales"
                class="cu-hist__panel"
                data-history-tab="sucursales"
                aria-labelledby="sucursales-titulo"
              >
                <h2 id="sucursales-titulo" class="cu-block-title cu-hist__h2">
                  {{ tx('branchesTitle', { casa: exchangeHouseName }) }}
                </h2>
                <CasaBranches
                  v-if="casaProfile?.branches.shown.length"
                  :origin="String(route.params.origin)"
                  :branches="casaProfile.branches"
                />
                <div v-if="evolutionData.localData.departments.length">
                  <h3 class="cu-hist__h3">{{ tx('departments') }}</h3>
                  <ul class="cu-hist__depts">
                    <li v-for="dept in evolutionData.localData.departments" :key="dept">
                      <VChip
                        :to="localePath(`/?location=${dept}`)"
                        variant="outlined"
                        prepend-icon="mdi-map-marker-outline"
                        class="cu-hist__dept"
                      >
                        {{ dept }}
                      </VChip>
                    </li>
                  </ul>
                </div>
              </section>
            </VTabsWindowItem>
          </VTabsWindow>
        </div>

        <!-- Últimos cambios fechados de ESTA casa en ESTA moneda, en texto servido por el servidor:
             lo único que un competidor de una sola cotización no puede publicar. Se oculta entero
             sin datos: una lista vacía no es una lista. En pantalla ancha acompaña a las tres
             pestañas; en el teléfono, sólo al histórico. -->
        <section
          v-if="recentChangeRows.length"
          v-show="recentChangeRows.some(isShownChange)"
          class="cu-changes"
          :class="{ 'cu-changes--other-tab': tab !== 'historico' }"
        >
          <h2 class="cu-block-title cu-hist__h2">
            {{
              $t('historical.recentChangesTitle', {
                origin: exchangeHouseName,
                currency: currencyLabel,
              })
            }}
          </h2>
          <ol class="cu-changes__list">
            <li
              v-for="row in recentChangeRows"
              v-show="isShownChange(row)"
              :key="row.id"
              class="cu-change"
            >
              <time :datetime="row.observedAt" class="cu-change__day">{{ row.day }}</time>
              <span v-if="row.type && series.length < 2" class="cu-change__type">
                {{ row.type }}
              </span>
              <span v-if="row.sellChanged" class="cu-change__move">
                <span>{{ $t('rateChanges.sell') }}</span>
                <b>
                  $&nbsp;{{ row.previousSell }}
                  <VIcon size="14" aria-hidden="true">mdi-arrow-right</VIcon>
                  $&nbsp;{{ row.sell }}
                </b>
              </span>
              <span v-if="row.buyChanged" class="cu-change__move">
                <span>{{ $t('rateChanges.buy') }}</span>
                <b>
                  $&nbsp;{{ row.previousBuy }}
                  <VIcon size="14" aria-hidden="true">mdi-arrow-right</VIcon>
                  $&nbsp;{{ row.buy }}
                </b>
              </span>
            </li>
          </ol>
          <p class="cu-hist__soft">
            {{ $t('historical.recentChangesIntro', { origin: exchangeHouseName }) }}
          </p>
          <NuxtLink :to="localePath('/ultimos-cambios')" class="cu-hist__link cu-link">
            {{ $t('historical.recentChangesAll') }}
          </NuxtLink>
        </section>
      </div>

      <!-- El resto del histórico, a todo el ancho: resumen del período, análisis y tabla. -->
      <div v-show="tab === 'historico'" class="cu-hist__rest" data-history-tab="historico">
        <section class="cu-hist__summary">
          <h2 class="cu-block-title cu-hist__h2">{{ $t('historicoCotizaciones') }}</h2>
          <!-- Records for THIS casa and THIS currency: facts no single-rate competitor can publish,
               and unique text per URL, which is what the near-identical templates lacked. -->
          <dl v-if="periodRecords" class="cu-records">
            <div class="cu-record">
              <dt>{{ $t('records.max') }}</dt>
              <dd>
                $&nbsp;{{
                  isBcu
                    ? formatBcuNumber(periodRecords.max.value, locale)
                    : formatRate(periodRecords.max.value, localeTag)
                }}
                <span class="cu-record__note">{{ formatDay(periodRecords.max.date) }}</span>
              </dd>
            </div>
            <div class="cu-record">
              <dt>{{ $t('records.min') }}</dt>
              <dd>
                $&nbsp;{{
                  isBcu
                    ? formatBcuNumber(periodRecords.min.value, locale)
                    : formatRate(periodRecords.min.value, localeTag)
                }}
                <span class="cu-record__note">{{ formatDay(periodRecords.min.date) }}</span>
              </dd>
            </div>
            <div v-if="periodRecords.biggest" class="cu-record">
              <dt>{{ $t('records.biggestMove') }}</dt>
              <dd>
                {{ formatChangePct(periodRecords.biggest.pct, localeTag) }}&nbsp;%
                <span class="cu-record__note">{{ formatDay(periodRecords.biggest.date) }}</span>
              </dd>
            </div>
            <div v-if="periodRecords.daysSinceHigh !== null" class="cu-record">
              <dt>{{ $t('records.daysSinceHigh') }}</dt>
              <dd>{{ $t('records.days', { days: periodRecords.daysSinceHigh }) }}</dd>
            </div>
          </dl>
          <p v-if="streakSentence" class="cu-hist__soft">{{ streakSentence }}</p>

          <!-- BCU figures use the same single type as the chart, never aggregate statistics. -->
          <dl v-if="isBcu && answerFacts" class="cu-records">
            <div class="cu-record">
              <dt>{{ bcuText.latest }} · {{ bcuSeriesLabel }}</dt>
              <dd>
                {{ formatBcuReference(answerFacts, locale) }}
                <span class="cu-record__note">
                  {{ bcuText.unit(currencyName) }} · {{ asOfDate }}
                </span>
              </dd>
            </div>
            <div class="cu-record">
              <dt>{{ bcuText.observations }}</dt>
              <dd>{{ bcuRows.length }}</dd>
            </div>
          </dl>
          <!-- Las cifras son de la serie que se mira (`seriesStats`), no del bloque `statistics` de
               la API: ése mezclaba los precios de la casa. -->
          <dl v-if="!isBcu && stats" class="cu-records" data-testid="history-stats">
            <div v-if="stats.buy" class="cu-record">
              <dt>{{ $t('compraActual') }}</dt>
              <dd>
                {{ formatCurrency(stats.buy.current) }}
                <span class="cu-record__note">
                  {{ $t('cambio') }}: {{ formatChangePct(stats.buy.change, localeTag) }}&nbsp;%
                </span>
              </dd>
            </div>
            <div v-if="stats.sell" class="cu-record">
              <dt>{{ $t('ventaActual') }}</dt>
              <dd>
                {{ formatCurrency(stats.sell.current) }}
                <span class="cu-record__note">
                  {{ $t('cambio') }}: {{ formatChangePct(stats.sell.change, localeTag) }}&nbsp;%
                </span>
              </dd>
            </div>
            <div v-if="stats.buy" class="cu-record">
              <dt>{{ $t('promedioCompra') }}</dt>
              <dd>
                {{ formatCurrency(stats.buy.avg) }}
                <span class="cu-record__note">
                  Min: {{ formatCurrency(stats.buy.min) }} · Max:
                  {{ formatCurrency(stats.buy.max) }}
                </span>
              </dd>
            </div>
            <div class="cu-record">
              <dt>{{ $t('datosTotales') }}</dt>
              <dd>
                {{ stats.count }}
                <span class="cu-record__note">
                  {{ formatDay(stats.start) }} - {{ formatDay(stats.end) }}
                </span>
              </dd>
            </div>
          </dl>
          <ul v-if="!isBcu" class="cu-hist__facts">
            <li>
              <VIcon color="success" size="20" aria-hidden="true">mdi-check-circle</VIcon>
              {{ $t('institucionRegulada') }}
            </li>
            <li>
              <VIcon color="link" size="20" aria-hidden="true">mdi-information</VIcon>
              {{ $t('datosHistoricosDisponibles') }}
            </li>
          </ul>
        </section>

        <!-- El análisis lee la serie preferida de la casa: con la otra elegida no se ofrece. -->
        <AITrendCard
          v-if="!isBcu"
          v-show="activeType === series[0]"
          :insight="aiInsight"
          :loading="aiLoading"
          :error="aiError"
          @analyze="requestAIAnalysis"
        />

        <VCard border>
          <div class="cu-hist__table-head">
            <h2 class="cu-block-title cu-hist__h2">{{ $t('datosDetallados') }}</h2>
            <VTextField
              v-model="search"
              class="cu-hist__search"
              append-inner-icon="mdi-magnify"
              :label="$t('buscarPorFecha')"
              single-line
              hide-details
            />
          </div>
          <VCardText v-if="isBcu" class="pt-0">
            <p class="text-body-2 mb-0">{{ bcuText.tableNote }}</p>
            <p v-if="!hasSingleBcuReference(tableData)" class="text-body-2 mt-2 mb-0">
              {{ bcuText.dualNote }}
            </p>
          </VCardText>
          <VDataTable
            :headers="headers"
            :items="tableData"
            :search="search"
            :custom-filter="historyTableFilter"
            :items-per-page="25"
            :items-per-page-options="[
              { value: 10, title: '10' },
              { value: 25, title: '25' },
              { value: 50, title: '50' },
              { value: 100, title: '100' },
            ]"
            density="compact"
          >
            <template #item.date="{ item }">
              <span>{{ formatDate((item as any).date) }}</span>
            </template>
            <template #item.reference="{ item }">
              <span>{{ formatBcuReference(item as EvolutionItem, locale) }}</span>
            </template>
            <template #item.buy="{ item }">
              <v-chip
                :color="rangeColor((item as any).buy, stats?.buy)"
                variant="flat"
                size="small"
              >
                {{ formatCurrency((item as any).buy) }}
              </v-chip>
            </template>
            <template #item.sell="{ item }">
              <v-chip
                :color="rangeColor((item as any).sell, stats?.sell)"
                variant="flat"
                size="small"
              >
                {{ formatCurrency((item as any).sell) }}
              </v-chip>
            </template>
            <template #item.spread="{ item }">
              <span>{{ formatCurrency((item as any).spread) }}</span>
            </template>
            <template #item.type="{ item }">
              <v-chip v-if="(item as any).type" size="small" variant="outlined">
                {{ (item as any).type }}
              </v-chip>
              <span v-else>-</span>
            </template>
          </VDataTable>
        </VCard>
      </div>
    </div>

    <!-- Data-grounded FAQ for this currency + scoped FAQPage JSON-LD -->
    <FaqBlock
      v-if="!isBcu && currencyFaqItems.length"
      :items="currencyFaqItems"
      :heading="$t('faq.title')"
    />

    <!-- Enlace a la página de MARCA de la casa (utils/casaBrandPage.ts), con el nombre de la
         casa en el ancla. Esta página es la del dólar —o la del real, o la del euro— de esa casa:
         su título arranca por la moneda («Dólar en BROU hoy») para no disputarle a la de marca la
         consulta que trae sólo el nombre. Antes este botón mandaba a /casa/<casa>, la ficha que
         ahora declara canónica a la página de marca. -->
    <v-row class="mt-6">
      <v-col v-if="evolutionData?.localData" cols="12" class="text-center">
        <v-btn
          link
          class="cu-cta-btn mb-4"
          color="primary"
          variant="tonal"
          size="large"
          :to="localePath(brandHubPath)"
        >
          <v-icon start>mdi-storefront-outline</v-icon>
          {{ isBcu ? bcuText.hubLink : $t('historical.brandLink', { origin: exchangeHouseName }) }}
        </v-btn>
      </v-col>
      <v-col cols="12" class="text-center">
        <v-btn link class="mb-4" color="primary" variant="text" :to="localePath('/')">
          <v-icon start>mdi-arrow-left</v-icon>
          {{ $t('volverAlInicio') }}
        </v-btn>
      </v-col>
    </v-row>
  </VContainer>
</template>

<script setup lang="ts">
import { scrollMotion } from '~/utils/motionPresets'
import { VDataTable } from 'vuetify/components'
import { useSeoMeta } from '#imports'
import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js'
import { format, parseISO } from 'date-fns'
import { computed, nextTick, ref } from 'vue'
import { Bar, Line } from 'vue-chartjs'
import MoveExplanation from '~/components/analysis/MoveExplanation.vue'
import ScenarioPanel from '~/components/analysis/ScenarioPanel.vue'
import { useRoute, useRouter } from 'vue-router'
import { currencyFaqIds, type FaqItem } from '~/utils/faqAnswers'
import { useTheme } from 'vuetify'
import { focusWindow, markPoints, MOVE_COLORS, nearestMarkedIndex } from '~/utils/chartMoveMarkers'
import { projectionDatasets, tooltipIndex } from '~/utils/scenarioChart'
import { attributeMove } from '~/utils/attribution'
import {
  historyDetailCanonicalPath,
  hreflangLinksFor,
  isFoldedHistoryType,
} from '~/utils/historyCanonical'
import {
  BCU_HISTORY_SOURCE,
  bcuHistoryCopy,
  bcuReferenceExplanation,
  formatBcuNumber,
  formatBcuReference,
  hasSingleBcuReference,
} from '~/utils/bcuHistory'
import { mirrorOf, mirrorSourcePath } from '~/utils/rateMirrors'
import { casaBrandPath, casaHubPath } from '~/utils/casaBrandPage'
import { accessForRate, latestRowsByType } from '~/utils/casaHowItWorks'
import { requiresAccount } from '~/utils/exchangeChannel'
import { historyDetailMessages } from '~/utils/historyDetailMessages'
import { readSavedPeriod, writeSavedPeriod } from '~/utils/periodStorage'
import { historyRowMatches } from '~/utils/historySearch'
import { computePageRecords, sanitizeSeries } from '~/utils/rateStats'
import {
  ALL_MONTHS,
  axisLabel,
  coveredMonths,
  DEFAULT_MONTHS,
  otherSeriesQuotes,
  parsePeriod,
  partialStart,
  periodChoices,
  seriesStats,
  seriesTypes,
  type SideStats,
} from '~/utils/rateSeries'
import { currencyDisplayName, currencyFromSlug, type CurrencyLang } from '~/utils/currencyPages'
import {
  factsFromRows,
  formatChangePct,
  formatRate,
  rateAnswerFacts,
  selectTypeRows,
  type EvolutionRow,
  type EvolutionStatistics,
} from '~/utils/rateAnswer'

const theme = useTheme()
const { t } = useI18n()
/** Los textos propios de esta página; `t` son los del sitio. */
const { t: tx } = useI18n({ useScope: 'local', messages: historyDetailMessages })
const localePath = useLocalePath()

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
)
// Define types
interface EvolutionItem {
  date: string
  buy: number
  sell: number
  type?: string
  name?: string
}

interface Statistics {
  buy: {
    current: number
    change: number
    avg: number
    min: number
    max: number
  }
  sell: {
    current: number
    change: number
    avg: number
    min: number
    max: number
  }
  totalDataPoints: number
  dateRange: {
    start: string
    end: string
  }
}

interface LocalData {
  name: string
  website: string
  maps: string
  bcu: string
  departments: string[]
}

interface EvolutionData {
  evolution: EvolutionItem[]
  statistics: Statistics
  localData: LocalData
}

// Route validation
// La moneda tiene que SER una moneda. Antes bastaba con que el parámetro existiera, así que
// /historico/brou/xyz respondía 200 con 242 KB, canonical a sí misma e `index, follow`: un espacio
// de rastreo infinito colgando de la familia con más impresiones del sitio después de la home
// (75.271 en 28 días). Lo mismo con /historico/bcu/promed.fondo, donde el segmento era un tipo de
// tasa y no una moneda.
//
// La lista son los códigos que la API devuelve de verdad (medidos el 2026-09-03), y se comparan en
// minúscula porque esa es la grafía canónica que declara el sitemap. El origen NO se valida acá:
// una casa inexistente ya cae en el 404 del hub /historico/<casa>, y pedir el directorio en la
// guarda de las 670 URLs de esta familia costaría más de lo que evita.
definePageMeta({
  validate: route => {
    const currency = String(route.params.currency ?? '').toLowerCase()
    if (!route.params.origin || !currency) return false
    // Inline y no importado: `definePageMeta` es una macro que el compilador extrae del módulo.
    return [
      'ars',
      'aud',
      'brl',
      'cad',
      'chf',
      'clp',
      'cop',
      'eur',
      'gbp',
      'jpy',
      'mxn',
      'pen',
      'pyg',
      'ui',
      'up',
      'ur',
      'usd',
      'xau',
    ].includes(currency)
  },
})

// Router and route
const router = useRouter()
const route = useRoute()

// Get API service and loading composable
const { getEvolutionData } = useApiService()
const { withLoading } = useLoading()

// AI Insights
const { loading: aiLoading, error: aiError, insight: aiInsight, getTrendAnalysis } = useAIInsights()

const { locale } = useI18n()
const isBcu = computed(() => String(route.params.origin).toLowerCase() === 'bcu')
const bcuText = computed(() => bcuHistoryCopy(locale.value))

/** BCP-47 tag for number/date formatting: the site's audience is Uruguay. */
const localeTag = computed(() => dateLocale(locale.value))

// Data-grounded FAQ for this currency (rate/buy/sell of route.params.currency),
// rendered with its own scoped FAQPage JSON-LD via FaqBlock.
const { data: faqData } = await useFetch<{ generatedAt: string; items: FaqItem[] }>('/api/faq', {
  query: { lang: locale },
  default: () => ({ generatedAt: '', items: [] as FaqItem[] }),
})
const currencyFaqItems = computed(() => {
  const ids = currencyFaqIds(String(route.params.currency ?? '').toUpperCase())
  return (faqData.value?.items ?? []).filter(i => ids.includes(i.id))
})

const requestAIAnalysis = async () => {
  const lang = locale.value?.startsWith('en') ? 'en' : locale.value?.startsWith('pt') ? 'pt' : 'es'
  await getTrendAnalysis(route.params.currency as string, lang, route.params.origin as string)
}

// Reactive state
const chartType = ref('line')
const search = ref('')
/**
 * VDataTable compara la búsqueda contra la fecha ISO y el número con punto, no contra lo que
 * muestra la tabla: «19/12/2026» o «41,05» no encontraban nada. Lo llama una vez por columna;
 * decide la fila entera (utils/historySearch.ts).
 */
const historyTableFilter = (_value: unknown, query: string, item?: { raw?: unknown }) =>
  historyRowMatches((item?.raw ?? {}) as Record<string, unknown>, query)
const selectedPeriod = ref(parsePeriod(route.query.period) ?? DEFAULT_MONTHS)

// Phase 3: inline move markers + attribution, gated to currencies the
// analysis backend actually supports. Any other currency (or a failed
// fetch) leaves the chart exactly as it was before this feature — no
// markers, no extra tooltip line, no thrown errors.
const ANALYSIS_SUPPORTED = new Set(['USD', 'EUR', 'ARS'])
const currencyUpper = computed(() => String(route.params.currency ?? '').toUpperCase())
const analysisSupported = computed(
  () => !isBcu.value && ANALYSIS_SUPPORTED.has(currencyUpper.value)
)

interface AnalysisMove {
  date: string
  pctChange: number
  direction: 'up' | 'down' | 'flat'
  headlines: { title: string; source: string; link: string }[]
  narrative: string | null
}
interface AnalysisResponse {
  moves: AnalysisMove[]
}
interface DriversResponse {
  drivers: { key: string; label: string; source: string }[]
  series: { key: string; points: { date: string; value: number }[] }[]
}

// `server: false` EN LAS DOS, y es la mitad del peso de esta página. "Lazy" no quiere decir "no se
// pide en el servidor": quiere decir que no bloquea la navegación. Se pedían igual durante el SSR y
// se serializaban enteras en __NUXT_DATA__. Medido el 2026-09-03 en /historico/brou/usd:
//
//   página completa                2.431.146 bytes
//   de eso, __NUXT_DATA__          2.107.202 bytes
//   de eso, historico-drivers-USD  1.128.560 bytes   ← /api/drivers pesa 1,69 MB
//            historico-analysis     51.328 bytes
//            evolution-brou-usd     25.114 bytes   ← el dato que la página SÍ muestra
//
// Los dos alimentan exclusivamente el gráfico: `moves` marca los días de movimiento y
// `driverSeriesArr` sólo se lee dentro del callback `afterBody` del tooltip de Chart.js. Nada de
// eso se renderiza en el HTML, así que en el servidor era 1,18 MB que ningún lector ni ningún
// rastreador iba a usar. La familia /historico es la de más impresiones del sitio.
const { data: analysisData } = useLazyAsyncData<AnalysisResponse | null>(
  `historico-analysis-${currencyUpper.value}`,
  async () => {
    if (!analysisSupported.value) return null
    return await $fetch<AnalysisResponse>(`/api/analysis/${currencyUpper.value}`).catch(() => null)
  },
  { server: false }
)

const { data: driversData } = useLazyAsyncData<DriversResponse | null>(
  `historico-drivers-${currencyUpper.value}`,
  async () => {
    if (!analysisSupported.value) return null
    return await $fetch<DriversResponse>('/api/drivers').catch(() => null)
  },
  { server: false }
)

const moves = computed<AnalysisMove[]>(() => analysisData.value?.moves ?? [])
const driverLabels = computed<Record<string, string>>(() =>
  Object.fromEntries((driversData.value?.drivers ?? []).map(d => [d.key, d.label]))
)
const driverSeriesArr = computed(() => driversData.value?.series ?? [])

// Zoom del gráfico (rueda, pellizco, arrastre) y el salto elegido, en el gráfico o en la lista.
const {
  chartRef,
  zoomed,
  zoomOptions,
  reset: resetZoom,
  focus: focusZoom,
} = useChartZoom({
  minRange: 7,
})
const selectedMove = ref<string | null>(null)
const jumpDetail = ref<{ $el?: HTMLElement } | null>(null)

// La proyección de escenarios (sólo el dólar, sólo en líneas): se pide al prenderla y el panel de
// abajo saca o pone eventos. Los textos del lienzo (leyenda, tooltip) están en historyDetailMessages.
const {
  enabled: projectionEnabled,
  scenario: projectionScenario,
  status: projectionStatus,
  excluded: projectionExcluded,
  available: projectionAvailable,
  activeEvents: projectionEvents,
  fan: projectionFan,
  showing: projectionShowing,
  toggleEvent: toggleProjectionEvent,
} = useScenarioProjection(currencyUpper)
const projectionOn = computed(() => projectionShowing.value && chartType.value === 'line')

const periodLabel = (months: number) => {
  if (months === ALL_MONTHS) return tx('period.all')
  if (months === 12) return tx('period.year')
  return months === 1 ? tx('period.month') : tx('period.months', { n: months })
}

// Table headers
const headers = computed(() =>
  isBcu.value
    ? [
        {
          title: t('fechaLabel'),
          key: 'date',
          sortable: true,
          cellProps: { class: 'cu-cell-title' },
        },
        { title: bcuText.value.value, key: 'reference', sortable: false },
        { title: t('tipoLabel'), key: 'type', sortable: false },
        { title: t('nombre'), key: 'name', sortable: false },
      ]
    : [
        {
          title: t('fechaLabel'),
          key: 'date',
          sortable: true,
          cellProps: { class: 'cu-cell-title' },
        },
        { title: t('compra'), key: 'buy', sortable: true },
        { title: t('venta'), key: 'sell', sortable: true },
        { title: 'Spread', key: 'spread', sortable: true },
        // Sólo si la casa los publica: hay series sin tipo y con un número interno por nombre («4»).
        ...(tableData.value.some(row => row.type)
          ? [{ title: t('tipoLabel'), key: 'type', sortable: false }]
          : []),
        ...(tableData.value.some(row => /[a-z]/i.test(row.name || ''))
          ? [{ title: t('nombre'), key: 'name', sortable: false }]
          : []),
      ]
)

// Utility function to format origin name
const formatOriginName = (origin: string): string => {
  if (!origin) return ''
  return origin.replace(/[-_]/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
}

// El período de la URL manda; sin él, el que el lector eligió la última vez.
const loadPeriodFromStorage = () => {
  const fromUrl = parsePeriod(route.query.period)
  if (fromUrl) return savePeriodToStorage(fromUrl)
  const saved = parsePeriod(readSavedPeriod())
  if (saved) {
    selectedPeriod.value = saved
    updateUrlQuery(saved)
  }
}

onMounted(() => {
  const hash = route.hash
  loadPeriodFromStorage()
  openAnchor(hash)
})

// Blocking (not lazy) on purpose: this is the site's highest-impression
// template, and with a lazy fetch the server rendered a spinner — the casa name,
// the rate, the table and the whole header block sit behind `v-if="evolutionData"`.
// Googlebot, AI crawlers and the SERP snippet saw none of it. The payload is one
// small JSON document from an endpoint that is already cached upstream; the
// heavy `/api/analysis` and `/api/drivers` overlays stay lazy below.
const {
  data: evolutionData,
  error,
  pending: loading,
  refresh,
} = await useAsyncData(
  `evolution-${route.params.origin}-${route.params.currency}-${route.params.type || 'default'}`,
  async () => {
    const { origin, currency, type } = route.params
    const period = parsePeriod(route.query.period) ?? DEFAULT_MONTHS

    return await withLoading(async () => {
      const result = await getEvolutionData(
        origin as string,
        currency as string,
        type as string | undefined,
        period
      )

      if (result.error) {
        // La API contesta 400 a una casa que no conoce («Invalid origin parameter») y 404, con la casa
        // en el cuerpo, a una sin filas de esa moneda o ese tipo: esa URL no existe y es un 404. Un 404
        // sin esa respuesta es la API recién arrancada, que todavía no registró sus rutas: una falla.
        const { status, data } = result.error
        const missing = status === 400 || (status === 404 && !!data?.origin)
        throw createError({
          statusCode: missing ? 404 : 503,
          statusMessage: result.error.message || 'Error loading evolution data',
        })
      }

      return result.data as EvolutionData
    }, 'Cargando datos históricos...')
  }
)

// El error se lanza DESPUÉS de un await del setup: Nuxt dibuja el aviso pero la respuesta salía
// 200, con canonical a sí misma e `index, follow`. Search Console lo marcó soft 404
// (/historico/cambio_vexel/eur, validación fallida el 12/12/2026), y /historico/<cualquier
// cosa>/usd contestaba igual: la guarda de `validate` sólo mira la moneda. El estado va a mano,
// como en /autos-usados-uruguay/precios/<modelo>.
// Sin `import.meta.server`: historicoDetailHead.test.ts corre la página compilada a CommonJS en una
// VM, donde `import.meta` no existe. `useRequestEvent()` ya es `undefined` en el navegador.
if (error.value) {
  const failure = error.value as { statusCode?: number } | null
  const event = useRequestEvent()
  if (event) {
    setResponseStatus(event, failure?.statusCode === 404 ? 404 : 503)
    useResponseHeader('cache-control').value = 'no-store, max-age=0'
  }
  // La página 404 ofrece el buscador y otras casas. Reintentar sólo sirve ante una caída.
  if (failure?.statusCode === 404) {
    throw createError({ statusCode: 404, statusMessage: 'Not Found', fatal: true })
  }
}

// Watch for changes in the period query parameter
watch(
  () => route.query.period,
  (newPeriod, oldPeriod) => {
    if (newPeriod !== oldPeriod && newPeriod !== undefined) {
      selectedPeriod.value = parsePeriod(newPeriod) ?? DEFAULT_MONTHS
      withLoading(async () => {
        await refresh()
      }, 'Actualizando período...')
    }
  }
)

// Dynamic names for SEO
const exchangeHouseName = computed(() => {
  return evolutionData.value?.localData?.name || formatOriginName(route.params.origin as string)
})

// Currency codes (usd/eur/brl/ars/xau…) read better uppercased in the title,
// H1 and breadcrumb ("BROU USD hoy" not "BROU usd hoy").
const currencyName = computed(() => String(route.params.currency ?? '').toUpperCase())

// This route serves USD, EUR, BRL, ARS, XAU… so the H1 and the answer sentence
// must name the actual currency ("el dólar", "o real"), never a hardcoded one.
const currencyLabel = computed(() => {
  const code = currencyFromSlug(String(route.params.currency ?? ''))
  if (!code) return currencyName.value
  return currencyDisplayName(code, locale.value as CurrencyLang)
})

// Los precios que publica la casa, uno por serie: `/evolution/brou/USD` intercala la pizarra y el
// eBROU. La página mira UNO por vez: mezclados, el gráfico es una franja, los récords son de dos
// precios y la variación resta el eBROU de junio contra la pizarra de hoy. El BCU sigue con su
// propia regla (`bcuRows`).
const evolutionRows = computed<EvolutionRow[]>(
  () => (evolutionData.value as EvolutionData | null)?.evolution ?? []
)
const series = computed(() => (isBcu.value ? [] : seriesTypes(evolutionRows.value)))
const chosenType = ref<string | null>(null)
const activeType = computed(() =>
  chosenType.value !== null && series.value.includes(chosenType.value)
    ? chosenType.value
    : (series.value[0] ?? '')
)
const pickedType = computed({
  get: () => activeType.value,
  set: type => {
    chosenType.value = type
  },
})
const rowsOf = (type: string | undefined) =>
  [...selectTypeRows(evolutionRows.value, type)].sort(
    (a, b) => Date.parse(a.date) - Date.parse(b.date)
  )
const seriesRows = computed(() => rowsOf(activeType.value))
const stats = computed(() => seriesStats(seriesRows.value))
/** El otro precio de la casa (BROU: el eBROU cuando se mira la pizarra), si es del mismo día. */
const otherQuotes = computed(() =>
  isBcu.value ? [] : otherSeriesQuotes(evolutionRows.value, activeType.value)
)

/** «Pizarra», «eBROU (clientes)»: el canal por el que se toma ese precio. */
const seriesLabel = (type: string) => {
  const origin = String(route.params.origin)
  const known = ['', 'BILLETE', 'EBROU', 'TRANSFERENCIA'].includes(type)
  const name = known
    ? tx(`channel.${accessForRate(origin, type)}`)
    : type.charAt(0) + type.slice(1).toLowerCase()
  const others = series.value.some(other => !requiresAccount(origin, other))
  return others && requiresAccount(origin, type) ? tx('clients', { channel: name }) : name
}

// The facts the SSR answer block states, or null when the payload is incomplete
// — in which case the page renders its generic copy instead of a partial rate.
// Built from the evolution ROWS of a single rate type. Falls back to the API's
// `statistics` when the payload has no rows to select from.
const factsFor = (rows: readonly EvolutionRow[]) => {
  const statistics = (evolutionData.value as { statistics?: EvolutionStatistics } | null)
    ?.statistics
  const months = statistics?.dateRange?.periodMonths
  const fromRows = rows.length
    ? factsFromRows(rows, rows[0]!.type, coveredMonths(rows, months))
    : null
  // A missing BCU type is not evidence for the last date/value of another type.
  return isBcu.value ? fromRows : (fromRows ?? rateAnswerFacts(statistics))
}
/** Los de la serie que se mira. */
const answerFacts = computed(() => factsFor(isBcu.value ? bcuRows.value : seriesRows.value))
/** Los de la serie preferida: la descripción y los enlaces no cambian por lo que se elija acá. */
const pageFacts = computed(() =>
  isBcu.value ? answerFacts.value : factsFor(rowsOf(route.params.type as string | undefined))
)

/** El período de los datos que hay en pantalla: el elegido recién rige cuando llegan. */
const selectedPeriodLoaded = computed(
  () =>
    (evolutionData.value as { statistics?: EvolutionStatistics } | null)?.statistics?.dateRange
      ?.periodMonths ?? selectedPeriod.value
)

/** «La venta subió 1,44 % en 6 meses.», o desde la fecha en que arranca la serie. */
const moveSentence = computed(() => {
  const facts = answerFacts.value
  if (!facts) return ''
  const start = partialStart(seriesRows.value, selectedPeriodLoaded.value)
  const months = facts.periodMonths
  const inMonths = months === 1 ? tx('move.inMonth') : tx('move.inMonths', { n: months })
  return tx(`move.${facts.direction}`, {
    pct: formatRate(Math.abs(facts.changePct), localeTag.value),
    span: start ? tx('move.since', { date: formatDay(start) }) : inMonths,
  })
})
// A dónde va el botón con el nombre de la casa: su página de marca. Con la misma regla de frescura
// que la descripción «Live» de abajo: si la última cotización no es de hoy, la casa puede no estar
// en el tablero del día y su página de marca responde 404 (`cambio_minas`, 19/10/2026), así que el
// botón cae en la ficha, que existe siempre. El BCU tiene su propia página y no pasa por la regla.
const brandHubPath = computed(() => {
  const origin = String(route.params.origin)
  if (isBcu.value) return casaBrandPath(origin)
  return casaHubPath(origin, (pageFacts.value?.ageDays ?? Number.POSITIVE_INFINITY) < 1)
})

/** Render an ISO date as `DD/MM/AAAA` in Montevideo. */
const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString(localeTag.value, {
    timeZone: 'America/Montevideo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

// Keep the chart, latest value and records on the existing preferred/explicit type.
// Invalid observations stay in the detailed table, but cannot become chart evidence.
const bcuRows = computed(() => {
  const rows = (evolutionData.value as EvolutionData | null)?.evolution ?? []
  return selectTypeRows(rows, route.params.type as string | undefined)
    .filter(
      row =>
        Number.isFinite(row.buy) &&
        row.buy > 0 &&
        Number.isFinite(row.sell) &&
        row.sell > 0 &&
        Number.isFinite(Date.parse(row.date))
    )
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
})
const bcuType = computed(() =>
  String(bcuRows.value[0]?.type ?? route.params.type ?? '').toUpperCase()
)
const bcuSeriesLabel = computed(() => bcuText.value.series(currencyName.value, bcuType.value))
// The chart card's title, also the accessible name of its <canvas role="img">.
const chartLabel = computed(() =>
  isBcu.value ? bcuSeriesLabel.value : `${t('evolucionCotizaciones')} - ${route.params.currency}`
)
const bcuExplanation = computed(() =>
  bcuReferenceExplanation(currencyName.value, bcuType.value, locale.value)
)
const bcuScope = computed(() => {
  const rows = bcuRows.value
  return rows.length
    ? bcuText.value.scope(
        bcuSeriesLabel.value,
        formatDay(rows[0].date),
        formatDay(rows[rows.length - 1].date)
      )
    : ''
})
const chartRows = computed(() => (isBcu.value ? bcuRows.value : seriesRows.value))

/** Los saltos que caen dentro de la serie en pantalla, con su posición en ella. */
const movesOnChart = computed(() => {
  const indexByDay = new Map(chartRows.value.map((row, index) => [row.date.slice(0, 10), index]))
  return moves.value.flatMap(move => {
    const index = indexByDay.get(move.date)
    return index === undefined ? [] : [{ ...move, index }]
  })
})
/** La lista bajo el gráfico: el más reciente primero. */
const jumpList = computed(() => [...movesOnChart.value].reverse())
const pickedMove = computed(
  () => movesOnChart.value.find(move => move.date === selectedMove.value) ?? null
)
/** De qué serie salen los saltos: la de referencia de la moneda, no la de esta casa. */
const jumpRef = computed(() => tx(`jumps.ref${currencyUpper.value}`))
const pickedSentence = computed(() => {
  const move = pickedMove.value
  if (!move) return ''
  return tx('jumps.picked', {
    date: formatDate(move.date),
    ref: jumpRef.value,
    dir: tx(move.direction === 'down' ? 'jumps.downVerb' : 'jumps.upVerb'),
    pct: formatRate(Math.abs(move.pctChange), localeTag.value),
  })
})

/** El salto más cercano al puntero, si hay uno a tiro; el índice en la serie. */
const moveIndexAt = (evt: any, chart: any): number | undefined => {
  const x = chart?.scales?.x
  if (!x || typeof evt?.x !== 'number') return undefined
  const marked = movesOnChart.value.map(move => move.index)
  return (
    nearestMarkedIndex(marked, index => x.getPixelForValue(index), evt.x, chart.chartArea) ??
    undefined
  )
}

/**
 * Elige un salto. Desde la lista además acerca el gráfico a las semanas de ese día (si la serie es
 * larga) y deja su recuadro abierto; desde el gráfico, que ya lo muestra, trae el detalle a la vista.
 */
const pickMove = async (day: unknown, fromList: boolean) => {
  const move = movesOnChart.value.find(m => m.date === day)
  selectedMove.value = move ? move.date : null
  if (!move) return
  await nextTick()
  if (!fromList) {
    jumpDetail.value?.$el?.scrollIntoView?.({ block: 'nearest', behavior: scrollMotion() })
    return
  }
  const chart = chartRef.value?.chart
  if (!chart) return
  const x = chart.scales.x
  const range = focusWindow(move.index, chartRows.value.length)
  if (x && range && (move.index < x.min || move.index > x.max || x.max - x.min > 180)) {
    focusZoom(range)
  }
  const active = chart.data.datasets.map((_, datasetIndex) => ({ datasetIndex, index: move.index }))
  chart.setActiveElements(active)
  chart.tooltip?.setActiveElements(active, { x: 0, y: 0 })
  chart.update()
}

// Otro período u otro tipo de gráfico: el zoom y el salto elegido eran de la serie anterior.
watch([chartRows, chartType], () => {
  resetZoom()
  if (!movesOnChart.value.some(move => move.date === selectedMove.value)) selectedMove.value = null
})

/** The most recent date in the series, as `DD/MM/AAAA` in Montevideo. */
const asOfDate = computed(() => (answerFacts.value ? formatDay(answerFacts.value.asOf) : ''))

// Lo que el bloque «Cómo cambiar en <casa>» necesita de esta página: la última fila de cada tipo
// de la serie (eBROU y pizarra son dos precios que se toman distinto) y si esa cotización es de
// hoy, con la misma regla de frescura que `brandHubPath`. Si no lo es, el bloque dice «último
// precio publicado» y la fecha, en vez de presentar como de hoy un precio de la semana pasada.
const howItWorksRows = computed(() =>
  latestRowsByType((evolutionData.value as EvolutionData | null)?.evolution)
)
const quoteIsFromToday = computed(
  () => (answerFacts.value?.ageDays ?? Number.POSITIVE_INFINITY) < 1
)

// Últimos cambios de ESTA casa en ESTA moneda, con fecha — la lista que el
// competidor nuevo (dolaruruguay.uy) publica por banco y que acá sólo existía
// agregada para todo el mercado en /ultimos-cambios. Sale del mismo ledger
// (`cambio_changes`, vía /api/rate-changes-recent, cacheado 5 min = la cadencia
// del sync), así que sólo lista transiciones reales: una verificación sin cambio
// no genera fila. Bloqueante a propósito, como la FAQ: si fuera lazy Google vería
// el bloque vacío. Se limita a 8 filas por precio y, en una variante con tipo, al tipo de
// la URL; el BCU queda afuera porque su referencia no es una compra/venta.
interface RecentRateChange {
  origin: string
  code: string
  type: string
  previousBuy: number
  previousSell: number
  buy: number
  sell: number
  buyChanged: boolean
  sellChanged: boolean
  observedAt: string
}
/** Cuántos cambios se listan de cada precio. */
const CHANGES_SHOWN = 8
/** Un pedido por precio, cada uno con su tipo: los más nuevos de todos juntos podían ser todos del
 *  otro precio y dejar a la serie que se mira sin cambios. Vacío es la pizarra; sin tipo, todos. */
const recentChangesTypes = computed(() =>
  series.value.length ? series.value : [String(route.params.type ?? '').toUpperCase() || undefined]
)
const { data: recentChangesData } = await useAsyncData(
  `historico-changes-${route.params.origin}-${route.params.currency}-${route.params.type || ''}`,
  async () => {
    if (isBcu.value) return [] as RecentRateChange[]
    const answers = await Promise.all(
      recentChangesTypes.value.map(type =>
        $fetch<{ asOf: string; changes: RecentRateChange[] }>('/api/rate-changes-recent', {
          query: {
            origin: String(route.params.origin),
            code: String(route.params.currency ?? '').toUpperCase(),
            type,
            limit: CHANGES_SHOWN,
          },
        }).catch(() => null)
      )
    )
    return answers
      .flatMap(answer => answer?.changes ?? [])
      .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))
  },
  { default: () => [] as RecentRateChange[] }
)
const recentChangeRows = computed(() => {
  if (isBcu.value) return []
  return (recentChangesData.value ?? []).map(row => ({
    id: `${row.type}-${row.observedAt}`,
    observedAt: row.observedAt,
    day: formatDay(row.observedAt),
    type: row.type,
    buyChanged: row.buyChanged,
    sellChanged: row.sellChanged,
    previousBuy: formatRate(row.previousBuy, localeTag.value),
    buy: formatRate(row.buy, localeTag.value),
    previousSell: formatRate(row.previousSell, localeTag.value),
    sell: formatRate(row.sell, localeTag.value),
  }))
})

/** Con más de un precio se ven los cambios del elegido; los otros siguen en el HTML. */
const isShownChange = (row: { type: string }) =>
  series.value.length < 2 || String(row.type ?? '') === activeType.value

// --- Pestañas -----------------------------------------------------------------------------------
const { data: casaProfile } = await useCasaProfile(String(route.params.origin), !isBcu.value)
const hasBranches = computed(
  () =>
    !isBcu.value &&
    Boolean(
      casaProfile.value?.branches?.shown.length ||
      (evolutionData.value as EvolutionData | null)?.localData?.departments?.length
    )
)
/** Sólo las que tienen contenido: Prex no tiene sucursales y el BCU no es donde se cambia. */
const tabs = computed(() => [
  { value: 'historico', label: tx('tabs.historico') },
  ...(isBcu.value ? [] : [{ value: 'como', label: tx('tabs.como') }]),
  ...(hasBranches.value ? [{ value: 'sucursales', label: tx('tabs.sucursales') }] : []),
])
const tab = ref('historico')

/** Un ancla (#historico, #como-cambiar-brou…) abre la pestaña que la contiene y baja hasta ella. */
const openAnchor = async (hash: string) => {
  const target = hash.length > 1 ? document.getElementById(hash.slice(1)) : null
  const owner = target?.closest<HTMLElement>('[data-history-tab]')?.dataset.historyTab
  if (!target || !owner) return
  tab.value = owner
  await nextTick()
  target.scrollIntoView()
}
watch(() => route.hash, openAnchor)
/** El mismo enlace tocado dos veces no cambia la URL, así que no alcanza con mirarla. */
const onAnchorClick = (event: MouseEvent) => {
  const link = (event.target as Element | null)?.closest?.('a[href^="#"]')
  if (link) openAnchor(link.getAttribute('href') ?? '')
}

// Records over the selected period, from this casa's sell prices for the ONE
// rate type the page is about. `sanitizeSeries` drops decimal-shift artefacts
// first: a scraper glitch must never be published as "el máximo del período" on
// a finance page. Unique per casa and per currency, which is the point — the
// thin, near-identical templates are what Google declined to index.
const sellSeries = computed(() =>
  sanitizeSeries(
    (isBcu.value ? bcuRows.value : seriesRows.value).map(r => ({ date: r.date, value: r.sell }))
  )
)

// Las tres casas que replican la pizarra de BROU no tienen récords propios: los suyos SON los de
// BROU, y publicarlos deja cuatro URLs con las mismas cifras — la señal de duplicado que hizo que
// Google dejara páginas de este template en «Rastreada: actualmente sin indexar». En su lugar se
// publica el hecho, que es único de esta URL y además es lo que el lector necesita saber.
const mirror = computed(() => mirrorOf(route.params.origin as string))

// `computePageRecords` trae los dos guardas adentro (saneamiento + mínimo de tres puntos) y es el
// mismo bundle que publica el hub `/casa/[casa]`: un solo lugar donde puede haber un bug.
const periodRecords = computed(() =>
  mirror.value || (isBcu.value && !hasSingleBcuReference(bcuRows.value))
    ? null
    : computePageRecords(sellSeries.value)
)

/** "subió 3 días seguidos" / "bajó 2 días seguidos" / "" when flat. */
const streakSentence = computed(() => {
  const r = periodRecords.value
  if (!r || r.streak.direction === 'flat' || r.streak.days < 1) return ''
  return t(r.streak.direction === 'up' ? 'records.streakUp' : 'records.streakDown', {
    days: r.streak.days,
  })
})

// The answer sentence, server-rendered as plain text above the chart. Built from
// i18n params so es/en/pt all read naturally.
const answerSentence = computed(() => {
  const f = answerFacts.value
  if (!f) return ''
  if (isBcu.value)
    return bcuText.value.answer(
      bcuSeriesLabel.value,
      `${formatBcuReference(f, locale.value)} ${bcuText.value.unit(currencyName.value)}`
    )
  // "Hoy {date}" con la fecha de la ULTIMA fila, fuera cual fuera. Medido en produccion el
  // 2026-09-04: /historico/nonica/usd publicaba «Hoy 07/08/2026, el Dólar en Cambio El Trébol
  // cotiza a $41,30» — un precio de 28 dias atras presentado como el de hoy, porque el scraper de
  // esa casa llevaba semanas mudo. La cifra era real; la palabra «Hoy» no. Un scraper se puede
  // volver a romper, asi que la guarda vive aca y no en el scraper.
  const key = f.ageDays >= 1 ? 'answerStale' : 'answer'
  // Las frases del sitio dicen «en los últimos N meses»; con un mes, la propia de la página.
  const say =
    f.periodMonths === 1
      ? (k: string, v: object) => tx(`${k}1`, v)
      : (k: string, v: object) => t(`historical.${k}`, v)
  return say(key, {
    currency: currencyLabel.value,
    origin: exchangeHouseName.value,
    date: asOfDate.value,
    sell: formatRate(f.sell, localeTag.value),
    buy: formatRate(f.buy, localeTag.value),
    months: f.periodMonths,
    change: formatChangePct(f.changePct, localeTag.value),
    max: formatRate(f.maxSell, localeTag.value),
    min: formatRate(f.minSell, localeTag.value),
  })
})

// Computed properties
const tableData = computed(
  () =>
    (isBcu.value ? evolutionRows.value : seriesRows.value)
      .map(item => ({ ...item, spread: item.sell - item.buy }))
      .reverse() // Show most recent first
)

/** `#fff` o `#ffffff` con transparencia, como `rgba()`. */
const withAlpha = (hex: string, alpha: number) => {
  const digits = hex.replace('#', '')
  const full = digits.length === 3 ? [...digits].map(d => d + d).join('') : digits.slice(0, 6)
  const [r, g, b] = [0, 2, 4].map(i => Number.parseInt(full.slice(i, i + 2), 16))
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/** Los colores del lienzo, del tema: un <canvas> no lee variables CSS. */
const palette = computed(() => {
  const colors = theme.current.value.colors
  return {
    buy: colors.success as string,
    sell: colors.link as string,
    ink: colors['on-surface'] as string,
    surface: colors.surface as string | undefined,
  }
})

const chartData = computed(() => {
  const evolution = chartRows.value
  const singleReference = isBcu.value && hasSingleBcuReference(evolution)
  const { buy, sell } = palette.value
  const labels = evolution.map(item =>
    axisLabel(item.date, selectedPeriodLoaded.value, localeTag.value)
  )
  const dates = evolution.map(item => item.date)
  // Sólo los días de movimiento llevan punto; el resto es la línea.
  const { surface } = palette.value
  const buyMarks = markPoints(dates, moves.value, buy, 0, 5, selectedMove.value, surface)
  const sellMarks = markPoints(dates, moves.value, sell, 0, 5, selectedMove.value, surface)
  const projection = projectionFor(evolution, singleReference)

  return {
    labels: projection ? [...labels, ...projection.labels] : labels,
    datasets: [
      {
        label: isBcu.value
          ? singleReference
            ? bcuText.value.reference
            : 'TCC'
          : t('precioCompra'),
        data: evolution.map(item => item.buy),
        borderColor: buy,
        backgroundColor: buy,
        borderWidth: 2,
        tension: 0.1,
        fill: false,
        pointRadius: buyMarks.pointRadius,
        pointBackgroundColor: buyMarks.pointBackgroundColor,
        pointBorderColor: buyMarks.pointBorderColor,
        pointBorderWidth: buyMarks.pointBorderWidth,
        // Over each point's own radius, so hovering never shrinks a move marker.
        pointHoverRadius: buyMarks.pointRadius.map(r => r + 4),
      },
      {
        label: isBcu.value ? 'TCV' : t('precioVenta'),
        data: evolution.map(item => item.sell),
        borderColor: sell,
        backgroundColor: sell,
        borderWidth: 2,
        tension: 0.1,
        fill: false,
        pointRadius: sellMarks.pointRadius,
        pointBackgroundColor: sellMarks.pointBackgroundColor,
        pointBorderColor: sellMarks.pointBorderColor,
        pointBorderWidth: sellMarks.pointBorderWidth,
        pointHoverRadius: sellMarks.pointRadius.map(r => r + 4),
      },
    ]
      .filter((_, index) => !singleReference || index === 0)
      .concat(projection ? (projection.datasets as never[]) : []),
  }
})

/** Fechas del eje x: las de la serie y, con la proyección prendida, las del horizonte. */
const chartDates = computed(() => {
  const dates = chartRows.value.map(row => row.date)
  const horizon = projectionOn.value ? (projectionScenario.value?.horizonDates ?? []) : []
  return [...dates, ...horizon]
})

/**
 * El abanico a continuación de la serie, anclado en el último precio de esta pizarra (la venta;
 * la compra si es la única serie). Los movimientos son los del billete del BCU: la pizarra los
 * sigue con su propio margen.
 */
function projectionFor(evolution: { buy: number; sell: number }[], singleReference: boolean) {
  const scenario = projectionScenario.value
  const last = evolution[evolution.length - 1]
  if (!projectionOn.value || !scenario || !last) return null
  const anchor = singleReference ? last.buy : last.sell || last.buy
  if (!(anchor > 0)) return null
  const { sell } = palette.value
  return {
    labels: scenario.horizonDates.map(date =>
      axisLabel(date, selectedPeriodLoaded.value, localeTag.value)
    ),
    datasets: projectionDatasets({
      fan: projectionFan.value,
      anchor,
      histLength: evolution.length,
      eventDays: projectionEvents.value.map(event => event.day),
      colors: { line: sell, band80: withAlpha(sell, 0.12), band50: withAlpha(sell, 0.22) },
      labels: {
        median: tx('scenario.median'),
        low80: tx('scenario.low80'),
        high80: tx('scenario.high80'),
        low50: tx('scenario.low50'),
        high50: tx('scenario.high50'),
        events: tx('scenario.events'),
      },
    }),
  }
}

// Al prender la proyección se muestran los últimos seis meses y el horizonte entero: sobre 24
// meses el abanico ocuparía un décimo del ancho. Al apagarla, la serie completa de nuevo.
watch(projectionOn, async on => {
  resetZoom()
  if (!on) return
  await nextTick()
  requestAnimationFrame(() => {
    const total = chartDates.value.length
    const history = chartRows.value.length
    focusZoom({ min: Math.max(0, history - 126), max: total - 1 })
  })
})

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  interaction: {
    mode: 'index' as const,
    intersect: false,
  },
  plugins: {
    // El título es el <h2> y la leyenda es HTML: en el lienzo no los lee nadie más que el ojo.
    legend: { display: false },
    zoom: zoomOptions,
    tooltip: {
      mode: 'index' as const,
      intersect: false,
      // De la proyección, el medio y la banda del 80 %, y sólo sobre el horizonte: la del 50 % y
      // los rombos repiten valores, y el día de hoy (su anclaje) ya lo dice la serie.
      filter: (item: any) => {
        const role = item.dataset?.cuProjection
        if (!role) return true
        return item.dataIndex >= chartRows.value.length && role !== 'band50' && role !== 'events'
      },
      backgroundColor: 'rgba(0, 0, 0, 0.8)',
      titleColor: '#ffffff',
      bodyColor: '#ffffff',
      callbacks: {
        title: (context: any) => {
          // Include year in the tooltip title. El filtro puede dejar la lista vacía.
          const dataIndex = tooltipIndex(context)
          if (dataIndex === undefined) return ''
          const date = chartDates.value[dataIndex]
          if (!date) return ''
          if (dataIndex >= chartRows.value.length) {
            return `${format(parseISO(date), 'dd/MM/yyyy')} · ${tx('scenario.legend')}`
          }
          return isBcu.value ? formatDay(date) : format(parseISO(date), 'dd/MM/yyyy')
        },
        label: (context: any) => {
          // Use inline formatting to avoid referencing this
          const value = context.parsed.y
          if (typeof value !== 'number') return `${context.dataset.label}: -`
          if (isBcu.value)
            return `${context.dataset.label}: ${formatBcuNumber(value, locale.value)} ${bcuText.value.unit(currencyName.value)}`
          return `${context.dataset.label}: ${value.toLocaleString('es-UY', {
            style: 'currency',
            currency: 'UYU',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`
        },
        afterBody: (context: any) => {
          const dataIndex = tooltipIndex(context)
          if (dataIndex === undefined) return []
          if (dataIndex >= chartRows.value.length) {
            const day = dataIndex - chartRows.value.length + 1
            const titles = projectionEvents.value.filter(e => e.day === day).map(e => e.title)
            return titles.length ? ['', ...titles] : []
          }
          const evolution = chartRows.value
          const date = evolution[dataIndex]?.date
          if (!date) return []
          const dayDate = String(date).slice(0, 10)
          const isMoveDay = moves.value.some(m => m.date === dayDate)
          if (!isMoveDay) return []
          const top = attributeMove(dayDate, driverSeriesArr.value).slice(0, 3)
          if (!top.length) return []
          return [
            '',
            `${t('historicoMoveAttribution')}:`,
            ...top.map(
              d =>
                `${driverLabels.value[d.key] ?? d.key} ${d.dayMovePct >= 0 ? '+' : ''}${d.dayMovePct.toFixed(1)}%`
            ),
          ]
        },
      },
    },
  },
  onHover: (evt: any, _elements: unknown, chart: any) => {
    // Sólo cerca de un salto el cursor promete un clic.
    const target = evt?.native?.target
    if (target) target.style.cursor = moveIndexAt(evt, chart) === undefined ? '' : 'pointer'
  },
  onClick: (evt: any, _elements: unknown, chart: any) => {
    // El clic se imanta al salto más cercano: un punto de 5 px es poco blanco para un dedo.
    const index = moveIndexAt(evt, chart)
    const move = movesOnChart.value.find(m => m.index === index)
    if (move) pickMove(move.date, false)
  },
  scales: {
    x: {
      type: 'category' as const,
      ticks: { color: palette.value.ink, maxTicksLimit: 6, maxRotation: 0, autoSkipPadding: 16 },
      grid: { display: false },
    },
    y: {
      type: 'linear' as const,
      ticks: {
        color: palette.value.ink,
        maxTicksLimit: 7,
        callback: (value: string | number) =>
          typeof value === 'number'
            ? value.toLocaleString(localeTag.value, { maximumFractionDigits: 4 })
            : value,
      },
      // Un hilo fino de la tinta del tema.
      grid: { color: withAlpha(palette.value.ink, 0.14) },
    },
  },
}))

// Methods
const savePeriodToStorage = (period: number) => {
  writeSavedPeriod(period)
}

const updateUrlQuery = (period: number) => {
  // Update URL query parameter without navigation
  if (parsePeriod(route.query.period) === period) return
  router.replace({ query: { ...route.query, period: period.toString() }, hash: route.hash })
}

const onPeriodChange = async () => {
  // Save to localStorage and update URL
  savePeriodToStorage(selectedPeriod.value)
  updateUrlQuery(selectedPeriod.value)
}

const formatCurrency = (value: number): string => {
  if (typeof value !== 'number') return '-'
  return value.toLocaleString('es-UY', {
    style: 'currency',
    currency: 'UYU',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

const formatDate = (dateString: string): string => {
  return format(parseISO(dateString), 'dd/MM/yyyy')
}

/** Dónde cae un precio dentro del rango de su propia serie: bajo, medio o alto. */
const rangeColor = (value: number, side: SideStats | null | undefined): string => {
  if (!side || side.max === side.min) return 'blue-grey-darken-2'
  const position = (value - side.min) / (side.max - side.min)
  // Texto blanco sobre los tres a 4,5:1 o más: el naranja y el verde de antes daban 2,7 y 4,1.
  if (position > 0.7) return 'red-darken-3'
  return position > 0.3 ? 'blue-grey-darken-2' : 'green-darken-3'
}

// The one URL that represents this page. BILLETE/CABLE/INTERBANCARIO/eBROU are
// alternate views of the same series and fold into the base, so Google
// consolidates their signals instead of splitting them across near-duplicates
// (see utils/historyCanonical.ts for why eBROU folds too).
//
// Initialize before useSeoMeta: Unhead immediately evaluates getters on the
// client, including og:url, while server rendering defers their evaluation.
// The canonical, BreadcrumbList and Dataset all share this same URL.
//
// Pasa por `localePath` a propósito: cada idioma es canónico de sí mismo (el
// estándar de i18n, y lo que ya hace /historico/<casa>). Antes esta página mandaba
// /en/historico/brou/usd a /historico/brou/usd, y Google lo ignoraba —servía la
// URL /en para consultas en castellano— porque el contenido no era el mismo. Con
// la canónica propia por idioma el hreflang del layout deja de contradecirla.
const historicalCanonicalPath = computed(() =>
  historyDetailCanonicalPath(
    String(route.params.origin),
    String(route.params.currency),
    route.params.type as string | undefined
  )
)
const historicalCanonical = computed(
  () => `https://cambio-uruguay.com${localePath(historicalCanonicalPath.value)}`
)

// Una variante plegada (BILLETE, eBROU…) no puede ser el destino de ningún
// `hreflang`: el layout emite el grupo de alternates para la URL VISITADA, así
// que /historico/brou/usd/ebrou declaraba canónica al padre y a la vez siete
// alternates (x-default incluido) hacia sí misma — medido en producción el
// 2026-09-22. Google ignora el hreflang de una URL no canónica y la contradicción
// resta al grupo entero. No se pueden borrar desde la página (unhead los
// deduplica por `id`, y el `id` sobrevive a cualquier sobreescritura), así que se
// re-apuntan al grupo del padre: los mismos siete enlaces que el padre emite.
const foldedAlternates = computed(() =>
  isFoldedHistoryType(route.params.type as string | undefined)
    ? hreflangLinksFor(
        code => `https://cambio-uruguay.com${localePath(historicalCanonicalPath.value, code)}`
      )
    : []
)

// SEO Configuration with dynamic values
// Lead the snippet with this casa's actual numbers — the rate is what the query
// asked for. The rate lives in the description, never the <title>: a title is
// cached in the SERP for weeks and would go stale, while Google refreshes a
// description. Falls back to the generic sentence when the payload is short.
//
// El título arranca por la MONEDA («Dólar en BROU hoy: cotización e histórico»), no por la casa:
// «Cambio Principal Real hoy» le disputaba a la página de marca la consulta «cambio principal» —
// 1.684 impresiones de esa consulta sola en 28 días cayeron en /historico/cambio_principal/brl—.
// Ver utils/casaBrandPage.ts.
const seoTitle = computed(() =>
  isBcu.value
    ? bcuText.value.detailTitle(currencyLabel.value)
    : t('seo.historicalDetailTitle', {
        origin: exchangeHouseName.value,
        currency: currencyLabel.value,
      })
)
const seoDescription = computed(() => {
  const f = pageFacts.value
  if (isBcu.value)
    return f
      ? `${answerSentence.value} ${bcuText.value.recordDate}: ${asOfDate.value}.`
      : bcuText.value.detailDescription(currencyLabel.value)
  // Sin datos, o con datos que ya no son de hoy, va la generica. La variante "Live" escribe
  // «{moneda} en {casa} hoy: venta $X» y esa palabra «hoy» tiene que ser cierta: es la linea que
  // Google muestra en el resultado. Misma bifurcacion que ya hace /casa/<origin>.
  if (!f || f.ageDays >= 1) {
    return t('seo.historicalDetailDescription', {
      origin: exchangeHouseName.value,
      currency: currencyLabel.value,
    })
  }
  return t('seo.historicalDetailDescriptionLive', {
    origin: exchangeHouseName.value,
    currency: currencyLabel.value,
    sell: formatRate(f.sell, localeTag.value),
    buy: formatRate(f.buy, localeTag.value),
  })
})

useSeoMeta({
  title: () => seoTitle.value,
  description: () => seoDescription.value,
  keywords: () => t('seo.historicalDetailKeywords'),
  ogTitle: () => seoTitle.value,
  ogDescription: () => seoDescription.value,
  ogType: 'website',
  // Matches <link rel=canonical>: a type variant shares the base page's og:url.
  ogUrl: () => historicalCanonical.value,
  twitterCard: 'summary_large_image',
  twitterTitle: () => seoTitle.value,
  twitterDescription: () =>
    isBcu.value
      ? seoDescription.value
      : t('seo.historicalDetailDescription', {
          origin: exchangeHouseName.value,
          currency: currencyLabel.value,
        }),
  ogImageAlt: () => seoTitle.value,
  twitterImageAlt: () => seoTitle.value,
})

// Branded, copyright-free OG image (1200x630) generated server-side by
// nuxt-og-image. This page previously declared summary_large_image but shipped
// no image, so social/Search previews had no visual.
defineOgImageComponent('Cambio', {
  title: () => seoTitle.value,
  tag: () => currencyName.value,
  locale: locale.value as 'es' | 'en' | 'pt',
})

useHead(() => ({
  // Overrides the self-canonical that @nuxtjs/i18n's useLocaleHead emits from
  // the layout — it keys the tag `i18n-can`, so reuse that key or both render.
  // (`hid` ya no lo reconoce unhead 2: salía impreso como atributo.)
  // On a folded variant the layout's alternates are re-pointed too: same `id`s,
  // parent's URLs — see `foldedAlternates`.
  link: [
    {
      key: 'i18n-can',
      rel: 'canonical',
      href: historicalCanonical.value,
    },
    ...foldedAlternates.value,
  ],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: t('inicio'),
            item: 'https://cambio-uruguay.com/',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: t('historico'),
            item: 'https://cambio-uruguay.com/historico',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: exchangeHouseName.value,
            item: `https://cambio-uruguay.com/historico/${route.params.origin}`,
          },
          {
            '@type': 'ListItem',
            position: 4,
            name: currencyName.value,
            item: historicalCanonical.value,
          },
        ],
      }),
    },
    {
      // Dataset schema for the historical time series → Google Dataset Search /
      // dataset rich results. Describes the buy/sell series without depending on
      // the (lazy) fetched numbers; temporalCoverage is added only when loaded.
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Dataset',
        name: seoTitle.value,
        description: isBcu.value
          ? bcuText.value.detailDescription(currencyLabel.value)
          : t('seo.historicalDetailDescription', {
              origin: exchangeHouseName.value,
              currency: currencyLabel.value,
            }),
        url: historicalCanonical.value,
        isAccessibleForFree: true,
        creator: {
          '@type': 'Organization',
          name: 'Cambio Uruguay',
          url: 'https://cambio-uruguay.com',
        },
        keywords: [currencyName.value, exchangeHouseName.value, 'cotización', 'Uruguay', 'BCU'],
        variableMeasured: isBcu.value
          ? hasSingleBcuReference(tableData.value)
            ? [
                {
                  '@type': 'PropertyValue',
                  name: bcuText.value.reference,
                  unitText: bcuText.value.unit(currencyName.value),
                },
              ]
            : ['TCC', 'TCV'].map(name => ({
                '@type': 'PropertyValue',
                name,
                unitText: bcuText.value.unit(currencyName.value),
              }))
          : [
              { '@type': 'PropertyValue', name: t('compra'), unitText: 'UYU' },
              { '@type': 'PropertyValue', name: t('venta'), unitText: 'UYU' },
            ],
        ...(evolutionRows.value.length
          ? {
              temporalCoverage: `${evolutionRows.value[0]!.date.slice(0, 10)}/${evolutionRows.value.at(-1)!.date.slice(0, 10)}`,
            }
          : {}),
      }),
    },
  ],
}))
</script>

<style scoped>
/* Todo cuelga del ancho de la COLUMNA y no de la pantalla: al lado del riel de anuncios una pantalla
   de 1280px le deja unos 885. */
.cu-hist {
  container: cu-hist / inline-size;
}
.cu-hist__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px 40px;
}
.cu-hist__head,
.cu-hist__panel,
.cu-changes {
  display: grid;
  align-content: start;
  gap: 16px;
  min-width: 0;
}
.cu-hist__quote {
  display: grid;
  gap: 8px;
}
.cu-hist__panel {
  padding-top: 16px;
  scroll-margin-top: 80px;
}
.cu-hist__main {
  min-width: 0;
}
.cu-hist__rest {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;
  margin-top: var(--cu-section-gap);
}
@layer vuetify-overrides.cu-reset {
  :where(.cu-hist) :where(h1, h2, h3, p, ul, ol, dl, dd) {
    margin: 0;
  }
}

.cu-hist__h2 {
  font-size: var(--cu-font-lead);
  font-weight: 700;
  line-height: 1.4;
  text-wrap: balance;
}
.cu-hist__h3 {
  margin-bottom: 8px;
  font-size: 1rem;
  font-weight: 700;
}
.cu-hist__soft,
.cu-hist__now dt,
.cu-record dt,
.cu-record__note {
  font-size: 0.875rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.cu-hist__stale {
  color: rgb(var(--v-theme-on-surface));
}
.cu-hist__now {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.cu-hist__now dd {
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
}
.cu-hist__answer {
  line-height: 1.5;
}
.cu-hist__answer time {
  white-space: nowrap;
}
.cu-hist__link {
  display: inline-flex;
  align-items: center;
  justify-self: start;
  min-height: 44px;
}
/* Sus 44 px de toque ya traen aire arriba y abajo del texto. */
.cu-hist__quote > .cu-hist__link {
  margin-block: -8px;
}
.cu-hist__link:hover {
  text-decoration: var(--cu-link-hover, underline);
}

/* Las pestañas: una línea debajo de las tres, y en el teléfono entran sin flechas ni recorte. */
.cu-hist__tabs {
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.cu-hist__tabs :deep(.v-tab) {
  min-width: 0;
  padding-inline: 8px;
  font-size: var(--cu-font-secondary);
  font-weight: 600;
  letter-spacing: 0;
  text-transform: none;
}
.cu-hist__periods {
  --cu-btn-grid-min: 4rem;
  --cu-btn-grid-max: 100%;
}

.chart-container {
  position: relative;
  width: 100%;
  height: 260px;
}
/* El lienzo va fuera del flujo: con el ancho que Chart.js le escribe, la columna no podía achicarse
   cuando aparece el riel de anuncios (llega después de hidratar) y la pestaña entera quedaba más
   ancha que su columna, cortada por debajo del riel. */
.chart-container > :deep(canvas) {
  position: absolute;
  inset: 0;
}
.cu-hist__under {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}
.cu-hist__legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  padding: 0;
  list-style: none;
  font-size: 0.875rem;
}
.cu-hist__dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  margin-inline-end: 6px;
  border-radius: 50%;
  vertical-align: middle;
}
.cu-hist__zoom {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
}
.cu-hist__jumps {
  display: grid;
  gap: 8px;
}
.cu-hist__jump {
  font-variant-numeric: tabular-nums;
}
.cu-hist__jump-pct {
  margin-inline-start: 6px;
  font-weight: 600;
}
.cu-hist__jump-detail {
  padding: 16px;
}
.cu-hist__key {
  display: inline-block;
  width: 16px;
  height: 3px;
  margin-inline-end: 6px;
  border-radius: 2px;
  vertical-align: middle;
}
/* La proyección: la misma marca, punteada como su línea. */
.cu-hist__key--dashed {
  height: 0;
  border-top: 2px dashed;
  border-radius: 0;
}

/* Últimos cambios: fecha a la izquierda y los movimientos de ese día a la derecha. Sin colores de
   suba y baja a propósito: es un registro, no un tablero. */
.cu-changes__list {
  padding: 0;
  list-style: none;
}
.cu-change {
  display: grid;
  grid-template-columns: 5.5rem minmax(0, 1fr);
  gap: 2px 12px;
  padding: 10px 0;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  font-size: var(--cu-font-secondary);
  line-height: 1.5;
}
.cu-change__day {
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.cu-change__type {
  font-size: 0.875rem;
}
.cu-change__move {
  display: flex;
  grid-column: 2;
  justify-content: space-between;
  gap: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* Resumen del período: dos por fila en el teléfono, cuatro en pantalla ancha. */
.cu-hist__summary {
  display: grid;
  gap: 16px;
}
.cu-records {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px 24px;
}
.cu-record dd {
  font-size: var(--cu-font-lead);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.cu-record__note {
  display: block;
  font-weight: 400;
}
.cu-hist__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  padding: 0;
  list-style: none;
  font-size: 0.875rem;
}
.cu-hist__facts li {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cu-hist__table-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  padding: 16px;
}
.cu-hist__search {
  flex: 1 1 14rem;
  max-width: 22rem;
}

.cu-hist__depts {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 0;
  list-style: none;
}
.cu-hist__dept {
  min-height: 44px;
}

@container cu-hist (max-width: 799.98px) {
  .cu-changes {
    margin-top: 8px;
  }
  .cu-changes--other-tab {
    display: none;
  }
}
@container cu-hist (min-width: 800px) {
  .cu-hist__grid {
    grid-template-columns: 320px minmax(0, 1fr);
    grid-template-rows: auto 1fr;
    row-gap: 24px;
  }
  .cu-hist__main {
    grid-row: 1 / span 2;
    grid-column: 2;
  }
  .chart-container {
    height: 360px;
  }
  .cu-records {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
</style>
