<!--
THESIS: Find a viable home across portals by location, conditions and actual monthly cost.
OWN-WORLD: Extend Cambio Uruguay's navy/paper surfaces, Open Sans and blue actions.
STORY: Narrow the search, compare costs, save candidates, contact the original publisher.
FIRST VIEWPORT: Persistent filters beside the heading and results; location and budget lead.
FORM: Rental catalogue with a left filter sidebar and a personal comparison shortlist.
MOBILE: Results first; persistent filters open a right-side drawer with fixed actions.
-->
<template>
  <!-- En la página de lo que ya no se ofrece, el encabezado, las migas y el SEO son de ella
       (components/closed/Page.vue): acá queda sólo el directorio. -->
  <VContainer
    class="rentals"
    :class="[closed ? 'is-closed' : 'pt-1 pt-sm-4', { 'rentals--mobile': smAndDown }]"
  >
    <VBreadcrumbs
      v-if="!closed"
      :items="breadcrumbs"
      density="compact"
      class="rentals-breadcrumbs px-0 py-1"
    />
    <div class="rentals-workspace cu-listing" :class="{ 'is-searching': filterChips.length }">
      <header v-if="!closed" class="rentals-head">
        <!-- Sólo en el teléfono y la tableta, donde las migas no se ven y «Compartir búsqueda»
             queda dentro del menú de tres puntos. En escritorio ese botón está a la vista. -->
        <ShareButtons corner variant="tonal" color="link" class="d-md-none" />
        <h1 class="cu-section-title">{{ landing?.name ?? t('title') }}</h1>
        <p class="rentals-lead">{{ landing?.lead ?? t('subtitle') }}</p>
        <!--
          Sin enlaces propios acá: las otras búsquedas de vivienda y las guías de antes de alquilar
          viven en la barra "En esta sección" del layout (utils/familiaNav.ts). Llegó a haber tres
          bloques seguidos arriba del título, con tres enlaces repetidos entre ellos.
        -->
        <div class="rentals-provenance">
          <!-- Abre el popup de más abajo; sin JavaScript sigue llevando a la sección del pie. -->
          <DirectoryCoverageLink
            anchor="rental-coverage"
            :short="t('coverageShort')"
            :title="activeSourceLabels"
            @open="coverageOpen = true"
            >{{ t('coverage') }}</DirectoryCoverageLink
          >
          <span v-if="meta?.generatedAt" class="rentals-provenance__sep" aria-hidden="true">·</span>
          <time v-if="meta?.generatedAt" :datetime="meta.generatedAt">{{
            t('date', { date: dateLabel(meta.generatedAt) })
          }}</time>
          <span
            class="rentals-provenance__sep rentals-provenance__closed"
            aria-hidden="true"
            v-text="'·'"
          />
          <DirectoryClosedLink page="alquileres" class="rentals-provenance__closed" />
        </div>
        <VAlert v-if="downSources.length" type="warning" variant="tonal" class="mt-3">{{
          t(downSince ? 'sourceWarning' : 'sourceWarningUndated', {
            sources: downSources.map(source => sourceLabel(source.key)).join(', '),
            date: downSince ? dateLabel(downSince) : '',
          })
        }}</VAlert>
      </header>
      <aside class="rentals-sidebar" :aria-label="t('mobileFilters')">
        <!-- Con el mapa a pantalla completa la columna de filtros queda debajo: ahí los filtros
             son el mismo popup del celular, también en escritorio, y se abren encima del mapa. -->
        <SearchFilters
          v-model:open="mobileFiltersOpen"
          :mobile="smAndDown || mapFullscreen"
          :query="query"
          :departments="data?.facets.departments ?? []"
          :neighborhoods="neighborhoodFacets"
          :pending="pending"
          @search="next => applySearch(next, true)"
          @clear="clearFilters"
          @department="loadNeighborhoods"
          @closed="restoreFilterContext"
        />
      </aside>
      <div class="rentals-content">
        <!-- La barra se pega bajo la cabecera al bajar: la sombra aparece sólo entonces (este
             marcador de alto cero dice cuándo). En reposo no lleva línea: separaba la barra del
             contador como si fueran dos páginas. -->
        <div
          v-if="smAndDown"
          ref="mobileBarSentinel"
          class="rentals-mobile-bar__sentinel"
          aria-hidden="true"
        />
        <div
          v-if="smAndDown"
          class="rentals-mobile-bar"
          :class="{ 'is-stuck': mobileBarStuck }"
          data-testid="rental-mobile-toolbar"
        >
          <VBtn
            color="link"
            variant="tonal"
            prepend-icon="mdi-tune-variant"
            aria-haspopup="dialog"
            aria-controls="rental-mobile-filters-dialog"
            :aria-expanded="mobileFiltersOpen"
            data-testid="rental-mobile-filters-trigger"
            @click="openMobileFilters"
            >{{ filtersLabel }}</VBtn
          >
          <!-- La IA también en la barra pegajosa: la tarjeta va después del primer aviso, y quien no
               baja no sabía que existe (pedido del dueño, 22/12/2026). -->
          <AssistantCta
            v-if="!closed"
            topic="alquiler"
            :filters="filterChips.map(chip => chip.label)"
            compact
            class="rentals-mobile-bar__assistant"
          />
          <VBtn
            variant="text"
            :icon="view === 'lista' ? 'mdi-map-marker-outline' : 'mdi-view-grid-outline'"
            :aria-label="t(view === 'lista' ? 'map' : 'list')"
            :title="t(view === 'lista' ? 'map' : 'list')"
            @click="changeView(view === 'lista' ? 'mapa' : 'lista')"
          />
          <RentalAlertButton
            v-if="!closed"
            kind="rental-search"
            :filters="{ ...query }"
            compact
            variant="text"
          />
          <VMenu>
            <template #activator="{ props: menuProps }">
              <VBtn
                v-bind="menuProps"
                icon="mdi-dots-vertical"
                variant="text"
                :aria-label="t('searchActions')"
                :title="t('searchActions')"
              />
            </template>
            <VList density="comfortable">
              <VListItem
                v-if="!closed"
                prepend-icon="mdi-bookmark-plus-outline"
                :title="t('saveSearch')"
                data-cta="rental-save-search"
                @click="saveSearch"
              />
              <VListItem
                prepend-icon="mdi-heart-outline"
                :title="t('saved') + ' (' + (saved.favorites.length + saved.searches.length) + ')'"
                @click="showSaved = true"
              />
              <VListItem
                prepend-icon="mdi-share-variant-outline"
                :title="t('share')"
                data-cta="rental-share-search"
                @click="shareSearch"
              />
              <!-- Con filtros puestos el encabezado del teléfono no lo lleva (abajo, en los estilos). -->
              <VListItem
                v-if="!closed"
                prepend-icon="mdi-archive-clock-outline"
                title="Alquilados y retirados"
                :to="localePath(closedPage('alquileres').path)"
              />
            </VList>
          </VMenu>
        </div>
        <DirectoryFilterChips
          class="rentals-chips"
          :chips="filterChips"
          :group-label="t('activeFilters')"
          :clear-label="t('reset')"
          :remove-label="name => t('remove', { name })"
          @remove="chip => removeFilter(chip.keys)"
          @clear="clearFilters"
        />
        <div v-if="!smAndDown" class="rentals-tools">
          <RentalAlertButton
            v-if="!smAndDown && !closed"
            kind="rental-search"
            :filters="{ ...query }"
          />
          <VBtn
            v-if="!closed"
            variant="text"
            :prepend-icon="smAndDown ? undefined : 'mdi-bookmark-plus-outline'"
            :icon="smAndDown"
            :aria-label="t('saveSearch')"
            :title="t('saveSearch')"
            data-cta="rental-save-search"
            @click="saveSearch"
          >
            <VIcon v-if="smAndDown" icon="mdi-bookmark-plus-outline" /><template v-else>{{
              t('saveSearch')
            }}</template>
          </VBtn>
          <VBtn
            variant="text"
            :prepend-icon="smAndDown ? undefined : 'mdi-heart-outline'"
            :icon="smAndDown"
            :aria-label="`${t('saved')} (${saved.favorites.length + saved.searches.length})`"
            :title="t('saved')"
            aria-haspopup="dialog"
            :aria-expanded="showSaved"
            @click="showSaved = true"
            ><VIcon v-if="smAndDown" icon="mdi-heart-outline" /><template v-else
              >{{ t('saved') }} ({{ saved.favorites.length + saved.searches.length }})</template
            ></VBtn
          >
          <VBtn
            variant="text"
            :prepend-icon="smAndDown ? undefined : 'mdi-share-variant-outline'"
            :icon="smAndDown"
            :aria-label="t('share')"
            :title="t('share')"
            data-cta="rental-share-search"
            @click="shareSearch"
          >
            <VIcon v-if="smAndDown" icon="mdi-share-variant-outline" /><template v-else>{{
              t('share')
            }}</template>
          </VBtn>
        </div>
        <section
          id="rental-results"
          class="rentals-results"
          :aria-busy="pending"
          tabindex="-1"
          :aria-label="t('searchResults')"
        >
          <!-- Sin filtros puestos: volver a una búsqueda reciente. Arriba del contador (comp aprobado). -->
          <DirectoryRecentSearches
            v-if="!filterChips.length && !closed"
            class="rentals-recent"
            :searches="recent"
            @select="params => navigate(params)"
          />
          <div class="rentals-toolbar">
            <div class="rentals-summary" role="status" aria-live="polite">
              <!-- Con el aviso de error a la vista no sabemos cuántas hay: «0 propiedades» mentía. -->
              <h2 v-if="!error || pending" class="cu-block-title">
                {{ pending ? t('searching') : t('results', { n: numberFormat(total) }) }}
              </h2>
              <p v-if="medianUyu && !pending">
                {{ t('typical', { price: rentalMoney(medianUyu, 'UYU', locale) }) }}
              </p>
              <!-- Por distancia, el renglón del punto (abajo) ya lo dice y cada tarjeta sin ubicación
                   lo avisa: en el teléfono la frase sobra y empuja el primer aviso. -->
              <p
                v-if="sortHint"
                :class="{ 'rentals-summary__distance-hint': query.sort === 'distancia' }"
              >
                {{ sortHint }}
              </p>
              <!-- «Sin muebles» y «Amueblado» sólo cuentan los avisos que LO DICEN (la ausencia no es
                   un «sin muebles»), así que de 2.673 apartamentos quedaban 11 y la persona se iba
                   sin saber por qué (Clarity 1y2bher, 21/12/2026). Se dice acá, junto al número, y se
                   ofrece volver a verlos todos con un toque. -->
              <p
                v-if="(query.furnished || query.unfurnished) && !pending"
                data-testid="rentals-furniture-hint"
              >
                {{ t('furnitureHint') }}
                <VBtn
                  variant="text"
                  size="small"
                  density="comfortable"
                  @click="removeFilter(['furnished', 'sinMuebles'])"
                  >{{ t('furnitureWiden') }}</VBtn
                >
              </p>
            </div>
            <VSelect
              :model-value="sort.value.value"
              :items="sort.items.value"
              :label="t('sort')"
              variant="outlined"
              density="compact"
              hide-details
              class="rentals-sort"
              :menu-props="{ maxHeight: SORT_MENU_HEIGHT }"
              @update:model-value="sort.pick"
            />
            <VBtnToggle
              v-if="!smAndDown"
              :model-value="viewMode"
              :aria-label="t('viewMode')"
              mandatory
              variant="outlined"
              density="comfortable"
              divided
              class="rentals-view"
              @update:model-value="changeViewMode"
              ><VBtn value="mosaico" prepend-icon="mdi-view-grid-outline">{{ t('tiles') }}</VBtn
              ><VBtn value="lista" prepend-icon="mdi-view-list-outline">{{ t('list') }}</VBtn
              ><VBtn value="mapa" prepend-icon="mdi-map-marker-outline">{{
                t('map')
              }}</VBtn></VBtnToggle
            >
          </div>
          <div v-if="referencePoint" class="rentals-reference" data-testid="rental-reference">
            <VIcon icon="mdi-map-marker-distance" size="20" aria-hidden="true" />
            <!-- The label can be the visitor's own address, like the input it came from
                 (ReferenceAddress): kept out of session recordings. -->
            <p>
              {{ t('straightLineFrom') }}
              <!-- En el teléfono alcanza con «en línea recta»: la aclaración era un tercer renglón. -->
              <strong data-clarity-mask="true">{{ query.refLabel || t('chosenPoint') }}</strong
              ><span class="d-none d-md-inline">{{ t('notStreetRoutes') }}</span>
            </p>
            <VBtn
              variant="text"
              :icon="smAndDown ? 'mdi-pencil-outline' : undefined"
              :prepend-icon="smAndDown ? undefined : 'mdi-map-marker-outline'"
              :aria-label="t('changePoint')"
              :title="t('changePoint')"
              @click="startPointSelection"
              ><VIcon v-if="smAndDown" icon="mdi-pencil-outline" /><template v-else>{{
                t('changePoint')
              }}</template></VBtn
            >
            <VBtn
              variant="text"
              :icon="smAndDown ? 'mdi-close' : undefined"
              :aria-label="t('removePoint')"
              :title="t('removePoint')"
              @click="removeReference"
              ><VIcon v-if="smAndDown" icon="mdi-close" /><template v-else>{{
                t('removePoint')
              }}</template></VBtn
            >
          </div>
          <!-- En la lista, la carga la dibuja ResultsLoading sobre los avisos; acá sólo el mapa. -->
          <VProgressLinear
            v-if="pending && view !== 'lista'"
            indeterminate
            color="primary"
            class="mb-4"
          />
          <!--
            El reintento es un botón con borde, debajo del texto y alineado con él: como botón de
            texto suelto al final del párrafo parecía una línea mal sangrada (comp aprobado el
            2026-12-02).
          -->
          <!-- mt-4: el contador del celular deja 8 px abajo (ajustado para el primer aviso); el aviso pide 16. -->
          <VAlert v-if="error" type="error" variant="tonal" class="mt-4 mb-4" role="alert">
            <p class="mb-3">{{ t('error') }}</p>
            <VBtn variant="outlined" @click="refresh()">{{ t('retry') }}</VBtn>
          </VAlert>
          <section v-if="view === 'mapa'" class="rentals-map mb-6" :aria-label="t('map')">
            <div
              class="rentals-map__point-controls"
              :class="{ 'rentals-map__point-controls--picking': pickingPoint }"
            >
              <template v-if="pickingPoint">
                <ReferenceAddress @select="selectReferenceAddress" @edit="clearDraftReference" />
                <p id="rental-point-instructions">{{ t('pickPointHint') }}</p>
                <p v-if="pointError" role="alert">{{ t('pointOutsideUruguay') }}</p>
                <p v-if="draftPoint" role="status" data-clarity-mask="true">
                  {{ draftPointLabel || t('pointSelected') }}
                </p>
                <div class="rentals-reference__actions">
                  <VBtn variant="outlined" :disabled="!mapReady" @click="useMapCenter">
                    {{ t('useMapCenter') }}
                  </VBtn>
                  <VBtn
                    color="primary"
                    :disabled="!draftPoint"
                    data-testid="rental-point-apply"
                    @click="applyReference"
                  >
                    {{ t('sortFromPoint') }}
                  </VBtn>
                  <VBtn variant="text" @click="cancelPointSelection">{{ t('cancelPoint') }}</VBtn>
                </div>
              </template>
              <VBtn
                v-else
                variant="outlined"
                prepend-icon="mdi-map-marker-distance"
                data-testid="rental-point-start"
                @click="startPointSelection"
              >
                {{ t(referencePoint ? 'changePoint' : 'choosePoint') }}
              </VBtn>
            </div>
            <VProgressLinear v-if="mapPending" indeterminate color="primary" class="mb-2" />
            <VAlert v-if="mapError" type="error" variant="tonal" class="mb-3">
              {{ t('error') }}
              <VBtn variant="text" @click="loadMap()">{{ t('retry') }}</VBtn>
            </VAlert>
            <p v-if="mapData" class="rentals-map__coverage">
              {{
                t('mapCoverage', {
                  located: numberFormat(mapData.located),
                  total: numberFormat(mapData.total),
                })
              }}
              <span v-if="mapData.shown < mapData.located">{{
                t('mapLimit', { n: numberFormat(mapData.shown) })
              }}</span>
            </p>
            <ClientOnly>
              <!-- A pantalla completa el mapa se queda aunque un filtro lo deje sin puntos: la
                   barra lo dice y deja sacar el filtro ahí mismo. -->
              <div
                v-if="
                  (mapMarkers.length || pickingPoint || referencePoint || mapFullscreen) &&
                  !mapError
                "
                ref="mapFrame"
                class="rentals-map__frame"
                tabindex="-1"
                :aria-label="t('map')"
                :aria-describedby="pickingPoint ? 'rental-point-instructions' : undefined"
                :class="{ 'rentals-map__frame--picking': pickingPoint }"
                @keydown.esc="pickingPoint ? cancelPointSelection() : closeMapProperty()"
              >
                <LocationsMap
                  ref="rentalMap"
                  :branches="mapMarkers"
                  :popups="false"
                  :marker-hit-size="44"
                  :highlight-id="selectedMapKey"
                  :user-location="sedeCentro"
                  :reference-point="pickingPoint ? draftPoint : referencePoint"
                  :reference-label="t('referencePoint')"
                  :center="referencePoint ? [referencePoint.lat, referencePoint.lng] : undefined"
                  :zoom="referencePoint ? 14 : 7"
                  :radius-km="sedeCentro ? query.radioKm : 0"
                  :fit-to-markers="!referencePoint && !pickingPoint"
                  :fit-key="mapFitKey"
                  :fit-within="mapFitBox"
                  cluster-tone="brand"
                  :cluster-radius="80"
                  :zoom-position="
                    mapFullscreen ? (smAndDown ? 'topright' : 'bottomleft') : 'topleft'
                  "
                  height="100%"
                  :directions-label="t('open')"
                  @marker-click="selectMapProperty"
                  @map-click="closeMapProperty(false)"
                  @map-point="selectReferencePoint"
                  @ready="onReferenceMapReady"
                  @fullscreen-change="onMapFullscreen"
                >
                  <!-- Lo que flota sobre el mapa va DENTRO de su marco: así sigue ahí a pantalla
                       completa (el panel del aviso quedaba debajo y no se veía). -->
                  <template #overlay="{ fullscreen, exit }">
                    <RentalsMapBar
                      v-if="fullscreen"
                      :chips="chips"
                      :shown="mapData ? mapData.shown : null"
                      :located="mapData?.located ?? 0"
                      :summary="mapSummary"
                      :pending="mapPending"
                      :filters-open="mobileFiltersOpen"
                      @filters="openMobileFilters"
                      @remove="removeFilter"
                      @list="leaveMapForList(exit)"
                    />
                    <MapPropertyDetail
                      v-if="selectedMapKey"
                      :key="selectedMapKey"
                      :property="mapDetail?.property ?? null"
                      :point="selectedMapPoint"
                      :usd-uyu="mapDetail?.usdUyu ?? usdUyu"
                      :pending="mapDetailPending"
                      :error="mapDetailError"
                      :favorite="isFavorite(selectedMapKey)"
                      :distance-label="
                        referencePoint ? distanceLabel(selectedMapPoint?.distanceKm) : ''
                      "
                      :fullscreen="fullscreen"
                      @close="closeMapProperty()"
                      @retry="selectMapProperty({ id: selectedMapKey! })"
                      @favorite="property => toggleFavorite(property, mapDetail?.usdUyu ?? usdUyu)"
                    />
                  </template>
                </LocationsMap>
                <span v-if="pickingPoint" class="rentals-map__crosshair" aria-hidden="true">+</span>
              </div>
              <VAlert v-else-if="!mapPending && !mapError" type="info" variant="tonal">
                {{ t('noMap') }}
                <VBtn variant="text" @click="changeView('lista')">{{ t('list') }}</VBtn>
              </VAlert>
            </ClientOnly>
          </section>
          <div v-if="!pending && !error && !items.length && view === 'lista'" class="rentals-empty">
            <VIcon size="40" color="primary">mdi-home-search-outline</VIcon>
            <h3>{{ t('empty') }}</h3>
            <p>{{ t('emptyHint') }}</p>
            <div class="rentals-empty__actions">
              <VBtn v-if="smAndDown" color="primary" variant="tonal" @click="openMobileFilters">{{
                t('editFilters')
              }}</VBtn>
              <VBtn
                v-for="chip in chips.slice(0, 3)"
                :key="chip.key"
                variant="outlined"
                @click="removeFilter(chip.keys)"
                >{{ t('remove', { name: chip.label }) }}</VBtn
              >
              <VBtn variant="text" @click="clearFilters">{{ t('reset') }}</VBtn>
            </div>
          </div>
          <DirectoryHiddenNotice
            v-if="view === 'lista' && !error"
            :items="hidden.items.value"
            @restore="hidden.remove"
            @restore-all="hidden.clear"
          />
          <DirectoryResultsLoading
            v-if="view === 'lista' && !error"
            :busy="pending && items.length > 0"
            :label="t('searching')"
            :return-anchor="false"
          >
            <div
              ref="resultsList"
              class="rentals-grid"
              :class="`rentals-grid--${layout}`"
              data-testid="rental-results-grid"
            >
              <!-- Sólo los atajos apagados: uno aplicado ya es un chip de arriba, que lo saca. Va dentro
                 de la grilla para poder ubicarlo con `order`: arriba de los avisos en escritorio y
                 después del primero en el teléfono, donde arriba sacaba el primer precio de pantalla. -->
              <div
                v-if="quickFilters.length"
                class="rentals-quick cu-feed-aside"
                role="group"
                :aria-label="t('quickFilters')"
                data-testid="rental-quick-filters"
              >
                <VChip
                  v-for="key in quickFilters"
                  :key="key"
                  variant="outlined"
                  prepend-icon="mdi-plus"
                  :data-cta="`rental-quick-${key}`"
                  @click="applyQuickFilter(key)"
                  >{{ t(`quick-${key}`) }}</VChip
                >
              </div>
              <!-- Arriba de los avisos en escritorio, como en autos; en el teléfono, después del
                   primero. La pregunta lleva los filtros, nunca la dirección de referencia. -->
              <AssistantCta
                v-if="items.length && !closed"
                topic="alquiler"
                :filters="filterChips.map(chip => chip.label)"
                class="cu-feed-aside"
              />
              <FeedEdge :feed="feed" edge="top" />
              <!-- `cu-feed-lead` y no `:first-of-type`: con "cargar más al bajar", el primer aviso del DOM
                 cambia cada vez que una página sale de la ventana y la fila de atajos saltaría. -->
              <!-- Un aviso oculto (modo repaso) deja un elemento vacío en su lugar: la ventana de
                 «cargar más al bajar» cuenta un elemento por aviso (composables/useInfiniteFeed.ts). -->
              <template v-for="(property, index) in feed.items" :key="property.key">
                <FeedAd :index="index" :feed="feed" />
                <div v-if="hidden.has(property.key)" class="d-none" aria-hidden="true" />
                <RentalsListingCard
                  v-else
                  :class="{ 'cu-feed-lead': index === 0 && feed.atStart }"
                  :data-rental-key="property.key"
                  :property="property"
                  :layout="layout"
                  :usd-uyu="usdUyu"
                  :now="listedNow"
                  :favorite="isFavorite(property.key)"
                  :gallery-source="gallerySource(property)"
                  :photos-failed="failedImages.has(property.key)"
                  :distance="referencePoint && !pending ? distanceLabel(property.distanceKm) : ''"
                  :eager="index < 3"
                  @open="openProperty(property.key)"
                  @favorite="toggleFavorite(property)"
                  @quick-view="openQuickView(property.key, $event)"
                  @photo-failed="failedImages.add(property.key)"
                />
              </template>
              <!-- Sin avisos todavía: la forma de la tarjeta, en la misma grilla. -->
              <DirectoryListingSkeleton
                v-if="pending && !items.length"
                shape="property"
                :layout="layout === 'lista' ? 'rail' : 'tile'"
                photo-first
                :label="t('searching')"
              />
              <FeedEdge :feed="feed" edge="bottom" />
            </div>
          </DirectoryResultsLoading>
          <!-- La vista rápida de un aviso: se descarga recién la primera vez que alguien la abre. -->
          <LazyRentalsQuickView
            v-if="quickViewUsed"
            v-model:index="quickIndex"
            :properties="visibleItems"
            :photo="quickPhoto"
            :offset="feed.offset"
            :total="quickTotal"
            :usd-uyu="usdUyu"
            :now="listedNow"
            :is-favorite="isFavorite"
            :gallery-source="gallerySource"
            :distance="referencePoint && !pending ? quickDistance : undefined"
            :saved-count="saved.favorites.length"
            :last-action="review.lastAction.value"
            :ended="review.ended.value"
            @save="review.save"
            @hide="review.hide"
            @undo="review.undoLast"
            @show-saved="showSavedFromQuickView"
            @detail="openProperty"
            @closed="onQuickViewClosed"
          />
          <FeedControls v-if="view === 'lista' && !error" :feed="feed">
            <template #pagination>
              <div v-if="pageCount > 1" class="mt-6">
                <VPagination
                  :model-value="query.page"
                  :length="pageCount"
                  :total-visible="smAndDown ? 1 : 7"
                  @update:model-value="onPageChange"
                >
                  <template #prev="props">
                    <VBtn v-bind="paginationLinkProps(props, query.page - 1)" />
                  </template>
                  <template #item="{ key, page, props }">
                    <VBtn v-bind="paginationLinkProps(props, typeof key === 'number' ? key : null)">
                      {{ page }}
                    </VBtn>
                  </template>
                  <template #next="props">
                    <VBtn v-bind="paginationLinkProps(props, query.page + 1)" />
                  </template>
                </VPagination>
                <p v-if="smAndDown" class="text-caption text-center mt-1">
                  {{ t('pageStatus', { current: query.page, total: pageCount }) }}
                </p>
              </div>
            </template>
          </FeedControls>
          <!-- Sin avisos a la vista (mapa, error o búsqueda vacía) la tarjeta de la IA queda acá.
               Con un error sigue al aviso: 16 px, el aire entre bloques. -->
          <AssistantCta
            v-if="!closed && (view !== 'lista' || error || !items.length)"
            topic="alquiler"
            :filters="filterChips.map(chip => chip.label)"
            :class="error ? 'mt-4' : 'mt-6'"
          />
          <!--
            La pregunta de quien llegó al final de los resultados. Sólo en el cliente (recuerda si ya
            la respondió) y debajo de lo que se está mirando: no mueve nada ni pesa en la carga.
            Español: la encuesta a la que lleva es sólo en español.
          -->
          <ClientOnly v-if="!closed">
            <RentalsFeedbackMicroSurvey
              v-if="locale === 'es'"
              :surface="view === 'mapa' ? 'mapa' : 'directorio'"
              :filters="filterChips.map(chip => chip.label)"
              class="mt-6"
            />
          </ClientOnly>
          <!--
            Para quien trabaja del otro lado del aviso (inmobiliarias, mudanzas, seguros): la mesa de
            contactos, ya filtrada por la operación y el departamento que se está mirando.
          -->
          <LeadsCta
            v-if="locale === 'es' && !closed"
            vertical="viviendas"
            :filters="{ operation: 'rent', department: query.department }"
            :context="query.department ? `en alquiler en ${query.department}` : 'en alquiler'"
            placement="alquileres"
            class="mt-6"
          />
        </section>
      </div>
    </div>
    <template v-if="!closed">
      <!-- Canales que comentan alquileres de Montevideo y los avisos de sus videos que este
         directorio tiene (docs/app/RENTAL_REACTIONS.md). Sólo en el cliente: no cambia el HTML. -->
      <ClientOnly>
        <RentalReactionChannels />
      </ClientOnly>
      <SearchLandingsHousingPrices v-if="landing" :landing="landing" />
      <SearchLandingsLinks :landings="RENTAL_LANDINGS" :current="landing?.path" />
      <section id="rental-coverage" class="rentals-notes cu-prose">
        <h2 class="cu-block-title">{{ t('methodology') }}</h2>
        <p>{{ t('methodText') }}</p>
        <p>{{ t('scopeText') }} {{ t('freshnessText') }}</p>
        <CollapsibleSection class="rentals-coverage" :title="t('coverage')">
          <p>{{ t('coverageText') }}</p>
          <template v-if="coverage">
            <p data-testid="rental-coverage-summary">
              <strong>{{
                t('coverageTotal', { n: numberFormat(coverage.properties) }, coverage.properties)
              }}</strong>
            </p>
            <p>{{ t('coverageScope') }}</p>
            <dl class="rentals-coverage-sources">
              <div
                v-for="source in coverage.sources"
                :key="source.key"
                :data-testid="`rental-coverage-source-${source.key}`"
              >
                <dt>{{ sourceLabel(source.key) }}</dt>
                <dd>
                  <template v-if="externalSourceKeys.has(source.key)">
                    <VChip size="small" variant="tonal">{{ t('externalOnly') }}</VChip>
                    <small>{{ t('externalOnlyHint') }}</small>
                  </template>
                  <template v-else>
                    <span>{{
                      t(
                        'coverageProperties',
                        { n: numberFormat(source.properties) },
                        source.properties
                      )
                    }}</span>
                    <small v-if="downSources.some(run => run.key === source.key)">{{
                      t('coverageReadFailed')
                    }}</small>
                  </template>
                </dd>
              </div>
            </dl>
            <p>{{ t('coverageCounted', { date: dateLabel(coverage.computedAt) }) }}</p>
          </template>
          <p v-else>{{ t('coverageUnavailable') }}</p>
          <p v-if="usdUyu">{{ t('rate', { rate: rateLabel }) }}</p>
          <h3>{{ t('otherPortals') }}</h3>
          <p>{{ t('externalHint') }}</p>
          <div class="rentals-external">
            <a
              v-for="portal in externalPortals"
              :key="portal.name"
              :href="portal.url"
              target="_blank"
              rel="noopener noreferrer"
              ><span translate="no">{{ portal.name }}</span> <span aria-hidden="true">↗</span></a
            >
          </div>
        </CollapsibleSection>
      </section>
    </template>
    <SavedPanel
      v-model:open="showSaved"
      v-model:tab="savedTab"
      :state="saved"
      :usd-uyu="usdUyu"
      @open-search="openSavedSearch"
      @remove-search="removeSearch"
      @remove-favorite="removeFavorite"
      @restore="restoreSaved"
    />
    <DirectoryCoverageDialog
      v-if="!closed"
      v-model:open="coverageOpen"
      anchor="rental-coverage"
      :title="t('coverage')"
      :lead="t('coverageText')"
      :total="coverage ? numberFormat(coverage.properties) : ''"
      :total-label="t('coverageTotalLabel')"
      :total-note="coverage ? t('coverageCounted', { date: dateLabel(coverage.computedAt) }) : ''"
      :unavailable="t('coverageUnavailable')"
      :sources="coverageRows"
      :notes="coverageNotes"
      :close-label="t('close')"
    >
      <p>{{ t('externalHint') }}</p>
      <div class="rentals-external">
        <a
          v-for="portal in externalPortals"
          :key="portal.name"
          :href="portal.url"
          target="_blank"
          rel="noopener noreferrer"
          ><span translate="no">{{ portal.name }}</span> <span aria-hidden="true">↗</span></a
        >
      </div>
    </DirectoryCoverageDialog>
    <VSnackbar v-model="snackbar" :timeout="4500" role="status">{{ feedback }}</VSnackbar>
    <RentalAlertDialogHost v-if="!closed" />
  </VContainer>
</template>

<script setup lang="ts">
import { VPagination } from 'vuetify/components'
import type { RentalsSearch } from '~/composables/useRentalsDirectory'
import { rentalAvailabilityCopy } from '~/utils/rentalAvailabilityMessages'
import { useDisplay } from 'vuetify'
import SearchFilters from '~/components/rentals/SearchFilters.vue'
import type { CoverageSource } from '~/utils/directoryCoverage'
import SavedPanel from '~/components/rentals/SavedPanel.vue'
// Estático a propósito, aunque sólo se pinte en el mapa: usa PropertyPhotoCarousel, que nada fuera
// de esta página usa. Cargado con import() (como en #342), Rollup deja el carrusel dentro del chunk
// de la página para dárselo, el chunk deja de ser la "fachada" de la página y el manifiesto la
// pierde: la página salía sin su CSS y todo su código se anunciaba como prefetch en TODO el sitio.
// Ver app/modules/catalogue-prefetch/README.md, "A chunk without a facade".
import MapPropertyDetail from '~/components/rentals/MapPropertyDetail.vue'
import RentalsMapBar from '~/components/rentals/MapBar.vue'
import RentalAlertButton from '~/components/rentals/RentalAlertButton.vue'
import RentalAlertDialogHost from '~/components/rentals/RentalAlertDialogHost.vue'
import RentalReactionChannels from '~/components/rentals/RentalReactionChannels.vue'
import { rentalMessages } from '~/utils/rentalMessages'
import { directoryPageCount } from '~/utils/pageWithinResults'
import {
  rentalCardPhotoRefs,
  rentalMoney,
  rentalNumber,
  rentalPropertyPath,
  rentalRate,
  rentalReadingDate,
  rentalReturnPath,
  rentalTight,
  rentalTypeMessage,
  rememberRentalSearch,
} from '~/utils/rentalPresentation'
import {
  rentalCatalogAlternateLinks,
  rentalCatalogCanonical,
  rentalCatalogIndexPage,
  rentalCatalogItemList,
  rentalCatalogMetadata,
} from '~/utils/rentalCatalogSeo'
import {
  RENTAL_SOURCE_LABEL,
  RENTAL_DEFAULT_SORT,
  RENTAL_SORTS,
  normalizeRentalQuery,
  rentalQueryToParams,
  staleRentalSources,
  type RentalQuery,
  type RentalListItem,
  type RentalProperty,
  type RentalPublicProperty,
  type RentalPropertyDetailResponse,
  type RentalMapResponse,
  type RentalFacetValue,
  type RentalsResponse,
  RENTAL_TRACKED_SORTS,
  RENTAL_TRACKED_VALUES,
} from '~/utils/rentals'
import { uruguayFitBox } from '~/utils/uruguayBounds'
import {
  rentalQuickFilters,
  rentalQuickPatch,
  type RentalQuickFilter,
} from '~/utils/rentalQuickFilters'
import { MUTUALISTA_SEDES } from '~/utils/mutualistaSedes'
import { closedPage } from '~/utils/closedPages'
import { DIRECTORIOS_HUB } from '~/utils/directorios'
import { PROPERTY_MACRO_ZONES } from '~/utils/propertyMacroZones'
import { splitRentalReference } from '~/utils/rentalReference'
import {
  RENTAL_SAVED_STORAGE_ID,
  RENTAL_SAVED_FAVORITE_LIMIT,
  emptyRentalSaved,
  readRentalSaved,
  writeRentalSaved,
  saveRentalSearch,
  removeRentalSearch,
  toggleRentalFavorite,
  removeRentalFavorite,
} from '~/utils/rentalSaved'
import {
  DEFAULT_RENTAL_LAYOUT,
  RENTAL_LAYOUT_STORAGE_KEY,
  normalizeRentalLayout,
  readRentalLayout,
  writeRentalLayout,
  type RentalLayout,
} from '~/utils/rentalLayout'
import { RENTAL_CLOSED_FIELDS_OUT, RENTAL_CLOSED_SORTS_OUT } from '~/utils/rentalClosed'
import { trackFilterChanges, trackSortChange } from '~/utils/directoryFilterTracking'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import { RENTALS_HUB_PATH } from '~/utils/rentalFamily'
import { landingLocation, type SearchLanding } from '~/utils/searchLandings/core'
import { RENTAL_LANDINGS } from '~/utils/searchLandings/rentals'

const LocationsMap = defineAsyncComponent(() => import('~/components/map/LocationsMap.vue'))
// Sólo se pinta mientras se elige un punto: la lista no precarga su JS ni espera su CSS. Puede ser
// diferido porque no comparte con la página nada que sea sólo de ella (su chunk importa la entrada
// y rentalMessages, medido en el build del 20/11/2026).
const ReferenceAddress = defineAsyncComponent(
  () => import('~/components/rentals/ReferenceAddress.vue')
)
const props = defineProps<{
  /** Este directorio como página de búsqueda, con un filtro ya puesto (utils/searchLandings/). */
  landing?: SearchLanding
  /** La búsqueda que la página ya pidió; sin ella la hace el directorio. */
  search?: RentalsSearch
}>()
/** La página de lo que ya no se ofrece, si este directorio está adentro (composables/useClosedMode.ts). */
const closed = useClosed()
const { t, locale } = useI18n({ useScope: 'local', messages: rentalMessages })
const { t: globalT } = useI18n({ useScope: 'global' })
const availabilityCopy = computed(() => rentalAvailabilityCopy(locale.value))
const localePath = useLocalePath()
const route = useRoute()
const router = useRouter()
const { smAndDown } = useDisplay()
const mobileFiltersOpen = ref(false)
// Un solo texto: el contenido de un VBtn es una caja flexible y el espacio con que empieza un hijo
// suyo no se dibuja (decía «Filtros(1)»).
const filtersLabel = computed(() =>
  chips.value.length ? `${t('mobileFilters')} (${chips.value.length})` : t('mobileFilters')
)
let filterActivator: HTMLElement | null = null
let filterReturnScroll = 0
let filtersApplied = false
function openMobileFilters(event: MouseEvent) {
  filterActivator = event.currentTarget as HTMLElement
  filterReturnScroll = window.scrollY
  filtersApplied = false
  mobileFiltersOpen.value = true
}
async function restoreFilterContext() {
  neighborhoodOverride.value = null
  if (!filtersApplied) closed?.reset()
  await nextTick()
  if (filtersApplied) {
    focusSearchResults()
  } else if (filterActivator?.isConnected) {
    filterActivator.focus({ preventScroll: true })
    window.scrollTo({ top: filterReturnScroll, behavior: 'instant' })
  }
}
watch(smAndDown, mobile => {
  if (!mobile) mobileFiltersOpen.value = false
})
const {
  availability,
  rentalReference,
  query,
  requestParams,
  requestKey,
  api,
  data,
  pending,
  error,
  refresh,
} = props.search ?? (await useRentalsDirectory({ landing: props.landing }))
const agencyName = useAgencySelection(() => query.value.agency)
// La invitación del final (experimento A/B `seguimiento`) ofrece la alerta de ESTA búsqueda.
declareFollowUpAlert(() =>
  closed ? null : { kind: 'rental-search', filters: { ...query.value }, hasHost: true }
)
// Navigations start from the whole query, label included: navigate() moves the point into the new
// history entry's state and leaves the address bar without it.
const navigationParams = computed(() => rentalQueryToParams(query.value))
const view = computed(() => (route.query.view === 'mapa' ? 'mapa' : 'lista'))
// El mosaico o las filas son gusto del visitante, no otra dirección: viven en
// localStorage y no en la URL, así la misma búsqueda sigue siendo una sola
// página indexable. El servidor pinta siempre el mosaico y lo guardado entra al
// montar; por eso no hay desajuste de hidratación.
const layout = ref<RentalLayout>(DEFAULT_RENTAL_LAYOUT)
const viewMode = computed(() => (view.value === 'mapa' ? 'mapa' : layout.value))
const items = computed(() => data.value?.items ?? [])
// La antigüedad se mide contra un instante FIJADO EN EL SERVIDOR y transferido en el payload. Con
// `Date.now()` la página renderizada a las 23:59 diría un día y el cliente hidratando a las 00:00
// otro: Vue lo reporta como discrepancia de hidratación y vuelve a pintar la lista entera.
const renderedAt = useState('rental-rendered-at', () => Date.now())
const listedNow = computed(() => new Date(renderedAt.value))
const total = computed(() => data.value?.total ?? 0)
const meta = computed(() => data.value?.meta ?? null)
const coverage = computed(() => data.value?.coverage ?? null)
const medianUyu = computed(() => data.value?.medianUyu ?? 0)
const usdUyu = computed(() => meta.value?.usdUyu ?? 0)
/** La cotización con la coma del idioma («40,12»), no el punto de `toFixed`. */
const rateLabel = computed(() => rentalRate(usdUyu.value, locale.value))
const pageCount = computed(() => directoryPageCount(total.value, data.value?.perPage || 24))
// Pasado el final (un enlace viejo, ?page=99999) la lista quedaba vacía con «No encontramos
// alquileres con estos filtros» sin ningún filtro puesto: va a la última página que existe.
usePageWithinResults({
  page: () => query.value.page,
  total: () => (data.value && !pending.value && !error.value ? data.value.total : null),
  perPage: () => data.value?.perPage || 24,
})
// "Cargar más al bajar": la grilla recorre `feed.items`, que en modo páginas son los mismos avisos
// de la página y en modo scroll la ventana cargada (ver composables/useInfiniteFeed.ts).
const resultsList = ref<HTMLElement | null>(null)
const feedResetKey = computed(() => {
  const filters = { ...requestParams.value }
  delete filters.page
  return JSON.stringify(filters)
})
const feed = useInfiniteFeed<RentalListItem>({
  id: closed ? 'alquileres-cerrados' : 'alquileres',
  itemKey: property => property.key,
  list: resultsList,
  items: () => items.value,
  page: () => query.value.page,
  pageCount: () => pageCount.value,
  perPage: () => data.value?.perPage || 24,
  resetKey: () => feedResetKey.value,
  // Only the cards: the scroll already holds page 1's counts (utils/rentalDirectoryParts.ts).
  fetchPage: (page, signal) =>
    $fetch<Pick<RentalsResponse, 'items'>>(api, {
      query: availability.withRevision({
        ...requestParams.value,
        page: String(page),
        parts: 'items',
      }),
      signal,
    }).then(response => response.items),
  enabled: () => view.value === 'lista' && !error.value,
  goToPage: page => void onPageChange(page),
  anchorId: 'rental-results',
})
// Volver de una ficha deja el aviso que se abrió a la misma altura de la pantalla, aunque lo de
// arriba haya cambiado de alto (composables/useListReturnAnchor.ts). La búsqueda se compara
// normalizada: el «Volver» de la ficha arma la misma URL con los parámetros en otro orden.
const findCard = (key: string) =>
  resultsList.value?.querySelector<HTMLElement>(`[data-rental-key="${CSS.escape(key)}"]`) ?? null
const returnAnchor = useListReturnAnchor({
  id: closed ? 'alquileres-cerrados' : 'alquileres',
  path: () => (rentalReturnPath(route.fullPath) || route.fullPath).split('#')[0]!,
  find: findCard,
})
function openProperty(key: string) {
  rememberRentalSearch(route.fullPath)
  returnAnchor.remember(key)
}
const mobileBarSentinel = ref<HTMLElement | null>(null)
const mobileBarStuck = ref(false)
const { offset: headerOffset } = useSiteHeader()
let mobileBarObserver: IntersectionObserver | null = null
watch([mobileBarSentinel, headerOffset], ([sentinel, offset]) => {
  mobileBarObserver?.disconnect()
  mobileBarObserver = null
  if (!sentinel) mobileBarStuck.value = false
  if (!sentinel || typeof IntersectionObserver === 'undefined') return
  // Pegada = el marcador pasó por arriba de donde termina la cabecera fija (64 px, o 0 mientras está
  // escondida). Abajo de la pantalla tampoco se intersecta, por eso se mira dónde está y no sólo si
  // se ve.
  mobileBarObserver = new IntersectionObserver(
    ([entry]) => {
      mobileBarStuck.value = Boolean(entry && entry.boundingClientRect.top < offset)
    },
    { rootMargin: `-${offset}px 0px 0px 0px`, threshold: [0, 1] }
  )
  mobileBarObserver.observe(sentinel)
})
const externalSourceKeys = computed(
  () =>
    new Set(
      (meta.value?.sources ?? [])
        .filter(source => source.access === 'external_only')
        .map(source => source.key)
    )
)
const downSources = computed(() => staleRentalSources(meta.value))
/** The oldest good read among them, or null when one was never read at all. */
const downSince = computed(() => {
  const reads = downSources.value.map(source => Date.parse(source.lastOkAt ?? ''))
  return reads.length && reads.every(Number.isFinite)
    ? new Date(Math.min(...reads)).toISOString()
    : null
})
const activeSourceLabels = computed(() =>
  (coverage.value?.sources ?? [])
    .filter(source => source.properties > 0 && !externalSourceKeys.value.has(source.key))
    .map(source => sourceLabel(source.key))
    .join(' · ')
)
// «Fuentes y cobertura» como popup: las mismas cifras de la sección del pie, una fila por fuente.
const coverageOpen = ref(false)
const coverageRows = computed<CoverageSource[]>(() =>
  (coverage.value?.sources ?? []).map(source => {
    if (externalSourceKeys.value.has(source.key))
      return {
        id: source.key,
        name: sourceLabel(source.key),
        badge: t('externalOnly'),
        note: t('externalOnlyHint'),
      }
    const failed = downSources.value.some(run => run.key === source.key)
    return {
      id: source.key,
      name: sourceLabel(source.key),
      count: numberFormat(source.properties),
      amount: source.properties,
      note: failed ? t('coverageReadFailed') : undefined,
      warning: failed,
    }
  })
)
const coverageNotes = computed(() =>
  [t('coverageScope'), usdUyu.value ? t('rate', { rate: rateLabel.value }) : ''].filter(Boolean)
)
const SORT_HINTS: Partial<Record<RentalQuery['sort'], string>> = {
  total: 'totalSortHint',
  distancia: 'distanceSortHint',
  'precio-m2': 'pricePerM2SortHint',
  baja: 'dropSortHint',
}
// Las nueve opciones a la vista: con los 310 px de VSelect la última, «Más cerca», ni se dibujaba
// hasta deslizar la lista (dibuja sólo las filas que entran). Cada fila mide 48 px.
const SORT_MENU_HEIGHT = 460
const sortItems = computed(() =>
  RENTAL_SORTS.filter(option => !closed || !RENTAL_CLOSED_SORTS_OUT.includes(option.value)).map(
    option => ({ title: t(option.value), value: option.value })
  )
)
const ownSortValue = computed<RentalQuery['sort']>(() =>
  closed && RENTAL_CLOSED_SORTS_OUT.includes(query.value.sort) ? 'recientes' : query.value.sort
)
const sort = useClosedSort({
  items: () => sortItems.value,
  // El de siempre por defecto habla de la oferta de hoy: acá vale el más reciente.
  value: () => ownSortValue.value,
  pick: value => changeSort(value as RentalQuery['sort']),
})
/** El orden puesto es uno de los de siempre, y no uno de los de lo que ya no se ofrece. */
const ownSort = computed(() => !closed || closed.scope.value.ordenCierre === 'directorio')
const sortHint = computed(() => {
  const key = ownSort.value ? SORT_HINTS[ownSortValue.value] : undefined
  return key ? t(key) : ''
})
const failedImages = reactive(new Set<string>())

// Confirmed URL filters alone fetch results. Back/Forward restores the complete draft form.
// Params built from a full query carry the point; it is split off here into the new history
// entry's state, so every navigation of the page leaves the address bar without it.
/** En una página de búsqueda: ella misma mientras su filtro siga puesto; si cambia, el directorio. */
function searchLocation(params: Record<string, string>) {
  if (!props.landing) return { query: params }
  const { path, query } = landingLocation(props.landing, RENTALS_HUB_PATH, params)
  return { path: localePath(path), query }
}
/** `confirmed`: el panel se envió, y con él los filtros propios de lo que ya no se ofrece. */
function navigate(
  params: Record<string, string>,
  nextView: string = view.value,
  confirmed = false
) {
  const { params: addressBar, reference } = splitRentalReference(params)
  return rentalReference.navigate(
    searchLocation({
      ...addressBar,
      ...(nextView === 'mapa' ? { view: 'mapa' } : {}),
      ...closed?.forNext(confirmed),
    }),
    reference
  )
}
function focusSearchResults() {
  // A pantalla completa los resultados SON el mapa: el foco vuelve a su barra y nada se mueve.
  if (mapFullscreen.value) {
    document
      .querySelector<HTMLElement>('[data-testid="rental-map-filters"]')
      ?.focus({ preventScroll: true })
    return
  }
  const results = document.getElementById('rental-results')
  results?.focus({ preventScroll: true })
  results?.scrollIntoView({ block: 'start', behavior: 'instant' })
}
async function applySearch(next: RentalQuery, confirmed = false) {
  const closingMobileFilters = mobileFiltersOpen.value
  if (closingMobileFilters) {
    filtersApplied = true
    mobileFiltersOpen.value = false
  }
  await navigate(rentalQueryToParams({ ...next, page: 1 }), view.value, confirmed)
  // The dialog restores focus after its closing animation; the sidebar stays on screen.
  if (!closingMobileFilters) {
    await nextTick()
    focusSearchResults()
  }
}
async function clearFilters() {
  closed?.clear()
  await navigate({}, view.value, true)
  await nextTick()
  focusSearchResults()
}
function removeFilter(keys: string[]) {
  const own = closed?.chips.value.find(chip => keys.includes(chip.key))
  if (own) {
    closed?.apply({ [own.key]: '' })
    return
  }
  const type = keys.find(key => key.startsWith('type:'))?.slice(5)
  if (type) {
    void navigate(
      rentalQueryToParams({
        ...query.value,
        types: query.value.types.filter(value => value !== type),
        type: '',
        page: 1,
      })
    )
    return
  }
  const params = Object.fromEntries(
    Object.entries(navigationParams.value).filter(([key]) => ![...keys, 'page'].includes(key))
  )
  void navigate(params)
}
const quickFilters = computed(() =>
  rentalQuickFilters(query.value).filter(key => !closed || !RENTAL_CLOSED_FIELDS_OUT.includes(key))
)
function applyQuickFilter(key: RentalQuickFilter) {
  applySearch({ ...query.value, ...rentalQuickPatch(key) })
}
function changeSort(sort: RentalQuery['sort']) {
  if (sort === 'distancia' && !referencePoint.value) {
    // Todavía no hay orden nuevo: lo pone `applyReference` cuando se elige el punto.
    closed?.reset()
    void startPointSelection()
    return
  }
  applySearch({ ...query.value, sort })
}
function changeView(next: string) {
  void navigate(navigationParams.value, next)
}
function changeViewMode(next: string) {
  if (next === 'mapa') {
    changeView('mapa')
    return
  }
  layout.value = normalizeRentalLayout(next)
  writeRentalLayout(layout.value)
  if (view.value === 'mapa') changeView('lista')
}
async function onPageChange(page: number) {
  await navigate(rentalQueryToParams({ ...query.value, page }))
  scrollToPageTop('rental-results')
}
function paginationLinkProps(props: Record<string, unknown>, page: number | null) {
  const enabled = page !== null && page >= 1 && page <= pageCount.value && !props.disabled
  return {
    ...props,
    variant: 'text' as const,
    // A real link, so never with the point: crawlers, new tabs and session tools read it as is.
    href: enabled
      ? router.resolve(
          searchLocation({
            ...rentalQueryToParams({ ...query.value, page }, { includeReference: false }),
            ...closed?.applied(),
          })
        ).href
      : undefined,
    // Keep native link behavior for new tabs and crawlers; ordinary clicks retain scroll context.
    onClick: (event: MouseEvent) => {
      if (
        !enabled ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return
      event.preventDefault()
      void onPageChange(page)
    },
  }
}
const neighborhoodOverride = ref<RentalFacetValue[] | null>(null)
const neighborhoodFacets = computed(
  () => neighborhoodOverride.value ?? data.value?.facets.neighborhoods ?? []
)
let neighborhoodRequest = 0
const track = useTrack()
watch(requestKey, (next, prev) => {
  neighborhoodRequest++
  neighborhoodOverride.value = null
  // Qué filtro se tocó, por nombre, y el valor sólo si es una opción de una lista fija; y el orden,
  // si cambió (utils/directoryFilterTracking.ts). La carga de la página no llega acá: el watcher
  // sólo corre cuando la búsqueda cambia.
  const before = JSON.parse(prev) as Record<string, string>
  const after = JSON.parse(next) as Record<string, string>
  trackFilterChanges(track, 'alquileres', before, after, { values: RENTAL_TRACKED_VALUES })
  trackSortChange(
    track,
    'alquileres',
    before.sort ?? RENTAL_DEFAULT_SORT,
    after.sort ?? RENTAL_DEFAULT_SORT,
    RENTAL_TRACKED_SORTS
  )
})
async function loadNeighborhoods(department: string) {
  const request = ++neighborhoodRequest
  if (department === query.value.department) {
    neighborhoodOverride.value = null
    return
  }
  neighborhoodOverride.value = []
  try {
    // Only the counts: this reads the barrio list and nothing else.
    const result = await $fetch<Pick<RentalsResponse, 'facets'>>(api, {
      query: { department, parts: 'facets' },
    })
    if (request === neighborhoodRequest) neighborhoodOverride.value = result.facets.neighborhoods
  } catch {
    if (request === neighborhoodRequest) notify(t('error'))
  }
}
/** «Punta del Este», no los veinte barrios que la forman (utils/propertyMacroZones.ts). */
const zoneName = (neighborhoods: string[]) =>
  PROPERTY_MACRO_ZONES.find(zone => zone.neighborhoods.join() === neighborhoods.join())?.name
const filterChips = computed(() => {
  const q = query.value
  // `verbatim`: el texto es un nombre propio o lo que escribió el lector, y la traducción por
  // máquina no lo toca (sin esto «Durazno» salía «Peach» en inglés).
  const chips: Array<{ key: string; keys: string[]; label: string; verbatim?: boolean }> = []
  const add = (key: string, label: string, keys = [key], verbatim = false) =>
    chips.push({ key, keys, label, verbatim })
  if (q.department)
    add(
      'department',
      q.department,
      ['department', 'neighborhood', 'neighborhoods', 'sinBarrios'],
      true
    )
  if (q.neighborhoods.length)
    add(
      'neighborhoods',
      zoneName(q.neighborhoods) ?? q.neighborhoods.join(', '),
      ['neighborhood', 'neighborhoods'],
      true
    )
  if (q.excludeNeighborhoods?.length)
    add('sinBarrios', t('without', { items: q.excludeNeighborhoods.join(', ') }))
  for (const type of q.types) add(`type:${type}`, typeLabel(type))
  if (q.excludeTypes?.length)
    add('sinTipos', t('without', { items: q.excludeTypes.map(typeLabel).join(', ') }))
  if (q.sharedLiving)
    add('residencias', t(q.sharedLiving === 'solo' ? 'sharedLivingOnly' : 'sharedLivingHideChip'))
  if (q.sinceDays)
    add('dias', q.sinceDays === 1 ? t('sinceYesterday') : t('sinceLastDays', { n: q.sinceDays }))
  if (q.priceDropped) add('bajo', t('priceDroppedChip'))
  if (q.q) add('q', q.q, ['q'], true)
  if (q.agency) add('agency', agencyName.value || t('selectedAgency'))
  if (q.bedrooms !== null)
    add(
      'bedrooms',
      q.bedrooms === 0
        ? t('studio')
        : q.bedroomsExact
          ? t('bedroomCount', { n: q.bedrooms }, q.bedrooms)
          : t('bedroomsAtLeast', { n: q.bedrooms }),
      ['bedrooms', 'bedroomsExact']
    )
  // Etiquetas propias y no las del formulario: «Presupuesto mensual máximo ($): 35.000» se llevaba un
  // renglón entero del teléfono.
  for (const [key, value] of Object.entries({
    bathrooms: q.bathrooms,
    areaMin: q.areaMin,
    areaMax: q.areaMax,
    priceMin: q.priceMin,
    priceMax: q.priceMax,
    monthlyMax: q.monthlyMax,
    expensesMax: q.expensesMax,
  })) {
    if (value !== null) add(key, t(`chip-${key}`, { n: numberFormat(value) }))
  }
  for (const [key, active, label] of [
    ['pets', q.pets, 'pets'],
    ['parking', q.parking, 'parking'],
    ['furnished', q.furnished, 'furnished'],
    ['sinMuebles', q.unfurnished ?? false, 'unfurnished'],
    ['dueno', q.owner, 'owner'],
    ['gc', q.withExpenses, 'expensesKnown'],
    ['sinNoche', q.hideStayPrices ?? false, 'hideStayPrices'],
    ['multi', q.multi, 'multi'],
  ] as const) {
    if (active) add(key, t(label))
  }
  if (q.term) add('plazo', t(q.term === 'invernal' ? 'termWinter' : 'termAnnual'))
  if (q.currency) add('currency', q.currency)
  if (q.availability !== 'all')
    add(
      'availability',
      availabilityCopy.value[q.availability === 'hide_multiple' ? 'chipMultiple' : 'chipAny']
    )
  if (q.source) add('source', sourceLabel(q.source))
  if (q.excludeSources?.length)
    add('sinPortales', t('without', { items: q.excludeSources.map(sourceLabel).join(', ') }))
  if (q.excludeWords?.length)
    add('sinPalabras', t('without', { items: q.excludeWords.map(word => `«${word}»`).join(', ') }))
  if (q.guarantees.length) add('garantia', q.guarantees.map(g => t(g)).join(', '))
  if (q.amenities.length)
    add(
      'comodidades',
      `${t('amenities')}: ${q.amenities.map(value => t(`amenity-${value}`)).join(', ')}`
    )
  if (q.sedes.length) add('sedes', `${t('nearby')} · ${q.radioKm} km`, ['sedes', 'radio'])
  if (q.servicios?.length) {
    // Bare selections (older links, the MCP) still read as "the best third"; bounded ones say the bound.
    const third = q.servicios.filter(selection => selection.max === null)
    const bounded = q.servicios.filter(selection => selection.max !== null)
    add(
      'servicios',
      [
        third.length
          ? t('serviceChips', {
              items: third.map(({ attribute }) => t(`serviceChip-${attribute}`)).join(', '),
            })
          : '',
        ...bounded.map(({ attribute, max }) =>
          t(`serviceMax-${attribute}`, {
            n: new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(max!),
          })
        ),
      ]
        .filter(Boolean)
        .join(' · ')
    )
  }
  return chips
})
/** Los de la búsqueda, con los propios de lo que ya no se ofrece adelante. */
const chips = computed(() => [
  ...(closed?.chips.value ?? []).map(({ key, label }) => ({ key, label, keys: [key as string] })),
  ...filterChips.value,
])

// The map never requests thousands of points while the user is browsing the list.
const mapParams = computed(() => {
  const params = { ...requestParams.value }
  delete params.page
  delete params.perPage
  return params
})
const mapKey = computed(() => JSON.stringify(mapParams.value))
const {
  data: mapData,
  pending: mapPending,
  error: mapError,
  execute: loadMap,
} = await useAsyncData<RentalMapResponse>(
  closed ? 'rental-directory-closed-map' : `rental-directory-map:${props.landing?.path ?? ''}`,
  () =>
    $fetch<RentalMapResponse>(`${api}/mapa`, { query: availability.withRevision(mapParams.value) }),
  { server: false, immediate: false }
)
watch([view, mapKey], () => {
  void closeMapProperty(false)
  if (view.value === 'mapa') void loadMap()
})
const sedeCentro = computed(() => {
  if (query.value.sedes.length !== 1) return null
  const sede = MUTUALISTA_SEDES.find(s => s.osmId === query.value.sedes[0])
  return sede ? { lat: sede.lat, lng: sede.lng } : null
})
const mapMarkers = computed(() =>
  (mapData.value?.points ?? []).map(point => ({
    origin: 'alquiler',
    id: point.key,
    // El precio va escrito en el punto: es lo que se compara en un mapa de alquileres, y con
    // puntos mudos había que tocar cada uno para leerlo.
    label: rentalTight(rentalMoney(point.price, point.currency, locale.value)),
    name: point.neighborhood || t('rent'),
    dept: point.neighborhood || '',
    locality: '',
    address: point.neighborhood || '',
    phone: '',
    hours: '',
    lat: point.lat,
    lng: point.lng,
    // No advert link on the point: `popups` is off and the detail panel carries it.
    mapUrl: '',
    source: 'alquileres',
  }))
)
// Dónde busca la búsqueda: si cambia, el mapa vuelve a encuadrar; si cambia otra cosa (el precio,
// los dormitorios), la cámara se queda donde el visitante la dejó.
const mapFitKey = computed(() => {
  const { department, neighborhood, neighborhoods, sinBarrios, sedes, radio } = mapParams.value
  return JSON.stringify([department, neighborhood, neighborhoods, sinBarrios, sedes, radio])
})
// Y dentro de qué caja: el departamento elegido o el país. Un aviso con el pin a 400 km de donde
// dice estar se dibuja igual, pero no decide el encuadre.
const mapFitBox = computed(() => uruguayFitBox(mapParams.value.department))
const mapSummary = computed(() => {
  const map = mapData.value
  if (!map) return ''
  const coverage = t('mapCoverage', {
    located: numberFormat(map.located),
    total: numberFormat(map.total),
  })
  return map.shown < map.located
    ? `${coverage} ${t('mapLimit', { n: numberFormat(map.shown) })}`
    : coverage
})
// Mapa a pantalla completa: los filtros pasan a ser popup en cualquier ancho (ver SearchFilters
// arriba) y el foco y el scroll de la página dejan de moverse.
const mapFullscreen = ref(false)
function onMapFullscreen(value: boolean) {
  mapFullscreen.value = value
  // En escritorio, al salir, los filtros vuelven a ser la columna: no queda un popup a medio abrir.
  if (!value && !smAndDown.value) mobileFiltersOpen.value = false
}
function leaveMapForList(exit: () => void) {
  exit()
  changeView('lista')
}
const rentalMap = ref<{
  frameElement: () => HTMLElement | null
  getCenter: () => { lat: number; lng: number } | null
  focusPoint: (point: { lat: number; lng: number }) => void
  focusMarker: (id: string) => boolean
  revealMarker: (
    id: string,
    padding: { top: number; right: number; bottom: number; left: number }
  ) => void
} | null>(null)
const referencePoint = computed(() =>
  query.value.refLat !== null && query.value.refLng !== null
    ? { lat: query.value.refLat, lng: query.value.refLng }
    : null
)
const pickingPoint = ref(false)
const draftPoint = ref<{ lat: number; lng: number } | null>(null)
const draftPointLabel = ref('')
const pointError = ref(false)
const mapReady = ref(false)
function onReferenceMapReady() {
  mapReady.value = true
  // Address suggestions can arrive before the lazy map has finished initializing.
  if (pickingPoint.value && draftPoint.value) rentalMap.value?.focusPoint(draftPoint.value)
}
watch(rentalMap, () => {
  mapReady.value = false
})
watch(view, () => {
  pickingPoint.value = false
})
async function startPointSelection() {
  await closeMapProperty(false)
  await navigate(navigationParams.value, 'mapa')
  draftPoint.value = referencePoint.value
  draftPointLabel.value = query.value.refLabel
  pointError.value = false
  pickingPoint.value = true
  await nextTick()
  document
    .querySelector('.rentals-map__point-controls')
    ?.scrollIntoView({ block: 'start', behavior: 'instant' })
}
function selectReferencePoint(point: { lat: number; lng: number }) {
  if (!pickingPoint.value) return
  const next = normalizeRentalQuery({ refLat: point.lat, refLng: point.lng })
  pointError.value = next.refLat === null || next.refLng === null
  draftPoint.value = pointError.value ? null : { lat: next.refLat!, lng: next.refLng! }
  draftPointLabel.value = ''
}
function selectReferenceAddress(point: { lat: number; lng: number; label: string }) {
  selectReferencePoint(point)
  if (!draftPoint.value) return
  draftPointLabel.value = point.label
  rentalMap.value?.focusPoint(draftPoint.value)
}
function clearDraftReference() {
  draftPoint.value = null
  draftPointLabel.value = ''
  pointError.value = false
}
function useMapCenter() {
  const point = rentalMap.value?.getCenter()
  if (point) selectReferencePoint(point)
}
function cancelPointSelection() {
  pickingPoint.value = false
  draftPoint.value = null
  draftPointLabel.value = ''
  pointError.value = false
}
async function applyReference() {
  if (!draftPoint.value) return
  const next = {
    ...query.value,
    refLat: draftPoint.value.lat,
    refLng: draftPoint.value.lng,
    refLabel: draftPointLabel.value,
    sort: 'distancia' as const,
    page: 1,
  }
  cancelPointSelection()
  closed?.useOwnSort()
  // Back to the list, sorted from the point; the point itself goes to the entry's state.
  await navigate(rentalQueryToParams(next), 'lista')
  await nextTick()
  focusSearchResults()
}
function removeReference() {
  cancelPointSelection()
  void applySearch({
    ...query.value,
    refLat: null,
    refLng: null,
    refLabel: '',
    sort: query.value.sort === 'distancia' ? RENTAL_DEFAULT_SORT : query.value.sort,
    page: 1,
  })
}
function distanceLabel(distance: number | null | undefined) {
  if (typeof distance !== 'number' || !Number.isFinite(distance)) return t('distanceUnknown')
  const km = new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(distance)
  return distance < 0.1 ? t('distanceVeryNear') : t('distanceFromPoint', { km })
}
const mapFrame = ref<HTMLElement | null>(null)
const selectedMapKey = ref<string | null>(null)
const selectedMapPoint = computed(
  () => mapData.value?.points.find(point => point.key === selectedMapKey.value) ?? null
)
const mapDetail = shallowRef<RentalPropertyDetailResponse | null>(null)
const mapDetailPending = ref(false)
const mapDetailError = ref<'unavailable' | 'failed' | null>(null)
let mapDetailRequest: AbortController | null = null
// One full property is fetched on selection; the other map points remain lightweight.
async function selectMapProperty(marker: { id: string }) {
  if (pickingPoint.value) {
    const point = mapData.value?.points.find(point => point.key === marker.id)
    if (point) selectReferencePoint({ lat: point.lat, lng: point.lng })
    return
  }
  if (mapPending.value || !mapData.value?.points.some(point => point.key === marker.id)) return
  if (selectedMapKey.value === marker.id && (mapDetailPending.value || mapDetail.value)) return
  // Keep map context visible above the mobile sheet, and desktop actions inside the viewport.
  // Full screen already is the whole viewport, and the page under it must not move.
  if (!mapFullscreen.value)
    mapFrame.value?.scrollIntoView({
      block: smAndDown.value ? 'start' : 'nearest',
      behavior: 'instant',
    })
  mapDetailRequest?.abort()
  const request = new AbortController()
  mapDetailRequest = request
  selectedMapKey.value = marker.id
  mapDetail.value = null
  mapDetailError.value = null
  mapDetailPending.value = true
  try {
    const detail = await $fetch<RentalPropertyDetailResponse>(
      `/api/rentals/propiedad/${encodeURIComponent(marker.id)}`,
      { query: galleryParams.value, signal: request.signal, retry: 0 }
    )
    if (mapDetailRequest === request) mapDetail.value = detail
  } catch (error) {
    if (mapDetailRequest === request && !request.signal.aborted) {
      mapDetailError.value =
        (error as { statusCode?: number }).statusCode === 404 ? 'unavailable' : 'failed'
    }
  } finally {
    if (mapDetailRequest === request) {
      mapDetailPending.value = false
      await nextTick()
      if (mapDetailRequest === request) revealSelectedMapProperty()
    }
  }
}
function revealSelectedMapProperty() {
  // The map's own frame: the page's frame while embedded, the full-screen layer otherwise.
  const frameElement = rentalMap.value?.frameElement() ?? mapFrame.value
  const frame = frameElement?.getBoundingClientRect()
  const panel = frameElement?.querySelector('.rental-map-detail')?.getBoundingClientRect()
  if (!frame || !panel || !selectedMapKey.value) return
  // In full screen the bar covers the top of the map: the point has to clear it too.
  const bar = frameElement?.querySelector('.rental-map-bar')?.getBoundingClientRect()
  const top = bar ? bar.bottom - frame.top + 28 : 28
  // Reserve room for the whole marker, not only its centre: a price pill is about 80px wide.
  if (smAndDown.value) {
    if (panel.top - frame.top < top + 52) return
    rentalMap.value?.revealMarker(selectedMapKey.value, {
      top,
      right: 48,
      bottom: Math.max(28, frame.bottom - panel.top + 28),
      left: 66,
    })
  } else {
    rentalMap.value?.revealMarker(selectedMapKey.value, {
      top,
      right: Math.max(48, frame.right - panel.left + 48),
      bottom: 28,
      left: 66,
    })
  }
}
async function closeMapProperty(restoreFocus = true) {
  const key = selectedMapKey.value
  mapDetailRequest?.abort()
  mapDetailRequest = null
  selectedMapKey.value = null
  mapDetail.value = null
  mapDetailError.value = null
  mapDetailPending.value = false
  if (restoreFocus && key) {
    await nextTick()
    if (!rentalMap.value?.focusMarker(key)) mapFrame.value?.focus({ preventScroll: true })
  }
}
// En el celular el detalle es una hoja sobre el mapa: Atrás la cierra (y el foco vuelve al
// marcador, como con la cruz) en vez de dejar la vista del mapa. Si se va la página («Ver ficha»,
// cambiar de vista) se cierra sin mover el foco. En escritorio es un panel al costado: no se apila.
useOverlayHistory(() => selectedMapKey.value !== null, {
  close: reason => void closeMapProperty(reason === 'back'),
  enabled: smAndDown,
})
let mapVisibility: IntersectionObserver | null = null
watch(mapFrame, frame => {
  mapVisibility?.disconnect()
  // The map went away (an error, the list view): so did its full screen, and on a desktop the
  // filters that were open over it go back to being the column.
  if (!frame) {
    mapFullscreen.value = false
    if (!smAndDown.value) mobileFiltersOpen.value = false
    return
  }
  mapVisibility = new IntersectionObserver(([entry]) => {
    // A mobile sheet should not follow the user into coverage, saved items or the footer. In full
    // screen the map is the whole viewport wherever the page's own frame happens to be.
    if (!entry?.isIntersecting && !mapFullscreen.value) void closeMapProperty(false)
  })
  mapVisibility.observe(frame)
})
watch(mapError, error => {
  if (error) void closeMapProperty(false)
})
// Esc a pantalla completa: primero cierra el panel del aviso, y recién el siguiente sale de la
// pantalla completa. A pantalla completa el mapa vive en <body>, así que la tecla no pasa por el
// marco de la página (que es quien cierra el panel con el mapa embebido). Va en captura: el mapa
// escucha la misma tecla en window y mira `defaultPrevented`.
function onMapEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !mapFullscreen.value || !selectedMapKey.value) return
  if (document.querySelector('.v-dialog.v-overlay--active, .v-menu.v-overlay--active')) return
  event.preventDefault()
  void closeMapProperty()
}
const numberFormat = (value: number) => rentalNumber(value, locale.value)
const dateLabel = (value: string) => rentalReadingDate(value, locale.value) ?? t('unknown')
const sourceLabel = (source: string) =>
  RENTAL_SOURCE_LABEL[source as keyof typeof RENTAL_SOURCE_LABEL] ?? source
const typeLabel = (type: string) => t(rentalTypeMessage(type))
const displayOffer = (property: RentalProperty) => property.matchingOffer ?? property.offers[0]
// Las fotos que la lista no mandó, con los filtros de la búsqueda. La misma lectura sirve al
// carrusel que llega al final de sus fotos y a la vista rápida (caché compartido).
// La copia de una que ya no se ofrece se pide sola, por su clave.
const galleryParams = computed(() => (closed ? {} : availability.withRevision(mapParams.value)))
const gallerySource = (property: RentalListItem) => ({
  kind: 'rental' as const,
  key: property.key,
  params: galleryParams.value,
})

// Vista rápida (components/rentals/QuickView.vue): mirar un aviso no debería costar una
// navegación. La búsqueda, el scroll y los filtros siguen ahí cuando se cierra, y la ficha completa
// queda a un toque. Se guarda QUÉ aviso está abierto (su clave) y no su posición: la lista cambia
// con el popup abierto (un reporte con el filtro en «ocultar», la ventana del scroll, una recarga)
// y la misma posición pasaría a ser otro aviso, con su corazón y su reporte, sin avisar.
const quickKey = ref<string | null>(null)
// Modo repaso (docs/app/MODO_REPASO.md): los avisos que esta persona ocultó salen de la lista, y
// desde la vista rápida se ocultan y se guardan (en los favoritos de siempre).
const review = useListingReview<RentalListItem>({
  feed: 'alquileres',
  all: () => feed.items,
  total: () => data.value?.total,
  keyOf: property => property.key,
  current: quickKey,
  snapshot: property => ({
    key: property.key,
    title: property.title,
    price: rentalMoney(property.price, property.currency, locale.value),
    picture: rentalCardPhotoRefs(property)[0]?.url ?? null,
    meta: [
      property.neighborhood || property.department,
      property.bedrooms !== null
        ? t('reviewBedrooms', { n: property.bedrooms }, property.bedrooms)
        : '',
    ]
      .filter(Boolean)
      .join(' · '),
  }),
  isSaved: key => isFavorite(key),
  setSaved: (property, value) => {
    if (isFavorite(property.key) !== value) toggleFavorite(property)
    return isFavorite(property.key) === value
  },
})
const { hidden, visible: visibleItems, total: quickTotal, index: quickIndex } = review
const quickViewUsed = ref(false)
/** La foto del carrusel que se tocó: la vista rápida abre ahí, y no en la primera. */
const quickPhoto = ref(0)
function openQuickView(key: string, photo = 0) {
  if (!review.isVisible(key)) return
  quickPhoto.value = photo
  quickViewUsed.value = true
  quickKey.value = key
  track('quick_view', { feed: 'alquileres' })
}
// Pasar a otro aviso con las flechas lo abre en su primera foto.
watch(quickKey, (next, previous) => {
  if (next !== null && previous !== null) quickPhoto.value = 0
})
// Otra búsqueda es otra lista.
watch(feedResetKey, () => {
  quickKey.value = null
})
const quickDistance = (property: RentalListItem) =>
  typeof property.distanceKm === 'number' ? distanceLabel(property.distanceKm) : ''
// Al cerrar, la lista queda parada en el último aviso que se miró y el foco vuelve a su tarjeta.
function onQuickViewClosed(key: string) {
  const card = findCard(key)
  if (!card) {
    // El aviso ya no está en la lista (se reportó con el filtro en «ocultar»): el foco va a los
    // resultados, sin mover la página, en vez de perderse en el body.
    document.getElementById('rental-results')?.focus({ preventScroll: true })
    return
  }
  card.scrollIntoView({ block: 'nearest' })
  card
    .querySelector<HTMLElement>('[data-testid="rental-card-quick"]')
    ?.focus({ preventScroll: true })
}

const saved = ref(emptyRentalSaved())
const showSaved = ref(false)
const savedTab = ref<'favorites' | 'searches'>('favorites')
const snackbar = ref(false)
const feedback = ref('')
function notify(message: string) {
  feedback.value = message
  snackbar.value = true
}
function persist() {
  if (!writeRentalSaved(saved.value)) notify(t('storageError'))
}
function saveSearch() {
  const label = filterChips.value.map(chip => chip.label).join(' · ') || t('country')
  // Saved like a shared link, filters only: saveRentalSearch drops the point, which is this tab's
  // session and nothing keeps after that (utils/rentalReference.ts).
  const next = saveRentalSearch(saved.value, label, query.value)
  if (
    saved.value.searches.some(
      search => !next.searches.some(candidate => candidate.id === search.id)
    )
  ) {
    notify(t('searchLimit'))
    savedTab.value = 'searches'
    showSaved.value = true
    return
  }
  saved.value = next
  // Guardar no tapa los resultados: la búsqueda queda en la pestaña que se va a abrir.
  savedTab.value = 'searches'
  notify(t('searchSaved'))
  persist()
}
function removeSearch(id: string) {
  saved.value = removeRentalSearch(saved.value, id)
  persist()
}
function removeFavorite(key: string) {
  saved.value = removeRentalFavorite(saved.value, key)
  persist()
}
/** Deshacer: el panel devuelve el estado de antes de quitar. */
function restoreSaved(state: typeof saved.value) {
  saved.value = state
  persist()
}
function toggleFavorite(property: RentalPublicProperty, rate = usdUyu.value) {
  if (!isFavorite(property.key) && saved.value.favorites.length >= RENTAL_SAVED_FAVORITE_LIMIT) {
    notify(t('favoriteLimit'))
    savedTab.value = 'favorites'
    showSaved.value = true
    return
  }
  saved.value = toggleRentalFavorite(saved.value, property, rate)
  persist()
}
const isFavorite = (key: string) => saved.value.favorites.some(item => item.key === key)

/** Los guardados de la vista rápida son los favoritos de siempre, con su comparación. */
function showSavedFromQuickView() {
  quickKey.value = null
  savedTab.value = 'favorites'
  showSaved.value = true
}
function openSavedSearch(params: Record<string, string>) {
  // Una búsqueda guardada es de lo que se ofrece hoy: desde la página de lo cerrado, vuelve allá.
  if (closed) {
    void rentalReference.navigate({ path: localePath(RENTALS_HUB_PATH), query: params }, null)
    return
  }
  void navigate(rentalQueryToParams(normalizeRentalQuery(params)))
}
async function shareSearch() {
  try {
    await navigator.clipboard.writeText(window.location.href)
    notify(t('copied'))
  } catch {
    notify(t('copyError'))
  }
}
const onStorage = (event: StorageEvent) => {
  if (event.key === RENTAL_SAVED_STORAGE_ID || event.key === null) saved.value = readRentalSaved()
  if (event.key === RENTAL_LAYOUT_STORAGE_KEY || event.key === null)
    layout.value = readRentalLayout()
}
availability.watchChanges(async () => {
  await refresh()
  if (view.value === 'mapa') {
    const selected = selectedMapKey.value
    await loadMap()
    if (selected && mapData.value?.points.some(point => point.key === selected)) {
      mapDetail.value = null
      await selectMapProperty({ id: selected })
    } else if (selected) {
      await closeMapProperty(false)
      focusSearchResults()
    }
  } else if (query.value.availability !== 'all' && quickKey.value === null) {
    // Con la vista rápida abierta no se le saca el foco: el reporte se hizo desde adentro.
    focusSearchResults()
  }
})
onMounted(() => {
  saved.value = readRentalSaved()
  layout.value = readRentalLayout()
  window.addEventListener('storage', onStorage)
  window.addEventListener('keydown', onMapEscape, true)
  if (view.value === 'mapa') void loadMap()
})
onBeforeUnmount(() => {
  window.removeEventListener('storage', onStorage)
  window.removeEventListener('keydown', onMapEscape, true)
  mobileBarObserver?.disconnect()
  mapDetailRequest?.abort()
  mapVisibility?.disconnect()
})
// The family's root (utils/rentalFamily): «Inicio … Alquileres en Uruguay», here with the
// directories hub between them because this page is the one listed there.
const breadcrumbs = computed(() => [
  { title: globalT('inicio'), to: localePath('/') },
  { title: globalT('nav.directorios'), to: localePath(DIRECTORIOS_HUB.path) },
  ...(props.landing
    ? [
        { title: globalT('nav.alquileres'), to: localePath(RENTALS_HUB_PATH) },
        { title: props.landing.name, disabled: true },
      ]
    : [{ title: globalT('nav.alquileres'), disabled: true }]),
])
const externalPortals = [
  { name: 'Gallito', url: 'https://www.gallito.com.uy/inmuebles/alquiler' },
  { name: 'BuscandoCasa', url: 'https://www.buscandocasa.com/' },
  { name: 'Casasweb', url: 'https://casasweb.com/' },
  { name: 'Inmuebles El País', url: 'https://inmuebles.elpais.com.uy/' },
]
if (closed) {
  // El título, la canónica, las migas y los datos estructurados son de components/closed/Page.vue.
} else if (props.landing) {
  useSearchLandingSeo({
    landing: props.landing,
    directory: { label: globalT('nav.alquileres'), path: RENTALS_HUB_PATH },
    tag: 'ALQUILERES',
    total: () => total.value,
    failed: () => !!error.value,
    items: () =>
      items.value.map(property => ({
        name: property.title,
        path: rentalPropertyPath(property.key),
      })),
  })
} else {
  const catalogBaseUrl = computed(
    () => `https://cambio-uruguay.com${localePath('/alquileres-uruguay')}`
  )
  const indexPage = computed(() => rentalCatalogIndexPage(route.query, pageCount.value))
  const canonicalUrl = computed(() => rentalCatalogCanonical(catalogBaseUrl.value, indexPage.value))
  const seoMetadata = computed(() => rentalCatalogMetadata(locale.value, indexPage.value ?? 1))
  const catalogIndexable = computed(
    () => indexPage.value !== null && !error.value && items.value.length > 0
  )
  const catalogList = computed(() =>
    catalogIndexable.value && !pending.value && view.value === 'lista'
      ? rentalCatalogItemList(
          items.value.map(property => ({
            name: property.title,
            url: `https://cambio-uruguay.com${rentalPropertyPath(property.key)}`,
            image: failedImages.has(property.key) ? null : displayOffer(property)?.image,
          })),
          canonicalUrl.value,
          query.value.page,
          data.value?.perPage || query.value.perPage
        )
      : undefined
  )
  const catalogLocaleHead = useLocaleHead({ key: 'id' })
  defineOgImageComponent('Cambio', {
    title: () => t('title'),
    subtitle: () => t('subtitle'),
    tag: 'ALQUILERES',
  })
  useSeoMeta({
    title: () => seoMetadata.value.title,
    description: () => seoMetadata.value.description,
    ogTitle: () => seoMetadata.value.title,
    ogDescription: () => seoMetadata.value.description,
    ogType: 'website',
    ogUrl: () => canonicalUrl.value,
    twitterCard: 'summary_large_image',
  })
  useHead(() => ({
    // The schema module otherwise derives its node IDs from route.path, dropping ?page=N.
    templateParams: {
      schemaOrg: { path: canonicalUrl.value.replace('https://cambio-uruguay.com', '') },
    },
    link: [
      { id: 'i18n-can', rel: 'canonical', href: canonicalUrl.value },
      ...rentalCatalogAlternateLinks(catalogLocaleHead.value.link ?? [], indexPage.value),
    ],
    meta: [
      { id: 'i18n-og-url', property: 'og:url', content: canonicalUrl.value },
      {
        name: 'robots',
        content: catalogIndexable.value ? ROBOTS_INDEXABLE : 'noindex, follow',
      },
    ],
  }))
  // Extend the module's existing WebPage node instead of publishing a second competing graph.
  useSchemaOrg([
    defineWebPage({
      '@type': () => (indexPage.value !== null ? 'CollectionPage' : 'SearchResultsPage'),
      name: () => seoMetadata.value.title,
      description: () => seoMetadata.value.description,
      url: () => canonicalUrl.value,
      inLanguage: () => seoMetadata.value.language,
      mainEntity: () => catalogList.value,
    }),
    defineBreadcrumb({
      itemListElement: () => [
        { name: globalT('inicio'), item: `https://cambio-uruguay.com${localePath('/')}` },
        {
          name: globalT('nav.directorios'),
          item: `https://cambio-uruguay.com${localePath(DIRECTORIOS_HUB.path)}`,
        },
        { name: globalT('nav.alquileres'), item: canonicalUrl.value },
      ],
    }),
  ])
}

/*
 * Búsquedas recientes (utils/recentSearches.ts): se recuerdan solas al llegar una respuesta con
 * filtros. Sin el punto de referencia, que es la ubicación de la persona y no se guarda (la misma
 * regla que «Guardar búsqueda», utils/rentalSaved.ts).
 *
 * Va al FINAL del setup a propósito: el watch es inmediato y lee `filterChips`, cuyo cuerpo usa
 * `numberFormat`, `sourceLabel` y `typeLabel`, declaradas más abajo de donde vivía antes. Ahí,
 * una búsqueda con filtros reventaba el setup (TDZ) y la página quedaba sin listado: 20 specs
 * e2e de alquileres lo vieron en el borrador de #568.
 */
const recent = useRecentSearches('alquileres')
watch(
  () => [pending.value, data.value, filterChips.value] as const,
  () => {
    if (closed || pending.value || error.value || !data.value || !filterChips.value.length) return
    recent.remember({
      params: rentalQueryToParams(query.value, { includeReference: false }),
      label: filterChips.value.map(chip => chip.label).join(' · '),
      total: data.value.total,
    })
  },
  { immediate: true }
)
</script>

<style scoped>
.rentals-empty__actions {
  display: flex;
  justify-content: center;
  flex-wrap: wrap;
  gap: 12px;
}
.rentals-empty__actions :deep(.v-btn) {
  height: auto;
  min-height: 44px;
  max-width: 100%;
  padding-block: 8px;
}
.rentals-empty__actions :deep(.v-btn__content) {
  white-space: normal;
}

.rentals {
  /* El directorio es sidebar + grilla: con 1280 fijos un monitor de 2560 mostraba 2 tarjetas y
     media pantalla vacía. El tope ya no va acá: es el marco de 2200 del layout (`wide`), que
     contiene también al riel, así el aire sobrante queda parejo a los dos lados. */
}
.rentals--mobile {
  padding-bottom: 32px;
}
/* Adentro de components/closed/Page.vue, que ya trae el marco y el ancho. */
.rentals.is-closed {
  max-width: none;
  padding: 0;
}
.rentals-content,
.rentals-sidebar {
  min-width: 0;
}
.rentals-sidebar {
  display: none;
}
.rentals-mobile-bar {
  position: sticky;
  top: var(--cu-header-offset);
  z-index: 8;
  display: flex;
  align-items: center;
  gap: 8px;
  /* 4 y no 5: la barra mide 53 con botones de 44 (contrato del e2e: ≤ 72, un renglón). */
  padding: 4px 0;
  background: rgb(var(--v-theme-background));
  transition:
    top var(--cu-header-motion),
    box-shadow 160ms ease-out;
}
/* Pegada sobre la lista: una sombra hacia abajo y no una línea (Quiet Lift de DESIGN.md, con
   dispersión negativa para que no asome por los costados). */
.rentals-mobile-bar.is-stuck {
  box-shadow: 0 6px 16px -10px rgba(0, 0, 0, 0.35);
}
@media (prefers-reduced-motion: reduce) {
  .rentals-mobile-bar {
    transition: none;
  }
}
.rentals-mobile-bar__sentinel {
  height: 0;
}
.rentals-mobile-bar :deep(.v-btn) {
  min-width: 44px;
  min-height: 44px;
  height: 44px;
  padding-inline: 10px;
}
.rentals-mobile-bar > .v-btn:first-child {
  margin-right: auto;
  /* Vuetify's default inline padding, not the bar's 10px: the prepend icon sits
     in a negative margin (height / -9) and at 10px it was 6px from the edge. */
  padding-inline: 16px;
  font-size: 0.875rem;
}
.rentals-mobile-bar :deep(.v-btn) {
  text-transform: none;
  letter-spacing: 0;
}
.rentals-mobile-bar :deep(.rental-alert-trigger) {
  width: 44px;
  flex: 0 0 44px;
}
.rentals-head {
  min-width: 0;
  margin: 12px 0 24px;
}
.rentals-head h1 {
  margin: 0 0 8px;
  /* Rol Headline de DESIGN.md (`cu-section-title`). No Display: ese es el idioma `.hero-title` de
     las landings, y su minimo de 1.55rem parte este titulo en dos lineas a 320px. Medido. */
  letter-spacing: -0.02em;
}
.rentals-lead {
  margin: 0;
  max-width: 75ch;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
.rentals-provenance {
  display: flex;
  flex-wrap: wrap;
  /* Sólo el hueco entre renglones sale de `gap`. El aire horizontal lo pone el
     separador con padding propio: el HTML es `</a><time>` sin nada en el medio,
     así que si `gap` no llega a aplicarse los dos textos quedan literalmente
     pegados ("Fuentes y coberturaActualizado 9/9"). */
  gap: 8px 0;
  margin-top: 12px;
  align-items: center;
  font-size: 0.8rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.76);
}
.rentals-provenance__sep {
  padding-inline: 8px;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
.rentals-provenance a,
.rentals-external a {
  color: rgb(var(--v-theme-link));
  text-underline-offset: 3px;
}
.rentals-chips {
  margin-top: 16px;
}
.rentals-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin: 8px 0 12px;
}
/* Fila de la grilla de avisos a todo el ancho, siempre la primera en escritorio. */
.rentals-quick {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
@media (max-width: 959px) {
  .rentals-chips {
    margin-top: 4px;
  }

  .rentals-quick {
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-bottom: 2px;
    scrollbar-width: none;
  }
  .rentals-quick::-webkit-scrollbar {
    display: none;
  }
  /* Sin barra, nada decía que la fila sigue (937 px en 334 visibles, 4/12/2026). El borde derecho
     se desvanece con una máscara de opacidad, que no pinta ningún color y vale igual en claro y en
     oscuro, y el atajo cortado asoma. El hueco del final (24 + el `gap`) deja el último atajo
     entero fuera del desvanecido cuando la fila llega a su tope. */
  .rentals-quick {
    -webkit-mask-image: linear-gradient(to right, #000 calc(100% - 32px), transparent);
    mask-image: linear-gradient(to right, #000 calc(100% - 32px), transparent);
  }
  /* De derecha a izquierda la fila sigue hacia el otro lado. */
  [dir='rtl'] .rentals-quick {
    -webkit-mask-image: linear-gradient(to left, #000 calc(100% - 32px), transparent);
    mask-image: linear-gradient(to left, #000 calc(100% - 32px), transparent);
  }
  .rentals-quick::after {
    content: '';
    flex: 0 0 24px;
  }
  .rentals-quick .v-chip {
    flex: 0 0 auto;
  }
}
.rentals--mobile .rentals-toolbar {
  margin: 8px 0 12px;
  gap: 8px;
}
/* Las recientes, a 16 px de la barra de filtros; su margen de abajo se funde con el del contador. */
.rentals--mobile .rentals-recent {
  margin-top: 16px;
}
.rentals--mobile .rentals-summary h2 {
  font-size: var(--cu-font-lead);
}
.rentals--mobile .rentals-results {
  scroll-margin-top: 126px;
}
/* Con Tab, el enlace o botón de una tarjeta no puede quedar tapado por la cabecera fija más la
   barra de filtros pegada (64 + 53). */
.rentals--mobile .rentals-grid :deep(:is(a, button)) {
  scroll-margin-top: 128px;
}
.rentals-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  margin: 20px 0;
}
.rentals-summary {
  margin-right: auto;
}
.rentals-summary h2 {
  margin: 0;
}
.rentals-summary p {
  margin: 4px 0 0;
  color: rgba(var(--v-theme-on-surface), 0.76);
  font-size: 0.8rem;
}
.rentals-sort {
  flex: 0 1 210px;
  min-width: 175px;
}
.rentals-results {
  scroll-margin-top: 90px;
}
.rentals-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
}
/* Al cerrar la vista rápida, la tarjeta del último aviso mirado vuelve a la vista debajo de la
   cabecera fija y de la barra de filtros del teléfono, no tapada por ellas. */
.rentals-grid > article.rental-card {
  scroll-margin-block: 128px 16px;
}
.rentals-map {
  border-radius: 12px;
}
.rentals-reference {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 16px;
}
@media (max-width: 959px) {
  .rentals-reference {
    margin-bottom: 8px;
  }
}
.rentals-reference p {
  flex: 0 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}
.rentals-reference > :is(.v-btn, .v-icon) {
  flex: none;
}
.rentals-reference p,
.rentals-map__point-controls p {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.5;
}
.rentals-reference__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin-top: 8px;
}
.rentals-reference .v-btn,
.rentals-reference__actions .v-btn,
.rentals-map__point-controls > .v-btn {
  min-height: 44px;
  text-transform: none;
  letter-spacing: normal;
}
.rentals-map__point-controls {
  padding: 8px 0 12px;
  scroll-margin-top: 132px;
  background: rgb(var(--v-theme-background));
}
.rentals-map__point-controls--picking {
  position: sticky;
  top: calc(var(--cu-header-offset) + 56px);
  transition: top var(--cu-header-motion);
  z-index: 3;
}
.rentals-map .rentals-map__frame--picking {
  height: clamp(240px, 45dvh, 440px);
}
.rentals-map__frame--picking :deep(.leaflet-container) {
  cursor: crosshair;
}
.rentals-map__crosshair {
  /* on-dark */
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  pointer-events: none;
  z-index: 1;
  color: #1565c0;
  background: rgba(255, 255, 255, 0.9);
  border-radius: 4px;
  font-size: 28px; /* glyph */
  line-height: 1;
}
.rentals-map__coverage {
  margin: 0 0 16px;
  font-size: 0.875rem;
}
.rentals-map__frame {
  position: relative;
  height: max(400px, 68vh);
  height: max(400px, 68dvh);
  scroll-margin-top: 100px;
  scroll-margin-bottom: 16px;
}
@media (min-width: 960px) {
  .rentals-map__frame {
    height: min(max(400px, 68dvh), calc(100dvh - 128px));
  }
}
.rentals-empty {
  padding: 40px 20px;
  text-align: center;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  border-radius: 12px;
}
.rentals-empty h3 {
  margin: 16px 0 8px;
}
.rentals-empty p {
  margin: 0 auto 20px;
  max-width: 65ch;
}
.rentals-notes {
  margin-top: var(--cu-section-gap);
  max-width: 78ch;
  /* «Fuentes y cobertura» salta acá: que el título no quede bajo la cabecera fija. */
  scroll-margin-top: 88px;
}
.rentals-notes h2 {
  margin: 0 0 16px;
}
.rentals-notes p {
  margin: 12px 0;
  color: rgba(var(--v-theme-on-surface), 0.8);
  line-height: 1.65;
}
.rentals-coverage {
  margin-top: 24px;
}
.rentals-notes h3 {
  margin: 24px 0 8px;
  font-size: 1rem;
}
.rentals-coverage-sources {
  margin: 20px 0;
}
.rentals-coverage-sources > div {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px 20px;
  padding: 12px 0;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}
.rentals-coverage-sources dt {
  font-weight: 600;
}
.rentals-coverage-sources dd {
  margin: 0;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.rentals-coverage-sources small {
  display: block;
  margin-top: 4px;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.8);
}
@media (max-width: 599px) {
  .rentals-coverage-sources > div {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }
  .rentals-coverage-sources dd {
    text-align: left;
  }
}
.rentals-external {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}
.rentals :deep(a:focus-visible) {
  outline: 3px solid rgb(var(--v-theme-primary));
  outline-offset: 4px;
}
@media (min-width: 960px) {
  .rentals-workspace {
    display: grid;
    /* The rail grows with the screen: at 304px everywhere a 2400px screen left the filters with
       two-line labels next to five columns of cards. */
    grid-template-columns: clamp(304px, 20vw, 400px) minmax(0, 1fr);
    grid-template-areas:
      'filters heading'
      'filters results';
    column-gap: 24px;
    align-items: start;
  }
  .rentals-head {
    grid-area: heading;
    margin: 0 0 12px;
  }
  .rentals-sidebar {
    display: block;
    grid-area: filters;
    position: sticky;
    top: 90px;
  }
  .rentals-content {
    grid-area: results;
    /* Las columnas se cuentan con el ancho de la lista y no con el de la pantalla (abajo). */
    container: rentals-results / inline-size;
  }
}
/* Más columnas a medida que hay ancho, con saltos medidos y no auto-fill. Cada salto entra cuando
   la tarjeta queda >= 320px: 3 × 320 + 2 × 24 = 1008, y así. Por el ancho de la LISTA y no de la
   pantalla: con el riel de anuncios, a 1440 la lista mide 613 px y la regla por pantalla le metía
   tres tarjetas de 188, con «Ver ficha, contacto y servicios» en tres renglones pegados al pie
   (medido en producción el 3/12/2026). Sin riel da lo mismo que antes: a 1440, 3 de ~352; a 1920,
   4 de ~354; a 2560, 5 de ~327. */
@container rentals-results (min-width: 1008px) {
  .rentals-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@container rentals-results (min-width: 1352px) {
  .rentals-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
@container rentals-results (min-width: 1696px) {
  .rentals-grid {
    grid-template-columns: repeat(5, minmax(0, 1fr));
  }
}
@media (min-width: 360px) and (max-width: 959px) {
  .rentals-grid {
    /* Las tarjetas van sin caja (foto arriba): el aire entre avisos es lo que las separa. */
    gap: 32px;
  }
}
/* Abajo de 360 la tarjeta sigue siendo la fila compacta, con caja. */
@media (max-width: 359px) {
  .rentals-grid {
    gap: 16px;
  }
}
@media (max-width: 959px) {
  .rentals-summary {
    flex-basis: 100%;
  }
}
@media (max-width: 599px) {
  .rentals-sort {
    flex: 1;
    min-width: 150px;
  }
  .rentals-toolbar {
    gap: 12px;
  }
  .rentals-tools {
    gap: 0;
  }
}

@media (max-width: 959px) {
  .rentals-head {
    /* 16: la caja de 44 px del enlace de abajo cuelga 12 bajo el texto, así que quedan 16 de aire
       visible entre «Fuentes y cobertura» y la barra de filtros. */
    margin: 8px 0 16px;
  }
  .rentals-breadcrumbs {
    display: none;
  }
  .rentals-provenance {
    margin-top: 4px;
    /* 12 y no 8: si la fecha baja de renglón, arranca donde termina la caja de 44 px del enlace
       (que cuelga 12 px bajo su margen), no 4 px adentro. En un solo renglón no cambia nada. */
    row-gap: 12px;
  }
  .rentals-provenance > a {
    min-height: 44px;
    display: inline-flex;
    align-items: center;
    /* La caja de 44 px se queda (blanco táctil), pero se monta sobre el aire de arriba (el último
       renglón del copete, texto) y de abajo (el margen del encabezado) en vez de empujar los
       resultados 24 px hacia abajo. */
    margin-block: -12px;
  }
  .rentals-mobile-bar > .v-btn {
    flex: 0 0 44px;
    padding-inline: 0;
  }
  .rentals-mobile-bar > .v-btn:first-child {
    flex: 1 1 auto;
    min-width: 0;
    justify-content: flex-start;
    padding-inline: 12px;
  }
  .rentals-mobile-bar > .rentals-mobile-bar__assistant {
    flex: 0 0 auto;
    padding-inline: 12px;
  }
  /* Con filtros puestos la persona ya sabe dónde está: el copete le cede el lugar a los avisos. */
  .is-searching .rentals-lead,
  .rentals .rentals-summary__distance-hint {
    display: none;
  }
  .rentals-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
/* Con filtros el copete no está y esta línea queda al lado de «Compartir»: con tres datos bajaba un
   renglón y el primer aviso arrancaba 32 px más abajo (medido a 360 y 400 px, 27/12/2026). El
   enlace a los alquilados está en el menú de tres puntos. */
@media (max-width: 599px) {
  .is-searching .rentals-provenance > .rentals-provenance__closed {
    display: none;
  }
}
/* Hasta 400 px la barra no da para los dos textos con ícono: «IA» queda sola, y abajo de 360 se va
   (la tarjeta de la IA sigue después del primer aviso). */
@media (max-width: 399px) {
  .rentals-mobile-bar {
    gap: 4px;
  }
  .rentals-mobile-bar > .rentals-mobile-bar__assistant {
    flex-basis: 44px;
    padding-inline: 0;
  }
  .rentals-mobile-bar__assistant :deep(.v-btn__prepend),
  .rentals-provenance :deep(.coverage-link .v-icon) {
    display: none;
  }
}
@media (max-width: 359px) {
  .rentals-mobile-bar > .rentals-mobile-bar__assistant {
    display: none;
  }
}
/* Teléfono: los atajos van después del primer aviso (una sola fila que se desliza): a 320×640 el
   primer precio quedaba a 15 px del borde. Desde 600 hay dos columnas y el aviso solo en su fila
   dejaría un hueco al lado, así que ahí los atajos vuelven arriba, como en la computadora. */
/* Tableta: con la foto a lo ancho, una columna de 900 px daba fotos de 670 px de alto. */
@media (min-width: 600px) and (max-width: 959px) {
  .rentals-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 24px;
  }
}
/* Desde 360 px el enlace y la fecha entran en un renglón; abajo de eso van en columna, como antes
   del 20/11/2026 (cuando la columna regía hasta 599). */
@media (max-width: 359px) {
  .rentals-provenance {
    flex-direction: column;
    align-items: flex-start;
    gap: 0;
  }
  /* En columna sería un renglón más, y nada nuevo empuja el primer precio. */
  .rentals-provenance > .rentals-provenance__closed {
    display: none;
  }
  /* En columna el punto separaría dos renglones, no dos textos. */
  .rentals-provenance__sep {
    display: none;
  }
  /* En columna la caja de 44 px se montaría sobre la fecha: vuelve a ocupar su lugar. */
  .rentals-provenance > a {
    margin-block: 0;
  }
}
/* Teléfono: el primer aviso arriba de los 400 px a 390×844 sin el anuncio automático (medido en
   producción el 20/11/2026: estaba a 504). La cuenta y el orden comparten renglón; la mediana va
   debajo, a todo el ancho. Prefijo `.rentals` para ganarle a `.rentals--mobile …` y a las reglas
   de 599 de `.rentals-sort` / `.rentals-toolbar` sin `!important`. */
@media (max-width: 959px) {
  .rentals .rentals-head h1 {
    margin-bottom: 4px;
  }
  .rentals .rentals-toolbar {
    /* «Mejor oportunidad», el orden con el que abre, entra en un renglón (126 px de texto y 58 de
       relleno y flecha). */
    --rentals-sort-width: 11.75rem;
    display: grid;
    grid-template-columns: minmax(0, 1fr) var(--rentals-sort-width);
    align-items: start;
    gap: 0 8px;
    /* 16 arriba y abajo: la barra, el contador y el primer aviso son tres cosas distintas, y con 8
       se leían como un solo bloque apretado (pedido del dueño, 3/12/2026). */
    margin: 16px 0;
  }
  /* El resumen ocupa el renglón entero y el orden se apoya en su punta derecha; el h2 le deja el
     lugar con su relleno. */
  .rentals .rentals-summary {
    grid-column: 1 / -1;
    grid-row: 1;
    margin-right: 0;
  }
  .rentals .rentals-summary h2 {
    display: flex;
    align-items: center;
    min-height: 44px;
    padding-inline-end: calc(var(--rentals-sort-width) + 8px);
    font-size: 1rem;
    line-height: 1.2;
  }
  .rentals .rentals-summary h2 + p {
    margin-top: 0;
  }
  .rentals .rentals-sort {
    grid-column: 2;
    grid-row: 1;
    min-width: 0;
  }
  .rentals .rentals-sort :deep(.v-field) {
    --v-field-padding-start: 12px;
  }
  /* 44 y no 40: era el único control del teléfono por debajo del blanco táctil. */
  .rentals .rentals-sort :deep(.v-field__input) {
    min-height: 44px;
  }
  /* Sólo el valor mostrado: el <input> sigue en 16 px y iOS no hace zoom al tocarlo. */
  .rentals .rentals-sort :deep(.v-select__selection-text) {
    font-size: 0.875rem;
    /* Un renglón siempre: en dos, el campo crece y pisa la mediana de abajo. */
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .rentals .rentals-sort :deep(.v-select__selection) {
    max-width: 100%;
  }
}
/* Entre 600 y 959 sobra renglón: el orden se ensancha hasta que "Menor costo mensual total" (179 px
   de texto, 58 de relleno y flecha) entra sin cortarse. Abajo de 600 se queda en 11.75rem: más ancho
   partiría la cuenta en tres renglones. */
@media (min-width: 600px) and (max-width: 959px) {
  .rentals .rentals-toolbar {
    --rentals-sort-width: 15rem;
  }
}
@media (max-width: 599px) {
  /* Paso List Text de DESIGN.md: dos renglones desde 320 px (eran tres). */
  .rentals .rentals-lead {
    font-size: 0.875rem;
    line-height: 1.45;
  }
}
/* Abajo de 360 el orden no entra al lado de la cuenta: vuelve debajo, como antes. */
@media (max-width: 359px) {
  .rentals .rentals-toolbar {
    grid-template-columns: minmax(0, 1fr);
  }
  .rentals .rentals-summary h2 {
    display: block;
    min-height: 0;
    padding-inline-end: 0;
  }
  .rentals .rentals-summary h2 + p {
    margin-top: 4px;
  }
  .rentals .rentals-sort {
    grid-column: 1;
    grid-row: 2;
    margin-top: 8px;
  }
}
/* Vista "lista": filas horizontales, como InfoCasas y la vista lista de Mercado Libre. Convive con
   el mosaico, que es lo que se sirve por defecto; la elección la guarda el visitante en
   localStorage (utils/rentalLayout.ts). Las zonas de cada fila las dibuja property/Card.vue
   (`layout="rail"`). Abajo de 960 no hay conmutador y manda la tarjeta compacta de siempre. */
@media (min-width: 960px) {
  .rentals-grid.rentals-grid--lista {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    container: cu-listing-rail / inline-size;
  }
}
</style>
