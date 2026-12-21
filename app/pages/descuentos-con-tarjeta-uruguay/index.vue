<template>
  <v-container fluid class="px-4 py-2 pa-sm-4">
    <h1 class="text-h5 text-sm-h4 mb-2">Descuentos con tarjeta en Uruguay: el mapa por banco</h1>
    <p class="text-body-2 text-medium-emphasis mb-3" style="max-width: 70ch">
      Elegí tus tarjetas y mirá en el mapa qué comercios tienen descuento con cada una — Itaú, BROU,
      Santander, BBVA, Scotiabank, OCA, Prex, Mercado Pago, ANDA y Club El País. Los datos son de
      las apps
      <a href="https://bankos.uy" target="_blank" rel="noopener nofollow" translate="no">Bankos</a>
      y
      <a href="https://tengui.app" target="_blank" rel="noopener nofollow" translate="no">Tengui</a
      >; podés agregar todas las tarjetas que quieras y se combinan en un solo mapa.
    </p>
    <!-- La respuesta a "¿qué tarjeta tiene más descuentos?" antes del mapa, contada de la lectura
         del catálogo que esta página ya pide en el servidor (utils/bankosHub.ts). Sólo un ancla
         interna: la barra de familia es la que enlaza a las otras páginas. -->
    <p v-if="headline" class="text-body-2 mb-3" style="max-width: 70ch">
      {{ headline }}
      <a href="#comparacion-por-emisor">Ver la comparación por emisor</a>
    </p>

    <!-- Las páginas de tarjetas y bancos están en la barra "En esta sección" (utils/familiaNav.ts). -->

    <!-- La guía de tres pasos, para quien llega sin tarjetas (es lo primero que ve alguien que
         llega de Google). Después la reemplaza el recorrido guiado del ícono de ayuda del
         selector: abrir esta tarjeta ARRIBA no se veía en el celular, con el botón diez filas más
         abajo. NO se va con la primera tarjeta: está encima del selector, y sacarla en ese clic
         corría la página 400 px bajo el dedo (ver `guideShown`). -->
    <!-- Se pliega en vez de desaparecer: lo de abajo sube con la guía y no salta. La envoltura
         (`fold`) existe para que el margen entre en la altura que se anima. -->
    <v-expand-transition>
      <div v-if="guideShown" class="fold">
        <v-card class="guide mb-4">
          <v-card-item>
            <v-card-title tag="h2" class="text-subtitle-1 text-wrap">Cómo se usa</v-card-title>
          </v-card-item>
          <v-card-text>
            <StepList :steps="GUIDE_STEPS" />
            <div class="guide__actions mt-2">
              <v-btn color="primary" prepend-icon="mdi-cards-outline" @click="selectAllAndShow">
                Ver con todas las tarjetas
              </v-btn>
              <v-btn variant="text" prepend-icon="mdi-gesture-tap" @click="startTour">
                Hacer el recorrido
              </v-btn>
            </div>
            <p class="text-caption text-medium-emphasis mt-2 mb-0">
              Si no sabés cuáles tenés, empezá por todas y después sacá las que no.
            </p>
          </v-card-text>
        </v-card>
      </div>
    </v-expand-transition>

    <!-- Card selector. Abierto mientras se eligen tarjetas; plegado cuando la persona ya las
         tiene guardadas (la misma regla que «¿Tengo descuento acá?»): con dieciséis tarjetas el
         bloque medía 1.330 px en un teléfono y el mapa quedaba tres pantallas abajo
         (medido el 19/12/2026). Las acciones van adentro: el título del panel es un botón. -->
    <CollapsibleSection
      :id="BANKOS_CARDS_ANCHOR"
      v-model:open="pickerOpen"
      class="cards-panel mb-4"
    >
      <template #title>
        <span class="selector-head">
          <span>Tus tarjetas</span>
          <v-chip v-if="selectedCards.length" size="x-small" color="primary" variant="flat">
            {{ selectedCards.length }}
          </v-chip>
          <span
            v-if="!pickerOpen && selectedSummary"
            class="selector-head__summary text-caption text-medium-emphasis"
          >
            {{ selectedSummary }}
          </span>
        </span>
      </template>
      <div class="selector-tools">
        <v-btn variant="text" size="small" class="cu-btn-flush" @click="selectAll">Todas</v-btn>
        <v-btn v-if="selectedCards.length" variant="text" size="small" @click="clearAll">
          Limpiar
        </v-btn>
        <v-btn
          icon="mdi-help-circle-outline"
          variant="text"
          size="small"
          class="cu-trail"
          aria-label="Cómo se usa: recorrido guiado"
          data-cta="bankos-tour"
          @click="startTour"
        />
      </div>
      <div>
        <!-- Este es EL control de la pantalla: sin tarjetas elegidas no hay mapa. Cada tarjeta es
             un botón que alterna (`aria-pressed`, lo que ya usan otras ocho páginas del sitio:
             mejores-bancos-uruguay, mejores-prestamos-uruguay, ChairFilterPanel) con una casilla
             que dice si está puesta: el estado se lee sin depender del color.

             Es un VBtn, o sea un <button> de verdad: Enter y Espacio alternan una vez. Como chip
             (un <span> con tabindex) un `@keydown` propio alternaba DOS veces por tecla y la
             tarjeta quedaba como estaba (medido en producción el 19/12/2026: ninguna tarjeta se
             podía elegir sin mouse). -->
        <!-- In full screen this block moves into the «Tarjetas» sheet over the map (the same
             elements, so state and focus survive) and comes back when the sheet closes. `to`
             changes together with `disabled` on purpose: Vue resolves a Teleport target once, at
             mount, and the sheet's mount point does not exist yet then; a new `to` makes Vue
             look it up again. -->
        <Teleport
          defer
          :to="fsSheet === 'cards' ? '#fs-sheet-cards' : 'body'"
          :disabled="fsSheet !== 'cards'"
        >
          <div class="card-picker">
            <!-- Una ficha por emisor (el patrón «choicebox»: relleno suave, y tinte con borde de
                 acento cuando tiene alguna tarjeta puesta, así se ve de un vistazo cuáles están
                 elegidos). En teléfono van una debajo de otra; desde 600 px llenan el ancho en
                 una grilla. Eran diez filas apiladas que usaban ~500 px de un panel de 1.400
                 (pedido del dueño, 19/12/2026). -->
            <div
              v-for="(bank, i) in banks"
              :key="bank.id"
              class="bank-tile"
              :class="{ 'bank-tile--on': selectedBankIds.includes(bank.id) }"
              :data-tour="i === 0 ? 'cards' : undefined"
            >
              <div class="bank-row" role="group" :aria-label="`Tarjetas de ${bank.name}`">
                <span class="bank-row__name">
                  <span class="bank-dot" :style="{ background: bank.color }" aria-hidden="true" />
                  {{ bank.name }}
                </span>
                <span class="bank-row__cards">
                  <v-btn
                    v-for="card in cardsByBank[bank.id]"
                    :key="card.id"
                    variant="text"
                    size="small"
                    class="card-choice text-none"
                    :class="{ 'card-choice--on': selected.has(card.id) }"
                    :prepend-icon="
                      selected.has(card.id) ? 'mdi-checkbox-marked' : 'mdi-checkbox-blank-outline'
                    "
                    :aria-pressed="selected.has(card.id)"
                    :aria-label="`${bank.name} ${cardKindLabel(bank, card)}`"
                    @click="toggleCard(card.id)"
                  >
                    {{ cardKindLabel(bank, card) }}
                  </v-btn>
                </span>
                <!-- Cuál tiene, sólo en los emisores cuyo beneficio cambia con el producto. Sin
                     elegir, la lista muestra el techo («hasta 25%») en vez de su número. A pedido
                     (`productsShown`): con «Todas» eran once filas de opciones que nadie pidió. -->
                <div
                  v-for="card in productsShown ? productCardsOf(bank.id) : []"
                  :key="`${card.id}-product`"
                  class="bank-row__product"
                  :data-product-card="card.id"
                  role="group"
                  :aria-label="`Cuál ${bank.name} ${cardKindLabel(bank, card)} tenés`"
                >
                  <span class="text-caption text-medium-emphasis">
                    Tu {{ cardKindLabel(bank, card).toLowerCase() }}:
                  </span>
                  <v-chip
                    v-for="option in productOptions(card.id)"
                    :key="option.id || 'any'"
                    size="small"
                    v-bind="pressed(chosenProductId(card.id) === option.id)"
                    @click="cardsStore.setProduct(card.id, option.id || null)"
                  >
                    {{ option.label }}
                  </v-chip>
                </div>
              </div>
            </div>
            <!-- El producto exacto, a pedido: una línea en vez de una fila de opciones por
                 tarjeta. Dentro del bloque que viaja a la hoja de pantalla completa. -->
            <v-btn
              v-if="productToggleShown"
              variant="text"
              size="small"
              class="text-none cu-btn-flush"
              :prepend-icon="productsOpen ? 'mdi-chevron-up' : 'mdi-tune-variant'"
              :aria-expanded="productsOpen"
              data-cta="bankos-exact-card"
              @click="productsOpen = !productsOpen"
            >
              {{
                productsOpen ? 'Ocultar el producto de cada tarjeta' : 'Elegir mi tarjeta exacta'
              }}
            </v-btn>
          </div>
        </Teleport>
        <!-- Las acciones del selector. La primera dice qué cambió al tocar una tarjeta: el mapa y
             la lista quedan debajo de diez filas de bancos, y en Clarity (noviembre 2026) hubo
             quien tocó «Crédito» tres veces seguidas sin ver nada. Cierra el selector: quien la
             toca terminó de elegir. -->
        <div class="selector-actions mt-4">
          <v-btn
            v-if="selectedBankIds.length"
            data-tour="results"
            color="primary"
            variant="tonal"
            size="large"
            block
            class="text-none"
            append-icon="mdi-arrow-down"
            :disabled="!pending && !resultsTotal"
            @click="closePickerAndShowResults"
          >
            <template v-if="pending">Buscando descuentos…</template>
            <template v-else-if="resultsTotal">Ver {{ fmt(resultsTotal) }} comercios</template>
            <template v-else>Sin comercios con estas tarjetas</template>
          </v-btn>
          <span class="d-sr-only" aria-live="polite">{{ resultsAnnouncement }}</span>

          <p class="sync-note text-caption text-medium-emphasis mb-0">
            <v-icon size="x-small" class="sync-note__icon">{{
              isLoggedIn ? 'mdi-cloud-check-outline' : 'mdi-laptop'
            }}</v-icon>
            <span v-if="isLoggedIn">Tus tarjetas están sincronizadas con tu cuenta.</span>
            <span v-else>
              Guardado en este navegador.
              <NuxtLink :to="localePath('/conectar')">Iniciá sesión</NuxtLink> para tenerlas en
              todos tus dispositivos.
            </span>
          </p>
        </div>
      </div>
    </CollapsibleSection>

    <!-- Lo que no depende de tener el selector abierto: la pregunta de alguien parado en la caja
         (que no se contesta con un mapa de 4.000 puntos) y los avisos. Lado a lado desde 600 px. -->
    <div class="quick-actions mb-4">
      <div data-tour="near">
        <!-- El texto entra en un renglón a 320 px: VBtn no parte texto. -->
        <v-btn
          :to="localePath('/descuentos-con-tarjeta-uruguay/cerca-de-mi')"
          color="primary"
          variant="flat"
          size="large"
          prepend-icon="mdi-crosshairs-gps"
          block
          class="text-none"
        >
          ¿Tengo descuento acá?
        </v-btn>
        <p class="text-caption text-medium-emphasis mt-1 mb-0">
          Los comercios de la cuadra donde estás, con tus tarjetas.
        </p>
      </div>
      <BankosDiscountAlertsDialog
        data-tour="alerts"
        :card-count="selectedCards.length"
        :cards="selectedCards"
      />
    </div>

    <template v-if="selectedBankIds.length">
      <!-- Controls. The anchor of «Ver en el mapa» in the card selector. -->
      <div id="resultados-descuentos" class="results-anchor" tabindex="-1" />
      <Teleport
        defer
        :to="fsSheet === 'filters' ? '#fs-sheet-filters' : 'body'"
        :disabled="fsSheet !== 'filters'"
      >
        <div class="filters-block">
          <v-row dense class="mb-2">
            <v-col cols="12" md="6">
              <!-- One box for every way people look: a name, a rubro, or what they want to buy
               ("hamburguesa", "lentes"). Accents never matter. -->
              <v-text-field
                v-model="search"
                label="Buscar comercio, rubro o producto"
                density="compact"
                variant="outlined"
                hide-details
                clearable
                prepend-inner-icon="mdi-magnify"
              />
            </v-col>
            <v-col cols="6" md="3">
              <v-select
                v-model="sortBy"
                :items="sortItems"
                label="Ordenar"
                density="compact"
                variant="outlined"
                hide-details
              >
                <!-- En el campo, la palabra corta: a 320-390 px «Mejor puntuados» se veía «Mejor …».
                     El menú sigue con el nombre entero. -->
                <template #selection="{ item }">{{ item.short }}</template>
              </v-select>
            </v-col>
            <v-col cols="6" md="3" class="d-flex align-center">
              <v-btn
                color="primary"
                :loading="locating"
                block
                class="text-none"
                prepend-icon="mdi-crosshairs-gps"
                @click="locate"
              >
                Cerca mío
              </v-btn>
            </v-col>
          </v-row>

          <!-- Rubros as chips with their count: a select hid 17 options behind a tap, and the count
           tells at a glance where the cards are worth something. The 7 biggest show first. -->
          <div class="rubro-chips mb-2" role="group" aria-label="Rubro">
            <v-chip
              v-for="c in visibleCategoryChips"
              :key="c.value"
              size="small"
              v-bind="pressed(category === c.value)"
              :prepend-icon="c.icon"
              @click="category = category === c.value ? '__all__' : c.value"
            >
              {{ c.title }}<span class="rubro-chips__count">{{ fmt(c.count) }}</span>
            </v-chip>
            <v-chip
              v-if="offeredCategoryChips.length > CATEGORY_CHIPS_FIRST + 1"
              size="small"
              variant="text"
              class="text-none"
              role="button"
              :aria-expanded="showAllCategories"
              :append-icon="showAllCategories ? 'mdi-chevron-up' : 'mdi-chevron-down'"
              @click="showAllCategories = !showAllCategories"
            >
              {{
                showAllCategories
                  ? 'Menos rubros'
                  : `Más rubros (${offeredCategoryChips.length - CATEGORY_CHIPS_FIRST})`
              }}
            </v-chip>
          </div>

          <!-- Quick filters: what applies TODAY, and your own shortlist -->
          <v-row dense class="mb-1" data-tour="filters">
            <v-col cols="12" class="d-flex flex-wrap align-center ga-2">
              <v-chip
                size="small"
                v-bind="pressed(onlyToday)"
                prepend-icon="mdi-calendar-today"
                @click="onlyToday = !onlyToday"
              >
                Hoy ({{ todayLabel }})
              </v-chip>
              <v-chip
                size="small"
                v-bind="pressed(onlyFavorites)"
                prepend-icon="mdi-star"
                @click="onlyFavorites = !onlyFavorites"
              >
                Mis favoritos ({{ favoritesStore.favorites.length }})
              </v-chip>
              <v-chip
                size="small"
                v-bind="pressed(onlyTopRated)"
                prepend-icon="mdi-thumb-up-outline"
                @click="onlyTopRated = !onlyTopRated"
              >
                <!-- No «Mejor puntuados»: así se llama también el primer orden del selector de al
                     lado, y eran dos controles con el mismo nombre que hacían cosas distintas. -->
                Nota 4,5 o más
              </v-chip>
              <!-- `?tramo=`: viene de «Ver los locales en el mapa» debajo de un texto del emisor
                   en la página del banco o del rubro. Se ve y se saca como cualquier filtro. -->
              <v-chip
                v-if="tierActive"
                size="small"
                color="primary"
                variant="flat"
                prepend-icon="mdi-tag-outline"
                closable
                close-label="Ver todos los comercios del emisor"
                class="tier-chip"
                @click:close="tierFilter = null"
              >
                <span class="text-truncate">{{ tierChipLabel }}</span>
              </v-chip>
            </v-col>
          </v-row>
          <VAlert
            v-if="tierMissing"
            type="info"
            variant="tonal"
            density="compact"
            closable
            class="mb-2"
            @click:close="tierFilter = null"
          >
            Ese texto de {{ tierFilter ? bankosBankName(tierFilter.bankId) : '' }} ya no figura en
            la lectura de hoy: se muestran todos sus comercios.
          </VAlert>

          <v-expand-transition>
            <div v-if="userLocation" class="fold">
              <v-row dense class="mb-1">
                <v-col cols="12" md="6" class="d-flex align-center">
                  <span class="text-caption mr-2">Radio: {{ radiusKm }} km</span>
                  <VSlider
                    v-model="radiusKm"
                    :min="1"
                    :max="30"
                    :step="1"
                    hide-details
                    density="compact"
                    aria-label="Radio en km"
                  />
                </v-col>
              </v-row>
            </div>
          </v-expand-transition>

          <v-expand-transition>
            <div v-if="geoError" class="fold">
              <v-alert
                variant="flat"
                type="warning"
                density="compact"
                class="mb-2"
                closable
                @click:close="geoError = ''"
              >
                {{ geoError }}
              </v-alert>
            </div>
          </v-expand-transition>
        </div>
      </Teleport>

      <!-- Source / counts -->
      <LoadingState v-if="pending" label="Cargando descuentos" class="mb-2" />
      <div v-else class="results-head mb-3">
        <p class="results-status text-caption text-medium-emphasis mb-0">
          <span class="results-status__line">
            <span class="results-status__dot" :class="`text-${sourceColor}`" aria-hidden="true" />{{
              sourceLabel
            }}<template v-if="generatedAt"
              >&nbsp;· actualizado {{ formatDate(generatedAt) }}</template
            >
          </span>
          <span class="results-status__line">
            {{ fmt(filtered.length) }} de {{ fmt(resultsTotal) }} comercios&nbsp;·
            {{ fmt(brandsCount) }} {{ brandsCount === 1 ? 'marca' : 'marcas' }}&nbsp;·
            {{ fmt(todayCount) }} {{ todayCount === 1 ? 'aplica' : 'aplican' }} hoy
          </span>
        </p>
        <!-- La búsqueda entera en un enlace: filtros, tarjetas y la zona del mapa que se mira. -->
        <ShareButtons
          :url="shareUrl"
          :text="shareTitle"
          :description="shareDescription"
          variant="text"
          color="primary"
          placement="bankos_search"
          class="results-head__share"
          data-testid="bankos-share"
        />
      </div>
      <v-alert
        v-if="sharedCards"
        type="info"
        variant="tonal"
        density="compact"
        class="mb-3"
        data-testid="bankos-shared-cards"
      >
        <template v-if="sharedOrigin === 'bank'">
          Estás viendo los descuentos de {{ sharedCardsSummary }}. Tus tarjetas siguen guardadas y
          no cambiaron.
        </template>
        <template v-else>
          Estás viendo los descuentos con las tarjetas del enlace: {{ sharedCardsSummary }}. Las
          tuyas siguen guardadas.
        </template>
        <div class="cu-actions mt-2">
          <v-btn
            size="small"
            color="primary"
            variant="flat"
            class="text-none"
            @click="keepSharedCards"
          >
            {{
              sharedOrigin === 'bank'
                ? 'Sumarlas a mis tarjetas'
                : 'Guardar estas como mis tarjetas'
            }}
          </v-btn>
          <v-btn size="small" variant="text" class="text-none" @click="useMyCards">
            Volver a mis tarjetas
          </v-btn>
        </div>
      </v-alert>
      <v-alert
        v-if="!pending && secondSourceNote"
        type="warning"
        variant="tonal"
        density="compact"
        class="mb-3"
      >
        {{ secondSourceNote }}
      </v-alert>
      <v-alert
        v-if="!pending && productHint"
        type="info"
        variant="tonal"
        density="compact"
        class="hint-alert mb-3"
      >
        Decinos cuál tenés (Platinum, Infinite, Select…) y ves tu porcentaje, no el máximo.
        <template #append>
          <v-btn size="small" variant="text" class="text-none" @click="scrollToPicker">
            Elegir
          </v-btn>
        </template>
      </v-alert>
      <v-alert
        v-if="!pending && notMineCount"
        type="info"
        variant="tonal"
        density="compact"
        class="hint-alert mb-3"
      >
        {{ fmt(notMineCount) }}
        {{ notMineCount === 1 ? 'comercio pide' : 'comercios piden' }} otra tarjeta del mismo banco.
        <template #append>
          <v-btn size="small" variant="text" class="text-none" @click="showNotMine = !showNotMine">
            {{ showNotMine ? 'Ocultar' : 'Mostrar' }}
          </v-btn>
        </template>
      </v-alert>

      <!-- En el celular, mapa O lista (la lista con scroll propio dentro de la página era otra
           trampa de scroll, debajo del mapa de 70vh). Desde md, los dos lado a lado. Se oculta
           con clases y no con v-if: el mapa no se vuelve a crear al cambiar de vista. -->
      <div class="d-md-none mb-3" data-tour="view">
        <v-btn-toggle
          v-model="mobileView"
          mandatory
          divided
          color="primary"
          class="view-toggle"
          aria-label="Ver como"
        >
          <v-btn value="map" prepend-icon="mdi-map-outline" class="text-none">Mapa</v-btn>
          <v-btn value="list" prepend-icon="mdi-format-list-bulleted" class="text-none">
            Lista ({{ fmt(listSource.length) }})
          </v-btn>
        </v-btn-toggle>
      </div>
      <v-row>
        <v-col
          cols="12"
          md="8"
          data-tour="map"
          :class="mobileView === 'map' ? undefined : 'd-none d-md-block'"
        >
          <LocationsMap
            ref="mapRef"
            :branches="mapBranches"
            :user-location="userLocation"
            :radius-km="userLocation ? radiusKm : 0"
            :highlight-id="highlightId"
            :popup-for="popupFor"
            fit-to-markers
            :initial-box="sharedZone"
            :height="mapHeight"
            @marker-click="onMarkerClick"
            @view-change="onViewChange"
            @popup-link="onPopupLink"
            @fullscreen-change="onFullscreenChange"
          >
            <!-- Acercar el mapa a donde no hay nada dejaba un mapa vacío y «Lista (0)», y en el
                 teléfono el «Ver todos» de la lista no se ve (la lista y el mapa se turnan). -->
            <template #overlay>
              <div v-if="zoneEmpty" class="zone-empty" role="status">
                <v-chip
                  color="surface"
                  variant="elevated"
                  prepend-icon="mdi-map-search-outline"
                  class="text-none"
                  @click="showAllPlaces"
                >
                  Nada en esta parte del mapa · Ver todos ({{ fmt(filtered.length) }})
                </v-chip>
              </div>
              <!-- Ningún comercio pasa los filtros: en el teléfono el mapa vacío no decía nada y lo que
                   explica qué filtro los dejó afuera está en la otra pestaña. En la computadora la
                   lista está al lado y lo dice. -->
              <div v-else-if="noMatches" class="zone-empty d-md-none" role="status">
                <v-chip
                  color="surface"
                  variant="elevated"
                  prepend-icon="mdi-filter-remove-outline"
                  class="text-none"
                  @click="mobileView = 'list'"
                >
                  Ningún comercio con estos filtros · Ver por qué
                </v-chip>
              </div>
            </template>
            <template #fullscreen>
              <v-card class="fs-bar" elevation="8" rounded="lg">
                <v-btn
                  stacked
                  size="small"
                  variant="text"
                  class="text-none"
                  prepend-icon="mdi-credit-card-multiple-outline"
                  :aria-pressed="fsSheet === 'cards'"
                  @click="fsSheet = 'cards'"
                >
                  Tarjetas ({{ selectedCards.length }})
                </v-btn>
                <v-btn
                  stacked
                  size="small"
                  variant="text"
                  class="text-none"
                  :aria-pressed="fsSheet === 'filters'"
                  @click="fsSheet = 'filters'"
                >
                  <template #prepend>
                    <v-badge
                      :model-value="activeFilterCount > 0"
                      :content="activeFilterCount"
                      color="primary"
                    >
                      <v-icon>mdi-magnify</v-icon>
                    </v-badge>
                  </template>
                  Buscar
                </v-btn>
                <v-btn
                  stacked
                  size="small"
                  class="text-none"
                  color="primary"
                  variant="flat"
                  prepend-icon="mdi-format-list-bulleted"
                  :aria-pressed="fsSheet === 'list'"
                  @click="fsSheet = 'list'"
                >
                  Lista ({{ fmt(listSource.length) }})
                </v-btn>
              </v-card>
            </template>
          </LocationsMap>
          <!-- The sheets render eagerly so their mount points exist before a block moves in.
               Back closes the sheet first and the full-screen map under it next (the map stacks
               its own history entry): `close-on-back` off so Vuetify does not handle it twice. -->
          <VBottomSheet
            :model-value="fsSheet !== null"
            eager
            inset
            scrollable
            max-height="85svh"
            :close-on-back="false"
            @update:model-value="v => !v && (fsSheet = null)"
          >
            <v-card class="fs-sheet">
              <!-- El encabezado de todo popup del sitio: nunca con el fondo del cuerpo. -->
              <DialogHeader
                :title="fsSheetTitle"
                close-label="Volver al mapa"
                @close="fsSheet = null"
              />
              <!-- Sin relleno propio: vale el de todo popup con DialogHeader (assets/css/dialogs.css).
                   Un `padding-top: 0` de esta página dejaba las tres hojas pegadas al encabezado y
                   cortaba el rótulo de «Ordenar» (reportado el 19/12/2026). -->
              <v-card-text class="fs-sheet__body">
                <div v-show="fsSheet === 'cards'" id="fs-sheet-cards" />
                <div v-show="fsSheet === 'filters'" id="fs-sheet-filters" />
                <div v-show="fsSheet === 'list'" id="fs-sheet-list" />
              </v-card-text>
              <v-card-actions v-if="fsSheet !== 'list'">
                <v-btn
                  block
                  color="primary"
                  variant="flat"
                  class="text-none"
                  @click="fsSheet = null"
                >
                  Ver {{ fmt(mappable.length) }} en el mapa
                </v-btn>
              </v-card-actions>
            </v-card>
          </VBottomSheet>
        </v-col>
        <v-col cols="12" md="4" :class="mobileView === 'list' ? undefined : 'd-none d-md-block'">
          <Teleport
            defer
            :to="fsSheet === 'list' ? '#fs-sheet-list' : 'body'"
            :disabled="fsSheet !== 'list'"
          >
            <v-card
              variant="outlined"
              class="ranked-panel"
              :class="{ 'ranked-panel--sheet': fsSheet === 'list' }"
            >
              <v-card-title class="ranked-panel__title text-subtitle-1">
                <span>{{ listTitle }}</span>
                <v-btn
                  v-if="zoneView"
                  size="small"
                  variant="text"
                  class="text-none cu-trail"
                  @click="showAllPlaces"
                >
                  Ver todos
                </v-btn>
              </v-card-title>
              <v-card-text v-if="pending">
                <LoadingState
                  variant="skeleton"
                  type="list-item-three-line@4"
                  label="Cargando comercios"
                />
              </v-card-text>
              <v-card-text v-else-if="zoneEmpty">
                Ningún comercio en esta parte del mapa. Alejá el mapa o tocá «Ver todos».
              </v-card-text>
              <!-- Sin resultados: qué filtro los dejó afuera y un botón por cada uno. Era «Ningún
                   comercio coincide con el filtro.» y nada más, también con «Mis favoritos (0)». -->
              <v-card-text v-else-if="!listSource.length">
                <EmptyResults
                  stacked
                  :title="
                    onlyFavorites && !favoritesStore.favorites.length
                      ? 'Todavía no guardaste comercios'
                      : 'Ningún comercio con estos filtros'
                  "
                  :suggestions="emptySuggestions"
                  :clearable="emptySuggestions.length > 1"
                  noun="comercio"
                  noun-plural="comercios"
                  @remove="removeFilter"
                  @clear="clearFilters"
                >
                  <template v-if="onlyFavorites && !favoritesStore.favorites.length">
                    Tocá la estrella de un comercio de la lista y queda guardado acá.
                  </template>
                  <template v-else-if="searchTokens(search).length">
                    Probá con el nombre del comercio, el rubro («farmacia») o lo que querés comprar
                    («lentes»).
                  </template>
                  <template v-if="elsewhere.total" #actions>
                    <div class="elsewhere" data-testid="bankos-elsewhere">
                      <p class="text-body-2 mb-1">
                        Con otras tarjetas sí:
                        {{ elsewhere.total === 1 ? '1 marca' : `${fmt(elsewhere.total)} marcas` }}
                        con «{{ elsewhereLabel }}». Sumá la tarjeta arriba para verla en el mapa.
                      </p>
                      <v-list density="compact" class="pa-0 elsewhere__list">
                        <v-list-item
                          v-for="hit in elsewhere.hits"
                          :key="hit.brandId"
                          :to="
                            hit.pageSlug
                              ? localePath(`/descuentos-con-tarjeta-uruguay/marca/${hit.pageSlug}`)
                              : undefined
                          "
                          :title="hit.name"
                          :subtitle="`Con ${joinNames(hit.bankIds.map(bankosBankName))}`"
                          class="px-0"
                        />
                      </v-list>
                    </div>
                  </template>
                </EmptyResults>
              </v-card-text>
              <!-- With the visitor's position the list is "Más cercanos", in distance order: masked
                 for Microsoft Clarity. Clarity reads the mask once, when it first sees an element,
                 so the key gives the masked list an element of its own. -->
              <v-card-text
                v-else
                :key="userLocation ? 'cercanos' : 'todos'"
                class="pa-0 comercios-lista"
                :data-clarity-mask="userLocation ? 'true' : undefined"
              >
                <!-- `v-memo`: mover el mapa cambia qué filas hay, no cómo se ve cada una. Sin él, cada
                     `moveend` volvía a dibujar las 60 filas enteras (cada una cierra sobre su `item`,
                     así que Vue no puede saltearlas) y era la mayor parte de la tarea larga que
                     quedaba al soltar el mapa. La lista de dependencias es todo lo que leen las
                     funciones de la fila: el aviso, su resaltado y su estrella, lo que llega tarde
                     (resúmenes y topes de los bancos) y el día; cambiar de idioma monta otra página. Una función nueva en la
                     fila que lea otro estado tiene que sumarlo acá. -->
                <v-list density="compact" lines="two">
                  <v-list-item
                    v-for="item in visibleList"
                    :key="item.locationId"
                    v-memo="[
                      item,
                      item.locationId === highlightId,
                      favoritesStore.has(item.locationId),
                      brandInfo,
                      bankTerms,
                      offersDay,
                      nowDate,
                      rowAddresses[item.locationId],
                    ]"
                    :active="item.locationId === highlightId"
                    :data-location-id="item.locationId"
                    :data-brand-only="item.brandOnly ? 'true' : undefined"
                    @click="onRowClick(item)"
                  >
                    <!-- El nombre a la izquierda y, arriba a la derecha, el número que se compara y la
                         estrella. Iban en la ranura `append`, centrados contra TODA la fila: en la
                         columna de 284 px del escritorio le dejaban ~150 px al texto y el
                         porcentaje quedaba a media altura, lejos del nombre (19/12/2026). -->
                    <div class="comercio-head">
                      <!-- Name, rating and issuers on one line that wraps: the issuer chip used to sit
                       alone on a second line with the whole row's width free beside the name. -->
                      <v-list-item-title class="comercio-title d-flex align-center flex-wrap ga-1">
                        <!-- El rubro de un vistazo, el mismo ícono que su pin y su chip. Decorativo:
                             el resumen de la fila ya lo dice en palabras. -->
                        <v-icon
                          :icon="bankosCategoryIcon(item.categories[0])"
                          size="small"
                          class="comercio-rubro"
                        />
                        <span class="comercio-name">{{ item.brandName }}</span>
                        <span
                          v-if="reviewsLabel(item)"
                          class="comercio-reviews text-caption"
                          role="img"
                          :aria-label="`Puntaje ${reviewsLabel(item)} opiniones`"
                          ><span class="comercio-star" aria-hidden="true">★</span
                          >{{ reviewsLabel(item) }}</span
                        >
                        <!-- Sin cantidad de opiniones, la nota igual: una «★» sola sólo decía
                             «Mejor puntuado» a un lector de pantalla (21/12/2026). -->
                        <span
                          v-else-if="item.rating >= TOP_RATED_MIN"
                          class="comercio-reviews text-caption"
                          role="img"
                          :aria-label="`Nota ${ratingLabel(item.rating)}`"
                          ><span class="comercio-star" aria-hidden="true">★</span
                          >{{ ratingLabel(item.rating) }}</span
                        >
                        <span
                          v-if="priceLevelLabel(item.facts?.priceLevel)"
                          class="text-caption text-medium-emphasis"
                          role="img"
                          :aria-label="`Nivel de precio ${item.facts?.priceLevel} de 4`"
                          >{{ priceLevelLabel(item.facts?.priceLevel) }}</span
                        >
                        <v-chip
                          v-if="item.isNew"
                          size="x-small"
                          label
                          color="success"
                          variant="tonal"
                          text="Nuevo"
                        />
                        <v-chip
                          v-for="b in item.banks"
                          :key="b.bankId"
                          size="x-small"
                          label
                          :style="{ background: b.color, color: readableText(b.color) }"
                          >{{ b.bankName }}</v-chip
                        >
                        <span
                          v-if="item.distanceKm != null"
                          class="text-caption text-medium-emphasis cu-trail"
                        >
                          {{ item.distanceKm.toFixed(1) }} km
                        </span>
                      </v-list-item-title>
                      <span
                        v-if="item.best?.label"
                        class="comercio-pct"
                        :class="{ 'comercio-pct--ceiling': !item.best.exact }"
                      >
                        <strong class="comercio-pct__value">{{ item.best.label }}</strong>
                        <span v-if="item.best.bonusPct" class="comercio-pct__note">
                          +{{ item.best.bonusPct }}% con la app
                        </span>
                        <span v-else-if="item.banks.length > 1" class="comercio-pct__note">
                          {{ bankNameOf(item.best.bankId) }}
                        </span>
                      </span>
                      <v-btn
                        v-if="!item.brandOnly"
                        :icon="
                          favoritesStore.has(item.locationId) ? 'mdi-star' : 'mdi-star-outline'
                        "
                        :class="{ 'comercio-fav--on': favoritesStore.has(item.locationId) }"
                        variant="text"
                        size="small"
                        :aria-pressed="favoritesStore.has(item.locationId)"
                        :aria-label="
                          favoritesStore.has(item.locationId)
                            ? `Quitar ${item.brandName} de favoritos`
                            : `Guardar ${item.brandName} en favoritos`
                        "
                        @click.stop="favoritesStore.toggle(item.locationId)"
                      />
                    </div>
                    <div
                      v-if="rowPlace(item)"
                      class="comercio-place text-caption text-medium-emphasis"
                    >
                      <v-icon size="x-small" class="mr-1">mdi-map-marker-outline</v-icon
                      >{{ rowPlace(item) }}
                    </div>
                    <div v-if="brandSummary(item)" class="comercio-summary text-caption mt-1">
                      {{ brandSummary(item) }}
                    </div>
                    <div class="text-caption text-medium-emphasis mt-1">
                      {{ bestDiscount(item) }}
                    </div>
                    <div v-if="item.notMine" class="text-caption mt-1">
                      <v-icon size="x-small" class="mr-1">mdi-card-off-outline</v-icon>No aplica con
                      el producto que elegiste.
                    </div>
                    <div
                      v-if="endsNote(item)"
                      class="text-caption mt-1"
                      :class="{ 'offer-ends-soon': endsSoonNote(item) }"
                    >
                      <v-icon size="x-small" class="mr-1">mdi-calendar-end</v-icon
                      >{{ endsNote(item) }}
                    </div>
                    <div v-if="item.best?.offer?.cap" class="text-caption mt-1 bank-terms">
                      <v-icon size="x-small" class="mr-1">mdi-gauge</v-icon
                      >{{ item.best.offer.cap }}
                    </div>
                    <div v-if="unconfirmedNote(item)" class="text-caption mt-1">
                      <v-icon size="x-small" class="mr-1">mdi-help-circle-outline</v-icon
                      >{{ unconfirmedNote(item) }}
                    </div>
                    <div v-if="item.brandOnly" class="text-caption text-medium-emphasis mt-1">
                      <v-icon size="x-small" class="mr-1">mdi-map-marker-off-outline</v-icon>Sin
                      local en el mapa.
                    </div>
                    <div v-if="dayNote(item)" class="text-caption mt-1">
                      <v-icon size="x-small" class="mr-1">mdi-calendar-clock</v-icon
                      >{{ dayNote(item) }}
                    </div>
                    <div
                      v-for="note in termsNotes(item)"
                      :key="note"
                      class="text-caption mt-1 bank-terms"
                    >
                      <v-icon size="x-small" class="mr-1">mdi-gauge</v-icon>{{ note }}
                    </div>
                    <div v-if="mpCapNote(item)" class="text-caption mt-1 mp-cap">
                      <v-icon size="x-small" class="mr-1">mdi-gauge</v-icon>{{ mpCapNote(item) }}
                    </div>
                    <div
                      v-for="conflict in item.conflicts"
                      :key="conflict"
                      class="text-caption mt-1 source-conflict"
                    >
                      <v-icon size="x-small" class="mr-1">mdi-alert-outline</v-icon>Las fuentes no
                      coinciden: {{ conflict }}. Confirmalo antes de pagar.
                    </div>
                    <div v-if="mpWarnNote(item)" class="text-caption mt-1 mp-warn">
                      <v-icon size="x-small" class="mr-1">mdi-alert-outline</v-icon
                      >{{ mpWarnNote(item) }}
                    </div>
                    <div
                      v-if="item.otherBanks?.length"
                      class="text-caption mt-1 d-flex flex-wrap align-center ga-1"
                    >
                      <span class="text-medium-emphasis">También con:</span>
                      <v-chip
                        v-for="ob in item.otherBanks.slice(0, 3)"
                        :key="ob.bankId"
                        size="x-small"
                        variant="outlined"
                        role="button"
                        :aria-label="`Sumar las tarjetas de ${ob.bankName}`"
                        @click.stop="selectBank(ob.bankId)"
                      >
                        + {{ ob.bankName }}
                      </v-chip>
                    </div>
                    <!-- Las dos salidas de la fila, juntas y al pie: iban en el medio, entre la frase
                         del beneficio y sus condiciones, con más peso que el propio descuento. -->
                    <div class="comercio-actions">
                      <v-btn
                        variant="text"
                        size="small"
                        class="text-none comercio-conditions cu-btn-flush"
                        data-cta="bankos-offer-conditions"
                        @click.stop="openConditions(item)"
                      >
                        Condiciones y reportar un error
                      </v-btn>
                      <NuxtLink
                        v-if="!item.brandOnly"
                        class="comercio-link text-caption"
                        :to="
                          localePath(
                            `/descuentos-con-tarjeta-uruguay/local/${encodeURIComponent(item.locationId)}`
                          )
                        "
                        @click.stop="rememberReturn(item.locationId)"
                      >
                        Qué es, fotos y todas las tarjetas →
                      </NuxtLink>
                    </div>
                  </v-list-item>
                </v-list>
                <div v-if="listSource.length > visibleList.length" class="text-center pa-2">
                  <v-btn size="small" variant="text" @click="listLimit += LIST_PAGE">
                    Ver más ({{ listSource.length - visibleList.length }})
                  </v-btn>
                </div>
              </v-card-text>
            </v-card>
          </Teleport>
        </v-col>
      </v-row>
    </template>

    <!-- La unidad intermedia, después del mapa (lo que la persona vino a usar) y no arriba de las
         preguntas, que quedan debajo de marcas, bancos y rubros: la página daba 1,06 impresiones
         por vista (28 días al 30/10/2026). FaqSection va con :ad="false": el tope sigue en dos. -->
    <AdSlot placement="in-article" class="mt-8" />

    <!-- Per-bank section: a real <h3> per issuer for brand-intent queries, a table that answers
         the cross-issuer question in the server HTML, and a shortcut that selects that bank's
         cards (also reachable via ?banco=<id>). Every count comes from utils/bankosHub.ts. -->
    <section id="comparacion-por-emisor" class="mt-8">
      <h2 class="text-h6 mb-1">Descuentos por banco</h2>
      <p v-if="readLabel" class="text-body-2 text-medium-emphasis mb-3" style="max-width: 75ch">
        Cuántas marcas y locales tienen beneficio con cada emisor en la lectura del
        {{ readLabel }}.
      </p>
      <template v-if="hub.issuers.length">
        <VTable class="cmp cu-mobile-cards">
          <thead>
            <tr>
              <th scope="col">Emisor</th>
              <th scope="col" class="num">Marcas</th>
              <th scope="col" class="num">Locales</th>
              <th scope="col" class="num">Con débito</th>
              <th scope="col" class="num">Sólo ese emisor</th>
              <th scope="col">Donde más tiene</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in hub.issuers" :key="row.bankId">
              <td data-label="">
                <span class="bank-dot mr-1" :style="{ background: row.color }" aria-hidden="true" />
                <a v-if="cardBankIds.has(row.bankId)" :href="`#descuentos-${row.bankId}`">{{
                  row.name
                }}</a>
                <template v-else>{{ row.name }}</template>
              </td>
              <td class="num" data-label="Marcas">{{ fmt(row.brands) }}</td>
              <td class="num" data-label="Locales">{{ fmt(row.locations) }}</td>
              <td class="num" data-label="Con débito">
                {{ row.debit === null ? '—' : fmt(row.debit) }}
              </td>
              <td class="num" data-label="Sólo ese emisor">{{ fmt(row.exclusive) }}</td>
              <td class="cu-cell-prose" data-label="Donde más tiene">
                {{ topCategoriesLabel(row) }}
              </td>
            </tr>
          </tbody>
        </VTable>
        <p class="text-caption text-medium-emphasis mt-2 mb-1" style="max-width: 75ch">
          "Sólo ese emisor" son las marcas que ningún otro emisor del mapa descuenta. Es cobertura
          contada del catálogo: no dice cuánto ahorrás, porque el catálogo trae el texto de cada
          beneficio y no un porcentaje comparable.
          <template v-if="hub.singleMedium.length">
            {{ joinedSingleMedium }}
            {{ hub.singleMedium.length === 1 ? 'tiene' : 'tienen' }} un solo medio de pago en el
            catálogo, así que no hay un beneficio de débito que contar aparte.
          </template>
          <template v-if="hub.withoutDiscounts.length">
            {{ joinedWithoutDiscounts }}
            {{ hub.withoutDiscounts.length === 1 ? 'no tiene' : 'no tienen' }} descuentos vigentes
            en esta lectura.
          </template>
        </p>
        <p class="text-caption text-medium-emphasis mb-4" style="max-width: 75ch">
          Las gráficas y las marcas exclusivas de cada emisor están en
          <NuxtLink :to="localePath('/que-banco-tiene-mas-descuentos-uruguay')"
            >¿Qué banco tiene más descuentos?</NuxtLink
          >.
        </p>
      </template>
      <p class="text-body-2 text-medium-emphasis mb-3" style="max-width: 75ch">
        Tocá tu banco para ver en el mapa los comercios con descuento. Podés sumar varios y se
        combinan.
      </p>
      <v-row dense>
        <v-col v-for="bank in banks" :key="bank.id" cols="12" sm="6" md="4">
          <v-card :id="`descuentos-${bank.id}`" variant="outlined" class="d-flex flex-column h-100">
            <h3 class="bank-card__title text-subtitle-1 font-weight-medium">
              <span class="bank-dot" :style="{ background: bank.color }" />
              <!-- El título es el link a la página del emisor: es el ancla más fuerte que este
                   hub le puede pasar, y la que un lector busca primero. -->
              <NuxtLink v-if="bankPagePath(bank.id)" :to="bankPagePath(bank.id)">
                Descuentos {{ bank.name }}
              </NuxtLink>
              <span v-else>Descuentos {{ bank.name }}</span>
            </h3>
            <v-card-text class="text-body-2 py-1 flex-grow-1">
              <template v-if="issuerById[bank.id]">
                <p class="mb-1">{{ issuerCounts(issuerById[bank.id]!) }}</p>
                <p v-for="q in issuerQuotes(issuerById[bank.id]!)" :key="q" class="tier-text mb-1">
                  {{ q }}
                </p>
              </template>
              <template v-else-if="hub.totals.brands">
                En esta lectura no hay descuentos vigentes de {{ bank.name }}.
              </template>
              <template v-else
                >Elegí tus tarjetas {{ bank.name }} para ver sus comercios en el mapa.</template
              >
            </v-card-text>
            <v-card-actions class="flex-wrap ga-1 pt-0">
              <v-btn size="small" variant="text" color="primary" @click="selectBank(bank.id)">
                Ver en el mapa
              </v-btn>
              <v-btn
                v-if="bankPagePath(bank.id)"
                size="small"
                variant="text"
                :to="bankPagePath(bank.id)"
              >
                Guía completa
              </v-btn>
            </v-card-actions>
            <!-- La otra mitad de la decisión: el descuento lo da el mapa, pero cuánto acumula y
                 cuánto cuesta la tarjeta lo contestan las fichas del ranking. -->
            <div
              v-if="creditFichaPath(bank.id) || debitFichaPath(bank.id)"
              class="bank-card__fichas d-flex flex-wrap ga-2 px-4 pb-3 text-caption"
            >
              <NuxtLink v-if="creditFichaPath(bank.id)" :to="creditFichaPath(bank.id)">
                <v-icon size="x-small" class="mr-1">mdi-credit-card-multiple-outline</v-icon>
                Tarjeta de crédito {{ bank.name }}
              </NuxtLink>
              <NuxtLink v-if="debitFichaPath(bank.id)" :to="debitFichaPath(bank.id)">
                <v-icon size="x-small" class="mr-1">mdi-credit-card-outline</v-icon>
                Débito {{ bank.name }}
              </NuxtLink>
            </div>
          </v-card>
        </v-col>
      </v-row>
    </section>

    <!-- Rubros: la otra entrada al mismo catálogo. Alguien que busca "descuentos en farmacias" no
         sabe todavía qué banco quiere: la tabla le contesta quién lidera cada rubro y los chips lo
         llevan a la comparativa del rubro (los únicos enlaces a esas páginas desde acá). -->
    <section class="mt-8">
      <h2 class="text-h6 mb-1">Descuentos por rubro</h2>
      <p class="text-body-2 text-medium-emphasis mb-3" style="max-width: 75ch">
        Si la pregunta es "¿con qué tarjeta me conviene el supermercado?" y no "¿qué tiene mi
        banco?", mirá esta tabla: el emisor con más marcas adheridas en cada rubro y los dos que le
        siguen.
      </p>
      <template v-if="hub.categories.length">
        <VTable class="cmp cu-mobile-cards">
          <thead>
            <tr>
              <th scope="col">Rubro</th>
              <th scope="col" class="num">Marcas</th>
              <th scope="col">Lidera</th>
              <th scope="col">Le siguen</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in hub.categories" :key="row.category">
              <td data-label="">{{ row.label }}</td>
              <td class="num" data-label="Marcas">{{ fmt(row.brands) }}</td>
              <td data-label="Lidera">{{ podiumLabel(row.podium.slice(0, 1)) }}</td>
              <td class="cu-cell-prose" data-label="Le siguen">
                {{ podiumLabel(row.podium.slice(1)) || '—' }}
              </td>
            </tr>
          </tbody>
        </VTable>
        <p class="text-caption text-medium-emphasis mt-2 mb-4" style="max-width: 75ch">
          Una marca puede tener beneficio con más de un emisor, así que las cuentas de un rubro se
          superponen.
        </p>
        <p class="text-body-2 mb-2">
          La comparativa completa de cada rubro, con la lista de marcas:
        </p>
      </template>
      <div class="d-flex flex-wrap ga-2">
        <v-chip
          v-for="rubro in BANKOS_CATEGORY_PAGES"
          :key="rubro.slug"
          size="small"
          variant="tonal"
          :prepend-icon="rubro.icon"
          :to="localePath(`/descuentos-con-tarjeta-uruguay/rubro/${rubro.slug}`)"
        >
          {{ rubro.label }}
        </v-chip>
      </div>
    </section>

    <!-- Marcas con descuento. Server-rendered a propósito: el mapa depende de una selección que
         sólo existe en el navegador de cada quien, así que estos nombres (junto con las dos
         tablas de arriba) son lo que el buscador puede leer. -->
    <section v-if="hub.topBrands.length" class="mt-8">
      <h2 class="text-h6 mb-1">Marcas con descuento en Uruguay</h2>
      <p class="text-body-2 text-medium-emphasis mb-3" style="max-width: 70ch">
        Las cadenas con más locales del catálogo. Cada una tiene su página con qué emisor da el
        beneficio, si aplica con débito y el mapa de sus locales.
      </p>
      <div class="d-flex flex-wrap ga-2">
        <NuxtLink
          v-for="brand in hub.topBrands"
          :key="brand.pageSlug"
          :to="localePath(`/descuentos-con-tarjeta-uruguay/marca/${brand.pageSlug}`)"
          class="brand-pill"
        >
          {{ brand.name }}
          <span class="brand-pill__count">{{ brand.locations }}</span>
        </NuxtLink>
      </div>
    </section>

    <!-- Context / SEO body -->
    <v-card variant="tonal" class="mt-6">
      <v-card-text style="max-width: 75ch">
        <h2 class="text-h6 mb-2">Cómo funciona</h2>
        <p class="text-body-2 mb-2">
          Cada banco negocia sus propios descuentos con los comercios. Al elegir tus tarjetas, el
          mapa muestra únicamente los locales que tienen beneficio con alguno de tus bancos, con el
          detalle de crédito y débito. Si tenés tarjetas de varios bancos, se combinan: vas a ver la
          unión de todos los beneficios.
        </p>
        <h3 class="text-subtitle-1 font-weight-medium mb-1">
          Tres reglas para no marearte con las promos
        </h3>
        <ol class="text-body-2 mb-3 pl-5">
          <li class="mb-1">
            Elegí por rubro. El total de marcas de un emisor importa menos que cuántas tiene donde
            vos gastás: supermercado, farmacia o restaurantes.
          </li>
          <li class="mb-1">
            Leé el renglón entero. El texto de cada beneficio dice el día y la gama de tarjeta que
            pide. El tope mensual no viene en el catálogo: confirmalo con el emisor antes de contar
            con un descuento grande. Para comparar qué banco te conviene por reintegros y app, mirá
            la
            <NuxtLink :to="localePath('/mejores-bancos-uruguay')">tier list de bancos</NuxtLink> y
            las
            <NuxtLink :to="localePath('/tarjetas-de-credito-uruguay')"
              >tarjetas de crédito por puntos y beneficios</NuxtLink
            >.
          </li>
          <li v-if="ivaGeneralPoints && ivaGastronomiaPoints">
            La rebaja de IVA va aparte. Pagar con débito o dinero electrónico baja
            {{ ivaGeneralPoints }} puntos de IVA en las compras a consumo final<template
              v-if="ivaNineActive"
              >, y en restaurantes, bares y cafeterías baja {{ ivaGastronomiaPoints }} puntos,
              también con crédito, hasta el {{ ivaNineLastDay }}</template
            >.
            <NuxtLink :to="localePath('/descuento-de-iva-con-tarjeta-uruguay')"
              >Cuánto es sobre el ticket</NuxtLink
            >.
          </li>
        </ol>
        <p class="text-caption text-medium-emphasis">
          Datos de Bankos (bankos.uy) y Tengui (tengui.app). Este sitio no está afiliado a ninguna
          de las dos ni a los bancos mencionados. Si llegaste buscando la app, acá está
          <NuxtLink :to="localePath('/alternativa-a-bankos-uruguay')"
            >en qué se diferencia de este mapa</NuxtLink
          >, incluido lo que la app hace mejor.
        </p>
      </v-card-text>
    </v-card>

    <FaqSection
      :items="faqItems"
      heading="Preguntas frecuentes sobre descuentos con tarjeta"
      :expanded="true"
      :ad="false"
    />
    <BankosOfferConditionsDialog
      v-if="conditionsItem"
      v-model="conditionsOpen"
      :brand-id="conditionsItem.brandId"
      :brand-name="conditionsItem.brandName"
      :bank-ids="selectedBankIds"
      :highlight-offer-id="conditionsItem.best?.offer?.id ?? ''"
      :brand-only="!!conditionsItem.brandOnly"
      :today="offersDay"
    />
    <UndoSnackbar :undo="cardsUndo" />
  </v-container>
</template>

<script setup lang="ts">
import { VSlider } from 'vuetify/components'
import { useDisplay } from 'vuetify'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import LocationsMap from '~/components/map/LocationsMap.vue'
import BankosDiscountAlertsDialog from '~/components/bankos/DiscountAlertsDialog.vue'
import {
  BANKOS_BANKS,
  BANKOS_CARD_PAGE_ANCHORS,
  BANKOS_CARDS,
  BANKOS_DAY_LABELS,
  appliesOnDay,
  bankIdsForCards,
  bankosBankName,
  bankosTierCovered,
  bankosTierFromParam,
  bankosTierKey,
  bankosTypeFromQuery,
  dayRestrictionLabel,
  isoWeekdayToday,
  sanitizeCardIds,
  type BankosCard,
  type BankosDiscountsResponse,
  type BankosItem,
  type BankosTierRef,
} from '~/utils/bankos'
import {
  EMPTY_HUB_SUMMARY,
  buildHubFaq,
  buildHubSummary,
  hubHeadline,
  hubReadLabel,
  joinNames,
  type HubCategory,
  type HubInput,
  type HubIssuer,
} from '~/utils/bankosHub'
import {
  BANKOS_CARD_PRODUCTS,
  benefitRank,
  pickBest,
  productFor,
  resolveBenefit,
  type BenefitKind,
  type BestBenefit,
  type ResolvedBenefit,
} from '~/utils/bankosBenefit'
import { BANKOS_CATEGORY_PAGES, bankPageForBankId, bankosCategoryIcon } from '~/utils/bankosPages'
import {
  bayesianRating,
  endsLabel,
  endsSoon,
  isNewBrand,
  offerHeadline,
  priceLevelLabel,
  resolveOffers,
  type BrandFacts,
  type CompactOffer,
} from '~/utils/discountOffers'
import BankosOfferConditionsDialog from '~/components/bankos/OfferConditionsDialog.vue'
import {
  capLabel,
  dayLabel,
  termsFor,
  termsLine,
  untilLabel,
  type BankTermsResponse,
} from '~/utils/bankosTerms'
import { inGeoBox, type GeoBox, type MapView } from '~/utils/mapFit'
import { formatUYU } from '~/utils/format'
import { IVA_NINE_POINTS_LAST_DAY, IVA_REGIMES } from '~/utils/ivaTarjeta'
import {
  mercadoPagoDaysLeft,
  mercadoPagoPromoFor,
  mercadoPagoSaturation,
  mercadoPagoStatus,
} from '~/utils/mercadoPagoPromos'
import { useBankosCardsStore } from '~/stores/bankosCards'
import { useBankosFavoritesStore } from '~/stores/bankosFavorites'
import { useAuthStore } from '~/stores/auth'
import type { FaqItem } from '~/utils/faqAnswers'
import { readableText } from '~/utils/readableText'
import type { EmptyResultsSuggestion } from '~/components/EmptyResults.vue'
import { departmentOfPoint } from '~/utils/alertDepartments'
import {
  matchesSearch,
  offerSearchTerms,
  searchDays,
  searchHaystack,
  searchTokens,
  type SearchHaystack,
} from '~/utils/bankosSearch'
import { sourceConflictLabel, sourceConflicts } from '~/utils/bankosSourceConflict'
import type { BrandSearchResult } from '~/utils/bankosBrandSearch'
import {
  BANKOS_CARDS_ANCHOR,
  BANKOS_SHARE_QUERY_KEYS,
  bankosBankIdsFromParam,
  bankosExtrasFromQuery,
  bankosExtrasToQuery,
  bankosFiltersFromQuery,
  bankosFiltersToQuery,
} from '~/utils/bankosShareQuery'
import { sameRequest } from '~/utils/sameRequest'
import { replaceQueryInPlace } from '~/utils/historyQuery'

const localePath = useLocalePath()
const route = useRoute()

const banks = BANKOS_BANKS
const cardsByBank = computed<Record<string, typeof BANKOS_CARDS>>(() => {
  const m: Record<string, typeof BANKOS_CARDS> = {}
  for (const c of BANKOS_CARDS) (m[c.bankId] ||= []).push(c)
  return m
})

// Selection lives in a pinia store: localStorage for anonymous users, synced to the account on
// login (the firebase.client plugin calls hydrateFromAccount, unioning local + saved). The store
// owns persistence, so the page just reads/mutates it.
const cardsStore = useBankosCardsStore()
const auth = useAuthStore()
const isLoggedIn = computed(() => auth.isLoggedIn)

/**
 * Las tarjetas de un enlace compartido, mientras la persona las mira sin guardarlas. Si ya tenía
 * las suyas, abrir el enlace de otro no se las pisa: la página muestra las del enlace y ofrece
 * guardarlas o volver a las propias. null = no hay enlace de por medio.
 */
const sharedCards = ref<string[] | null>(null)
/**
 * De dónde vino la vista previa. `link`: las tarjetas de otra persona, que reemplazan a las tuyas
 * si las guardás. `bank`: «Ver en el mapa» de un emisor (la sección por banco, `?banco=` y las
 * páginas de tarjetas), que hasta el 20/12/2026 sumaba ese banco a tus tarjetas guardadas sin
 * avisar: quien miraba OCA por curiosidad quedaba con OCA crédito y débito para siempre.
 */
const sharedOrigin = ref<'link' | 'bank'>('link')
const selectedCards = computed(() => sharedCards.value ?? cardsStore.cards)
const selected = computed(() => new Set(selectedCards.value))
const selectedBankIds = computed(() => bankIdsForCards(selectedCards.value))
/** Cambia la selección que se está mirando: la del enlace o la guardada. */
function writeCards(next: string[]) {
  if (sharedCards.value) sharedCards.value = sanitizeCardIds(next)
  else cardsStore.setCards(next)
}
function keepSharedCards() {
  if (sharedCards.value)
    cardsStore.setCards(
      sharedOrigin.value === 'bank'
        ? [...new Set([...cardsStore.cards, ...sharedCards.value])]
        : sharedCards.value
    )
  sharedCards.value = null
}
function useMyCards() {
  sharedCards.value = null
}
/** «Itaú crédito, BROU débito»: las tarjetas del enlace en palabras. */
const sharedCardsSummary = computed(() => {
  const ids = sharedCards.value ?? []
  if (ids.length === BANKOS_CARDS.length) return 'todas las tarjetas'
  return joinNames(
    ids.map(id => {
      const card = BANKOS_CARDS.find(c => c.id === id)
      const bank = banks.find(b => b.id === card?.bankId)?.name ?? card?.bankId ?? id
      return card?.type === 'debit' ? `${bank} débito` : `${bank} crédito`
    })
  )
})

/**
 * Rol, estado y aspecto de un chip que alterna (producto, rubro, filtro rápido).
 * El teclado no va acá: VChip ya dispara `click` con Enter y Espacio.
 */
function pressed(active: boolean) {
  return {
    role: 'button',
    'aria-pressed': active,
    variant: active ? ('flat' as const) : ('outlined' as const),
    color: active ? 'primary' : undefined,
  }
}

/**
 * El selector: abierto mientras se elige, plegado cuando las tarjetas ya están guardadas. Sólo
 * bajo 960 px: en escritorio la grilla de fichas mide dos o tres renglones y no tapa nada.
 *
 * El ancho se le pregunta al navegador y no a `useDisplay()`: en `onMounted` Vuetify todavía
 * trae el ancho con que se renderizó en el servidor (un teléfono) y plegaba también en escritorio.
 * Sólo se llama desde el navegador (montaje y clics).
 */
const pickerOpen = ref(true)
function foldPicker() {
  if (!window.matchMedia('(min-width: 960px)').matches) pickerOpen.value = false
}
/**
 * La guía de arriba del selector. Se va cuando la persona sale del selector (ver comercios, todas
 * las tarjetas) o si ya llega con tarjetas guardadas, nunca al tildar una: estaba atada a «no hay
 * tarjetas» y el primer clic borraba 381 px por encima del dedo; el navegador compensa el scroll
 * cuando puede y, cerca del tope de la página, todo saltaba (medido en producción el 19/12/2026).
 */
const guideShown = ref(true)
/** Las opciones de producto («Platinum», «Infinite»…), a pedido. */
const productsOpen = ref(false)

function toggleCard(id: string) {
  const turningOn = !selected.value.has(id)
  writeCards(turningOn ? [...selectedCards.value, id] : selectedCards.value.filter(c => c !== id))
  // Quien prende a mano una tarjeta con productos ve ahí mismo cuál puede elegir.
  if (turningOn && BANKOS_CARD_PRODUCTS[id]) productsOpen.value = true
}
/**
 * «Todas» y «Limpiar» pisan la selección que la persona armó tarjeta por tarjeta: los dos ofrecen
 * deshacer durante seis segundos (DESIGN.md, «Deleting»). Un toque de más en «Limpiar» borraba
 * las tarjetas guardadas sin vuelta (20/12/2026).
 */
const cardsUndo = useUndo()
function offerCardsUndo(before: string[], text: string) {
  if (!before.length) return
  cardsUndo.offer({ text, undo: () => writeCards(before) })
}
function selectAll() {
  const before = [...selectedCards.value]
  const all = BANKOS_CARDS.map(c => c.id)
  writeCards(all)
  if (before.length < all.length) offerCardsUndo(before, 'Elegiste todas las tarjetas')
}
/** El botón de la guía: todas las tarjetas y directo a los comercios. */
function selectAllAndShow() {
  selectAll()
  guideShown.value = false
  foldPicker()
}
function clearAll() {
  const before = [...selectedCards.value]
  writeCards([])
  productsOpen.value = false
  offerCardsUndo(before, before.length === 1 ? 'Tarjeta quitada' : 'Tarjetas quitadas')
}
/** Sin tarjetas no hay nada debajo: el selector es la pantalla. */
watch(
  () => selectedCards.value.length,
  count => {
    if (!count) pickerOpen.value = true
  }
)
/** Qué bancos hay elegidos, para el título del selector plegado. */
const selectedSummary = computed(() => {
  const names = banks.filter(b => selectedBankIds.value.includes(b.id)).map(b => b.name)
  if (names.length <= 3) return joinNames(names)
  return `${names.slice(0, 2).join(', ')} y ${names.length - 2} más`
})

/**
 * Add a bank's cards to the selection (per-bank SEO section, `?banco=` and the card pages).
 *
 * `type` acota a crédito o débito: las páginas de tarjetas entran con `?banco=itau&tipo=credito`
 * y no tiene sentido que eso prenda también el débito. Si el banco no tiene ese tipo, se cae al
 * banco entero en vez de dejar el mapa vacío.
 */
function selectBank(bankIds: string | string[], type?: BankosCard['type']) {
  const ids = (Array.isArray(bankIds) ? bankIds : [bankIds]).flatMap(bankId => {
    const ofBank = BANKOS_CARDS.filter(c => c.bankId === bankId)
    const narrowed = type ? ofBank.filter(c => c.type === type) : []
    return (narrowed.length ? narrowed : ofBank).map(c => c.id)
  })
  if (!ids.length) return
  const mine = cardsStore.cards
  if (sharedCards.value || !mine.length) writeCards([...selectedCards.value, ...ids])
  else if (!ids.every(id => mine.includes(id))) {
    // Con tarjetas guardadas que no incluyen este banco, se MIRA sin guardar (`sharedOrigin`).
    sharedOrigin.value = 'bank'
    sharedCards.value = sanitizeCardIds(ids)
  }
  if (import.meta.client) window.scrollTo({ top: 0, behavior: 'smooth' })
}

/** La página propia de este emisor, o vacío si todavía no tiene una. */
function bankPagePath(bankId: string): string {
  const bankPage = bankPageForBankId(bankId)
  return bankPage ? localePath(`/descuentos-con-tarjeta-uruguay/${bankPage.slug}`) : ''
}

/**
 * Ficha del banco en las páginas de tarjetas (vacío si ese emisor no está rankeado).
 *
 * El ancla la arma el id del catálogo de la otra página, que `BANKOS_CARD_PAGE_ANCHORS` guarda
 * como string suelto para no importar acá dos archivos de datos grandes.
 */
function creditFichaPath(bankId: string): string {
  const id = BANKOS_CARD_PAGE_ANCHORS[bankId]?.credit
  return id ? localePath(`/tarjetas-de-credito-uruguay#programa-${id}`) : ''
}
function debitFichaPath(bankId: string): string {
  const id = BANKOS_CARD_PAGE_ANCHORS[bankId]?.debit
  return id ? localePath(`/tarjetas-de-debito-uruguay#tarjeta-${id}`) : ''
}

/**
 * Lo que dice la tarjeta de cada emisor, contado de la lectura. Reemplaza una frase de plantilla
 * que era igual para los diez y anunciaba "tarjeta de débito" en Club El País, Mercado Pago y
 * Prex, que el propio catálogo da como tarjeta a secas o QR.
 */
function issuerCounts(issuer: HubIssuer): string {
  const parts = [`${fmt(issuer.brands)} marcas`, `${fmt(issuer.locations)} locales`]
  if (issuer.debit !== null) parts.push(`${fmt(issuer.debit)} con débito`)
  return parts.join(' · ')
}

/** El texto más repetido de cada medio de pago, citado tal cual lo publica el emisor. */
function issuerQuotes(issuer: HubIssuer): string[] {
  const plural = (n: number) => `${fmt(n)} marca${n === 1 ? '' : 's'}`
  if (issuer.singleMedium) {
    const only = issuer.topCredit ?? issuer.topDebit
    return only ? [`“${only.text}” — el texto más repetido, en ${plural(only.brands)}`] : []
  }
  const out: string[] = []
  if (issuer.topCredit)
    out.push(
      `“${issuer.topCredit.text}” — el texto más repetido con crédito, en ${plural(issuer.topCredit.brands)}`
    )
  if (issuer.topDebit)
    out.push(
      `“${issuer.topDebit.text}” — el más repetido con débito, en ${plural(issuer.topDebit.brands)}`
    )
  return out
}

/** "Supermercados (208), Farmacias (205)". */
function topCategoriesLabel(issuer: HubIssuer): string {
  return issuer.topCategories.map(c => `${c.label} (${fmt(c.brands)})`).join(', ') || '—'
}

/** "BROU · 208" o "OCA · 65, Itaú · 11". */
function podiumLabel(podium: HubCategory['podium']): string {
  return podium.map(p => `${p.name} · ${fmt(p.brands)}`).join(', ')
}

const numberFormat = new Intl.NumberFormat('es-UY')
function fmt(n: number): string {
  return numberFormat.format(n)
}

// La rebaja de IVA se cita de las constantes verificadas de utils/ivaTarjeta.ts, nunca a mano.
const ivaGeneralPoints = IVA_REGIMES.find(r => r.id === 'general')?.points ?? 0
const ivaGastronomiaPoints = IVA_REGIMES.find(r => r.id === 'gastronomia')?.points ?? 0
const ivaNineLastDay = hubReadLabel(IVA_NINE_POINTS_LAST_DAY)
// Los 9 puntos vencen: la frase sale sola cuando la lectura del catálogo pasa la fecha. Se compara
// contra la fecha del payload y no contra "hoy", así servidor y navegador dicen lo mismo.
const ivaNineActive = computed(() => {
  const at = hub.value.generatedAt
  return !at || at.slice(0, 10) <= IVA_NINE_POINTS_LAST_DAY
})
/** Las tarjetas de emisor que tienen ancla en la grilla: la tabla sólo enlaza a ésas. */
const cardBankIds = new Set(banks.map(b => b.id))

// La guía de tres pasos (StepList). Abierta sin tarjetas; con tarjetas, a pedido.
const GUIDE_STEPS = [
  {
    title: 'Marcá tus tarjetas',
    text: 'Tocá Débito o Crédito en cada banco que tengas. Quedan guardadas para la próxima vez.',
  },
  {
    title: 'Mirá dónde tenés descuento',
    text: 'El mapa y la lista muestran los comercios. «Hoy» deja sólo los descuentos que aplican hoy y «Cerca mío» los ordena por distancia.',
  },
  {
    title: 'Enterate de los nuevos',
    text: 'Con «Avisos de descuentos nuevos» te escribimos o te mandamos una notificación cuando aparece uno para tus tarjetas.',
  },
] as const

/** Phone layout: the map or the list (from md up both show side by side). */
const mobileView = ref<'map' | 'list'>('map')
const display = useDisplay()
const mapHeight = computed(() => (display.mdAndUp.value ? '70vh' : '62svh'))
/** Locales del mapa más las marcas sin local: el mismo total en el botón, el estado y la lista. */
const resultsTotal = computed(() => items.value.length + brandOnlyRows.value.length)
const resultsAnnouncement = computed(() =>
  pending.value ? '' : `${fmt(resultsTotal.value)} comercios con descuento con tus tarjetas`
)

const { startTour: runTour } = useGuidedTour()
/**
 * The guided tour (driver.js, loaded on the first tap, like the home's SiteTour). It points only at
 * the controls on screen, so a visitor with no cards gets the short version.
 */
async function startTour() {
  // El recorrido señala las tarjetas y el botón de resultados: tienen que estar a la vista.
  pickerOpen.value = true
  await nextTick()
  runTour('descuentos', [
    {
      element: '[data-tour="cards"]',
      title: 'Marcá tus tarjetas',
      description:
        'Tocá Débito o Crédito en cada banco que tengas. Quedan guardadas para la próxima vez.',
    },
    {
      element: '[data-tour="results"]',
      title: 'Tus comercios',
      description: 'Cuántos comercios te hacen descuento con esas tarjetas. Tocá para ir a verlos.',
    },
    {
      element: '[data-tour="near"]',
      title: '¿Estás en la caja?',
      description:
        'Usa tu ubicación y te muestra sólo los comercios de esa cuadra con descuento para vos.',
    },
    {
      element: '[data-tour="alerts"]',
      title: 'Descuentos nuevos',
      description:
        'Te avisamos por correo o con una notificación cuando aparece un descuento para tus tarjetas.',
    },
    {
      element: '[data-tour="filters"]',
      title: 'Filtros rápidos',
      description:
        '«Hoy» deja sólo lo que aplica hoy, y la estrella de cada comercio lo guarda en tus favoritos.',
    },
    {
      element: '[data-tour="view"]',
      title: 'Mapa o lista',
      description:
        'Cambiá entre el mapa y la lista. En el mapa, dos dedos lo mueven y el botón de la esquina lo abre en pantalla completa.',
    },
    {
      element: '[data-tour="map"]',
      title: 'El mapa',
      description:
        'Cada punto es un local con descuento. Ctrl + rueda acerca, y el botón de la esquina lo abre en pantalla completa.',
    },
  ])
}

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
}
function scrollToResults() {
  const el = document.getElementById('resultados-descuentos')
  if (!el) return
  el.scrollIntoView({ behavior: scrollBehavior(), block: 'start' })
  el.focus({ preventScroll: true })
}
/**
 * Entrar con `#tus-tarjetas` (BANKOS_CARDS_ANCHOR) es venir a cambiar las tarjetas: el panel se
 * abre aunque haya tarjetas guardadas, se pone a la vista y el foco queda en su título.
 */
async function openPickerFromAnchor() {
  pickerOpen.value = true
  await nextTick()
  const panel = document.getElementById(BANKOS_CARDS_ANCHOR)
  if (!panel) return
  panel.scrollIntoView({ block: 'start' })
  panel.querySelector<HTMLElement>('.v-expansion-panel-title')?.focus({ preventScroll: true })
  keepInPlace(panel, ANCHOR_SETTLE_MS)
}
/**
 * Lo de arriba del panel sigue moviéndose después de llevarlo a la vista: la guía se pliega con
 * transición y un anuncio puede cargar o encogerse. Medido en producción el 21/12/2026 a 320 px:
 * el panel terminaba 574 px por encima de la pantalla, 300 ms después de llegar. Se lo vuelve a poner donde
 * quedó en cada cuadro hasta `ms`, y nunca después de que la persona toque, scrollee o teclee.
 */
const ANCHOR_SETTLE_MS = 2000
function keepInPlace(el: HTMLElement, ms: number) {
  const target = el.getBoundingClientRect().top
  const until = performance.now() + ms
  const inputs = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
  let done = false
  const stop = () => {
    done = true
    for (const name of inputs) window.removeEventListener(name, stop)
  }
  for (const name of inputs) window.addEventListener(name, stop, { passive: true })
  const frame = () => {
    if (done) return
    const drift = el.getBoundingClientRect().top - target
    if (Math.abs(drift) > 1) window.scrollBy({ top: drift, behavior: 'instant' })
    if (performance.now() < until) requestAnimationFrame(frame)
    else stop()
  }
  requestAnimationFrame(frame)
}
/** «Ver N comercios»: quien lo toca terminó de elegir. */
async function closePickerAndShowResults() {
  guideShown.value = false
  foldPicker()
  await nextTick()
  scrollToResults()
}

onMounted(() => {
  cardsStore.loadLocal()
  favoritesStore.loadLocal()
  // Shareable deep link: /descuentos-con-tarjeta-uruguay?banco=itau pre-selects a bank, y
  // `&tipo=credito|debito` lo acota a un tipo de tarjeta (así entran las fichas de
  // /tarjetas-de-credito-uruguay y /tarjetas-de-debito-uruguay).
  // Un enlace compartido trae las tarjetas de quien lo mandó. Sin tarjetas propias, se adoptan;
  // con otras, se miran sin guardar (ver `sharedCards`).
  const extras = bankosExtrasFromQuery(initialQuery)
  if (extras.cards) {
    const mine = cardsStore.cards
    const same = mine.length === extras.cards.length && extras.cards.every(id => mine.includes(id))
    if (!mine.length) cardsStore.setCards(extras.cards)
    else if (!same) {
      sharedOrigin.value = 'link'
      sharedCards.value = extras.cards
    }
  }
  sharedZone.value = extras.zone
  const entryBanks = bankosBankIdsFromParam(initialQuery.banco)
  if (entryBanks.length) selectBank(entryBanks, bankosTypeFromQuery(initialQuery.tipo))
  // Un tramo sin `banco` (recargar, un enlace compartido): sin las tarjetas de ese emisor la
  // lista mostraría sus marcas como «no son de tus tarjetas».
  else if (tierFilter.value) {
    const tier = tierFilter.value
    if (!bankosTierCovered(tier, selectedCards.value)) selectBank(tier.bankId, tier.kind)
  }
  // Quien vuelve con tarjetas guardadas (o entra por un enlace con banco) viene a ver comercios.
  if (selectedCards.value.length) {
    guideShown.value = false
    foldPicker()
  }
  if (route.hash === `#${BANKOS_CARDS_ANCHOR}`) openPickerFromAnchor()
  // Las tarjetas y la zona ya se leyeron: fuera de la barra, que la ven GA4 y los anuncios.
  const kept = Object.fromEntries(
    Object.entries(initialQuery)
      .filter(([key]) => !['tarjetas', 'zona', 'banco', 'tipo'].includes(key))
      .map(([key, value]) => [
        key,
        Array.isArray(value) ? String(value[0] ?? '') : String(value ?? ''),
      ])
  )
  if (Object.keys(kept).length !== Object.keys(initialQuery).length) replaceQueryInPlace(kept)
})

// FAQ — accurate answers, keyword-rich for long-tail queries. FaqBlock emits FAQPage JSON-LD.
const BANKOS_FAQ: FaqItem[] = [
  {
    id: 'que-bancos',
    question: '¿Qué bancos y tarjetas tienen descuentos en Uruguay?',
    answer:
      'El mapa reúne descuentos de Itaú, BROU, Santander, BBVA, Scotiabank, OCA, Prex, Mercado Pago, ANDA y Club El País, con tarjeta de crédito o de débito según el banco. Elegí las tuyas y verás solo los comercios con beneficio.',
  },
  {
    id: 'como-ver',
    question: '¿Cómo veo qué descuentos tengo con mi tarjeta?',
    answer:
      'Seleccioná arriba las tarjetas que tenés. El mapa filtra los comercios adheridos y, al tocar cada uno, muestra el detalle del descuento con crédito y con débito.',
  },
  {
    id: 'credito-debito',
    question: '¿Los descuentos aplican con crédito y con débito?',
    answer:
      'Depende del banco y del comercio. Cada local muestra por separado el beneficio con tarjeta de crédito y con débito, así sabés con cuál conviene pagar.',
  },
  {
    id: 'combinar',
    question: '¿Puedo combinar tarjetas de varios bancos?',
    answer:
      'Sí. Agregá todas las tarjetas que quieras y el mapa combina los beneficios: ves la unión de los descuentos de todos tus bancos en un solo lugar.',
  },
  {
    id: 'mercadopago',
    question: '¿Mercado Pago tiene descuentos con QR?',
    answer:
      'Sí. Seleccioná Mercado Pago para ver los comercios que ofrecen descuento pagando con el QR de Mercado Pago.',
  },
  {
    id: 'cerca',
    question: '¿Cómo encuentro descuentos cerca mío?',
    answer:
      'Tocá "Cerca mío" para usar tu ubicación y ordenar los comercios por distancia. Ajustá el radio en kilómetros para ver solo los beneficios de tu zona.',
  },
  {
    id: 'gratis',
    question: '¿Es gratis? ¿Necesito registrarme?',
    answer:
      'Es gratis y no necesitás registrarte. Si iniciás sesión, tus tarjetas quedan guardadas en tu cuenta y sincronizadas en todos tus dispositivos.',
  },
  {
    id: 'actualizacion',
    question: '¿Cada cuánto se actualizan los descuentos?',
    answer:
      'Los descuentos se leen en vivo y, si la fuente no está disponible, se muestra un respaldo que se actualiza a diario. La fecha de la última actualización aparece junto al mapa.',
  },
  {
    id: 'tope',
    question: '¿El descuento tiene tope o fecha de fin?',
    answer:
      'Cuando el banco publica el tope y la fecha de fin en su página de beneficios, aparecen debajo del comercio y en su globo del mapa, con la frase del banco y el enlace a esa página. Hoy se leen los de Scotiabank; de los demás emisores el dato no se muestra, y eso no quiere decir que no tengan tope.',
  },
  {
    id: 'fuente',
    question: '¿De dónde salen los datos?',
    answer:
      'De dos apps que relevan los beneficios que publican los emisores: Bankos (bankos.uy) y Tengui (tengui.app). Cuando las dos traen el mismo comercio se muestra una sola vez; lo que trae una sola se suma. Este sitio no está afiliado a ninguna de las dos ni a los bancos; confirmá siempre las condiciones vigentes antes de pagar.',
  },
]

// --- Data ---
/**
 * La consulta viaja con las TARJETAS, no con los emisores.
 *
 * Con `banks=brou` el servidor devolvía los 1.224 locales de BROU aunque el visitante sólo tuviera
 * la de débito, y sólo 193 dan beneficio con débito (medido contra la API viva el 2026-09-02): el
 * 84 % de lo que veía no le servía, en la única pantalla del sitio cuya pregunta es "¿me sirve mi
 * tarjeta acá?". `selectedBankIds` sigue existiendo para pintar los chips y la leyenda.
 */
/**
 * Cómo se llama el medio de pago de esa tarjeta.
 *
 * No siempre es "Crédito" o "Débito": Mercado Pago se paga con QR y Club El País y Prex son una
 * tarjeta a secas. El catálogo lo dice en `bank.unique`, y el chip venía anunciando "Débito" para
 * los tres — mal para quien lo lee y peor para quien lo escucha.
 */
function cardKindLabel(bank: { unique?: string }, card: { type: string }): string {
  if (bank.unique) return bank.unique
  return card.type === 'credit' ? 'Crédito' : 'Débito'
}

/**
 * El catálogo por marca, leído EN EL SERVIDOR y reducido al resumen que la página imprime.
 *
 * Por qué existe: el mapa se arma con la selección de tarjetas, que vive en localStorage y en el
 * servidor está vacía, así que su fetch es `server: false` y el HTML servido de esta página no
 * contenía el nombre de una sola marca — medido: Farmashop, TaTa, Ancap, Tienda Inglesa y Las
 * Delicias aparecían cero veces en 287 KB. La página que ES el producto hacía 35 impresiones y 0
 * clics. De la misma lectura salen ahora las marcas, la tabla por emisor, la de rubros y las
 * preguntas con cifras (utils/bankosHub.ts): la página es la que el buscador trae para las
 * preguntas entre emisores ("¿qué tarjeta tiene descuento en más comercios?") y hasta el
 * 2026-11-20 su HTML no traía ni una cifra.
 */
const { data: hub } = await useFetch('/api/bankos/brands', {
  key: 'bankos-brands-hub',
  // `transform` y no un computed sobre la respuesta: lo que devuelve esta ruta son 2.530 marcas y
  // ~500 KB, y sin recortar ACÁ Nuxt serializa el payload entero en el HTML — medido, la página
  // pasó de 287 KB a 760 KB la primera vez que se agregó. `transform` corre antes de serializar,
  // así que sólo viaja el resumen (~11 KB).
  transform: (res: HubInput) => buildHubSummary(res),
  default: () => EMPTY_HUB_SUMMARY,
})

/** La fecha de la lectura del catálogo, nunca "hoy": el HTML se cachea en el borde. */
const readLabel = computed(() => hubReadLabel(hub.value.generatedAt))
const headline = computed(() => hubHeadline(hub.value, readLabel.value))
const issuerById = computed<Record<string, HubIssuer>>(() =>
  Object.fromEntries(hub.value.issuers.map(i => [i.bankId, i]))
)
const joinedSingleMedium = computed(() => joinNames(hub.value.singleMedium))
const joinedWithoutDiscounts = computed(() => joinNames(hub.value.withoutDiscounts))

/**
 * Primero las preguntas con cifras de la lectura; después las fijas sobre cómo usar el mapa. La
 * fija de crédito y débito sale cuando hay datos: la de débito por emisor la contesta con números.
 */
const faqItems = computed<FaqItem[]>(() => {
  const live = buildHubFaq(hub.value, readLabel.value)
  return live.length ? [...live, ...BANKOS_FAQ.filter(f => f.id !== 'credito-debito')] : BANKOS_FAQ
})

const cardsParam = computed(() => [...selectedCards.value].sort().join(','))
/**
 * Al cargar, el `refresh()` de `onMounted` y el `watch` de `cardsParam` (las tarjetas guardadas
 * llegan en el mismo montaje) pedían lo mismo dos veces: dos respuestas de ~3 MB a 60 ms una de
 * otra en cada visita con tarjetas. Con las mismas tarjetas se comparte el pedido en curso.
 */
const fetchDiscounts = sameRequest(cards =>
  $fetch<BankosDiscountsResponse>('/api/bankos/discounts', { query: { cards } })
)
const { data, pending, refresh } = await useLazyAsyncData<BankosDiscountsResponse>(
  'bankos-discounts',
  () =>
    cardsParam.value
      ? fetchDiscounts(cardsParam.value)
      : Promise.resolve({
          source: 'cache',
          generatedAt: null,
          banks: [],
          brandsCount: 0,
          locationsCount: 0,
          items: [],
        }),
  { watch: [cardsParam], server: false }
)

const items = computed(() => data.value?.items ?? [])
const generatedAt = computed(() => data.value?.generatedAt ?? null)
const source = computed(() => data.value?.source ?? 'cache')

const sourceLabel = computed(() =>
  source.value === 'snapshot' ? 'Datos de respaldo' : 'Datos en vivo'
)
const sourceColor = computed(() => (source.value === 'snapshot' ? 'warning' : 'success'))

// --- Filters ---
const favoritesStore = useBankosFavoritesStore()

// Day-aware filtering: ~200 discounts only run on certain weekdays (verified mapping,
// utils/bankos + tests/unit/bankosDays.test.ts). "Hoy" is the question people actually ask.
const today = ref(isoWeekdayToday())
/**
 * Fecha de referencia para el vencimiento de las campañas de Mercado Pago.
 *
 * Se fija una sola vez en el setup, igual que `today`: si cada llamada creara su propio `new Date()`
 * el texto podría cambiar entre el render del servidor y el del cliente.
 */
const nowDate = ref(new Date())
// «Hoy (domingo)», no «Hoy (domingos)»: la tabla es la de «los domingos».
const todayLabel = computed(() =>
  (BANKOS_DAY_LABELS[today.value] ?? '').replace(/(sábado|domingo)s$/, '$1')
)
/**
 * Con la página abierta de un día para el otro (se mira el domingo a la noche y se paga el lunes
 * pasada la medianoche), «Hoy» seguía diciendo domingo y filtraba por los beneficios del domingo.
 * Al volver a la pestaña, y cada minuto con ella a la vista, se relee el día de Montevideo.
 */
function refreshToday() {
  const now = isoWeekdayToday()
  if (now === today.value) return
  today.value = now
  nowDate.value = new Date()
}
let todayTimer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  refreshToday()
  document.addEventListener('visibilitychange', refreshToday)
  todayTimer = setInterval(refreshToday, 60_000)
})
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', refreshToday)
  clearInterval(todayTimer)
})

// --- Lo que suma la segunda fuente (Tengui): ofertas por producto, opiniones, marcas sin local ---
/** Marcas con beneficio y sin ningún local ubicable: van en la lista, nunca en el mapa. */
const brandOnlyRows = computed(() => data.value?.brandOnly ?? [])
const brandFacts = computed<Record<string, BrandFacts>>(() => data.value?.brandFacts ?? {})
const sourceProductList = computed(() => data.value?.products ?? [])
/** El día de hoy en Uruguay: el mismo con que el servidor decidió qué ofertas siguen vigentes. */
// El día de Montevideo, como el que manda el servidor: el de UTC ya es mañana desde las 21:00.
const offersDay = computed(
  () =>
    data.value?.today ??
    new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format(nowDate.value)
)
/** Qué decir cuando la segunda fuente no está al día. '' = todo normal. */
const secondSourceNote = computed(() => {
  const state = data.value?.sources?.kingui.state
  if (!state || state === 'ok') return ''
  if (state === 'stale')
    return 'Las ofertas por producto de Tengui llevan unos días sin actualizarse.'
  return 'Hoy sólo se muestran los beneficios de Bankos: las ofertas por producto de Tengui no están disponibles.'
})
const onlyToday = ref(false)
const onlyFavorites = ref(false)
const onlyTopRated = ref(false)
/**
 * `?tramo=`: sólo las marcas en que un emisor publica ese texto. Lo traen los enlaces «Ver los
 * locales en el mapa» de la página de cada banco y de cada rubro, que hasta el 20/12/2026 abrían
 * todos los locales del banco debajo de «25 % con Black».
 */
const tierFilter = ref<BankosTierRef | null>(null)
const tierParam = computed(() => {
  const t = tierFilter.value
  return t ? `${t.bankId}.${t.kind === 'credit' ? 'credito' : 'debito'}.${t.key}` : ''
})
/** El texto de ese tramo en esta fila, o null si la fila no lo tiene. */
function tierTextOf(item: BankosItem, tier: BankosTierRef): string | null {
  const bank = item.banks.find(b => b.bankId === tier.bankId)
  const text = bank && (tier.kind === 'credit' ? bank.creditDescription : bank.debitDescription)
  return text && bankosTierKey(text) === tier.key ? text : null
}
/** El texto del tramo leído de los datos; '' = los datos llegaron y ninguna fila lo tiene. */
const tierText = computed<string | null>(() => {
  const tier = tierFilter.value
  if (!tier || !items.value.length || !bankosTierCovered(tier, selectedCards.value)) return null
  for (const it of items.value) {
    const text = tierTextOf(it, tier)
    if (text) return text
  }
  for (const it of brandOnlyRows.value) {
    const text = tierTextOf(it, tier)
    if (text) return text
  }
  return ''
})
const tierActive = computed(() => !!tierText.value)
// Sin tarjetas de ese emisor y ese tipo (volvió a las suyas, quitó la tarjeta) el tramo no se puede
// mirar: se va, también de la barra, en vez de quedar como «ya no figura».
watch(selectedCards, cards => {
  if (tierFilter.value && !bankosTierCovered(tierFilter.value, cards)) tierFilter.value = null
})
/** Un enlace viejo: el emisor cambió el texto. Se avisa y no se filtra (la lista no queda vacía). */
const tierMissing = computed(() => tierText.value === '')
const tierChipLabel = computed(() => {
  const tier = tierFilter.value
  const text = tierText.value ?? ''
  if (!tier || !text) return ''
  const short = text.length > 60 ? `${text.slice(0, 60)}…` : text
  return `${bankosBankName(tier.bankId)}, ${tier.kind === 'credit' ? 'crédito' : 'débito'}: «${short}»`
})
/** Los filtros puestos, como botones de «Sacar» cuando la lista queda vacía. */
const emptySuggestions = computed<EmptyResultsSuggestion[]>(() => {
  const out: Array<EmptyResultsSuggestion & { key: HubFilterKey }> = []
  const q = (search.value ?? '').trim()
  if (q) out.push({ key: 'search', label: q.length > 30 ? `${q.slice(0, 30)}…` : q })
  if (category.value !== '__all__') out.push({ key: 'category', label: category.value })
  if (onlyToday.value) out.push({ key: 'today', label: `Hoy (${todayLabel.value})` })
  if (onlyFavorites.value) out.push({ key: 'favorites', label: 'Mis favoritos' })
  if (onlyTopRated.value) out.push({ key: 'top', label: 'Nota 4,5 o más' })
  if (tierActive.value) out.push({ key: 'tier', label: tierChipLabel.value })
  if (userLocation.value) out.push({ key: 'near', label: `A ${radiusKm.value} km` })
  // Cuántos quedarían sin cada filtro (como cuenta la lista: sin lo de otros productos, salvo que
  // se pidan). Sólo con la lista vacía: es lo único que lo muestra, y es un recorrido por filtro.
  if (noMatches.value)
    for (const item of out)
      item.count = applyHubFilters(enriched.value, new Set([item.key])).filter(
        it => showNotMine.value || !it.notMine
      ).length
  return out
})
function removeFilter(key: string) {
  if (key === 'search') search.value = ''
  else if (key === 'category') category.value = '__all__'
  else if (key === 'today') onlyToday.value = false
  else if (key === 'favorites') onlyFavorites.value = false
  else if (key === 'top') onlyTopRated.value = false
  else if (key === 'tier') tierFilter.value = null
  else if (key === 'near') dropLocation()
}
/** Sin ubicación, «Cercanía» no ordena nada: vuelve a la nota. */
function dropLocation() {
  userLocation.value = null
  if (sortBy.value === 'distance') sortBy.value = 'rating'
}
function clearFilters() {
  search.value = ''
  category.value = '__all__'
  onlyToday.value = false
  onlyFavorites.value = false
  onlyTopRated.value = false
  tierFilter.value = null
  dropLocation()
}

/** Does any of the item's banks apply today? */
function appliesToday(item: BankosItem): boolean {
  return item.banks.some(b => appliesOnDay(b, today.value))
}
/**
 * El tope de Mercado Pago, que es el dato que el mapa no trae.
 *
 * Bankos publica el porcentaje ("20% de descuento con dinero disponible en Mercado Pago") y en tres
 * marcas los días, pero ninguna de sus filas dice que el beneficio topea. Y topea siempre: $ 300 o
 * $ 500 por mes según la campaña. Con ese techo, un 20 % y un 10 % devuelven exactamente lo mismo a
 * fin de mes en cuanto el consumo pasa la saturación, así que el porcentaje solo ordena mal.
 *
 * Sale de los términos oficiales de cada campaña, leídos a mano y fechados en
 * `utils/mercadoPagoPromos.ts` — ver ahí por qué no puede ser un job.
 */
function mpCapNote(item: BankosItem): string {
  if (!item.banks.some(b => b.bankId === 'mercadopago')) return ''
  const promo = mercadoPagoPromoFor(item.brandId)
  if (!promo || promo.capUyu === null) return ''
  const periodo = promo.capPeriod === 'mes' ? 'por mes' : 'en toda la campaña'
  const saturacion = mercadoPagoSaturation(promo)
  const agota = saturacion
    ? ` — se agota a los ${formatUYU(saturacion, 0)} de consumo${promo.capPeriod === 'mes' ? ' mensual' : ''}`
    : ''
  return `Mercado Pago topea en ${formatUYU(promo.capUyu, 0)} ${periodo}${agota}`
}

/** Lo que hay que decir aunque no se pueda resolver: vencimiento cercano y fuentes que se contradicen. */
function mpWarnNote(item: BankosItem): string {
  if (!item.banks.some(b => b.bankId === 'mercadopago')) return ''
  const promo = mercadoPagoPromoFor(item.brandId)
  if (!promo) return ''
  const partes: string[] = []
  const estado = mercadoPagoStatus(promo, nowDate.value)
  if (estado === 'vencida') partes.push('La campaña figura vencida en los términos de Mercado Pago')
  else if (estado === 'indeterminado' && promo.datesInconsistent)
    partes.push('Los términos de Mercado Pago se contradicen en las fechas de vigencia')
  else {
    const dias = mercadoPagoDaysLeft(promo, nowDate.value)
    if (dias !== null && dias <= 45) partes.push(`Vence en ${dias} día${dias === 1 ? '' : 's'}`)
  }
  if (promo.disagreement) partes.push(promo.disagreement)
  return partes.join(' · ')
}

/** "solo miércoles, sábados y domingos" for the banks that restrict days; '' when all are daily. */
function dayNote(item: BankosItem): string {
  const notes = new Set<string>()
  for (const b of item.banks) {
    const label = dayRestrictionLabel(b.availableDays)
    if (label) notes.add(item.banks.length > 1 ? `${b.bankName}: ${label}` : label)
  }
  return [...notes].join(' · ')
}

const search = ref('')
const category = ref('__all__')
/** A `?categoria=` value waiting for the catalog to load (categories come from the data). */
const pendingCategory = ref('')
const sortBy = ref<'distance' | 'rating' | 'name' | 'discount' | 'bayes' | 'reviews' | 'new'>(
  'rating'
)
const sortItems = [
  { title: 'Mejor puntuados', short: 'Nota', value: 'rating' },
  { title: 'Mayor descuento', short: 'Descuento', value: 'discount' },
  { title: 'Mejor valorados (con opiniones)', short: 'Valorados', value: 'bayes' },
  { title: 'Más opiniones', short: 'Opiniones', value: 'reviews' },
  { title: 'Nuevos', short: 'Nuevos', value: 'new' },
  { title: 'Cercanía', short: 'Cercanía', value: 'distance' },
  { title: 'Nombre', short: 'Nombre', value: 'name' },
]
/** Rubro chips with their count in the current card selection, biggest first. */
const CATEGORY_CHIPS_FIRST = 7
const showAllCategories = ref(false)
/** «Mejor puntuados»: la nota desde la que un local lleva la estrella y pasa el filtro. */
const TOP_RATED_MIN = 4.5
/**
 * El orden de las fichas sale del catálogo de tus tarjetas y no se mueve mientras escribís; el
 * número sí sigue a la búsqueda y a los otros filtros. Antes contaba el catálogo entero: con
 * «grido» escrito, «Farmacias 541» llevaba a «Ningún comercio coincide» (20/12/2026).
 */
const categoryChips = computed(() => {
  const base = new Map<string, number>()
  for (const it of items.value) for (const c of it.categories) base.set(c, (base.get(c) ?? 0) + 1)
  const live = new Map<string, number>()
  for (const it of beforeCategory.value) {
    if (it.notMine && !showNotMine.value) continue
    for (const c of it.categories) live.set(c, (live.get(c) ?? 0) + 1)
  }
  return [...base]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([title]) => ({
      title,
      value: title,
      count: live.get(title) ?? 0,
      icon: bankosCategoryIcon(title),
    }))
})
/** Un rubro sin nada con los filtros de ahora no se ofrece, salvo el elegido. */
const offeredCategoryChips = computed(() =>
  categoryChips.value.filter(c => c.count > 0 || c.value === category.value)
)
const visibleCategoryChips = computed(() => {
  const all = offeredCategoryChips.value
  if (showAllCategories.value || all.length <= CATEGORY_CHIPS_FIRST + 1) return all
  const first = all.slice(0, CATEGORY_CHIPS_FIRST)
  // A chosen rubro further down the list stays visible even with the list collapsed.
  const chosen = all.find(c => c.value === category.value)
  return chosen && !first.includes(chosen) ? [...first, chosen] : first
})
const categoryItems = computed(() => {
  const set = new Set<string>()
  for (const it of items.value) for (const c of it.categories) set.add(c)
  return [
    { title: 'Todas las categorías', value: '__all__' },
    ...[...set].sort().map(c => ({ title: c, value: c })),
  ]
})

// Geolocation
const userLocation = ref<{ lat: number; lng: number } | null>(null)
const radiusKm = ref(5)
const locating = ref(false)
const geoError = ref('')
function locate() {
  if (!import.meta.client || !navigator.geolocation) {
    geoError.value = 'Tu navegador no permite geolocalización.'
    return
  }
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    pos => {
      userLocation.value = { lat: pos.coords.latitude, lng: pos.coords.longitude }
      if (sortBy.value === 'rating') sortBy.value = 'distance'
      locating.value = false
    },
    // Sin ubicación no se inventa una: el centro de Montevideo dejaba a quien está en Salto con
    // la lista recortada a 5 km de la Plaza Independencia y el título «Más cercanos» (20/12/2026).
    err => {
      geoError.value =
        err?.code === 1
          ? 'El navegador no nos dejó usar tu ubicación. Podés habilitarla en el candado junto a la dirección, o mover el mapa hasta tu zona: la lista sigue al mapa.'
          : 'No pudimos ubicarte a tiempo. Probá de nuevo, o mové el mapa hasta tu zona: la lista sigue al mapa.'
      if (sortBy.value === 'distance' && !userLocation.value) sortBy.value = 'rating'
      locating.value = false
    },
    { enableHighAccuracy: true, timeout: 8000 }
  )
}

// «Ordenar: Cercanía» sin ubicación no ordenaba nada (caía a la nota sin avisar): pide la ubicación.
watch(sortBy, value => {
  if (value === 'distance' && !userLocation.value && !locating.value) locate()
})

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s))
}

/** Un beneficio ya resuelto; si salió de una oferta por producto, cuál. */
type HubBenefit = BestBenefit & { offer?: CompactOffer | null; kindUnconfirmed?: boolean }
type EnrichedItem = BankosItem & {
  distanceKm: number | null
  /** Lo mejor que le toca acá con las tarjetas (y productos) que eligió. */
  best: HubBenefit | null
  /** El comercio tiene beneficio de su banco, pero no con el producto que eligió. */
  notMine: boolean
  /** Opiniones, precio y ofertas por producto de la marca, si la segunda fuente los trae. */
  facts: BrandFacts | null
  /** Puntaje con las opiniones pesadas; null cuando no se sabe cuántas opiniones hay. */
  bayes: number | null
  isNew: boolean
  /** Lo que Bankos y Tengui no dicen igual para tus tarjetas, en una línea por emisor. */
  conflicts: string[]
}

// --- El número de SU tarjeta (utils/bankosBenefit.ts) ---
/** Tarjetas elegidas de un emisor cuyo beneficio cambia con el producto. */
function productCardsOf(bankId: string) {
  return (cardsByBank.value[bankId] ?? []).filter(
    card => selected.value.has(card.id) && BANKOS_CARD_PRODUCTS[card.id]
  )
}
/** «No sé» primero: no elegir es una respuesta válida y es la que viene puesta. */
function productOptions(cardId: string): Array<{ id: string; label: string }> {
  return [{ id: '', label: 'No sé' }, ...(BANKOS_CARD_PRODUCTS[cardId] ?? [])]
}
function chosenProductId(cardId: string): string {
  return cardsStore.products[cardId] ?? ''
}
/** Alguna tarjeta elegida distingue productos y todavía no dijo cuál tiene. */
const productHint = computed(() =>
  selectedCards.value.some(id => BANKOS_CARD_PRODUCTS[id] && !cardsStore.products[id])
)
/** Ya eligió algún producto: sus filas quedan a la vista, con lo que eligió marcado. */
const hasChosenProduct = computed(() =>
  selectedCards.value.some(id => BANKOS_CARD_PRODUCTS[id] && cardsStore.products[id])
)
const productsShown = computed(() => productsOpen.value || hasChosenProduct.value)
/** El botón que abre las opciones: sólo si hay algo que elegir y todavía no eligió nada. */
const productToggleShown = computed(
  () => !hasChosenProduct.value && selectedCards.value.some(id => BANKOS_CARD_PRODUCTS[id])
)
async function scrollToPicker() {
  productsOpen.value = true
  if (fsActive.value) fsSheet.value = 'cards'
  else pickerOpen.value = true
  await nextTick()
  // La hoja de pantalla completa se abre con transición: el grupo aparece un cuadro después.
  await new Promise(resolve => requestAnimationFrame(resolve))
  focusPendingProduct()
}
/**
 * Lleva la vista Y EL FOCO a la primera tarjeta a la que le falta el producto. Sólo desplazar
 * dejaba el foco en el botón «Elegir», que desaparece: con teclado o lector de pantalla el
 * foco caía al principio de la página y había que recorrerla entera para llegar a las opciones.
 */
function focusPendingProduct() {
  const missing = selectedCards.value.find(
    id => BANKOS_CARD_PRODUCTS[id] && !cardsStore.products[id]
  )
  const group =
    (missing && document.querySelector<HTMLElement>(`[data-product-card="${missing}"]`)) ||
    document.querySelector<HTMLElement>('.bank-row__product')
  if (!group) return
  if (!fsActive.value) group.scrollIntoView({ block: 'center', behavior: scrollBehavior() })
  group.querySelector<HTMLElement>('.v-chip')?.focus({ preventScroll: true })
}
function bankNameOf(bankId: string): string {
  return banks.find(b => b.id === bankId)?.name ?? bankId
}

// Hay ~280 textos distintos para ~5.000 locales: se resuelve una vez por texto y producto.
const benefitMemo = new Map<string, ResolvedBenefit>()
function benefitOf(text: string, kind: BenefitKind, cardId: string): ResolvedBenefit {
  const product = productFor(cardId, cardsStore.products)
  const memoId = `${cardId}|${product?.id ?? ''}|${text}`
  let hit = benefitMemo.get(memoId)
  if (!hit) {
    hit = resolveBenefit(text, kind, product)
    benefitMemo.set(memoId, hit)
  }
  return hit
}
/** Cada beneficio del comercio que corresponde a una tarjeta elegida, ya resuelto. */
function benefitsOf(item: BankosItem): HubBenefit[] {
  const out: HubBenefit[] = []
  const offers = brandFacts.value[item.brandId]?.offers
  for (const bank of item.banks) {
    for (const kind of ['credit', 'debit'] as const) {
      const cardId = `${bank.bankId}_${kind}`
      const text = kind === 'credit' ? bank.creditDescription : bank.debitDescription
      const mine = bank.matchedKinds ? bank.matchedKinds.includes(kind) : selected.value.has(cardId)
      if (!mine) continue
      // Las ofertas por producto de la segunda fuente: se comparan productos, no se lee una frase.
      const structured = resolveOffers(offers, {
        bankId: bank.bankId,
        kind,
        cardId,
        product: productFor(cardId, cardsStore.products),
        locationId: item.brandOnly ? undefined : item.locationId,
        today: offersDay.value,
        products: sourceProductList.value,
      })
      if (structured) out.push({ ...structured, bankId: bank.bankId, kind })
      // La frase de Bankos va aparte, como otro candidato: si las dos fuentes dicen números
      // distintos gana el mayor y las dos se leen en «Condiciones y bases». Un par que sólo
      // publica la segunda fuente trae una frase armada con sus mismos datos: no suma nada, salvo
      // que no haya llegado ninguna oferta estructurada.
      if (text && (bank.source !== 'kingui' || !structured)) {
        out.push({ ...benefitOf(text, kind, cardId), bankId: bank.bankId, kind })
      }
    }
  }
  return out
}
/** Los que quedan fuera porque piden otro producto del mismo banco: se pueden volver a mostrar. */
const showNotMine = ref(false)

/**
 * Dónde las dos fuentes no dicen lo mismo, sólo para las tarjetas que eligió: la fila muestra el
 * mayor y esto avisa que hay otro número (o días distintos) para que lo confirme en la caja.
 */
function conflictsOf(item: BankosItem, facts: BrandFacts | null, day: string): string[] {
  const offers = facts?.offers
  if (!offers?.length || item.brandOnly) return []
  const out: string[] = []
  for (const bank of item.banks) {
    if (bank.source === 'kingui') continue
    const mine = (kind: 'credit' | 'debit') =>
      bank.matchedKinds
        ? bank.matchedKinds.includes(kind)
        : selected.value.has(`${bank.bankId}_${kind}`)
    const issuer = {
      bankos: {
        credit: mine('credit') ? bank.creditDescription : null,
        debit: mine('debit') ? bank.debitDescription : null,
        days: bank.availableDays,
      },
      offers: offers.filter(
        o =>
          o.bankId === bank.bankId &&
          (!o.locationIds?.length || o.locationIds.includes(item.locationId))
      ),
    }
    for (const conflict of sourceConflicts(issuer, day)) {
      const label = sourceConflictLabel(conflict)
      out.push(item.banks.length > 1 ? `${bank.bankName}: ${label}` : label)
    }
  }
  return out
}

// What each business IS, researched by currency-bankos-brands (one line per brand). Asked from the
// browser after the page renders: the map of every brand is too big for the server HTML, and the
// list works without it (rubro + keywords) until it arrives.
const { data: brandInfo } = useLazyFetch<
  Record<string, { summary: string | null; tags: string[] }>
>('/api/bankos/brand-info', { server: false, default: () => ({}) })
/** The researched summary, else the source's keywords next to the rubro. */
function brandSummary(item: BankosItem): string {
  const info = brandInfo.value?.[item.brandId]
  if (info?.summary) return info.summary
  const keywords = (item.keywords ?? []).filter(k => k.toLowerCase() !== 'bankos').slice(0, 4)
  return keywords.length
    ? `${item.categories[0] ?? ''} · ${keywords.join(', ')}`.replace(/^ · /, '')
    : ''
}

// Tope y fecha de fin, como los publica el BANCO en su página de beneficios (Bankos no los trae).
// Pedido desde el navegador después de dibujar: la lista funciona sin esto y, si la ruta falla o
// el banco no publica nada de una marca, la fila simplemente no lleva la línea.
const { data: bankTerms } = useLazyFetch<BankTermsResponse>('/api/bankos/terms', {
  server: false,
  default: () => ({ generatedAt: null, terms: {} }),
})
/** Una línea por banco: «Tope de compra $ 10.000 · hasta el 31 de enero». */
function termsNotes(item: BankosItem): string[] {
  const notes: string[] = []
  for (const bank of item.banks) {
    const terms = termsFor(bankTerms.value?.terms, bank.bankId, item.brandId)
    const line = terms ? termsLine(terms) : ''
    if (line) notes.push(item.banks.length > 1 ? `${bank.bankName}: ${line}` : line)
  }
  return notes
}

/** Opiniones de la marca: «4,6 (1.234)». '' si la fuente no dice cuántas opiniones son. */
const ratingLabel = (rating: number): string => rating.toFixed(1).replace('.', ',')
function reviewsLabel(item: EnrichedItem): string {
  const reviews = item.facts?.reviews
  if (!reviews) return ''
  return `${ratingLabel(reviews.rating)} (${fmt(reviews.count)})`
}
/** Hasta cuándo rige la oferta que da el número: «Termina en 3 días», «Hasta el 28 de febrero». */
function endsNote(item: EnrichedItem): string {
  return item.best?.offer ? endsLabel(item.best.offer, offersDay.value) : ''
}
function endsSoonNote(item: EnrichedItem): boolean {
  return !!item.best?.offer && endsSoon(item.best.offer, offersDay.value)
}
/**
 * Lo que la fuente NO confirma de la oferta que da el número. Se dice, no se rellena: sin el tipo
 * de tarjeta no se afirma crédito ni débito, y sin los días no se afirma «todos los días».
 */
function unconfirmedNote(item: EnrichedItem): string {
  const offer = item.best?.offer
  const bank = item.banks.find(b => b.bankId === item.best?.bankId)
  const parts: string[] = []
  if (offer ? offer.kind === 'unknown' : bank?.kindUnconfirmed)
    parts.push('la fuente no confirma si es con crédito o con débito')
  if (offer ? !offer.days?.length && !offer.daysConfirmed : bank?.daysUnconfirmed)
    parts.push('no confirma qué días rige')
  if (offer?.scopeUnresolved) parts.push('vale sólo en algunos locales')
  if (!parts.length) return ''
  const text = parts.join(' · ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// --- «Condiciones y bases»: el detalle de una marca, pedido al abrir ---
const conditionsOpen = ref(false)
const conditionsItem = ref<EnrichedItem | null>(null)
function openConditions(item: EnrichedItem) {
  conditionsItem.value = item
  conditionsOpen.value = true
}
/** Tocar una fila lleva al local en el mapa; una marca sin local no tiene adónde ir. */
function onRowClick(item: EnrichedItem) {
  if (item.brandOnly) openConditions(item)
  else void focus(item.locationId)
}

/**
 * El texto buscable de cada local, armado una vez por catálogo (y otra vez cuando llegan las
 * fichas): nombre, rubros, palabras de la fuente, resumen y etiquetas de la ficha, los emisores de
 * tus tarjetas y el departamento del punto. Así «brou», «salto» o «farmacia pocitos» encuentran.
 */
const searchIndex = computed(() => {
  const info = brandInfo.value
  const facts = brandFacts.value
  const offersOfMine = (it: BankosItem) =>
    (facts[it.brandId]?.offers ?? []).filter(o => it.banks.some(b => b.bankId === o.bankId))
  const index = new Map<string, SearchHaystack>()
  const rows = brandOnlyRows.value.length ? [...items.value, ...brandOnlyRows.value] : items.value
  for (const it of rows)
    index.set(
      it.locationId,
      searchHaystack([
        it.brandName,
        ...it.categories,
        ...(it.keywords ?? []),
        info?.[it.brandId]?.summary,
        ...(info?.[it.brandId]?.tags ?? []),
        ...it.banks.map(b => b.bankName),
        it.brandOnly ? null : departmentOfPoint(it.lng, it.lat),
        // «2x1», «20%»: lo que prometen los beneficios de TUS emisores en este local.
        ...offerSearchTerms(
          [
            ...it.banks.flatMap(b => [b.creditDescription, b.debitDescription]),
            ...offersOfMine(it).map(o => o.extra),
          ],
          offersOfMine(it).map(o => o.percentage)
        ),
      ])
    )
  return index
})

/** Cada local con lo que se calcula de él (distancia, mejor beneficio, ficha), sin filtrar. */
const enriched = computed<EnrichedItem[]>(() => {
  const here = userLocation.value
  const day = offersDay.value
  const rows = brandOnlyRows.value.length ? [...items.value, ...brandOnlyRows.value] : items.value
  return rows.map(it => {
    const benefits = benefitsOf(it)
    const best: HubBenefit | null = pickBest(benefits)
    const facts = brandFacts.value[it.brandId] ?? null
    return {
      ...it,
      distanceKm: here && !it.brandOnly ? haversineKm(here, { lat: it.lat, lng: it.lng }) : null,
      best,
      notMine: benefits.length > 0 && !best,
      facts,
      bayes: facts?.reviews ? bayesianRating(facts.reviews.rating, facts.reviews.count) : null,
      isNew: isNewBrand(facts?.firstSeenAt, day),
      conflicts: conflictsOf(it, facts, day),
    }
  })
})

/** Los filtros que se sacan de a uno (las claves de `emptySuggestions`). */
type HubFilterKey = 'search' | 'category' | 'today' | 'favorites' | 'top' | 'tier' | 'near'

/**
 * Los filtros de la página sobre `list`, salvo los de `skip`. Una sola definición para la lista y
 * para «sin este filtro quedarían N» del estado vacío: si no, los dos números se desparejan.
 */
function applyHubFilters(list: EnrichedItem[], skip: ReadonlySet<HubFilterKey>): EnrichedItem[] {
  const here = userLocation.value
  // Search covers the source's own keywords too (≈375 brands carry them), so "farmacia" finds
  // a chain whose brand name never says it.
  const tokens = skip.has('search') ? [] : searchTokens(search.value)
  if (tokens.length) {
    const index = searchIndex.value
    list = list.filter(it => {
      const hay = index.get(it.locationId)
      return !!hay && matchesSearch(hay, tokens)
    })
  }
  // «sábado», «finde»: lo que aplica ese día, con los días del beneficio (como «Hoy»).
  const days = searchDays(tokens)
  if (days.length)
    list = list.filter(it => it.banks.some(b => days.some(day => appliesOnDay(b, day))))
  if (onlyToday.value && !skip.has('today')) list = list.filter(appliesToday)
  if (onlyFavorites.value && !skip.has('favorites'))
    list = list.filter(it => favoritesStore.has(it.locationId))
  if (onlyTopRated.value && !skip.has('top'))
    list = list.filter(it => (it.rating || 0) >= TOP_RATED_MIN)
  const tier = tierFilter.value
  if (tier && tierActive.value && !skip.has('tier'))
    list = list.filter(it => tierTextOf(it, tier) !== null)
  // «Cerca mío» es de locales: una marca sin dirección no está cerca de nadie.
  if (here && !skip.has('near'))
    list = list.filter(
      it => !it.brandOnly && (it.distanceKm == null || it.distanceKm <= radiusKm.value)
    )
  const cat = category.value
  if (cat !== '__all__' && !skip.has('category'))
    list = list.filter(it => it.categories.includes(cat))
  return list
}

/** Todo lo que pasa los filtros salvo el rubro: de acá salen los números de las fichas de rubro. */
const beforeCategory = computed<EnrichedItem[]>(() =>
  applyHubFilters(enriched.value, new Set(['category']))
)
/** Todo lo que pasa los filtros, sin ordenar y antes de sacar lo que pide otro producto. */
const scoped = computed<EnrichedItem[]>(() => {
  const cat = category.value
  return cat === '__all__'
    ? beforeCategory.value
    : beforeCategory.value.filter(it => it.categories.includes(cat))
})
const notMineCount = computed(() => scoped.value.filter(it => it.notMine).length)
const filtered = computed<EnrichedItem[]>(() => {
  const here = userLocation.value
  const list = showNotMine.value ? [...scoped.value] : scoped.value.filter(it => !it.notMine)
  const byRating = (a: EnrichedItem, b: EnrichedItem) => (b.rating || 0) - (a.rating || 0)
  list.sort((a, b) => {
    if (sortBy.value === 'distance' && here) return (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9)
    if (sortBy.value === 'name') return a.brandName.localeCompare(b.brandName)
    if (sortBy.value === 'discount') {
      const diff = (b.best ? benefitRank(b.best) : -1) - (a.best ? benefitRank(a.best) : -1)
      return diff || byRating(a, b)
    }
    // Sin cantidad de opiniones no hay con qué pesar el puntaje: esas van después, por su nota.
    if (sortBy.value === 'bayes') return (b.bayes ?? -1) - (a.bayes ?? -1) || byRating(a, b)
    if (sortBy.value === 'reviews')
      return (b.facts?.reviews?.count ?? 0) - (a.facts?.reviews?.count ?? 0) || byRating(a, b)
    if (sortBy.value === 'new')
      return (
        (b.facts?.firstSeenAt ?? '').localeCompare(a.facts?.firstSeenAt ?? '') || byRating(a, b)
      )
    return byRating(a, b)
  })
  return list
})

// --- «N lugares en esta zona»: la lista sigue al mapa cuando la persona lo mueve ---
/** Siguió al mapa hasta donde no queda ninguno de los comercios que pasan los filtros. */
const zoneEmpty = computed(
  () => !pending.value && !!zoneView.value && filtered.value.length > 0 && !listSource.value.length
)
/** Hay datos de las tarjetas elegidas, pero ningún comercio pasa los filtros. */
const noMatches = computed(
  () =>
    !pending.value &&
    selectedCards.value.length > 0 &&
    items.value.length > 0 &&
    !filtered.value.length
)
/**
 * Con la lista vacía por una búsqueda: ¿la encuentra otra tarjeta? El mapa sólo baja los locales de
 * las tarjetas elegidas, así que con Itaú «farmashop» decía «Ningún comercio» y la única salida era
 * «Sacar «farmashop»», sin decir que Farmashop descuenta con BROU y Santander (21/12/2026). Lo
 * contesta /api/bankos/brand-search con unas pocas marcas, y sólo cuando la lista quedó vacía.
 */
const EMPTY_ELSEWHERE: BrandSearchResult = { total: 0, hits: [] }
const elsewhere = ref<BrandSearchResult>(EMPTY_ELSEWHERE)
const elsewhereQuery = computed(() =>
  noMatches.value && searchTokens(search.value).length ? search.value.trim() : ''
)
const elsewhereLabel = computed(() =>
  elsewhereQuery.value.length > 30 ? `${elsewhereQuery.value.slice(0, 30)}…` : elsewhereQuery.value
)
let elsewhereSeq = 0
let elsewhereTimer: ReturnType<typeof setTimeout> | undefined
watch([elsewhereQuery, () => selectedBankIds.value.join(',')], ([q, excluir]) => {
  // Cada letra que se escribe con la lista vacía cambia la búsqueda: se pide cuando se deja de tipear.
  const seq = ++elsewhereSeq
  clearTimeout(elsewhereTimer)
  elsewhere.value = EMPTY_ELSEWHERE
  if (!q) return
  elsewhereTimer = setTimeout(async () => {
    try {
      const res = await $fetch<BrandSearchResult>('/api/bankos/brand-search', {
        query: { q, excluir },
      })
      if (seq === elsewhereSeq) elsewhere.value = res
    } catch {
      // Es una pista de más: sin ella la lista vacía queda como estaba, con sus botones.
    }
  }, 350)
})
/** «Ver todos»: la lista Y el mapa (antes la cámara se quedaba en la zona vacía). */
function showAllPlaces() {
  zoneView.value = null
  mapRef.value?.fitAll()
}
/** El encuadre que la persona eligió; `null` mientras el mapa está donde lo dejó el encuadre automático. */
const zoneView = ref<MapView | null>(null)
/**
 * Hasta cuándo el movimiento del mapa es nuestro y no de la persona. Tocar una fila acerca el mapa
 * al local (`focus`), y ese acercamiento contaba como «la persona movió el mapa»: la lista que
 * estaba mirando pasaba de 3.900 comercios a «18 lugares en esta zona» y perdía su lugar.
 */
let ownMoveUntil = 0
const OWN_MOVE_MS = 2000
function onViewChange(view: MapView) {
  if (Date.now() < ownMoveUntil) return
  zoneView.value = view.user ? view : null
}
const listSource = computed<EnrichedItem[]>(() => {
  const view = zoneView.value
  return view
    ? filtered.value.filter(it => !it.brandOnly && inGeoBox(it.lat, it.lng, view.bounds))
    : filtered.value
})
const listTitle = computed(() => {
  if (zoneView.value) {
    const n = listSource.value.length
    return `${fmt(n)} ${n === 1 ? 'lugar' : 'lugares'} en esta zona`
  }
  return userLocation.value ? 'Más cercanos' : 'Comercios con descuento'
})

// --- La búsqueda en la URL (utils/bankosShareQuery.ts) ---
/** La query con que se abrió la página: la barra cambia después y `route.query` no se entera. */
const initialQuery: Record<string, unknown> = { ...route.query }
/** La zona que trae un enlace compartido: el mapa abre ahí en vez de encuadrar todo. */
const sharedZone = ref<GeoBox | null>(null)
function applyShareFilters(query: Record<string, unknown>) {
  const f = bankosFiltersFromQuery(query)
  search.value = f.search
  // ?categoria=Farmacias — la página de análisis enlaza a un rubro. `pendingCategory` espera a que
  // los datos lo ofrezcan y se limpia si nunca aparece: un rubro desconocido no vacía la lista.
  if (f.category) pendingCategory.value = f.category
  else category.value = '__all__'
  onlyToday.value = f.onlyToday
  onlyTopRated.value = f.onlyTopRated
  tierFilter.value = f.tier ? bankosTierFromParam(f.tier) : null
  // «Cercanía» no viaja en la URL: volver a una URL sin orden no le saca la que eligió acá.
  if (sortBy.value !== 'distance' || f.sort !== 'rating') sortBy.value = f.sort
}
applyShareFilters(initialQuery)
const shareFilters = computed(() =>
  bankosFiltersToQuery({
    search: search.value,
    category: category.value !== '__all__' ? category.value : pendingCategory.value,
    onlyToday: onlyToday.value,
    onlyTopRated: onlyTopRated.value,
    sort: sortBy.value,
    tier: tierParam.value,
  })
)
useCatalogShareQuery(BANKOS_SHARE_QUERY_KEYS, () => shareFilters.value, applyShareFilters)
/**
 * El enlace del botón «Compartir»: los filtros, las tarjetas que se miran y la zona del mapa si la
 * persona la eligió moviéndolo. La zona de «Cerca mío» no: sería dónde está parada.
 */
const shareUrl = computed(() => {
  const query = {
    ...shareFilters.value,
    ...bankosExtrasToQuery({
      cards: selectedCards.value,
      zone: zoneView.value && !userLocation.value ? zoneView.value.bounds : null,
    }),
  }
  const qs = new URLSearchParams(query).toString()
  return `${localePath('/descuentos-con-tarjeta-uruguay')}${qs ? `?${qs}` : ''}`
})
const shareTitle = computed(() => {
  const q = search.value.trim()
  const what = category.value !== '__all__' ? category.value.toLowerCase() : 'comercios'
  return q
    ? `Descuentos con tarjeta: «${q}»`
    : `Descuentos con tarjeta en ${what}${zoneView.value ? ' de esta zona' : ''}`
})
const shareDescription = computed(() =>
  [selectedSummary.value, ...emptySuggestions.value.map(s => s.label)].filter(Boolean).join(' · ')
)

// Apply a deep-linked ?categoria= as soon as the data offers that category.
watch(
  [pendingCategory, categoryItems],
  ([pending, options]) => {
    if (!pending) return
    const match = options.find(o => String(o.value).toLowerCase() === pending.toLowerCase())
    if (match) {
      category.value = String(match.value)
      pendingCategory.value = ''
    }
  },
  { immediate: true }
)

/**
 * Las marcas y lo que aplica hoy DE LO QUE SE VE. Contaban el catálogo entero: con una búsqueda
 * sin resultados la línea decía «0 de 7.658 comercios · 3.853 marcas · 6.304 aplican hoy», y con
 * «Hoy» prendido la lista mostraba 6.574 junto a «6.304 aplican hoy» porque las marcas sin local
 * entraban en la lista y no en la cuenta (20/12/2026).
 */
const brandsCount = computed(() => new Set(filtered.value.map(it => it.brandId)).size)
const todayCount = computed(() => filtered.value.filter(appliesToday).length)

/** Filas por tanda. Con 200, la lista del teléfono medía 45.000 px antes del primer «Ver más». */
const LIST_PAGE = 60
const listLimit = ref(LIST_PAGE)

/**
 * Volver de la ficha de un local a la MISMA lista. Con #923 los filtros volvían por la URL, pero en
 * el teléfono la página reaparecía en el mapa (la lista y el mapa se turnan, `mobileView`), con 60
 * filas aunque se hubiera tocado «Ver más», y el local abierto a mil píxeles de donde estaba.
 * Se guarda la vista y las filas a la vista; el local, con `useListReturnAnchor`.
 */
const RETURN_VIEW_KEY = 'cu_bankos_return_view'
let returnLimit = 0
const currentListPath = () =>
  import.meta.client ? `${window.location.pathname}${window.location.search}` : route.fullPath
const returnAnchor = useListReturnAnchor({
  id: 'descuentos-con-tarjeta',
  path: currentListPath,
  find: key => {
    const row = document.querySelector<HTMLElement>(`[data-location-id="${CSS.escape(key)}"]`)
    // La lista vuelve a 60 filas cuando el mapa avisa su encuadre: se agranda hasta que aparezca.
    if (!row && returnLimit > listLimit.value) listLimit.value = returnLimit
    return row?.offsetParent ? row : null
  },
  historyOnly: true,
})
function rememberReturn(locationId: string) {
  try {
    window.sessionStorage.setItem(
      RETURN_VIEW_KEY,
      JSON.stringify({
        path: currentListPath(),
        view: mobileView.value,
        limit: listLimit.value,
        zone: zoneView.value?.bounds ?? null,
        at: Date.now(),
      })
    )
  } catch {
    /* Sin almacenamiento se vuelve al mapa, como antes. */
  }
  returnAnchor.remember(locationId)
}
/** «Ver el local» desde el popup de un pin: la misma vuelta que desde la fila. */
function onPopupLink(href: string) {
  const id = href.split('/local/')[1]?.split(/[?#]/)[0]
  if (id) rememberReturn(decodeURIComponent(id))
}
function restoreReturnView() {
  let saved: {
    path?: unknown
    view?: unknown
    limit?: unknown
    zone?: unknown
    at?: unknown
  } | null = null
  try {
    saved = JSON.parse(window.sessionStorage.getItem(RETURN_VIEW_KEY) || 'null')
    window.sessionStorage.removeItem(RETURN_VIEW_KEY)
  } catch {
    return
  }
  if (!saved || saved.path !== currentListPath()) return
  if (typeof saved.at !== 'number' || Date.now() - saved.at > 30 * 60_000) return
  if (saved.view === 'list') mobileView.value = 'list'
  if (typeof saved.limit === 'number' && saved.limit > LIST_PAGE)
    returnLimit = listLimit.value = Math.min(saved.limit, 2000)
  // El mapa vuelve a donde estaba (lo encuadra `initial-box`, como la zona de un enlace).
  const zone = saved.zone
  if (
    !sharedZone.value &&
    Array.isArray(zone) &&
    zone.length === 4 &&
    zone.every(n => typeof n === 'number' && Number.isFinite(n))
  )
    sharedZone.value = zone as GeoBox
}
watch(
  [
    search,
    category,
    sortBy,
    cardsParam,
    onlyToday,
    onlyFavorites,
    onlyTopRated,
    tierFilter,
    zoneView,
  ],
  () => {
    listLimit.value = LIST_PAGE
  }
)
/**
 * Las filas a la vista. Devuelve el MISMO arreglo si son las mismas filas en el mismo orden: un
 * paneo corto deja casi siempre las mismas 60, y un arreglo nuevo hacía que la lista entera se
 * volviera a revisar en cada `moveend`.
 */
const visibleList = computed<EnrichedItem[]>(previous => {
  const next = listSource.value.slice(0, listLimit.value)
  return previous && sameRows(previous, next) ? previous : next
})
function sameRows(a: EnrichedItem[], b: EnrichedItem[]): boolean {
  return a.length === b.length && a.every((it, i) => it === b[i])
}

// --- La calle de cada fila: tres «Damen» seguidos eran tres filas idénticas (20/12/2026) ---
/** id de local → calle aproximada; '' = se preguntó y no hay. Crece con cada tanda que se ve. */
const rowAddresses = ref<Record<string, string>>({})
let addressTimer: ReturnType<typeof setTimeout> | null = null
watch(visibleList, rows => {
  if (!import.meta.client) return
  if (addressTimer) clearTimeout(addressTimer)
  // Después de que el mapa se quedó quieto: un paneo no dispara una consulta por cada `moveend`.
  addressTimer = setTimeout(() => {
    const known = rowAddresses.value
    const missing = rows
      .filter(it => !it.brandOnly && !(it.locationId in known))
      .map(it => it.locationId)
    // De a 60, lo que acepta la ruta: con «Ver más» la lista pasa de 60 filas a 120.
    for (let i = 0; i < missing.length; i += 60) {
      const ids = missing.slice(i, i + 60)
      $fetch<{ addresses: Record<string, string> }>('/api/bankos/addresses', {
        query: { ids: ids.join(',') },
      })
        .then(res => {
          const next = { ...rowAddresses.value }
          for (const id of ids) next[id] = res.addresses?.[id] ?? ''
          rowAddresses.value = next
        })
        .catch(() => undefined)
    }
  }, 400)
})
/** La calle de la fila, o el departamento del punto mientras no se sabe la calle. */
function rowPlace(item: EnrichedItem): string {
  if (item.brandOnly) return ''
  return rowAddresses.value[item.locationId] || departmentOfPoint(item.lng, item.lat) || ''
}

// Map branches (capped so we never hand Leaflet tens of thousands of markers)
const MAP_CAP = 4000
/** Lo que tiene un lugar en el mapa: las marcas sin local quedan sólo en la lista. */
const mappable = computed(() => filtered.value.filter(it => !it.brandOnly))
const mapBranches = computed(() =>
  mappable.value.slice(0, MAP_CAP).map(it => ({
    origin: it.banks[0]?.bankId || 'bankos',
    id: it.locationId,
    name: it.brandName,
    dept: '',
    locality: it.categories[0] || '',
    address: '',
    phone: '',
    hours: '',
    lat: it.lat,
    lng: it.lng,
    mapUrl: `https://www.google.com/maps/search/${encodeURIComponent(it.brandName + ' Uruguay')}`,
    source: 'bankos',
    // El número va en el pin: es lo que se compara, y un punto obliga a tocar cada uno.
    label: it.best?.label || undefined,
    // Y el rubro, para distinguir un restaurante de una farmacia sin tocar el pin.
    icon: bankosCategoryIcon(it.categories[0]),
    iconLabel: it.categories[0] || undefined,
    _item: it,
  }))
)

// --- Full screen: the map's own bar opens these sheets over it ---
const fsActive = ref(false)
const fsSheet = ref<null | 'cards' | 'filters' | 'list'>(null)
const fsSheetTitle = computed(() =>
  fsSheet.value === 'cards'
    ? 'Tus tarjetas'
    : fsSheet.value === 'filters'
      ? 'Buscar y filtrar'
      : zoneView.value
        ? listTitle.value
        : `${fmt(filtered.value.length)} comercios`
)
function onFullscreenChange(value: boolean) {
  fsActive.value = value
  if (!value) fsSheet.value = null
}
// A sheet over the full-screen map is one more Back: it closes before the map does.
useOverlayHistory(() => fsSheet.value !== null, {
  close: () => {
    fsSheet.value = null
  },
})
/** Filters that narrow the list, shown as a badge on «Buscar» in full screen. */
const activeFilterCount = computed(
  () =>
    Number(Boolean(search.value?.trim())) +
    Number(category.value !== '__all__') +
    Number(onlyToday.value) +
    Number(onlyFavorites.value) +
    Number(onlyTopRated.value) +
    Number(tierActive.value) +
    Number(Boolean(userLocation.value))
)

const highlightId = ref<string | null>(null)
const mapRef = ref<any>(null)
function onMarkerClick(b: any) {
  highlightId.value = b.id
  void revealRow(b.id)
}
/**
 * Lleva la lista hasta la fila del pin tocado. Sólo se resaltaba: la fila podía quedar fuera de
 * la vista de la lista, o ni existir (más allá de las primeras 60 filas no se dibuja).
 * `nearest`: si la fila ya se ve no se mueve nada, y la página no salta.
 */
async function revealRow(id: string) {
  const at = listSource.value.findIndex(it => it.locationId === id)
  if (at < 0) return
  if (at >= listLimit.value) listLimit.value = Math.ceil((at + 1) / LIST_PAGE) * LIST_PAGE
  await nextTick()
  const row = document.querySelector<HTMLElement>(`[data-location-id="${CSS.escape(id)}"]`)
  // En el teléfono la lista está oculta mientras se ve el mapa: no hay nada que mover.
  if (row?.offsetParent) row.scrollIntoView({ block: 'nearest', behavior: scrollBehavior() })
}
async function focus(id: string) {
  highlightId.value = id
  ownMoveUntil = Date.now() + OWN_MOVE_MS
  // In full screen the list is a sheet over the map: close it so the store shows.
  if (fsSheet.value === 'list') fsSheet.value = null
  // On a phone the list and the map take turns: tapping a store shows it on the map.
  if (!display.mdAndUp.value && mobileView.value !== 'map') {
    mobileView.value = 'map'
    await nextTick()
    document.querySelector('[data-tour="map"]')?.scrollIntoView({ block: 'start' })
  }
  mapRef.value?.focusBranch(id)
}

function bestDiscount(it: BankosItem & { best?: HubBenefit | null }): string {
  // La frase del beneficio que da el número de la derecha, no la del primer banco de la fila.
  const winner = it.best && it.banks.find(b => b.bankId === it.best?.bankId)
  // El número salió de una oferta por producto: se dice el beneficio y a qué tarjetas alcanza.
  const offer = it.best?.offer
  if (winner && offer) {
    const what = offerHeadline(offer) || it.best?.label || 'Beneficio'
    return `${winner.bankName}: ${what}${offer.cardLabel ? ` con ${offer.cardLabel}` : ''}`
  }
  const text =
    winner && (it.best?.kind === 'credit' ? winner.creditDescription : winner.debitDescription)
  if (winner && text) return `${winner.bankName}: ${text}`
  for (const b of it.banks) {
    if (b.creditDescription) return `${b.bankName}: ${b.creditDescription}`
    if (b.debitDescription) return `${b.bankName}: ${b.debitDescription}`
  }
  return ''
}

function popupFor(b: any): string {
  const it: EnrichedItem = b._item
  const esc = (s: string) =>
    String(s).replace(
      /[&<>"]/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string
    )
  const cats = it.categories?.length ? `<br><em>${esc(it.categories.join(', '))}</em>` : ''
  const lines = it.banks
    .map(bk => {
      const parts: string[] = []
      if (bk.creditDescription) parts.push(`Crédito: ${esc(bk.creditDescription)}`)
      if (bk.debitDescription) parts.push(`Débito: ${esc(bk.debitDescription)}`)
      const days = dayRestrictionLabel(bk.availableDays)
      if (days) parts.push(`<em>${esc(days)}</em>`)
      // Las condiciones del banco, con su frase textual y el enlace a donde las publica.
      const terms = termsFor(bankTerms.value?.terms, bk.bankId, it.brandId)
      if (terms) {
        const cap = terms.capText ?? capLabel(terms)
        if (cap) parts.push(esc(cap))
        const until = untilLabel(terms)
        if (until) parts.push(esc(`Vigente ${until}`))
        if (cap || until) {
          parts.push(
            `<a href="${esc(terms.sourceUrl)}" target="_blank" rel="noopener">Según ${esc(bk.bankName)}</a>, leído el ${esc(dayLabel(terms.checkedOn))}`
          )
        }
      }
      // Colour lives in a swatch, never the label text — a light brand colour as text
      // fails contrast on the popup's white background (Club El País, Mercado Pago).
      const swatch = `<span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${esc(bk.color)};margin-right:4px;vertical-align:middle"></span>`
      return `<div style="margin-top:4px">${swatch}<strong>${esc(bk.bankName)}</strong><br>${parts.join('<br>')}</div>`
    })
    .join('')
  const dir = esc(b.mapUrl)
  const directions = esc(
    `https://www.google.com/maps/dir/?api=1&destination=${it.lat},${it.lng}&travelmode=driving`
  )
  const others = it.otherBanks?.length
    ? `<div style="margin-top:6px;opacity:.75">También con: ${esc(it.otherBanks.map(o => o.bankName).join(', '))}</div>`
    : ''
  return (
    `<strong>${esc(it.brandName)}</strong>` +
    (it.rating ? ` ★${it.rating.toFixed(1)}` : '') +
    cats +
    (it.best?.label
      ? `<div style="margin-top:4px"><strong>Con tus tarjetas: ${esc(it.best.label)}</strong></div>`
      : '') +
    it.conflicts
      .map(
        line =>
          `<div style="margin-top:2px"><strong>Las fuentes no coinciden:</strong> ${esc(line)}.</div>`
      )
      .join('') +
    (it.best?.offer
      ? [endsNote(it), it.best.offer.cap ?? '', unconfirmedNote(it)]
          .filter(Boolean)
          .map(line => `<div style="margin-top:2px">${esc(line)}</div>`)
          .join('')
      : '') +
    lines +
    others +
    `<div style="margin-top:6px"><a href="${esc(localePath(`/descuentos-con-tarjeta-uruguay/local/${encodeURIComponent(it.locationId)}`))}"><strong>Ver el local</strong></a>` +
    ` &nbsp;·&nbsp; <a href="${directions}" target="_blank" rel="noopener">Cómo llegar →</a>` +
    ` &nbsp;·&nbsp; <a href="${dir}" target="_blank" rel="noopener">Googlear</a></div>`
  )
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-UY', {
      hourCycle: 'h23',
      timeZone: siteTimeZone(iso),
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return iso
  }
}

// Refresh once when the component mounts if cards were restored from storage.
onMounted(() => {
  if (cardsParam.value) refresh()
  restoreReturnView()
})

// --- SEO ---
const canonicalUrl = 'https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay'
defineOgImageComponent('Cambio', {
  title: 'Descuentos con tarjeta en Uruguay',
  subtitle: 'El mapa de beneficios por banco',
  tag: 'Descuentos',
})
useSeoMeta({
  title: 'Descuentos con tarjeta en Uruguay por banco',
  description:
    'Mapa de descuentos por banco y tarjeta en Uruguay: Itaú, BROU, Santander, BBVA, Scotiabank, OCA, Prex, Mercado Pago y ANDA. Buscá beneficios cerca tuyo.',
  ogTitle: 'Descuentos con tarjeta en Uruguay: el mapa por banco',
  ogDescription:
    'Elegí tus tarjetas y mirá qué comercios tienen descuento con cada banco, en un mapa por cercanía.',
  ogUrl: canonicalUrl,
  twitterCard: 'summary_large_image',
})
useHead(() => ({
  link: [{ rel: 'canonical', href: canonicalUrl }],
  script: [
    {
      type: 'application/ld+json',
      innerHTML: JSON.stringify({
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebApplication',
            name: 'Mapa de descuentos con tarjeta — Uruguay',
            applicationCategory: 'FinanceApplication',
            operatingSystem: 'Web',
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'UYU' },
            url: canonicalUrl,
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
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Descuentos con tarjeta',
                item: canonicalUrl,
              },
            ],
          },
        ],
      }),
    },
  ],
}))
</script>

<style scoped>
/* «Con otras tarjetas sí»: la pista de la lista vacía, alineada al texto y no al centro del aviso. */
.elsewhere {
  width: 100%;
  max-width: 420px;
  margin: 12px auto 0;
  text-align: start;
}
/* Wrapper of what folds with v-expand-transition: flow-root keeps the child's margin inside the
   height being animated, so nothing jumps by that margin when the fold ends. */
.fold {
  display: flow-root;
}
/* Side panel with its own scroll only next to the map (md+). On a phone it is the page's list:
   a scroll box inside the scrolling page traps the thumb. */
@media (min-width: 960px) {
  .ranked-panel {
    max-height: 70vh;
    overflow-y: auto;
  }
}
.card-picker {
  display: grid;
  gap: var(--cu-space-2);
}
/* La ficha del emisor. El borde existe siempre (transparente) para que marcarla no mueva nada.
   El relleno es el doble de `--cu-panel-fill`: la ficha no tiene borde y sobre el blanco del
   panel el 2 % del token no alcanzaba a dibujarla. */
.bank-tile {
  padding: var(--cu-space-2) var(--cu-space-3) var(--cu-space-1);
  border: 1px solid transparent;
  border-radius: var(--cu-radius-md);
  background: rgba(var(--v-theme-on-surface), 0.04);
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}
.bank-tile--on {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), 0.08);
}
.bank-row {
  display: grid;
}
.bank-row__name {
  display: inline-flex;
  align-items: center;
  gap: var(--cu-space-2);
  min-width: 0;
  font-size: var(--cu-font-list);
  font-weight: 600;
}
/* Las casillas arrancan en la línea del punto del emisor: se corre el aire del botón. */
.bank-row__cards {
  display: flex;
  flex-wrap: wrap;
  gap: 0 var(--cu-space-1);
  margin-inline-start: calc(-1 * var(--cu-space-2));
}
/* 44 px de alto en teléfono para el objetivo táctil (WCAG 2.5.5): es el control que hay que tocar
   dieciséis veces. `size="small"` se conserva por el aire lateral; la letra es la del listado. */
.card-choice {
  height: auto;
  min-height: 44px;
  padding-inline: var(--cu-space-2);
  font-size: var(--cu-font-list);
  font-weight: 500;
  letter-spacing: 0;
}
.card-choice :deep(.v-btn__prepend) {
  margin-inline: 0 6px;
}
.card-choice :deep(.v-icon) {
  font-size: 1.25rem;
  opacity: 0.7;
}
.card-choice--on :deep(.v-icon) {
  color: var(--cu-primary-ink);
  opacity: 1;
}
/* Desde 600 px, la grilla. 15rem es lo que piden «Débito» + «Crédito» con el aire de la ficha. */
@media (min-width: 600px) {
  .card-picker {
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    gap: var(--cu-space-3);
  }
  .bank-tile {
    padding: var(--cu-space-3);
  }
  .bank-row {
    gap: var(--cu-space-1);
  }
  .card-choice {
    min-height: 36px;
  }
  /* «Elegir mi tarjeta exacta»: debajo de la grilla, no en una celda. */
  .card-picker > .v-btn {
    grid-column: 1 / -1;
    justify-self: start;
  }
  /* «Ver N comercios» no necesita 1.400 px de ancho. */
  .selector-actions :deep(.v-btn--block) {
    min-width: 20rem;
    justify-self: start;
  }
}
/* El producto exacto, bajo las tarjetas del emisor y dentro de su ficha. */
.bank-row__product {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--cu-space-2);
  padding-block: var(--cu-space-1);
}
.ranked-panel__title {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
/* El número de la fila: lo que se compara de un vistazo. Un techo («hasta 25%») va más liviano
   que un número firme, para que no parezcan la misma promesa. */
.comercio-pct {
  display: grid;
  justify-items: end;
  margin-inline-end: 4px;
  line-height: 1.15;
  text-align: end;
}
.comercio-pct__value {
  font-size: 1.25rem;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.comercio-pct--ceiling .comercio-pct__value {
  font-size: 0.95rem;
  font-weight: 600;
}
.comercio-pct__note {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.selector-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  min-width: 0;
}
.selector-head__summary {
  font-weight: 400;
  overflow-wrap: anywhere;
}
/* «Todas», «Limpiar» y la ayuda: dentro del panel, sobre la lista de bancos. */
.selector-tools {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-block-end: 8px;
}
.selector-actions {
  display: grid;
  gap: 16px;
}
/* La consulta «acá» y los avisos: apilados en teléfono, lado a lado desde 600 px. */
.quick-actions {
  display: grid;
  gap: 12px;
  align-items: start;
}
@media (min-width: 600px) {
  .quick-actions {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
  }
}
.quick-actions :deep(.v-btn--size-large) {
  min-height: 48px;
}
/* A long label wraps inside its padding instead of overflowing a 48 px box (320 px phones). */
.selector-actions :deep(.v-btn--size-large) {
  height: auto;
  min-height: 48px;
  padding-block: 10px;
}
.selector-actions :deep(.v-btn--size-large .v-btn__content) {
  white-space: normal;
  line-height: 1.3;
}
.sync-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}
.sync-note__icon {
  margin-top: 3px;
}
.guide__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.view-toggle {
  width: 100%;
}
.view-toggle :deep(.v-btn) {
  flex: 1 1 0;
}
.bank-dot {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex: 0 0 auto;
}
/* El título del rubro es link: mismo token de link que el resto del sitio, subrayado en hover. */
.bank-card__title a {
  color: rgb(var(--v-theme-link));
  text-decoration: none;
}
.bank-card__title a:hover,
.bank-card__title a:focus-visible {
  text-decoration: var(--cu-link-hover, underline);
}
/* Dot and title on one baseline-centred row — the card-item prepend slot placed the
   dot against the block's top edge instead of the heading's optical centre. */
.bank-card__title {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 16px 0;
  line-height: 1.4;
}
/* Los links a las fichas son secundarios frente al CTA del mapa: token de link (no `primary`,
   que en tema oscuro no llega a AA sobre la tarjeta) y subrayado recién en hover. */
.bank-card__fichas a {
  color: rgb(var(--v-theme-link));
  text-decoration: none;
}
.bank-card__fichas a:hover,
.bank-card__fichas a:focus-visible {
  text-decoration: var(--cu-link-hover, underline);
}

/* «Ver en el mapa» lands on the controls, clear of the sticky app bar. */
.results-status {
  display: grid;
  gap: 2px;
}
.results-status__line {
  display: block;
}
.results-status__dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: currentColor;
  margin-inline-end: 6px;
}
.rubro-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.rubro-chips__count {
  margin-inline-start: 6px;
  opacity: 0.7;
  font-variant-numeric: tabular-nums;
}
.fs-bar {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  padding: 4px;
  max-width: 480px;
  margin-inline: auto;
}
.fs-bar :deep(.v-btn) {
  min-width: 0;
  height: 56px;
}
.ranked-panel--sheet {
  max-height: none;
  border: 0;
}
/* The sheet already says how many: the panel's own title would repeat it. */
.ranked-panel--sheet > :deep(.v-card-title) {
  display: none;
}
.results-anchor {
  scroll-margin-top: 80px;
}
.results-anchor:focus {
  outline: none;
}
/* A store's name wraps instead of being cut with an ellipsis (VListItemTitle's default): the name
   is what the reader looks for, and the issuer chips share its line now. */
.comercio-title {
  white-space: normal;
  line-height: 1.35;
}
/* Nombre y, a la derecha, el número y la estrella: arriba, contra el nombre. */
.comercio-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto auto;
  align-items: start;
  gap: 4px 8px;
}
.comercio-head > .v-btn {
  margin-block-start: -6px;
  margin-inline-end: -8px;
}
/* Tinta de estado (4,5:1 en los dos temas), no el ámbar crudo: 1,6:1 sobre blanco. */
.comercio-star,
.comercio-fav--on {
  color: var(--cu-warning-ink);
}
.comercio-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 12px;
  margin-block-start: 4px;
}
/* Sólo del ancho del aviso: el resto de la franja sigue arrastrando el mapa. */
/* El texto del emisor puede tener 200 caracteres: la ficha se corta, no empuja la fila. */
.tier-chip {
  max-width: 100%;
}
.tier-chip :deep(.v-chip__content) {
  min-width: 0;
}
.zone-empty {
  position: absolute;
  bottom: 16px;
  left: 50%;
  width: max-content;
  max-width: calc(100% - 24px);
  transform: translateX(-50%);
}
.zone-empty .v-chip {
  max-width: 100%;
  height: auto;
  min-height: 36px;
  white-space: normal;
}
.comercio-link {
  display: inline-block;
  padding-block: 4px;
}
.comercio-place {
  margin-top: 2px;
  overflow-wrap: anywhere;
}
.comercio-summary {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.comercio-name {
  overflow-wrap: anywhere;
}
.comercio-rubro {
  opacity: 0.72;
}

.brand-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid rgba(var(--v-border-color), 0.3);
  border-radius: 999px;
  font-size: 0.875rem;
  color: rgb(var(--v-theme-link));
  text-decoration: none;
}
.brand-pill:hover {
  border-color: rgb(var(--v-theme-link));
}
.brand-pill__count {
  font-size: 0.72rem;
  color: rgba(var(--v-theme-on-surface), 0.6);
  font-variant-numeric: tabular-nums;
}
/* Las dos tablas del resumen: las mismas reglas que la comparación de [banco].vue. */
.cmp .num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.cmp a {
  color: rgb(var(--v-theme-link));
  text-decoration: none;
}
.cmp a:hover,
.cmp a:focus-visible {
  text-decoration: var(--cu-link-hover, underline);
}
.tier-text {
  font-style: italic;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
/* El tope y su advertencia se apoyan en el lienzo de la tarjeta, no en un panel tintado, así que
   el color va mezclado hacia `on-surface` para llegar a 4,5:1 en los dos temas. */
.mp-cap,
.bank-terms {
  color: color-mix(in srgb, rgb(var(--v-theme-info)) 62%, rgb(var(--v-theme-on-surface)));
}
.mp-warn,
.source-conflict,
.offer-ends-soon {
  color: color-mix(in srgb, rgb(var(--v-theme-warning)) 55%, rgb(var(--v-theme-on-surface)));
}
.comercio-reviews {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* El estado de la lectura a la izquierda y «Compartir» a la derecha, en la misma franja. */
.results-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 4px 12px;
}
/* El botón de condiciones arranca en la misma vertical que el resto de la fila (`cu-btn-flush`),
   con la tinta de enlace: es una salida de la fila, como la ficha, y no más fuerte que el descuento. */
.comercio-conditions {
  color: rgb(var(--v-theme-link));
}
/* En teléfono el botón de un aviso baja a su propio renglón: al costado dejaba el texto en una
   columna de 130 px y cinco renglones. */
@media (max-width: 599.98px) {
  .hint-alert {
    grid-template-areas:
      'prepend content'
      '. append';
    grid-template-columns: max-content minmax(0, 1fr);
  }
  .hint-alert :deep(.v-alert__append) {
    justify-self: start;
    margin-inline-start: -12px;
  }
}
/* En teléfono el rótulo parte en dos renglones: que empiecen donde empieza el resto de la fila. */
.comercio-conditions :deep(.v-btn__content) {
  justify-content: flex-start;
  text-align: start;
}
</style>
