// The routes of the site API that no tool reads, each with its reason. With registry.ts and the tools, every
// route of `app/server/api` that READS is in one place: app/tests/unit/mcpCoverage.test.ts fails for one that is in
// none, or that is here and a tool already reads. A route that writes (.post, .put, .patch, .delete) is not in the list:
// the ones that read with a POST are the tools of `rentals/`. `*` stands for a dynamic part; a final `/**`, for all below.
//
// PURE module, without imports: the app's tests read it.

export const NOT_IN_MCP: Readonly<Record<string, readonly string[]>> = {
  "Of the person who is signed in: only `/mcp/cuenta` reaches the account, by docs/api/OAUTH.md": [
    "/api/me/**", "/api/oauth/**", "/api/auth/**", "/api/telegram/**", "/api/property-panel/**", "/api/share-links/*",
  ],
  "Private: of the owner of the site": [
    "/api/admin/**", "/api/revenue-plan", "/api/search-console", "/api/search-demand", "/api/site-feedback-reply", "/api/site-page-ranking", "/api/site-revenue", "/api/site-review/**",
    "/api/usage-insights", "/api/tiktok-demand", "/api/video-texts/**", "/api/rental-feedback", "/api/social/backgrounds",
  ],
  "Phones and contacts: they are asked for one by one, by a person, on the page": [
    "/api/advert-contact/**", "/api/armadores/contacto/*", "/api/desarmaderos/contacto/*", "/api/cars/contact/**", "/api/property-contact/**", "/api/negocios/*/contacto/*", "/api/lead-whatsapp",
    "/api/car-leads/**", "/api/product-leads/**", "/api/property-leads/**", "/api/leads/summary", "/api/commercial-contacts",
  ],
  "Link of an e-mail or a step of a form": [
    "/api/alerts/**", "/api/bankos-alerts/**", "/api/rental-alerts/**", "/api/topics/**", "/api/marketing/**", "/api/newsletter/confirm", "/api/newsletter/unsubscribe", "/api/pow/challenge", "/api/consent-region",
    "/api/ad-free/founders",
  ],
  "A file or a piece of a page: images, sitemap, menus, texts to translate": [
    "/api/__sitemap__/**", "/api/apps-hechas/shot/**", "/api/negocios/*/foto/*", "/api/og-rate", "/api/widget-rates", "/api/auto-translate/**", "/api/content/**", "/api/site-pages", "/api/site/suggest",
    "/api/datos/openapi.json", "/api/creator-videos", "/api/locations", "/api/motos/tasar-opciones", "/api/rentals/barrios", "/api/rentals/service-filters", "/api/rentals/zone-boundaries",
    "/api/guides-index", "/api/guides-most-read", "/api/dentista/precios/fuentes", "/api/services-oficiales/fuentes", "/api/repuestos/resumen", "/api/scraper-health", "/api/useful-apps/stores",
  ],
  "Read by search_directory, which adds the trade or the brand to the address": ["/api/negocios/*", "/api/services-oficiales/*"],
  "Points or cards of a list that a tool already gives": [
    "/api/land/mapa", "/api/land/tarjetas", "/api/negocio-locales/mapa", "/api/negocio-locales/local/*", "/api/negocios/*/mapa", "/api/property-sales/mapa", "/api/property-sales/vendidas/mapa", "/api/property-sales/vendidas/tarjetas",
    "/api/rentals/mapa", "/api/rentals/alquilados/mapa", "/api/residenciales/mapa", "/api/bankos/discounts", "/api/bankos/addresses", "/api/bankos/terms", "/api/bankos/brand-info/**", "/api/bankos/location/*",
    "/api/cars/comparables", "/api/cars/compare-listings", "/api/computadoras/comparables", "/api/motos/compare", "/api/directorios/interes/**", "/api/rentals/propiedad/*", "/api/rentals/availability",
    "/api/facebook/**", "/api/rentals/fotos/*", "/api/rentals/videos/**", "/api/emprendimientos/azar", "/api/emprendimientos/cuenta/*",
  ],
  "The same data under another name": [
    "/api/life-plan-rates", "/api/market-series/**", "/api/market-trends/barrio", "/api/market-trends/series", "/api/datos/alquileres", "/api/datos/autos", "/api/datos/autos/precios",
    "/api/datos/mercado", "/api/motos/informe", "/api/motos/*", "/api/movilidad/*", "/api/movilidad/lugares", "/api/movilidad/bicicleta-asesor", "/api/movilidad/monopatin-asesor", "/api/equipar/asesor/*",
    "/api/equipar/productos/vendidos", "/api/movilidad/productos/vendidos", "/api/cortacesped/vendidos", "/api/repuestos/vendidos", "/api/computadoras/piezas/**", "/api/property-insight/**", "/api/where-to-change",
    "/api/analysis/*", "/api/intraday", "/api/rate-analytics", "/api/rate-analytics-branches", "/api/rate-changes", "/api/rate-changes-recent", "/api/regional-series", "/api/news", "/api/economy-news",
  ],
  "It spends a paid answer or another service's quota for each question": [
    "/api/classify-product", "/api/estimate-weight", "/api/import-preview", "/api/news-ai", "/api/negocios/*/google/*", "/api/residenciales/google/*", "/api/moving-reviews/*", "/api/transporte/ruta",
    "/api/movilidad/trayecto",
  ],
  "What readers reported paying: it answers nothing until five people report the same treatment": ["/api/dentista/precios"],
  "Threads of other people on Reddit, for a person of the site to answer by hand": ["/api/reddit-opportunities"],
  "About the site itself, of no use to answer a question": ["/api/site-analytics-realtime", "/api/trends", "/api/drivers", "/api/reddit-stats", "/api/site-traffic-sources", "/api/charruadevs/search"],
};
