module.exports = {
  apps: [
    {
      name: "currency-sync",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync.js",
      cron_restart: "*/5 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    // {
    //   name: "currency-bcu-sync",
    //   autorestart: false,
    //   exec_mode: "fork",
    //   script: "dist/get_bcu_details.js",
    //   cron_restart: "0 0 * * *",
    //   log_date_format: "YYYY-MM-DD HH:mm Z",
    // },
    {
      // Customs problem hub for /problemas-con-la-aduana-uruguay: Reddit corpus + AI labels every
      // run, legal facts re-checked against the norm (the AI can flag a change, never publish one).
      // Mondays 09:30 UTC ≈ 06:30 America/Montevideo — after the courier sync, so the two jobs do
      // not compete for the same Reddit rate limit.
      name: "currency-aduana",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_aduana.js",
      // Mondays 09:30 UTC (≈ 06:30 America/Montevideo). The courier sync harvests Reddit DAILY at
      // 08:15, and reddit.ts's throttle is per-process — two pm2 apps do not share a rate-limit
      // queue. 75 minutes of clearance is best-effort spacing, not a guarantee: if they do overlap,
      // both eat 429s, the harvest catch keeps the stored corpus, and nothing is blanked.
      cron_restart: "30 9 * * 1",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Daily boost of the aduana sync, but ONLY inside the Oct-decree window (2026-09-01..2026-11-01):
      // sync_aduana_daily.ts gates on the date and no-ops outside it, so this needs no turning off
      // after November. 09:40 UTC — 10 min after the weekly Monday run, and the sync is idempotent, so
      // the one in-window Monday where both fire changes nothing. Must be in OTHER_APPS in
      // scripts/deploy-backend.sh or it never starts on the VPS.
      name: "currency-aduana-daily",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_aduana_daily.js",
      cron_restart: "40 9 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Bank/fintech news briefing for /mejores-bancos-uruguay (3 languages).
      // Daily 10:37 UTC ≈ 07:37 America/Montevideo. Minute 37 is deliberately NOT a multiple of 5
      // (currency-sync runs */5) and sits after nitro's reddit:sentiment (10:10) so the two never
      // contend. This is the heaviest Gemini job in the fleet (~36 grounded calls per run).
      name: "currency-banks-news",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_banks_news.js",
      cron_restart: "37 10 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Uruguay's key national figures (salario mínimo, BPC, boleto STM, inflación) via grounded
      // search. Daily 09:52 UTC ≈ 06:52 America/Montevideo. Minute 52: not a multiple of 5.
      // The DRIFT WATCHDOG is not here — it stayed in the app (nitro task figures:drift), because
      // it needs the app's Telegram config and its own dedupe state, and it spends no Gemini call.
      name: "currency-figures",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_figures.js",
      cron_restart: "52 9 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Registro del BCU de casas de cambio y empresas de servicios financieros (sin LLM): quién
      // está habilitado, sus sucursales y el historial de altas/bajas/aperturas/cierres/mudanzas;
      // además mantiene `bcu_suc` (lo que dibuja /mapa), que hasta el 11/12/2026 sólo se
      // actualizaba a mano con `npm run get_locations`. ~10 min de pedidos espaciados al BCU.
      name: "currency-bcu-registry",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_bcu_registry.js",
      cron_restart: "19 11 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // ANCAP fuel prices (historical HTML table, no LLM). Twice a day (07:11 and 13:11 UTC)
      // because the government can publish a new decree at an unpredictable hour.
      name: "currency-combustibles",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_combustibles.js",
      cron_restart: "11 7,13 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Salario real del INE (IMS, ISR e IPC, sin LLM) para /salario-real-uruguay. Dos veces por día
      // porque el INE publica el índice una vez por mes sin fecha fija y a media tarde: la planilla
      // de setiembre de 2026 se subió el 30/10 a las 14:23 UTC, así que una sola corrida a las 12:27
      // la habría tomado al día siguiente. Las 21:27 la toman el mismo día.
      name: "currency-salario-real",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_salario_real.js",
      cron_restart: "27 12,21 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Cost-of-living live figures (salario mínimo, boleto STM, alquileres típicos) for
      // /herramientas/costo-de-vida. Only the validated figures are stored — the arithmetic that
      // turns them into a full cost model stays in the app (COST_MODEL). Daily 09:43 UTC ≈ 06:43
      // America/Montevideo. Minute 43: not a multiple of 5.
      name: "currency-costs",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_costs.js",
      cron_restart: "43 9 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Financing live figures (TPM, inflación, plazo fijo/fondo en pesos, tope de usura) for the
      // app's /conviene-comprar-en-cuotas. Weekly Mondays 10:20 UTC ≈ 07:20 America/Montevideo —
      // these are policy rates and bank boards, not prices, so a weekly cadence is enough. Minute
      // 20 is not a multiple of 5 (clear of currency-sync). Must be in OTHER_APPS in
      // scripts/deploy-backend.sh or it never starts on the VPS.
      name: "currency-financing",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_financing.js",
      cron_restart: "20 10 * * 1",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Quarterly AI reading of the most-consulted money topics for the app's /mapa-de-temas.
      // Reads the topic ranking from the NUXT APP's database (classes/appdb.ts, `reddittopics`) and
      // writes its own analysis to the backend DB (`temas_analysis_data`). The cron fires DAILY at
      // 11:17 UTC ≈ 08:17 America/Montevideo, but sync_temas_analysis.ts self-gates to 90 days on
      // the stored `asOf`, so it only spends a Gemini call once a quarter. Minute 17: not a multiple
      // of 5 (clear of currency-sync), and after nitro's reddit:sentiment (10:10) so the topic
      // snapshot it reads is already refreshed for the day. Refuses to run without APP_MONGO_URI.
      name: "currency-temas-analysis",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_temas_analysis.js",
      cron_restart: "17 11 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Weekly r/CharruaDevs desktop-chair evidence refresh. Harvests Reddit with the existing
      // OAuth client, asks backend Gemini for post/comment/reply labels plus sourced pros/cons,
      // computes tiers deterministically, and writes the public snapshot to the NUXT APP's MongoDB.
      // Sundays 12:31 UTC ≈ 09:31 America/Montevideo; low cadence respects both provider quotas.
      name: "currency-chair-tiers",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_chair_tiers.js",
      env: { GEMINI_MIN_INTERVAL_MS: "10000" },
      cron_restart: "31 12 * * 0",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Daily desk-chair market harvest for the /sillas-escritorio-uruguay directory. Reads
      // MercadoLibre (scraper service on :9656), the Uruguayan storefronts through their own
      // sitemap/products.json contracts, and Facebook Marketplace (browser service on :9657);
      // merges every listing into one row per chair and writes the catalogue to the NUXT APP's
      // MongoDB. 11:41 UTC ≈ 08:41 America/Montevideo, after the stores publish overnight price
      // changes and clear of the other Gemini jobs. Minute 41: not a multiple of 5.
      name: "currency-chairs",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_chairs.js",
      env: { GEMINI_MIN_INTERVAL_MS: "10000" },
      cron_restart: "41 11 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Hourly price refresh for the chair directory: MercadoLibre + the Shopify catalogues,
      // no LLM and no Reddit. Prices move during the day; reviews and photo identification do
      // not, and both cost provider quota per call. The Fenicio storefronts are deliberately
      // left to the daily run above — reading them means one request per product page, which is
      // fine once a day and abusive every hour. Minute 23: off the top of the hour.
      name: "currency-chairs-hourly",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_chairs.js",
      args: "--fast",
      cron_restart: "23 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },    {
      // Daily household market for /equipar-casa-uruguay: what it costs to fill an empty home.
      // Reads the SAME sixteen storefronts, MercadoLibre and Marketplace the chair directory reads,
      // through the shared classes/retail harvester — one sweep per store, classified against all
      // thirty-eight categories at once.
      //
      // 12:47 UTC keeps a clear hour after currency-chairs (11:41): both hit the same hosts and the
      // same two bridges on :9656/:9657, and overlapping them would double the load on somebody
      // else's small shop for no gain.
      //
      // RETAIL_STORE_MAX_PDP is raised here and only here. The default of 260 product pages per
      // Fenicio store is right for one category and would truncate thirty-eight in sitemap order,
      // which silently biases every band toward whatever the store happens to list first.
      //
      // The WooCommerce/VTEX search cap is NOT set here: it is passed in code from sync_equipar.ts
      // (classes/equipar/budget.ts), because deploy-backend.sh only recreates a registered app when
      // its cron changes and a new env var would never reach the VPS.
      name: "currency-equipar",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_equipar.js",
      env: { RETAIL_STORE_MAX_PDP: "900" },
      cron_restart: "47 12 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Hourly price-only refresh of the household catalogue, on half the search budget. Skips the
      // Fenicio storefronts for the same reason the chair job does: reading them is one request per
      // product page, which is fine once a day and abusive every hour. Minute 53 keeps it away from
      // currency-chairs-hourly at :23.
      name: "currency-equipar-hourly",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_equipar.js",
      args: "--fast",
      cron_restart: "53 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Daily phone-market harvest: MercadoLibre + the celulares storefronts in
      // classes/phones/spec.ts's PHONE_STORE_KEYS, turned into one row per phone MODEL
      // (brand+family+storage) with a price band per condition.
      //
      // 14:29 UTC = 11:29 Montevideo, clear of currency-chairs (11:41) and currency-equipar (12:47) —
      // both hit the same hosts and the same two bridges on :9656/:9657, and overlapping them would
      // double the load on somebody else's small shop for no gain.
      name: "currency-phones",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_phones.js",
      cron_restart: "29 14 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Hourly price-only refresh: MercadoLibre only, 8 searches instead of the daily's 40, no
      // storefront sweep (a Fenicio store is read one product page at a time — fine once a day,
      // abusive every hour, same reasoning as currency-chairs-hourly/currency-equipar-hourly).
      //
      // Minute 37 is clear of every other hourly consumer of the shared ML bridge (:9656):
      // currency-chairs-hourly :23, currency-autos-hourly :29, currency-rentals-hourly :47,
      // currency-equipar-hourly :53. currency-autos is now on main too, and its DAILY run (07:43 UTC)
      // is not a single scan but a ~2h SEQUENTIAL brand->model sweep of the same bridge — a burst
      // against it makes the bridge fall back to its residential proxy for 10 MINUTES, for every job
      // that reads it, not just this one (measured 2026-09-17, docs/app/AUTOS.md). That is also why
      // this hourly run searches 8 terms and not 16: half the daily budget, same shared-bridge
      // caution as the daily's own 40-vs-full-catalogue restraint.
      name: "currency-phones-hourly",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_phones.js",
      args: "--fast",
      cron_restart: "37 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Daily monopatín/bicicleta-eléctrica market. Reuses the equipar catalog machinery end to end
      // via an injected registry (classes/movilidad/registry.ts, two categories) instead of forking
      // it — same shared retail harvester, same unit guard, same bands, same store-snapshot mechanics
      // for the hourly refresh below. Own collections (movilidaditems/movilidadmeta/
      // movilidadstoresnapshots), own budgets sized for two categories and five storefronts rather
      // than equipar's thirty-eight/sixteen (see sync_movilidad.ts).
      //
      // The other consumers of the shared MercadoLibre bridge (104.234.204.107:9656), so a future
      // schedule change here does not collide with them: sillas hourly :23, autos hourly :29 and its
      // ~2h sequential daily sweep at 07:43, celulares hourly :37 and daily 14:29, alquileres hourly
      // :47, equipar hourly :53 and daily 12:47. An hourly job is a minute of EVERY hour, so a daily
      // run at HH:47 would meet the rentals top-up once a day, every day: the daily sweep goes at
      // 15:33 (a minute no hourly job uses) and the hourly one at :07.
      name: "currency-movilidad",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_movilidad.js",
      cron_restart: "33 15 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Hourly price-only refresh, on the smaller budget (sync_movilidad.ts). The daily run's store
      // snapshot fills in whatever this run's smaller search budget did not re-scan, same mechanism
      // as currency-equipar-hourly.
      name: "currency-movilidad-hourly",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_movilidad.js",
      args: "--fast",
      cron_restart: "7 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // La ficha técnica de los monopatines de /monopatines-electricos-uruguay (sync_movilidad_specs.ts):
      // lee la ficha propia de ML y de las tiendas (autonomía, velocidad, potencia, peso, carga
      // soportada, tiempo de carga…) a la colección privada movilidadspecs, la reaplica a
      // movilidadlistings y guarda el snapshot del asesor (movilidadspecsnapshots). La ficha de ML se
      // pide al PUENTE (:9656, /product/<id>): desde la IP del VPS la página de producto de ML redirige
      // al muro de login (medido 3/11/2026). Por eso corre en el hueco de los consumidores horarios del
      // puente (movilidad :07, sillas :23, autos :29, celulares :37, motos :44, alquileres :47,
      // equipar :53): a los :01, 60 fichas a 3 s (~4 min).
      name: "currency-movilidad-specs",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_movilidad_specs.js",
      cron_restart: "1 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // La ficha técnica de heladeras, lavarropas, televisores y aires de /equipar-casa-uruguay
      // (sync_equipar_specs.ts): 40 fichas de ML por el puente, a 3 s (~2 min). A los :40, entre
      // celulares (:37, ~1 min) y motos (:44), en el hueco de los consumidores horarios del puente.
      name: "currency-equipar-specs",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_equipar_specs.js",
      cron_restart: "40 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // El directorio de motos usadas de `/motos-usadas-uruguay`. Reusa el puente de MercadoLibre de
      // autos contra la categoria MLU1763, con la cilindrada leida del titulo.
      //
      // 13:38 cae despues de combustibles (13:11) y antes de movilidad (15:33) y del comparador de
      // transporte (16:39), que LEE este catalogo: correrlo despues publicaria la comparacion con
      // los precios de ayer.
      name: "currency-motos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_motos.js",
      cron_restart: "38 13 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Refresco horario, solo precio. El minuto :44 esta libre en toda la hora y queda a siete
      // minutos de celulares (:37) y de alquileres (:47), los dos consumidores vecinos del mismo
      // puente de MercadoLibre.
      name: "currency-motos-hourly",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_motos.js",
      args: "--fast",
      cron_restart: "44 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // La ficha propia de cada aviso de moto (classes/motos/detail.ts): cilindrada, color, tipo,
      // galería y lo que declara la descripción. Va directo a moto.mercadolibre.com.uy, como
      // currency-autos-detail (:11) y currency-rentals-ml-detail (:35): a los :51 ya terminaron las
      // dos. 120 fichas a 2 s, unos cinco minutos; la toma currency-motos-hourly a los :44.
      name: "currency-motos-detail",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_motos_detail.js",
      cron_restart: "51 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // /computadoras-usadas-uruguay + /precios-componentes-pc-uruguay (docs/app/COMPUTADORAS.md):
      // Marketplace entero, los usados de ML, las piezas nuevas de ML y de nueve tiendas uruguayas, y
      // fichas de Facebook. Más de una hora: a las 17:17 no pisa ninguna diaria del puente de ML
      // (sillas 11:41, equipar 12:47, motos 13:38, celulares 14:29, movilidad 15:33, armadores 18:05)
      // y la horaria de las 18:03 se saltea sola (candado propio en sync_computadoras.ts).
      name: "currency-computadoras",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_computadoras.js",
      cron_restart: "17 17 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Horaria: un tramo rotativo de búsquedas de Marketplace por más nuevas, hasta 20 fichas y la
      // republicación sobre lo guardado. Ni ML ni tiendas. El minuto :03 no lo usa ningún consumidor
      // del puente de ML ni del Chrome de Facebook (movilidad :07, rentals-detail :15, sillas :23).
      name: "currency-computadoras-hourly",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_computadoras.js",
      args: "--fast",
      cron_restart: "3 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Lo que salen en EE.UU. las piezas que usa el armador (Amazon y eBay por DataForSEO): recoge lo
      // que pidió la corrida anterior y pide lo que venció. Seis por día porque la cola estándar tarda
      // hasta 45 minutos; el tope mensual vive en classes/computadoras/abroad.ts. No usa el puente de
      // Mercado Libre ni el Chrome de Facebook.
      name: "currency-computadoras-eeuu",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_computadoras_eeuu.js",
      cron_restart: "38 1,5,9,13,17,21 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Los requisitos de los juegos de PC (API pública de Steam, más los que no están ahí cargados a
      // mano), para decir qué computadora corre cada uno. 400 fichas por corrida a 1,6 s: la primera
      // carga lleva ocho corridas; después casi todas terminan en dos minutos. No usa el puente de
      // Mercado Libre ni un Chrome.
      name: "currency-pc-games",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_pc_games.js",
      cron_restart: "22 */4 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Lee en las FOTOS de los avisos de computadoras de Facebook lo que su texto no dice (la
      // captura de «Acerca de», la etiqueta, la factura): Claude Haiku transcribe y el lector del
      // directorio decide qué pieza es (docs/app/COMPUTADORAS.md, «Especificaciones leídas de las
      // fotos»). Escribe sólo la privada `computerphotospecs`; lo publica la horaria de arriba en su
      // corrida siguiente. Mira las copias del bucket del sitio, no Facebook. Al :31, entre autos
      // (:29) e imágenes sociales (:34): no usa el puente de ML ni un Chrome.
      name: "currency-computadoras-photos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_computadoras_photos.js",
      cron_restart: "31 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // /cortadoras-de-cesped-uruguay: tractores cortacésped, cortadoras y robots de Mercado Libre,
      // Facebook Marketplace y cinco tiendas de jardín (Sodimac por FlareSolverr). Una vez por día:
      // ~12 min, a una hora sin otra diaria del puente de ML ni del Chrome de Facebook.
      name: "currency-cortacesped",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_cortacesped.js",
      cron_restart: "31 19 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // /paneles-solares-uruguay/equipos: paneles, inversores, baterías, kits y sistemas instalados de
      // Mercado Libre y siete tiendas solares (sin Facebook). Una vez por día, a una hora sin otra
      // diaria del puente de ML.
      name: "currency-solar",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_solar.js",
      cron_restart: "36 20 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // /consolas-uruguay, /tablets-uruguay, /monitores-uruguay, /smartwatches-uruguay,
      // /lectores-de-libros-uruguay y /proyectores-uruguay: Mercado Libre, Facebook Marketplace y trece
      // tiendas. A las 14:09, en el hueco del puente de ML entre :07 y :23 (corta a los 12 minutos, antes
      // de currency-phones a las 14:29). No de madrugada: la completa de alquileres (04:52) usa el puente y
      // el Chrome de Facebook hasta 40 minutos seguidos.
      name: "currency-tecnologia",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_tecnologia.js",
      cron_restart: "9 14 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // /casas-contenedor-uruguay y /contenedores-uruguay: casas contenedor, contenedores marítimos y
      // refrigerados, oficinas y módulos de Mercado Libre, Facebook Marketplace y las listas de precios
      // de cuatro empresas. A los :13, en el hueco del puente de ML entre :07 y :23, y a una hora sin
      // otra diaria del puente ni del Chrome de Facebook.
      name: "currency-contenedores",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_contenedores.js",
      cron_restart: "13 23 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Las fotos de Facebook Marketplace de los directorios (docs/app/FB_FOTOS.md): lee la ficha
      // de cada aviso con la sesión de respaldo, copia TODAS sus fotos a 960 px al bucket de B2 que
      // sirve fotos.cambio-uruguay.com y guarda la descripción, el estado y la marca en APP DB
      // `fbitemphotos`. Primero lo que alguien abrió en la vista rápida. Sin FB_PHOTOS_B2_* no hace nada.
      // Cada 15 minutos con tope de 11 (pm2 mata la corrida que sigue viva en el tic siguiente); si
      // Facebook deja de devolver avisos corta y pausa las corridas siguientes.
      name: "currency-fb-photos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_fb_photos.js",
      cron_restart: "11-59/15 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Los avisos que Facebook ya muestra como «Vendido»: lee las búsquedas de los directorios con el
      // filtro de vendidos de Marketplace y los marca. A los :13 de las horas pares, lejos de los
      // lectores de listas de las :35 (grupos, horas impares). FB_FOTOS.md, «Vendidos por lista».
      name: "currency-fb-sold",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_fb_sold.js",
      cron_restart: "13 */2 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Lee los grupos de Facebook de los que es miembro la sesión backup-1 (la única que se unió) y
      // guarda sus posts clasificados en la colección privada fbgroupposts. No publica nada. FB_GRUPOS.md.
      name: "currency-fb-groups",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_fb_groups.js",
      cron_restart: "35 11-23/2 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Responde los «busco alquiler / auto» de los grupos con el enlace al directorio filtrado
      // (pedido del dueño 12/12/2026): un comentario por corrida como mucho, sólo en grupos cuyas
      // reglas lo permiten, ≤ 10 por día, 09–20 h de Uruguay. FB_GRUPOS.md, «Respuestas».
      name: "currency-fb-groups-reply",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_fb_groups_reply.js",
      cron_restart: "12-59/20 12-23 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Medidor de uso de la API (claves de empresas, classes/apikeys/): copia el hash de Redis de
      // ayer y de hoy a Mongo `api_usage_days` y anota el último uso de cada clave. Fuera de la API
      // porque currency-server es cluster ×2 y nada programado puede vivir adentro.
      name: "currency-api-usage",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_api_usage.js",
      cron_restart: "7 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Monitor de competencia para casas de cambio (classes/monitor/): cada 5 minutos, en los
      // minutos 3, 8, 13… para caer después de que arrancó el sync de las :00/:05. Evalúa contra el
      // ledger y la foto del día, avisa por Telegram y correo, y guarda el estado en la base del app.
      name: "currency-competitor-monitor",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_competitor_monitor.js",
      cron_restart: "3-58/5 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Prueba mensual del correo del sitio (sync_mail_health.ts): un correo a admin@ con el mismo
      // SMTP que el buzón, el newsletter y el monitor. Mantiene viva la clave de Brevo, que vence
      // tras 90 días sin enviar, y deja en la bandeja la prueba de que el correo llega (22/11/2026:
      // durante meses Brevo aceptaba y nada llegaba). Día 1 a las 13:23 UTC, un minuto libre.
      name: "currency-mail-health",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_mail_health.js",
      cron_restart: "23 13 1 * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // El informe mensual a cada creador de YouTube que embebemos (docs/app/CREATOR_REPORT.md): cuánta
      // gente vio sus videos en el sitio el mes anterior. Día 2 a las 13:00 UTC (10:00 de Montevideo),
      // con el mes cerrado en GA4. pm2 lo lanza también al registrarlo: la marca de enviado en
      // `creator_reports` impide mandar dos veces el mismo mes, y sin `creator_report.json` no hace nada.
      name: "currency-creator-report",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_creator_report.js",
      cron_restart: "0 13 2 * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // El comparador de transporte de `/conviene-auto-moto-o-omnibus-uruguay`: precios de cada modo,
      // la matriz de rutas entre las 68 zonas y los viajes en ómnibus armados con los horarios que
      // publica la Intendencia.
      //
      // 16:39 UTC no es un minuto libre cualquiera: esta corrida LEE lo que dejaron las otras, así que
      // va después de autos (07:43), combustibles (13:11), motos (13:38), movilidad (15:33) y
      // cambios de precio (16:09). Correrla antes publicaría la comparación con los precios de ayer.
      //
      // La matriz de rutas NO se rehace todos los días: son cuatro llamadas a un servicio donado
      // (OSRM de FOSSGIS) y la calle no se muda de un día para el otro. Se rehace cada 7 días o con
      // `--matrix`. Lo que sí se actualiza a diario son los precios y los horarios del ómnibus.
      name: "currency-transporte",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_transporte.js",
      cron_restart: "39 16 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Daily rental sweep for /alquileres-uruguay. Reads MercadoLibre (scraper service on :9656),
      // InfoCasas (its own server-rendered payload) and Facebook Marketplace (browser service on
      // :9657), merges the adverts into one row per PROPERTY and writes them to the NUXT APP's
      // MongoDB. 04:52 UTC ≈ 01:52 America/Montevideo on purpose: the full InfoCasas walk is ~900
      // page requests against one host, and it belongs in their quietest hour, not in ours.
      // Minute 52: not a multiple of 5.
      name: "currency-rentals",
      autorestart: false,
      exec_mode: "fork",
      script: "scripts/run-rentals.sh",
      interpreter: "bash",
      cron_restart: "52 4 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Hourly top-up: only what the portals themselves sort as newest (InfoCasas `order=3`,
      // MercadoLibre `since=today`). A flat published at 9am is on the site by 10, at a fraction of
      // the requests. It NEVER prunes — it sees a slice of the market, and "not in this slice" is
      // not evidence that a flat is gone. Minute 47: clear of the other hourly jobs (6, 9, 23).
      name: "currency-rentals-hourly",
      autorestart: false,
      exec_mode: "fork",
      script: "scripts/run-rentals.sh",
      interpreter: "bash",
      args: "--fast",
      cron_restart: "47 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Separate asking-price comparison: sales are sampled daily; rental data is read only.
      // Keep this source sweep away from the full rentals job and the hourly :47 top-up.
      name: "currency-property-opportunities",
      autorestart: false,
      exec_mode: "fork",
      script: "scripts/run-property-opportunities.sh",
      interpreter: "bash",
      cron_restart: "21 6 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      name: "currency-property-opportunities-hourly",
      autorestart: false,
      exec_mode: "fork",
      script: "scripts/run-property-opportunities.sh",
      interpreter: "bash",
      args: "--analyze-only",
      cron_restart: "17 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Terrenos, chacras y campos en venta de InfoCasas y Casasweb (docs/app/TERRENOS.md): una lectura entera
      // por día (la primera corrida con más de 20 h desde la anterior) y cuatro sólo de lo más nuevo, y
      // en todas se vuelve a comparar cada aviso con los de su zona. A los :32, después de la diaria de
      // viviendas (06:21) que lee el mismo portal y lejos de la horaria de alquileres (:47).
      name: "currency-terrenos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_terrenos.js",
      cron_restart: "32 0,8,12,16,20 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Depósitos, galpones y locales industriales de InfoCasas, Casasweb y Mercado Libre
      // (docs/app/DEPOSITOS.md). A los :13, en el hueco del puente de ML entre :07 y :23, y a una hora sin
      // otra diaria del puente ni otra lectura entera de InfoCasas.
      name: "currency-depositos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_depositos.js",
      cron_restart: "13 19 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Summer prices of InfoCasas temporary rentals (Enero, quincenas, Réveillon, Febrero) for the
      // yield estimate of /venta-viviendas-uruguay (docs/app/PROPERTY_YIELD.md). Weekly: a summer's
      // prices are set once. Tuesday 00:37 UTC, ~150 min at ~8 s a page, so it ends long before the
      // full rentals harvest (04:52) and the sale read of currency-property-opportunities (06:21)
      // that hit the same portal. Writes only the private seasonalrentallistings; the opportunities
      // job reads it on its next run. Needs APP_MONGO_URI.
      name: "currency-seasonal-rentals",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_seasonal_rentals.js",
      cron_restart: "37 0 * * 2",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Used-car directory + opportunities (/autos-usados-uruguay): brand -> model sweep of
      // Mercado Libre through the :9656 bridge, after the rentals window that also uses it.
      name: "currency-autos",
      autorestart: false,
      exec_mode: "fork",
      script: "scripts/run-autos.sh",
      interpreter: "bash",
      cron_restart: "43 7 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Hourly: only adverts published today, then re-analyse and republish. Never retires by
      // absence (a 404/410 on the advert's own page still retires it, in any mode).
      name: "currency-autos-hourly",
      autorestart: false,
      exec_mode: "fork",
      script: "scripts/run-autos.sh",
      interpreter: "bash",
      args: "--fast",
      cron_restart: "29 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // The advert's own page for the cars the directory already holds, by usefulness and on a budget:
      // the page is the only source of the VERSION (which decides what compares with what) and of the
      // DESCRIPTION (where the seller writes "tiene deuda de 52.000" or "chocado de atrás"). Minute 11
      // keeps it away from currency-autos-hourly (:29) and the other users of the ML bridge.
      name: "currency-autos-detail",
      autorestart: false,
      exec_mode: "fork",
      script: "scripts/run-autos-detail.sh",
      interpreter: "bash",
      cron_restart: "11 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Teléfonos de Mercado Libre con sesiones del dueño (docs/app/AUTOS_CONTACTOS.md y
      // PROPERTY_LEADS.md): el gesto "Ver teléfono" del propio aviso, para autos Y viviendas. Cada
      // cuenta revela un número cada 24 h rodantes, así que el job corre seguido y cada cuenta espera
      // su ventana (classes/autos/contacts/mlAccounts.ts); sin cuenta libre termina sin abrir Chrome.
      // Hasta el 12/12/2026 eran dos corridas diarias (09:17 autos, 09:37 viviendas) y viviendas se
      // quedaba siempre con el cupo.
      name: "currency-ml-contacts",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_ml_contacts.js",
      cron_restart: "7,27,47 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Teléfonos de InfoCasas con la sesión del dueño (docs/app/PROPERTY_ADVERTISERS.md): el gesto
      // "Llamar"/"Whatsapp" del aviso, que sin sesión no revela nada. Medidos 25 avisos seguidos a 2 s
      // sin trabarse, así que el presupuesto es de reloj, no de cupo. No usa el puente de ML.
      name: "currency-property-contacts",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_property_contacts.js",
      cron_restart: "4 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // ¿Los teléfonos de las mesas de contactos (autos y viviendas) tienen WhatsApp? Barrido con
      // la API del WhatsApp Checker → APP DB `phonewachecks` (docs/app/CONTACTOS_WHATSAPP.md).
      // A los :42, después de que la horaria de InfoCasas (:04) guardó sus números nuevos.
      // Inerte sin WHATSAPP_CHECKER_KEY en el .env.
      name: "currency-wa-check",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_wa_check.js",
      cron_restart: "42 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Los telefonos que los vendedores escriben en sus avisos (Marketplace, motos y computadoras)
      // -> APP DB advertcontacts, la fuente de /contactos-productos-uruguay. Solo Mongo, segundos.
      // A los :36, antes de que currency-wa-check (:42) pregunte por los numeros nuevos.
      name: "currency-advert-contacts",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_advert_contacts.js",
      cron_restart: "36 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // La ficha de los avisos de Facebook de /alquileres-uruguay: descripcion, barrio y esquina
      // geocodificada. :15 no pisa a autos (:29 horaria, 07:43 diaria) en el mismo Chrome.
      name: "currency-rentals-detail",
      autorestart: false,
      exec_mode: "fork",
      script: "scripts/run-rentals-detail.sh",
      interpreter: "bash",
      cron_restart: "15 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Los gastos comunes de los avisos de Mercado Libre de /alquileres-uruguay, de su ficha propia
      // (la tarjeta no los trae; classes/rentals/mlDetail.ts). Directo a mercadolibre.com.uy, como
      // currency-autos-detail (:11) desde la misma IP: por eso a los :35, 120 fichas a 2 s.
      name: "currency-rentals-ml-detail",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_rentals_ml_detail.js",
      cron_restart: "35 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
      // El muro antibots de ML no deja leer la ficha desde la IP del box (2026-12-30): la lectura va
      // por el Chrome del PC de la casa, que llega por el túnel de tools/ml-bridge (puerto por
      // defecto en mlBrowser.ts; `RENTALS_ML_CDP=off` vuelve al fetch). Sin el túnel, la corrida
      // falla con "muro de captcha sin pasar" y no escribe nada.
    },
    {
      // The map pin of Casasweb's advert pages for /alquileres-uruguay: its search card carries no
      // address and no coordinate. At :25, away from the hourly harvest (:47) that reads the same site.
      name: "currency-rentals-casasweb-detail",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_rentals_casasweb_detail.js",
      cron_restart: "25 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // What the photos of rental and sale adverts show, kept in the shadow (private `photofacts`,
      // nothing published) until a person labels a sample (docs/app/PHOTO_FACTS.md). At :12, away
      // from the harvest (:47) and the advert-page jobs (:25, :35) that read the same portals.
      name: "currency-photo-facts",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_photo_facts.js",
      cron_restart: "12 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Which adverts of /alquileres-uruguay are the same home, judged by their photos. In the SHADOW:
      // private collections only, no card or URL changes (docs/app/RENTALS.md). Every two hours at
      // :03, away from the harvest (:47) and the advert-page jobs (:12 to :35).
      name: "currency-rental-twins",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_rental_twins.js",
      cron_restart: "3 */2 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // The TikTok channels that COMMENT on rentals (classes/rentalreactions/channels.ts): reads their
      // new videos of the segment, finds each listing they show in /alquileres-uruguay and keeps only
      // what Claude confirms against the listing's photos (docs/app/RENTAL_REACTIONS.md). Daily at
      // 22:27 UTC (19:27 in Uruguay): the channel posts weekly, and the embed shows its last ~10 videos.
      name: "currency-rental-reactions",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_rental_reactions.js",
      cron_restart: "27 22 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // The daily read of Mercado Libre's 0 km cars (about 5,700 adverts, sequential and spaced, 45
      // minutes at most) for /autos-0km-uruguay and for the "0 km price" of every used car. It only
      // stores what it read: currency-autos publishes it. 03:11 has no other daily reader of the bridge.
      name: "currency-autos-0km",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_autos_new.js",
      cron_restart: "11 3 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Mercado Libre's price guide for the model-years the directory holds: the version catalogue
      // and a second opinion where our own sample is thin (it is ML's median, not a valuation).
      name: "currency-autos-guide",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_autos_guide.js",
      cron_restart: "13 5 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Latin NCAP's public results list (one page, ~200 crash tests), read weekly: sync_autos.ts
      // matches it to each advert and publishes only stars, test year and the link. Monday 05:23,
      // well before the daily currency-autos run (07:43) that publishes it.
      name: "currency-autos-ncap",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_autos_ncap.js",
      cron_restart: "23 5 * * 1",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // What ages in /comparar-autos-electricos-uruguay: the units sold in the last published month
      // and whether an importer changed the page of its car. Five public pages, a few seconds.
      name: "currency-autos-electricos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_autos_electricos.js",
      cron_restart: "47 5 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // The model explained on every advert page: its Wikipedia summary and up to four YouTube
      // reviews verified through YouTube's own oEmbed (classes/autos/modelInfo/). 40 models a run,
      // refreshed monthly; one or two grounded Gemini calls per model (up to 80 a run), far from the
      // morning Gemini jobs.
      name: "currency-autos-models",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_car_models.js",
      cron_restart: "37 6 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Recall campaigns (Ministry of Economy) and service prices per model for the advert page and
      // /autos-usados-uruguay/precios/<modelo>. A handful of requests a day, one per second; Sundays
      // walk the whole recall list (~35 pages).
      name: "currency-autos-care",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_autos_care.js",
      cron_restart: "17 5 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Spare-parts prices per model (16 parts, one search each) for the buying
      // advisor /que-auto-comprar-uruguay. :11 sits between movilidad-hourly (:07, short) and
      // chairs-hourly (:23), the widest gap the :9656 bridge has; a 10-minute wall clock checked on
      // every request keeps the run inside it. About 7 models of 16 searches fit in a run and the ~240
      // models of the advisor need 17 a day to stay under 14 days, so six slots a day, away from the
      // daily ML sweeps (rentals 04:52, autos 07:43 to ~10:15, chairs 11:41, equipar 12:47 to ~15:10) and
      // from productos-vida (00/04/16/20) and repuestos (06); once every model is fresh a run ends early.
      name: "currency-autos-parts",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_autos_parts.js",
      cron_restart: "11 1,2,12,18,21,22 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // /repuestos-de-autos-uruguay: piezas usadas y nuevas de Autopartes Gil, Grupo Aler, Diego
      // Radiadores y Mercado Libre, más los autos que se venden por partes (docs/app/REPUESTOS.md). A las
      // :11 por el puente :9656, el mismo hueco que currency-autos-parts (01/02/12/18/21/22) y currency-productos-vida
      // (00/04/16/20), a una hora que ninguno usa. Mercado Libre corta a los 9 min; las demás fuentes no pasan
      // por el puente y siguen: ~25 min, y ~80 la primera vez, que recorre Autopartes Gil entero.
      name: "currency-repuestos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_repuestos.js",
      cron_restart: "11 6 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Weekly Uruguay OSM extract; services remain a local indexed snapshot between runs.
      name: "currency-property-services",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_property_services.js",
      cron_restart: "33 7 * * 0",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Luz por barrio: una foto del mapa UTEi (ECSE) cada 10 minutos al libro poweroutagedays de
      // la APP DB. UTE no guarda la historia; si nadie guarda las fotos, la frecuencia de cortes no
      // existe. Minuto 3: UTE refresca en los múltiplos de 10. Ver docs/app/PROPERTY_ZONE_SERVICES.md.
      name: "currency-power-outages",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_power_outages.js",
      cron_restart: "3-59/10 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Agua por barrio: los avisos de cortes programados de OSE (ose.com.uy/interrupciones) a
      // waterinterruptions de la APP DB. Diario 08:29 UTC, las 30 paginas mas nuevas; el archivo
      // completo se baja una vez con --backfill. Ver docs/app/PROPERTY_ZONE_SERVICES.md.
      name: "currency-water-interruptions",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_water_interruptions.js",
      cron_restart: "29 8 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Precomputed rental cohorts and official neighborhood context, independent of the API.
      name: "currency-property-zones",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_property_zones.js",
      node_args: "--max-old-space-size=768",
      cron_restart: "53 6 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Barrio oficial (officialZone) de las viviendas que llegaron en la hora, para el filtro de
      // servicios del directorio. Minuto 57: despues de currency-rentals-hourly (:47). Cede ante la
      // corrida diaria, que asigna todo. Ver docs/app/PROPERTY_ZONE_SERVICES.md.
      name: "currency-property-zones-hourly",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_property_zones.js",
      args: "--assign-only",
      node_args: "--max-old-space-size=384",
      cron_restart: "57 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // BCU "Tasas medias de interés" (Ley 18.212). DIARIO a propósito, aunque el BCU publique
      // una vez por mes: la tabla entra en vigencia el día 1 y el comunicado aparece en un día
      // impredecible del mes anterior, así que una corrida diaria (una sola llamada) la agarra
      // el día que sale. Una corrida que no encuentra nada nuevo no escribe nada.
      name: "currency-bcu-rates",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_bcu_rates.js",
      cron_restart: "28 9 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Letras de Regulación Monetaria para /letras-de-regulacion-monetaria-uruguay: la planilla
      // oficial «Operaciones BCU y MEF local.xlsx» (todas las licitaciones desde 2019) más el
      // calendario tentativo de las dos semanas siguientes → APP DB `lrmsnapshots`. Dos veces por
      // día: el BCU licita de lunes a viernes a las 14:00 y sube la planilla a última hora (la del
      // 16/10/2026 dice 22:32 UTC), así que 23:31 UTC la agarra el mismo día y 11:31 UTC, a la
      // mañana siguiente, si llegó tarde. Minuto 31: fuera de todas las grillas horarias. Needs
      // APP_MONGO_URI.
      name: "currency-lrm",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_lrm.js",
      cron_restart: "31 11,23 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // El alquiler que se firma por barrio de Montevideo (INE, dos planillas chicas) → APP DB
      // `inerentsnapshots`, para /alquiler/montevideo/<barrio>. Diario porque el INE suma un mes por
      // vez y sin fecha fija. 21:52 UTC = 18:52 en Uruguay, después del horario de oficina del INE.
      // Needs APP_MONGO_URI.
      name: "currency-ine-rents",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_ine_rents.js",
      cron_restart: "52 21 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Daily AI directional lean + external forecast comparison per live currency, for the
      // PricePredictionCard on /historico. Writes `pricepredictions` in the NUXT APP's database
      // (classes/appdb.ts, APP_MONGO_URI) — the SAME collection
      // app/server/api/predictions/[currency].get.ts already reads; that route is untouched. This
      // is a ledger (one doc per currency+date, unique) kept forever to score past forecasts — it
      // is never regenerated and never truncated. Refuses to run without APP_MONGO_URI set.
      // Daily 09:23 UTC ≈ 06:23 America/Montevideo. Minute 23: not a multiple of 5.
      name: "currency-predictions",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_predictions.js",
      cron_restart: "23 9 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Move explanations for /por-que-sube-el-dolar and the histórico chart markers.
      // 10:07 UTC ≈ 07:07 America/Montevideo — comfortably AFTER nitro's drivers:daily (09:15
      // UTC), which still ingests the driver snapshots and archives the news this job reads.
      // Minute 7: not a multiple of 5. Clear of currency-aduana (Mondays 09:30) so two Gemini
      // jobs never overlap.
      //
      // Writes `moveexplanations` in the NUXT APP's database (classes/appdb.ts) — an ARCHIVE
      // that also holds rows a human researched by hand via POST /api/analysis/backfill. Never
      // truncated.
      name: "currency-explain",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_explain.js",
      cron_restart: "7 10 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Escenarios del dólar para el gráfico de /historico: proyección del día (abanico por
      // bootstrap + eventos fechados con fuente), evaluación de lo vencido con su corrección
      // explicada, y calibración. Escribe el LIBRO `scenarioforecasts` (+ `scenarioevaluations`,
      // `scenariometas`) en la base del APP; se niega sin APP_MONGO_URI. 11:33 UTC ≈ 08:33
      // America/Montevideo: después de currency-explain (10:07), cuyas explicaciones usa, y lejos de
      // currency-banks-news (10:37), la otra corrida de búsquedas. Ver
      // docs/superpowers/specs/2026-12-17-escenarios-dolar-design.md.
      name: "currency-scenarios",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_scenarios.js",
      cron_restart: "33 11 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Bankos discount-map snapshot for /descuentos-con-tarjeta-uruguay. Pulls the whole country's
      // bank/card discounts (brands + GeoJSON locations + per-bank discount text) from the Bankos
      // backend and upserts ONE row (`bankossnapshots.key:"latest"`) in the NUXT APP's database
      // (classes/appdb.ts, APP_MONGO_URI) — the outage fallback app/server/api/bankos/discounts.get.ts
      // serves when the live Bankos API (Render free tier, cold-starts) is down. NOT a ledger: a
      // single upserted row, and buildSnapshot() throws on a thin pull so a bad day keeps the last
      // good snapshot. No Gemini, no default-DB access. Daily 08:33 UTC ≈ 05:33 America/Montevideo;
      // minute 33 (not a multiple of 5), before the 09:xx cluster.
      name: "currency-bankos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_bankos.js",
      cron_restart: "33 8 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Tope y vigencia de los descuentos de /descuentos-con-tarjeta-uruguay, leídos de la página
      // OFICIAL de beneficios de cada banco (classes/bankbenefits/; hoy Scotiabank: una página HTML,
      // un pedido más su robots.txt). Bankos no trae ninguno de los dos datos. Cruza por nombre
      // igual con el snapshot de currency-bankos (ninguna llamada a Bankos) y escribe APP DB
      // `bankbenefitsnapshots`. 08:41 UTC: ocho minutos después de currency-bankos, para cruzar
      // contra el catálogo del día.
      name: "currency-bank-benefits",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_bank_benefits.js",
      cron_restart: "41 8 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Kingui/Tengui: segundo catálogo de descuentos, cruzado contra Bankos con IDs canónicos.
      // Guarda UN documento enriquecido en APP DB `kinguisnapshots` (45 productos, ofertas por
      // porcentaje/gama, condiciones y topes, vigencias, historial, 5.038 ubicaciones, ratings y logos).
      // Lee catalogo.json nativo + buscar.json y conserva el último snapshot si alguna fuente falta,
      // viene flaca o pierde detalle/condiciones. 08:37 UTC, después de Bankos (08:33).
      name: "currency-kingui",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_kingui.js",
      cron_restart: "37 8 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Los descuentos al día entre las corridas diarias de arriba: cada dos horas mira Bankos (un
      // pedido) y Tengui (dos sin cuerpo, por ETag) y rehace el cruce y su contraste con las páginas
      // oficiales de los emisores sólo si algo cambió o si la última lectura tiene 11 h
      // (classes/discountsync/plan.ts). Una lectura fallida conserva lo publicado. Sin la hora 08,
      // que es la de las tres diarias.
      name: "currency-discounts-refresh",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_discounts_refresh.js",
      cron_restart: "46 0,2,4,6,10,12,14,16,18,20,22 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Qué es cada comercio de /descuentos-con-tarjeta-uruguay: una línea, descripción, etiquetas,
      // sitio, Instagram y fotos del sitio propio, preguntado a Gemini CON búsqueda de Google y
      // aceptado sólo si las fuentes nombran a la marca (classes/bankosbrands/). Lee la lista del
      // snapshot de currency-bankos (ninguna llamada a Bankos) y escribe APP DB `bankosbrandinfos`.
      // Hasta BANKOS_BRANDS_MAX (400) preguntas por corrida, de 2 en 2; tres vacías seguidas
      // (cuota) cortan con 0. 01:49 UTC: lejos de los jobs que gastan Gemini (09:xx–10:xx, rag-index
      // 04:20, content-gaps 05:35) y de emprendimientos (02:28), que también busca con Gemini.
      name: "currency-bankos-brands",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_bankos_brands.js",
      cron_restart: "49 1 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // El LOGO de cada comercio de /descuentos-con-tarjeta-uruguay: Instagram (la API propia del
      // dueño, igapi_key), después el sitio oficial, después el logo que publica Tengui; el elegido
      // se COPIA a fotos.cambio-uruguay.com (nunca se enlaza el de Tengui: gastaría su cuota).
      // Sin tope: varias marcas a la vez, cada una guardada apenas se resuelve. Lo que tiene sitio o
      // Tengui sale en minutos; la búsqueda por nombre en Instagram (~2.300 marcas) tarda horas y
      // sigue donde quedó si el cron la corta. 02:57 UTC: después de currency-bankos-brands (01:49),
      // que deja verificados el sitio y el Instagram que este job lee primero; después cada 4 horas,
      // para retomar pronto si se corta. Sin marcas pendientes no lee nada y termina en segundos.
      name: "currency-bankos-logos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_bankos_logos.js",
      cron_restart: "57 2,6,10,14,18,22 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Public site-analytics snapshot for /estadisticas-del-sitio: GA4 Data API → the NUXT APP's
      // database (`siteanalyticssnapshots`). Aggregate only — totals, day buckets, top-N
      // breakdowns, page paths without their query string. Daily 10:51 UTC ≈ 07:51
      // America/Montevideo. Minute 51: not a multiple of 5, and clear of currency-explain (10:07)
      // and currency-banks-news (10:37) so the box is never running two API jobs at once.
      //
      // The window ends YESTERDAY (GA4's today is partial), so running later in the day buys
      // nothing; running before ~04:00 property time risks GA4 still processing the last day.
      // Needs GA4_PROPERTY_ID + a service account — see docs/analytics/GA4_DATA_API.md.
      name: "currency-site-analytics",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_site_analytics.js",
      cron_restart: "51 10 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Search Console pull: the query side of the traffic loop. GA4 says what visitors did once
      // they arrived; ONLY this says what they typed to get here, which page Google offered, and at
      // what position — the three numbers every content decision needs.
      //
      // Writes the APP database: `searchconsoledays` (one compact document per day, the ARCHIVE —
      // Search Console deletes everything past 16 months, so this collection is the only long
      // memory that will exist) and `searchconsolesnapshots` (the computed dashboard read by the
      // private /estadisticas-de-busqueda).
      //
      // 11:20 UTC ≈ 08:20 Montevideo. After currency-site-analytics (10:51) so the two Google jobs
      // never overlap, and well clear of the 10:37 banks-news Gemini run. The exact hour barely
      // matters: Search Console finalises a day ~3 days late, so every run reads settled data and
      // re-fetches the last week to absorb Google's own corrections.
      //
      // Needs APP_MONGO_URI and a service account with read access to the property
      // (docs/analytics/SEARCH_CONSOLE_API.md). Refuses to overwrite a good snapshot with a thin one.
      name: "currency-gsc",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_gsc.js",
      cron_restart: "20 11 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // La cola de qué escribir. Search Console es ciego a la demanda que el sitio NO captura
      // (sólo lista consultas donde ya aparece); esto cosecha el autocompletado uruguayo, descarta
      // lo que no es de las temáticas del sitio, mide contra el índice RAG propio si ya está
      // cubierto, mira el SERP de los mejores candidatos y ordena una cola revisable.
      //
      // NO PUBLICA NADA. La cola la lee una persona en /estadisticas-de-busqueda y decide.
      //
      // Semanal, domingos 06:40 UTC: el autocompletado se mueve en semanas, no en horas, y correrlo
      // a diario sólo gastaría cuota del servidor de SERP para reescribir la misma lista. Domingo
      // temprano porque no compite con ningún otro job (el más cercano es rag-index 04:20) y la
      // cobertura la mide contra el índice que ese job dejó fresco esa madrugada.
      //
      // Necesita APP_MONGO_URI. El SERP sale por `google_search_server` (:5112) en la misma máquina;
      // si no está, los candidatos quedan "dudoso" en vez de romper la corrida.
      name: "currency-search-demand",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_search_demand.js",
      cron_restart: "40 6 * * 0",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // La cola de TikTok de /estadisticas-de-busqueda (privada, docs/app/TIKTOK_DEMAND.md): la
      // OMEN 15 lee las cuentas curadas y manda cada video a /api/tiktok-demand/ingest; este job
      // le pide a Claude el tema de cada video nuevo, agrupa, mide cobertura contra el índice propio
      // y escribe UN documento. Domingo 07:10, después de currency-search-demand (06:40), con el
      // índice RAG de las 04:20 fresco. NO PUBLICA NADA.
      name: "currency-tiktok-demand",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_tiktok_demand.js",
      cron_restart: "10 7 * * 0",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // /videos-de-tiktok-uruguay (docs/app/TIKTOK_URUGUAY.md): lee las cuentas que tocan por la inserción
      // del creador y Claude, con el plan del dueño (OMEN 15), decide qué clip entra y en qué tema. Tres
      // preguntas por corrida: el cupo diario lo comparten todos los jobs. Necesita APP_MONGO_URI y
      // FB_PHOTOS_B2_* (las portadas).
      name: "currency-tiktok-uy",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_tiktok_uy.js",
      cron_restart: "54 1,7,13,19 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Una página por video, /videos/<slug>, y el resumen de cada semana (docs/app/VIDEO_PAGINAS.md). Lo
      // que se dice en cada video lo trae la OMEN 15 a /api/video-texts/ingest; Claude lo resume con el plan
      // del dueño y el código comprueba cada cifra y cada nombre. Necesita APP_MONGO_URI.
      name: "currency-video-pages",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_video_pages.js",
      cron_restart: "24 1-22/3 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // La cola de hilos de Reddit para contestar a mano (/oportunidades-reddit, privada).
      //
      // Lee `/new` de los 11 subs uruguayos activos hasta 30 días atrás, filtra sin red, arma
      // candidatas (reglas de intención + brazo léxico del índice RAG, cero embeddings) y las hace
      // juzgar por Gemini de a 10. NO PUBLICA NADA EN REDDIT y no redacta respuestas: las cuentas del
      // sitio están suspendidas desde el 7/10/2026 y quien contesta es una persona.
      //
      // Diario 10:21 UTC (07:21 en Uruguay): la cola está fresca a la mañana, y el minuto no choca
      // con los otros clientes de la API de Reddit (:06 el bot, :09 su vigilante, :48 las
      // estadísticas). Necesita APP_MONGO_URI y las credenciales de Reddit del .env de la raíz.
      name: "currency-reddit-opportunities",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_reddit_opportunities.js",
      cron_restart: "21 10 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Las preguntas de compra de r/AutosUy, contestadas con los avisos vigentes del directorio:
      // /autos-usados-uruguay/preguntas/<pregunta>. NO PUBLICA NADA EN REDDIT.
      //
      // Diario 10:47 UTC: después de la diaria de autos (07:43) y de la cola de hilos (10:21), a la
      // que le deja como página sugerida la pregunta exacta. Un año de hilos se lee en ~30 s y sólo
      // se clasifican los nuevos. Necesita APP_MONGO_URI y las credenciales de Reddit.
      name: "currency-car-questions",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_car_questions.js",
      cron_restart: "47 10 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // El puntaje de dueños de cada modelo (`/autos-usados-uruguay`): lee hilos de cinco comunidades por
      // la API oficial de Reddit (unos 20 minutos, 900 pedidos) y le pregunta a la OMEN 15 cuáles son
      // opiniones de quien tuvo el auto (40 preguntas por corrida, 80 por día). Ningún otro job del
      // puente de Mercado Libre se cruza con éste. Necesita APP_MONGO_URI, API_ADMIN_TOKEN y Reddit.
      name: "currency-car-reviews",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_car_reviews.js",
      cron_restart: "26 4,16 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // El plan de ingreso: las oportunidades de Search Console, valuadas por lo que paga la
      // familia de página que recibiría el clic.
      //
      // POR QUÉ. `currency-gsc` ordena el trabajo por CLICS POTENCIALES y `currency-site-analytics`
      // mide el RPM por FAMILIA — con el mismo `bucketOf`, a propósito, "para que las dos tablas se
      // puedan cruzar fila a fila". Nadie las cruzaba, y entre las familias hay un factor de
      // trescientos (GA4 3–15/9/2026; las cifras sólo en `docs/seo/data/`, gitignored, porque este
      // repo es público). Con ese spread una cola ordenada por clics manda a trabajar justo donde el
      // clic no paga. Este job hace esa cuenta y además mide el libro de cambios
      // (`docs/seo/experiments.json`): cada cambio declarado, 28 días después, como PORCIÓN de los
      // clics del sitio — sobre una serie que se multiplicó por seis, un antes/después crudo
      // declara ganador hasta a no tocar nada.
      //
      // NO PUBLICA NADA ni toca ningún catálogo: escribe un documento privado que una persona lee
      // en /estadisticas-de-busqueda.
      //
      // 11:50 UTC: después de currency-site-analytics (10:51) y de currency-gsc (11:20), que son
      // los dos snapshots que lee. NO sale a ninguna API — sin credenciales nuevas y sin cuota que
      // agotar. Necesita APP_MONGO_URI.
      name: "currency-revenue-plan",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_revenue_plan.js",
      cron_restart: "50 11 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // /estadisticas-de-uso (privada, requireAdmin): Cloudflare RUM, GA4 comportamiento, inspección de URLs,
      // sitefeedbacks y, cuando exista su variable, Clarity/Bing/Cloudflare zona/CrUX. Escribe APP DB
      // usageinsightsnapshots + usageinsightdays. Necesita APP_MONGO_URI. docs/analytics/USAGE_INSIGHTS.md
      name: "currency-usage-insights",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_usage_insights.js",
      cron_restart: "21 12 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Fichas de /tiendas-online-uruguay: por cada tienda del registro curado
      // (classes/stores/registry.ts) lee su home, la antigüedad del dominio (crt.sh, Wayback),
      // Trustpilot (:3029), Google Maps (:2221, sólo si el sitio de la ficha ES el dominio), las
      // menciones en r/uruguay y r/montevideo (Arctic Shift) y la presencia en los catálogos propios
      // → APP DB `storeprofiles`. Una fuente que falla conserva su último valor con su fecha vieja.
      // Cada tienda se guarda apenas se lee y sólo si alguna fuente externa contestó (un backfill de
      // Reddit de horas no pierde lo hecho); si las primeras 10 tiendas no obtuvieron ninguna
      // respuesta, las fuentes están caídas: corta sin escribir y sale con 1. Reddit se lee por
      // ventanas con cursor por tienda y un presupuesto de llamadas por corrida
      // (STORES_REDDIT_MAX_CALLS, 900 por defecto): el backfill de 24 meses lleva varias semanas.
      //
      // Domingos 07:17 UTC = 04:17 en Montevideo. Semanal porque reseñas y antigüedad se mueven en
      // semanas, y porque Arctic Shift pide ir despacio: recorrer las menciones de todo el registro
      // lleva su rato. Vecinos reales: currency-loan-tiers (domingos 07:23),
      // currency-property-services (domingos 07:33) y currency-property-opportunities-hourly (minuto
      // :17 de cada hora); ninguno usa los mismos servicios externos. Arctic Shift también lo lee
      // currency-charruadevs, pero a las 12:14. Minuto 17: no es múltiplo de 5. Necesita APP_MONGO_URI.
      //
      // Fix round 1 (I1): shares scripts/run-store-profiles.sh with currency-store-reddit — the two
      // load and rewrite the SAME APP DB `storeprofiles` documents, and a --reddit-only run can take
      // up to ~4h on the full call budget (measured ~16.7s/call × 900), long enough to still be
      // running when this weekly run starts. The wrapper's shared flock (STORES_LOCK_FILE) keeps
      // them from ever running together: this job WAITS (up to STORES_FULL_LOCK_WAIT_SECONDS,
      // 7200s) instead of racing or canceling the nightly job.
      name: "currency-store-profiles",
      autorestart: false,
      exec_mode: "fork",
      script: "scripts/run-store-profiles.sh",
      interpreter: "bash",
      cron_restart: "17 7 * * 0",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Task 13: nightly `--reddit-only` — same wrapper/script as currency-store-profiles, but it
      // asks Reddit only; site/age/trustpilot/google and the catalogue keep exactly last week's
      // value. Measured on Task 12: a store's 24-month Arctic Shift backfill costs ~90 calls (~25
      // min), so the weekly job's 900-call budget would need ~8 weeks to finish backfilling all 76
      // stores. Nightly does NOT spend the full 900-call budget, though: its own wall-clock cap
      // (STORES_REDDIT_MAX_MINUTES, 150 min) cuts it off first, and at ~16.7s/call (measured) that
      // is only ~540 calls/night (150*60/16.7 ≈ 540) — so the 76-store backfill (~90 calls each,
      // ~6,840 calls total) takes ~13 nights instead (6840/540 ≈ 12.7), not ~8. The other signals
      // stay weekly on purpose: Google Places (fetchGoogle) charges per call, and re-reading a
      // domain's age or Trustpilot every night would answer nothing new.
      //
      // 03:41 UTC = 00:41 in Montevideo, free of every other cron in this file. autorestart:false and
      // exec_mode:"fork" for the same reason as every other cron app here: pm2 must not turn "runs
      // once a night" into "runs forever". A store is only saved when Reddit itself progressed this
      // run (a new mention or a moved cursor) — a night with nothing new for a store writes nothing.
      //
      // Fix round 1 (I1, and rulings 2-3): shares the lock above with currency-store-profiles as the
      // NON-blocking side (`flock -n`) — if the weekly full run holds it, this job prints and exits 0
      // instead of waiting or racing it. It also skips a store whose 24-month backfill already
      // finished (`needsRedditBackfill` — the weekly job keeps that store's signal fresh from there)
      // and caps its own wall clock at STORES_REDDIT_MAX_MINUTES (default 150), independent of the
      // call budget, so retries/backoff on an unusually slow night cannot run it into the Sunday
      // weekly job's start.
      name: "currency-store-reddit",
      autorestart: false,
      exec_mode: "fork",
      script: "scripts/run-store-profiles.sh",
      interpreter: "bash",
      args: "--reddit-only",
      cron_restart: "41 3 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Lender TEA refresh (bancos/financieras/cooperativas/fintech) for /prestamos-uruguay.
      // Claude reads each lender's own page on the OMEN 15 (classes/claude_work) and the code finds
      // every figure written there before storing it (classes/loans/reading.ts). Each lender once a
      // week, so most days it asks for three or four. Daily 08:51 UTC ≈ 05:51 America/Montevideo;
      // not a multiple of 5, so it never races currency-sync.
      name: "currency-loans",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_loans.js",
      cron_restart: "51 8 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Weekly lender-FACT refresh for the /mejores-prestamos-uruguay tier list. Different job
      // from currency-loans above and not a duplicate of it: that one chases a single number (the
      // TEA) daily, this one re-reads the things that decide the RANKING — whether the lender
      // still lends to people with Clearing marks, whether the insurance is compulsory, whether
      // you can cancel early — which live in terms-and-conditions pages that a grounded one-shot
      // lookup cannot reach. Uses the private Claude endpoint (WebSearch + WebFetch), verifies
      // every citation itself, and writes one snapshot row to the NUXT APP's MongoDB.
      //
      // Sundays 07:24 UTC ≈ 04:23 America/Montevideo: weekly because these facts move on the scale
      // of months and each run spends ~25 calls of a quota shared with a human; 07:24 to sit clear
      // of currency-content-gaps (05:35) and well before the Reddit jobs wake at 11:00. Minute 24:
      // not a multiple of 5, so it never races currency-sync. Refuses to run without APP_MONGO_URI
      // or without CLAUDE_AGENT_API_KEY.
      name: "currency-loan-tiers",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_loan_tiers.js",
      cron_restart: "24 7 * * 0",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // ¿Se siguen actualizando los datos que publica el sitio? Mira la fecha de los documentos de
      // classes/freshness/registry.ts, no escribe nada, y con uno pasado de su límite avisa por Telegram
      // y sale con 1. 13:26 UTC: después de las diarias de la mañana.
      name: "currency-data-freshness",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_data_freshness.js",
      cron_restart: "26 13 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Cluster mode, 2 instances: `pm2 reload` (scripts/deploy-backend.sh) then
      // rolls instances one at a time, so a deploy never takes the API down.
      // Safe because the API path writes nothing to disk — ProxyFileService is
      // only used by the aguerrebere/pando scrapers, which run in the separate
      // currency-sync process, and sync_cambio.ts's file writes live in that
      // same job, not the server. Mongo and Redis hold all shared state.
      name: "currency-server",
      autorestart: true,
      exec_mode: "cluster",
      instances: 2,
      script: "dist/index.js",
      // `pm2 reload` waits for the new worker to listen before stopping the old one, and gives that
      // one time to finish its requests (classes/Express/graceful.ts drains for 20 s at most). With
      // pm2's defaults the old worker was killed 3 s after the fork, whether the new one listened or not.
      listen_timeout: 60000,
      kill_timeout: 25000,
    },
    {
      name: "currency-sheet",
      autorestart: true,
      exec_mode: "fork",
      script: "dist/sync_sheet.js",
    },
    {
      // Open-source MCP server (Streamable-HTTP). Build first: `cd mcp && npm ci && npm run build`.
      name: "currency-mcp",
      autorestart: true,
      exec_mode: "fork",
      cwd: "./mcp",
      script: "dist/index.js",
      env: {
        MCP_TRANSPORT: "http",
        MCP_HTTP_PORT: "8788",
        API_BASE_URL: "https://api.cambio-uruguay.com",
      },
    },
    // Social bots. Build first: `cd mcp && npm ci && npm run build && cd ../bots && npm ci && npm run build`.
    // All read env from bots/.env (see bots/.env.example); each process is a no-op without its creds.
    {
      // Telegram interactive bot (long-poll). Single instance only.
      name: "currency-bot-telegram",
      autorestart: true,
      exec_mode: "fork",
      cwd: "./bots",
      script: "dist/entries/telegram.js",
    },
    {
      // Discord interactive bot (gateway). Register slash commands once: `npm run register:discord`.
      name: "currency-bot-discord",
      autorestart: true,
      exec_mode: "fork",
      cwd: "./bots",
      script: "dist/entries/discord.js",
    },
    {
      // Daily report — 09:00 America/Montevideo (12:00 UTC).
      name: "currency-daily",
      autorestart: false,
      exec_mode: "fork",
      cwd: "./bots",
      script: "dist/entries/daily_report.js",
      cron_restart: "0 12 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Intraday big-move alerts — every 15 min, ~08:00–18:00 America/Montevideo.
      name: "currency-alerts",
      autorestart: false,
      exec_mode: "fork",
      cwd: "./bots",
      script: "dist/entries/alert_check.js",
      cron_restart: "*/15 11-21 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // One evergreen guide to X — Mon/Wed/Fri 11:00 America/Montevideo (14:00
      // UTC), two hours after the daily report so the two never land together.
      //
      // Posts NOTHING until `CONTENT_PROMO_ENABLED=1` is set in bots/.env: the
      // Twitter credentials are already on the box for the daily report, so
      // without that second flag this app would start posting to a real audience
      // the moment pm2 picked it up. Until then it logs the tweet it would send.
      name: "currency-content-promo",
      autorestart: false,
      exec_mode: "fork",
      cwd: "./bots",
      script: "dist/entries/content_promo.js",
      cron_restart: "0 14 * * 1,3,5",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // RAG index of the public site: crawl the sitemap, chunk the readable text, embed what
      // changed. Writes `ragchunks` to the APP database (the Mongo on this box), so it needs
      // APP_MONGO_URI. 04:20 UTC ≈ 01:20 America/Montevideo — the quietest hour, and it reads our
      // own Nitro server at concurrency 4 for about ten minutes.
      name: "currency-rag-index",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_rag_index.js",
      cron_restart: "20 4 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // The Reddit answering bot. Every 12 minutes, 11:00–23:59 UTC (08:00–20:59 America/
      // Montevideo) — the hours when the subs are awake and a comment gets read.
      //
      // Answers AT MOST ONE thread per run and is capped again per day / per sub / per page in
      // classes/redditbot/limits.ts. Posts NOTHING until `REDDIT_BOT_ENABLED=1` AND
      // `REDDIT_BOT_DRY_RUN=0` are both set alongside the bot's own Reddit credentials: same
      // two-gate reasoning as currency-content-promo, because deploying the file must not be what
      // starts talking to strangers.
      name: "currency-reddit-bot",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_reddit_bot.js",
      // POR HORA, al minuto 6. Era cada doce minutos, con una ventana de ocho horas y un comentario
      // por corrida; ahora la ventana es de una semana y la corrida contesta hasta tres hilos
      // durmiendo entre uno y otro, así que una corrida puede durar media hora y dispararla cinco
      // veces en ese rato no agregaría nada. El minuto 6 la deja lejos del :00 de todo el mundo y
      // del :09 de su propio watcher.
      //
      // Las horas de silencio NO viven acá sino en `REDDIT_BOT_QUIET_HOURS_UTC` (03–10 UTC por
      // defecto, o sea 00–07 de Montevideo): el cron las apagaría igual, pero un rango de horas en
      // la línea del cron es invisible desde el código y ya pasó una vez que alguien mirara los
      // límites del bot sin encontrar por qué no publicaba de mañana.
      cron_restart: "6 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Reads back the score of every comment posted in the last 72 h, and pauses the bot for 48 h
      // if three of them were removed or downvoted inside a day. This is the half that makes
      // auto-posting safe: without it, a miscalibrated threshold keeps producing six comments a day
      // until a human notices.
      name: "currency-reddit-bot-watch",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_reddit_bot_watch.js",
      cron_restart: "9 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    // LAS DOS APPS QUE ABRÍAN HILOS SE FUERON DE ACÁ (2026-08-19).
    //
    // `currency-reddit-social` comentaba sin enlace para juntar karma, y `currency-reddit-ask`
    // publicaba una pregunta por día en r/AskUruguayan. Las dos estaban apagadas desde que ese sub
    // baneó a la cuenta, y las dos dejaron de tener sentido el día que la cuenta pasó a ser una con
    // 1.165 de karma y nueve meses de antigüedad: el karma ya no hay que fabricarlo, y abrir hilos
    // es justo lo que hizo que un moderador mirara el historial y baneara. La cuenta SOLO COMENTA, y
    // eso no es una decisión del cron —que se cambia agregando otro cron— sino de `post.ts`, que se
    // niega a llamar a /api/submit sin REDDIT_BOT_ALLOW_POSTS=1.
    //
    // El código de los dos pases sigue en classes/redditbot/{ask,social}/ y sus entrypoints existen:
    // borrarlo sería perder la investigación de novedad y el medidor de karma, que costaron y que
    // sirven si algún día vuelve a hacer falta. Lo que no existe más es el cron que los dispara.
    //
    // En el VPS hay que sacarlas a mano una vez: `pm2 delete currency-reddit-social currency-reddit-ask`.
    // El deploy no borra apps, sólo arranca las que están en OTHER_APPS.
    {
      // La foto pública de lo que el bot contestó, para /estadisticas-reddit. Agrega el ledger y
      // escribe UN documento en la Mongo de la APP; no habla con Reddit ni gasta cuota de modelos.
      //
      // 39 minutos después del vigilante (que corre al :09 de cada hora): él es quien actualiza los
      // votos y el estado de cada comentario, así que contar antes de que corra es contar con los
      // números de ayer. Cada tres horas y no una vez por día porque la página muestra "cuántas
      // llevamos" y un contador que se mueve una vez al día se ve roto.
      name: "currency-reddit-stats",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_reddit_stats.js",
      cron_restart: "48 */3 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Clusters the questions the bot could not answer and writes a researched DRAFT (never a
      // page) to docs/reddit-gaps/ when four or more threads ask the same thing. 05:35 UTC.
      name: "currency-content-gaps",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_content_gaps.js",
      cron_restart: "35 5 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // What Uruguay is searching and talking about right now: Google Trends' UY daily RSS +
      // Google News' UY economy feed + the hot listings of the Uruguayan subs, classified
      // money / maybe / no, into the APP database (`trendssnapshots`) for /tendencias-uruguay.
      // Needs APP_MONGO_URI and refuses to run without it.
      //
      // Every 3 hours at minute 8: Google's daily list turns over during the day and the Reddit
      // hot listing moves faster than that, but nothing here changes minute to minute. Minute 8
      // keeps it off the */5 of currency-sync.
      name: "currency-trends",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_trends.js",
      cron_restart: "8 */3 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Videos de economía (/videos-de-economia-uruguay). Reads the public YouTube Atom feed of
      // every channel in classes/videos/channels.ts. Skip 04:26 through 07:26 UTC, when YouTube
      // repeatedly returned 503 even after both retries (BACKEND-27). The 08:26 UTC refresh
      // catches up before /feeds/x.xml can publish overnight videos at 08:30 Montevideo (11:30 UTC).
      // Keep hourly reads elsewhere for the 90-minute delay in app/utils/videoPosts.ts.
      // Needs APP_MONGO_URI: the snapshot lives in the Nuxt app's database.
      name: "currency-videos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_videos.js",
      // PM2's Croner rejects comma-separated ranges while loading the entire ecosystem.
      cron_restart: "26 0,1,2,3,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Social cards (classes/socialcards/): draws, once per post, the engraving behind the image
      // every LinkedIn/X post carries (OpenAI image model on the ChatGPT plan's credit, scene and
      // headline by Claude on the plan's credit). Hourly with a per-run budget: it works through the
      // backlog in the first hours and then finds nothing to draw. The API renders the cards
      // (GET /social-card); this job only fills `socialbackgrounds`. Needs APP_MONGO_URI and
      // OPENAI_IMAGES_API_KEY (without the key it exits 0 and cards print on plain paper).
      name: "currency-social-images",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_social_images.js",
      cron_restart: "34 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Apps útiles (/apps-utiles-uruguay). Reads the public Google Play and App Store listing of
      // every app in classes/usefulapps/catalog.ts (robots-allowed pages only, ~230 requests at
      // 1.5 s) and writes icon, rating, last version and availability into the Nuxt app's
      // database. Weekly: ratings and versions move in weeks. Thursday 01:34 UTC — a minute used by
      // no other job and a night with nothing else running. Needs APP_MONGO_URI.
      name: "currency-useful-apps",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_useful_apps.js",
      cron_restart: "34 1 * * 4",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Llamados públicos abiertos de Uruguay Concursa para /llamados-publicos-uruguay: lee la API
      // pública del portal (una lista y ~90 detalles, ~4 min) y Claude Haiku dice qué pide cada llamado
      // nuevo, con la frase que lo prueba. Dos veces por día (06:49 y 16:49 en Montevideo): algunos
      // llamados están abiertos menos de una semana. Escribe `publiccalls` y `publiccallmetas` en la
      // base del APP.
      name: "currency-llamados",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_llamados.js",
      cron_restart: "49 9,19 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Contesta las preguntas del buzón del sitio cuando la respuesta está en el sitio o en una página
      // oficial uruguaya; lo demás queda para la tarea diaria. Sin mensajes pendientes no llama a ninguna
      // IA. Necesita APP_MONGO_URI, API_ADMIN_TOKEN y `claude_cli_api_key`. Ver
      // docs/app/BUZON_RESPUESTAS.md.
      name: "currency-feedback-answer",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_feedback_answer.js",
      cron_restart: "5-59/15 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Ideas de emprendimientos que se detuvieron, de /ideas-de-negocio-para-retomar-uruguay: lee las
      // listas y las fichas del CIE de la ORT y de ANII (~140 páginas, 0,7 s entre pedidos). No llama a
      // ninguna IA: lo que falta evaluar o investigar queda en el log («pendientes») y lo completa
      // `npm run incubadoras_review` con el Claude CLI. Escribe `incubatedprojects` y
      // `incubatedprojectmetas` en la base del APP. Semanal, miércoles 05:41 UTC: las listas cambian unas
      // pocas veces por año. Necesita APP_MONGO_URI. Ver docs/app/INCUBADORAS.md.
      name: "currency-incubadoras",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_incubadoras.js",
      cron_restart: "41 5 * * 3",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Fichas de /apps-hechas-en-uruguay/<slug>: salud de la web de cada proyecto y capturas webp
      // (escritorio + celular) con el Chrome del VPS (launchChrome). Escribe `hechasenuyapps`
      // (health, shots) y `hechasenuyshots` (bytes) en la base del APP; nunca el contenido, que carga
      // `npm run apps_uy_upsert`. Semanal, martes 06:25 UTC: ningún otro consumidor de Chrome a esa
      // hora. Necesita APP_MONGO_URI.
      name: "currency-apps-uy",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_apps_uy.js",
      cron_restart: "25 6 * * 2",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Armadores de muebles (/armadores-de-muebles-montevideo): relevamiento editorial + Google
      // Places por el proxy :2221 (semanal) + Facebook Marketplace (Chrome del perfil por
      // CDP, puente :9657 de respaldo; lee la ficha de los avisos nuevos) + MercadoLibre Servicios
      // por el puente :9656 (barrio por el filtro de ciudad de ML). UN documento en la base del APP
      // (`armadorsnapshots`). Diario 18:05 UTC: el minuto :05 no lo usa ningún consumidor horario de
      // los puentes de ML y FB (sillas :23, autos :29, celulares :37, motos :44, alquileres :47,
      // equipar :53, movilidad :07), y una fuente caída conserva sus filas. Needs APP_MONGO_URI.
      name: "currency-armadores",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_armadores.js",
      cron_restart: "5 18 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Desarmaderos y casas de autopartes (/desarmaderos-de-autos-uruguay): las fichas de Google Maps
      // cuyo nombre dice el rubro, por el proxy :2221 (93 consultas, ~1 min; no usa los puentes de ML ni
      // de Facebook). Días 1 y 15, 08:27 UTC: estos negocios cambian poco. Si
      // pm2 lo lanza al registrarlo o recrearlo y la última lectura es de esta semana, sale sin leer.
      // Needs APP_MONGO_URI.
      name: "currency-desarmaderos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_desarmaderos.js",
      cron_restart: "27 8 1,15 * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Residenciales para personas mayores (/residenciales-para-adultos-mayores-uruguay): las listas
      // del MSP (PDF de habilitados y dos planillas de datos abiertos) y del MIDES (una tabla por
      // departamento), unidas en un documento, más lo que ellas no dicen de cada casa: Google Maps (las
      // fichas se releen a los 30 días), punto del mapa y sitio web. Los lunes 08:21
      // UTC: las listas cambian un par de veces por año y la última lectura buena queda si algo falla.
      // Needs APP_MONGO_URI.
      name: "currency-residenciales",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_residenciales.js",
      cron_restart: "21 8 * * 1",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Directorio de negocios (/negocios-uruguay): dentistas, ferreterías, farmacias… de Google Maps, con los
      // servicios y precios que cada uno publica en su sitio, leídos por Claude (el plan del dueño, sin cargo).
      // Todos los días 05:22 UTC: barre los rubros que tienen 30 días o más y sigue con las fichas,
      // sitios y lecturas que falten, sin tope de pedidos a Google. Lanzarlo de más no repite nada. Corta a
      // los 45 min. Needs APP_MONGO_URI.
      name: "currency-negocios",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_negocios.js",
      cron_restart: "22 5 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Dónde falta cada rubro (/donde-abrir-un-negocio-uruguay): compara lo que dejó currency-negocios con la
      // gente que vive en cada zona, y con lo que piden por un local. Lee una vez por día los locales en VENTA de
      // InfoCasas, Casasweb y Mercado Libre; del puente de este último, sólo si arranca entre :13 y :19, el hueco
      // que dejan los jobs de cada hora. Va a las 11, después de currency-negocios (05:22) y lejos de los barridos
      // largos de esos mismos portales: alquileres (04:52), oportunidades (06:21), autos (07:43 a ~10:15), sillas
      // (11:41), depósitos (19:13). Needs APP_MONGO_URI.
      name: "currency-negocios-nichos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_negocios_nichos.js",
      cron_restart: "13 11 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Productos que te cambian la vida (/productos-que-te-cambian-la-vida-uruguay): lo que nombró
      // r/uruguay en el hilo del 19/11/2026 con su precio de hoy, SÓLO Mercado Libre por el puente
      // :9656 (classes/productosvida/registry.ts). El minuto :13 es el hueco libre del puente
      // (:13–:21, después de movilidad-specs :01 y movilidad-horaria :07, antes de sillas-horaria
      // :23). Las horas 00/04/16/20 esquivan autos-parts (01/02/12/18/21/22), el barrido diario de autos
      // (07:43 a ~10:15) y la diaria de sillas (11:41). A lo sumo 66 pedidos (33 búsquedas × 2
      // páginas). pm2 lanza la app al registrarla, al recrearla y en cada `pm2 resurrect`, a
      // cualquier minuto: fuera de :13–:14 de esas horas `main()` deja una línea y sale sin leer ni
      // conectar. Ninguna página nueva después de 6 minutos desde el arranque; en el peor caso
      // (cada pedido agota sus reintentos) la última termina ~8,5 minutos después, antes de las :23.
      // Needs APP_MONGO_URI.
      name: "currency-productos-vida",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_productos_vida.js",
      cron_restart: "13 0,4,16,20 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Emprendimientos de Instagram (/emprendimientos-de-instagram-uruguay): descubre cuentas
      // (semillas, sugerencias de la página, Reddit una vez por día, Uruguay Emprendedor una vez por
      // semana con 80 fichas por corrida, 12 búsquedas web por corrida con Gemini y la bola de nieve
      // de colaboraciones, menciones y textos de posts de curadoras), lee hasta 50 perfiles públicos
      // de Instagram por corrida en UN Chrome headless sin sesión (~8 min; Instagram limita la IP
      // a unas 200 lecturas de perfil por hora y media, medido el 23/11/2026, y la corrida corta
      // sola si empieza a limitar) y clasifica lo nuevo con los créditos
      // de Claude (Gemini de respaldo). Diez corridas por día porque las fotos firmadas vencen a los
      // ~4 días y cada cuenta publicada se relee antes; sin las 6 y las 8 UTC para no leer Instagram
      // desde la misma IP que la corrida completa de alquileres (04:52, que lee sus cuentas de
      // inmobiliarias). Sale con 1 si Instagram no devuelve perfiles, sin cambiar ningún estado.
      // `EMPRENDIMIENTOS_ENABLED=0` la apaga. Needs APP_MONGO_URI.
      name: "currency-emprendimientos",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_emprendimientos.js",
      cron_restart: "28 0,2,4,10,12,14,16,18,20,22 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Traducción por máquina de las páginas (app/utils/autoTranslate.ts): recorre el sitemap
      // español por prioridad, corta cada página con el mismo código que la traduce al renderizar,
      // traduce lo que falta con tr-file (inglés y portugués primero) y mide la cobertura por página
      // e idioma. Corre DESDE app/ (sus dependencias y su .env: MONGO_URI y NUXT_API_ADMIN_TOKEN).
      // Cada 10 minutos, con tope de caracteres y de tiempo por corrida y un lease en la base para
      // que dos corridas no se pisen. Ver app/AGENTS.md, "Traducción por máquina".
      name: "currency-autotranslate",
      autorestart: false,
      exec_mode: "fork",
      script: "app/scripts/i18n/autotranslate-job.mjs",
      cron_restart: "4-59/10 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Termómetro del mercado IT (/mercado-it-uruguay): r/CharruaDevs desde Arctic Shift, cada post
      // y cada comentario "de mercado" clasificado con Gemini (postura −2…+2, tema, IA, relato),
      // votos vivos vía la API de Reddit y un snapshot en la base del APP. Diario 12:14 UTC: minuto
      // 14, fuera de los */5 de currency-sync; ~100 textos nuevos por día. Necesita APP_MONGO_URI y
      // la clave de Gemini.
      name: "currency-charruadevs",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_charruadevs.js",
      cron_restart: "14 12 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Regional board for /cotizaciones-de-la-region and `GET /regional`: thirteen public
      // sources across Argentina, Brasil, Paraguay, Chile and Bolivia (four of them central
      // banks), joined with this site's own Uruguayan board.
      // Every 10 minutes because the job also writes the CHANGE LEDGER, and a ledger only ever sees
      // what it is looking at: its resolution IS this interval. The Argentine blue and the Brazilian
      // spot move through the whole trading day, so ten minutes is the difference between "the blue
      // moved twice today" and "the blue moved eleven times, and here is when".
      // One run is ~25 HTTP requests spread over fifteen hosts, each throttled per host inside
      // classes/regional/net.ts. Overlapping with currency-sync (*/5) costs nothing: different
      // collections, different upstreams.
      name: "currency-regional",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_regional.js",
      cron_restart: "*/10 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Same entrypoint with --backfill: also pulls the daily series the publishers hand out
      // themselves (the seven Argentine dollars since 2011, the Brazilian PTAX, Chile's
      // observed dollar year by year) and upserts them by (key, day). Idempotent, so a
      // re-run costs time and nothing else.
      // 05:09 UTC ≈ 02:09 America/Montevideo: after the rental sweep (04:52) and before the
      // content-gap job (05:35), and nowhere near the *:00/*:20/*:40 live refresh.
      name: "currency-regional-history",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_regional.js",
      args: "--backfill",
      cron_restart: "9 5 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Los precios oficiales del SIPC (MEF / Area Defensa del Consumidor), y el historico que
      // el Estado NO guarda: su API devuelve solo el precio de hoy con su fecha y no tiene
      // endpoint de serie, asi que nadie publica la evolucion. 215 POST a compararArticulo con
      // bbox nacional, 341 s y 75.858 observaciones en la corrida completa medida el 2026-09-07.
      // Diario y no mas seguido a proposito: la `fecha` que declara el origen tiene
      // granularidad de dia, asi que correr cada hora no agregaria una sola fila al ledger.
      // 03:12 UTC = 00:12 America/Montevideo: hueco libre, antes de rag-index (04:20) y del
      // barrido de alquileres (04:52).
      name: "currency-precios",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_precios.js",
      cron_restart: "12 3 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Plan D — /ciberlunes-y-black-friday-uruguay: ¿el descuento es real? Reads `pricewatchoffers`
      // (written by equipar and sillas today; never written here), classifies each offer seen TODAY
      // against its OWN last ~60 days, and publishes the day's snapshot to the NUXT APP's database
      // (`priceeventsnapshots`). 15:13 UTC ≈ 12:13 America/Montevideo: after currency-equipar (12:47
      // UTC) and the celulares harvest (14:29 UTC), so every vertical's point for today is already
      // written before this reads it. Needs APP_MONGO_URI.
      name: "currency-price-events",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_price_events.js",
      cron_restart: "13 15 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // /cambios-de-precio-uruguay: recorre las tres colecciones de historial POR AVISO que el sitio
      // ya escribe (pricewatchoffers, carlistings.priceHistory, marketpricelogs) y publica la foto de
      // lo que se movio en los ultimos 7 dias, por vertical. No escribe historial: solo lo lee.
      //
      // 16:09 UTC va despues de currency-market-series (13:03, alquiler y venta), currency-phones
      // (14:29) y currency-movilidad (15:33): la foto del dia ya ve lo que esos tres dejaron escrito.
      // Necesita APP_MONGO_URI.
      name: "currency-price-changes",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_price_changes.js",
      cron_restart: "9 16 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // /avisos-vendidos-uruguay: los avisos que dejaron de ofrecerse en todos los directorios. Lee lo
      // que guardaron las cosechas y currency-fb-photos/-sold (4,9 s medidos) y les pregunta a InfoCasas,
      // Casasweb y Gallito si los que dejamos de ver están dados de baja: hasta 480 por corrida, unos 9 min.
      // Necesita APP_MONGO_URI. docs/app/AVISOS_VENDIDOS.md.
      name: "currency-closed-listings",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_closed_listings.js",
      cron_restart: "55 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // /lo-mas-visto-uruguay y /<directorio>/mas-vistos: el ranking de lo que se mira en cada directorio,
      // con las visitas que cuenta el app (`directoryviewdays`). La primera corrida, y las de los primeros
      // cuatro días, leen además Google Analytics. 12 s medidos. A los :14, después de los catálogos de la
      // hora anterior. Necesita APP_MONGO_URI y GA4_PROPERTY_ID. docs/app/MAS_VISTOS.md.
      name: "currency-directory-views",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_directory_views.js",
      cron_restart: "14 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Hourly recompute, but ONLY inside a CyberLunes/Black Friday window: `--event-only` checks
      // `classes/priceevents/calendar.ts`'s `activeEvent()` and exits 0 immediately — no database
      // connection at all — every hour of the year nothing is happening, and runs the same snapshot
      // build as the daily job the handful of days something is.
      name: "currency-price-events-hourly",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_price_events.js",
      args: "--event-only",
      cron_restart: "19 * * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Seguimiento de precios: una serie diaria por cohorte de alquileres, viviendas en venta y autos
      // usados, más la variación de la misma oferta (docs/app/MARKET_SERIES.md). Sólo LEE los catálogos
      // públicos de la APP DB, así que corre después de todas las cosechas completas (alquileres 04:52,
      // oportunidades 06:21, autos 07:43) y no toca el puente de ML. Needs APP_MONGO_URI.
      name: "currency-market-series",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_market_series.js",
      cron_restart: "3 13 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Termómetro del mercado (docs/app/MARKET_TRENDS.md): ¿sube, baja o no hay tendencia clara?
      // por cohorte de alquiler, vivienda en venta y auto usado, y por cotización. Lee `marketseries`
      // (APP DB) y las cotizaciones (base del backend), escribe `markettrends`, `markettrendmetas` y
      // una vez por mes `markettrendreports`. 13:33 UTC: media hora después de currency-market-series
      // (13:03), que escribe la mediana del día. Una corrida con menos del 60 % de las series con
      // veredicto de la anterior no escribe y sale con 1. Needs APP_MONGO_URI.
      name: "currency-market-trends",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_market_trends.js",
      cron_restart: "33 13 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // El panel de dueños e inmobiliarias: estimación, semanas e inmobiliaria de cada aviso de casa o
      // apartamento. Sólo lee lo que cosecharon los demás. 14:51 UTC, después de las series (13:03).
      name: "currency-property-panel",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_property_panel.js",
      cron_restart: "52 14 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
    {
      // Qué negocio de Google Maps es cada inmobiliaria del panel: web, puntaje, reseñas, teléfono y
      // sucursales. Pregunta por todas, todos los días. 15:21 UTC, media hora después del panel.
      name: "currency-agency-business",
      autorestart: false,
      exec_mode: "fork",
      script: "dist/sync_agency_business.js",
      cron_restart: "21 15 * * *",
      log_date_format: "YYYY-MM-DD HH:mm Z",
    },
  ],
};
