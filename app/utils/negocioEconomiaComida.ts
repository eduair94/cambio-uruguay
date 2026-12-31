// Cuánto vende, cuesta y necesita cada tipo de local de comida. Sigue las mismas reglas que negocioEconomia.ts, que lo suma a
// los demás rubros. Relevado el 30/12/2026. Lo propio de la comida: la comisión de las aplicaciones (`delivery`), el local que
// ya tiene la cocina hecha (`equipped`) y cuántos cierran antes de los tres años (INE, alojamiento y comida).
import type { RubroEconomia } from './negocioRentabilidad'

export const NEGOCIO_ECONOMIA_COMIDA: readonly RubroEconomia[] = [
  {
    rubro: 'restaurantes',
    format: 'Restaurante de barrio con 45 sillas: menú del día, minutas y pastas, almuerzo y cena',
    m2: {
      low: 70,
      mid: 110,
      high: 200,
    },
    sales: {
      low: 459000,
      mid: 1211000,
      high: 2833000,
    },
    drivers: [
      {
        what: 'Salón, almuerzo: menú del día o minuta con bebida, por cubierto',
        ticketUyu: 490,
        units: 728,
      },
      {
        what: 'Salón, cena y fin de semana: plato, bebida y a veces postre, por cubierto',
        ticketUyu: 850,
        units: 572,
      },
      {
        what: 'Para llevar y pedidos por teléfono, por pedido',
        ticketUyu: 560,
        units: 260,
      },
      {
        what: 'Pedidos por aplicación, por pedido',
        ticketUyu: 950,
        units: 234,
      },
    ],
    rampMonths: 8,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 31,
      mid: 35,
      high: 40,
    },
    staff: [
      {
        role: 'Cocinero',
        count: {
          low: 1,
          mid: 2,
          high: 3,
        },
        nominalUyu: 45000,
      },
      {
        role: 'Peón general de cocina y lavado',
        count: {
          low: 1,
          mid: 2,
          high: 3,
        },
        nominalUyu: 33358,
      },
      {
        role: 'Mozo de salón',
        count: {
          low: 1,
          mid: 2,
          high: 4,
        },
        nominalUyu: 34519,
      },
    ],
    delivery: {
      sharePct: 18,
      commissionPct: 25,
    },
    owner: {
      role: 'Está en la caja y en el salón, y compra',
      payUyu: 50000,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 1700,
      mid: 2800,
      high: 4800,
    },
    other: [
      {
        what: 'Supergás',
        monthlyUyu: 18950,
      },
      {
        what: 'Envases, servilletas y descartables',
        monthlyUyu: 9000,
      },
      {
        what: 'Agua y saneamiento',
        monthlyUyu: 9000,
      },
      {
        what: 'Limpieza',
        monthlyUyu: 6000,
      },
      {
        what: 'Mantenimiento, reparaciones y reposición de vajilla',
        monthlyUyu: 10000,
      },
      {
        what: 'Control de plagas, residuos y limpieza de campana y ducto',
        monthlyUyu: 5000,
      },
      {
        what: 'Internet, sistema de caja y derechos de música',
        monthlyUyu: 5500,
      },
      {
        what: 'Ropa de trabajo',
        monthlyUyu: 1500,
      },
      {
        what: 'Seguro del local',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Cocina industrial de 6 hornallas con horno',
        qty: 1,
        usd: 1610,
      },
      {
        what: 'Campana de acero inoxidable con extractor',
        qty: 2,
        usd: 867,
      },
      {
        what: 'Freidora a gas de 2 cubas',
        qty: 1,
        usd: 351,
      },
      {
        what: 'Plancha chivitera a gas de 90 cm',
        qty: 1,
        usd: 984,
      },
      {
        what: 'Horno de convección o a gas',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Heladera bajo mesada',
        qty: 2,
        usd: 1500,
      },
      {
        what: 'Heladera exhibidora vertical para bebidas',
        qty: 1,
        usd: 683,
      },
      {
        what: 'Freezer horizontal',
        qty: 2,
        usd: 600,
      },
      {
        what: 'Mesada de trabajo de acero inoxidable de 1,80 m',
        qty: 3,
        usd: 250,
      },
      {
        what: 'Piletas, grifería, estantes y termotanque',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Mesa',
        qty: 16,
        usd: 112,
      },
      {
        what: 'Silla',
        qty: 48,
        usd: 31,
      },
      {
        what: 'Vajilla, cubiertos, copas y ollas, por asiento',
        qty: 45,
        usd: 45,
      },
      {
        what: 'Aire acondicionado de 18.000 BTU, con instalación',
        qty: 2,
        usd: 770,
      },
      {
        what: 'Computadora, comandera, cobro con tarjeta y cartel',
        qty: 1,
        usd: 1300,
      },
      {
        what: 'Procesadora, balanza, microondas, cafetera y cuchillos',
        qty: 1,
        usd: 1200,
      },
    ],
    equipmentUsd: {
      low: 12274,
      mid: 21457,
      high: 41550,
    },
    fitOutUsdM2: {
      low: 390,
      mid: 610,
      high: 880,
    },
    equipped: {
      fitOutUsdM2: 130,
      equipmentUsd: 7500,
    },
    stockUsd: {
      low: 1200,
      mid: 2600,
      high: 5000,
    },
    permitsUsd: {
      low: 1000,
      mid: 1810,
      high: 3670,
    },
    permits: [
      {
        what: 'Registro nacional de locales de alimentos (RUNAEV)',
        who: 'Intendencia',
        url: 'https://www.gub.uy/tramites/habilitacion-local-runaev',
      },
      {
        what: 'Carné de manipulación de alimentos de cada persona',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-de-habilitacion-en-manipulacion-de-alimentos',
      },
      {
        what: 'Habilitación del local, a nombre del dueño nuevo',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
      {
        what: 'Registro para vender bebidas alcohólicas',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.impo.com.uy/bases/decretos/63-2020',
      },
      {
        what: 'Permiso para poner mesas en la vereda',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/colocacion-de-mesas-y-sillas-en-la-via-publica-con-o-sin-entarimado',
      },
    ],
    elasticity: 0.8699999999999999,
    closedByYear3: 67,
    premises:
      'Planta baja con vidriera, dos baños, trifásica, cámara de grasa y salida para un ducto hasta la azotea.',
    sources: [
      {
        label: 'La Pasiva, carta con precios',
        url: 'https://www.lapasiva.uy/menu',
      },
      {
        label:
          'Antojate, análisis de precios de cartas de PedidosYa y de locales de Google Maps en Uruguay',
        url: 'https://antojate.uy/analiticas',
      },
      {
        label: 'Antojate, precio de los ravioles en las cartas (172 lugares, mediana $ 459)',
        url: 'https://antojate.uy/plato/ravioles',
      },
      {
        label: 'MostraloWeb, cuánto cobra PedidosYa',
        url: 'https://mostraloweb.com/blog/dependes-de-pedidosya-como-vender-sin-comisiones-en-uruguay',
      },
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 12 subgrupo 04 (restaurantes, parrilladas y cantinas), acta del 7/12/2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-12/12.4.pdf',
      },
      {
        label: '220.uy, impacto de la gastronomía en la economía de Maldonado (estudio de PwC)',
        url: 'https://220.uy/contenido/28648/aromas-y-sabores-destacan-el-impacto-de-la-gastronomia-en-la-economia',
      },
      {
        label: 'Toby, costeo de recetas de restaurante en Uruguay (ejemplo)',
        url: 'https://tobyapp.fr/es-uy/costeo-de-recetas/restaurante',
      },
      {
        label: 'INE, proporción de empresas sobrevivientes',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/Demograf%C3%ADa%20de%20Empresas/1%20-%20Proporcion%20de%20empresas%20sobrevivientes.pdf',
      },
      {
        label: 'Montevideo Portal, opinión: del rubro gastronómico, solo el 10 % es rentable',
        url: 'https://www.montevideo.com.uy/Columnistas/Opinion--Del-rubro-gastronomico-solo-el-10-es-rentable-el-resto-empata-o-pierde-uc762621',
      },
      {
        label: 'Zoqi, comisión de PedidosYa en Uruguay',
        url: 'https://zoqi.com.br/es/uy/como-migrar-clientes-de-pedidosya-a-pedidos-directos-uruguay',
      },
    ],
    caveat:
      'Los cubiertos por día son una estimación: con 15 % menos de venta, el local medio pierde.',
  },
  {
    rubro: 'parrilladas',
    format: 'Parrillada de barrio con parrilla a leña y 60 sillas, abierta de martes a domingo',
    m2: {
      low: 80,
      mid: 140,
      high: 280,
    },
    sales: {
      low: 525000,
      mid: 1401000,
      high: 3546000,
    },
    drivers: [
      {
        what: 'Salón, cena: carne, parte de una entrada y guarnición, y bebida, por cubierto',
        ticketUyu: 1100,
        units: 780,
      },
      {
        what: 'Salón, almuerzo y mediodía de fin de semana, por cubierto',
        ticketUyu: 850,
        units: 312,
      },
      {
        what: 'Para llevar, por pedido',
        ticketUyu: 950,
        units: 156,
      },
      {
        what: 'Pedidos por aplicación, por pedido',
        ticketUyu: 1250,
        units: 104,
      },
    ],
    rampMonths: 10,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 35,
      mid: 39,
      high: 44,
    },
    staff: [
      {
        role: 'Parrillero',
        count: {
          low: 1,
          mid: 2,
          high: 2,
        },
        nominalUyu: 47000,
      },
      {
        role: 'Ayudante de cocina',
        count: {
          low: 1,
          mid: 2,
          high: 3,
        },
        nominalUyu: 34519,
      },
      {
        role: 'Mozo de salón',
        count: {
          low: 1,
          mid: 2,
          high: 5,
        },
        nominalUyu: 34519,
      },
      {
        role: 'Peón general de cocina y lavado',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 33358,
      },
    ],
    delivery: {
      sharePct: 9,
      commissionPct: 25,
    },
    owner: {
      role: 'Está en la caja y en el salón, y compra la carne',
      payUyu: 50000,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 1700,
      mid: 2700,
      high: 5000,
    },
    other: [
      {
        what: 'Supergás',
        monthlyUyu: 8420,
      },
      {
        what: 'Envases, servilletas y descartables',
        monthlyUyu: 6000,
      },
      {
        what: 'Agua y saneamiento',
        monthlyUyu: 9500,
      },
      {
        what: 'Limpieza',
        monthlyUyu: 6500,
      },
      {
        what: 'Mantenimiento, reparaciones y reposición de vajilla',
        monthlyUyu: 11000,
      },
      {
        what: 'Control de plagas, residuos y limpieza de campana y ducto',
        monthlyUyu: 7000,
      },
      {
        what: 'Internet, sistema de caja y derechos de música',
        monthlyUyu: 6500,
      },
      {
        what: 'Ropa de trabajo',
        monthlyUyu: 1800,
      },
      {
        what: 'Leña y carbón',
        monthlyUyu: 18000,
      },
      {
        what: 'Seguro del local',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Parrilla comercial de hierro con brasero, tiro y revestimiento',
        qty: 1,
        usd: 3000,
      },
      {
        what: 'Campana de acero inoxidable con extractor',
        qty: 2,
        usd: 867,
      },
      {
        what: 'Cocina industrial de 6 hornallas con horno',
        qty: 1,
        usd: 1610,
      },
      {
        what: 'Freidora a gas de 2 cubas',
        qty: 1,
        usd: 351,
      },
      {
        what: 'Heladera bajo mesada',
        qty: 2,
        usd: 1500,
      },
      {
        what: 'Heladera exhibidora vertical para bebidas',
        qty: 2,
        usd: 683,
      },
      {
        what: 'Freezer horizontal',
        qty: 1,
        usd: 600,
      },
      {
        what: 'Heladera vertical de más capacidad, para carne',
        qty: 1,
        usd: 1269,
      },
      {
        what: 'Mesada de trabajo de acero inoxidable de 1,80 m',
        qty: 3,
        usd: 250,
      },
      {
        what: 'Piletas, grifería, estantes y termotanque',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Mesa',
        qty: 20,
        usd: 112,
      },
      {
        what: 'Silla',
        qty: 62,
        usd: 31,
      },
      {
        what: 'Vajilla, cubiertos, copas y ollas, por asiento',
        qty: 60,
        usd: 45,
      },
      {
        what: 'Aire acondicionado de 18.000 BTU, con instalación',
        qty: 3,
        usd: 770,
      },
      {
        what: 'Computadora, comandera, cobro con tarjeta y cartel',
        qty: 1,
        usd: 1300,
      },
      {
        what: 'Braseros de mesa, tablas, balanza y cuchillos',
        qty: 1,
        usd: 900,
      },
    ],
    equipmentUsd: {
      low: 14070,
      mid: 25952,
      high: 50602,
    },
    fitOutUsdM2: {
      low: 380,
      mid: 580,
      high: 830,
    },
    equipped: {
      fitOutUsdM2: 130,
      equipmentUsd: 9100,
    },
    stockUsd: {
      low: 1800,
      mid: 3800,
      high: 8000,
    },
    permitsUsd: {
      low: 1000,
      mid: 1810,
      high: 3670,
    },
    permits: [
      {
        what: 'Registro nacional de locales de alimentos (RUNAEV)',
        who: 'Intendencia',
        url: 'https://www.gub.uy/tramites/habilitacion-local-runaev',
      },
      {
        what: 'Carné de manipulación de alimentos de cada persona',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-de-habilitacion-en-manipulacion-de-alimentos',
      },
      {
        what: 'Habilitación del local, a nombre del dueño nuevo',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
      {
        what: 'Registro para vender bebidas alcohólicas',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.impo.com.uy/bases/decretos/63-2020',
      },
      {
        what: 'Permiso para poner mesas en la vereda',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/colocacion-de-mesas-y-sillas-en-la-via-publica-con-o-sin-entarimado',
      },
    ],
    elasticity: 1,
    closedByYear3: 67,
    premises:
      'Planta baja con chimenea propia hasta la azotea, dos baños, cámara de grasa y lugar seco para la leña.',
    sources: [
      {
        label: 'El Rastro Parrillita (Cordón), carta con precios',
        url: 'https://elrastroparrillita.com.uy/menu-parrillada/',
      },
      {
        label: 'Parrilla Pellicer, carta con precios',
        url: 'https://www.parrillapellicer.com.uy/menu',
      },
      {
        label: 'Antojate, precio del asado en las cartas (135 lugares, mediana $ 690)',
        url: 'https://antojate.uy/plato/asado',
      },
      {
        label:
          'Antojate, análisis de precios de cartas de PedidosYa y de locales de Google Maps en Uruguay',
        url: 'https://antojate.uy/analiticas',
      },
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 12 subgrupo 04 (restaurantes, parrilladas y cantinas), acta del 7/12/2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-12/12.4.pdf',
      },
      {
        label: '220.uy, impacto de la gastronomía en la economía de Maldonado (estudio de PwC)',
        url: 'https://220.uy/contenido/28648/aromas-y-sabores-destacan-el-impacto-de-la-gastronomia-en-la-economia',
      },
      {
        label: 'Toby, costeo de recetas de restaurante en Uruguay (ejemplo)',
        url: 'https://tobyapp.fr/es-uy/costeo-de-recetas/restaurante',
      },
      {
        label: 'INE, proporción de empresas sobrevivientes',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/Demograf%C3%ADa%20de%20Empresas/1%20-%20Proporcion%20de%20empresas%20sobrevivientes.pdf',
      },
      {
        label: 'Montevideo Portal, opinión: del rubro gastronómico, solo el 10 % es rentable',
        url: 'https://www.montevideo.com.uy/Columnistas/Opinion--Del-rubro-gastronomico-solo-el-10-es-rentable-el-resto-empata-o-pierde-uc762621',
      },
      {
        label: 'Zoqi, comisión de PedidosYa en Uruguay',
        url: 'https://zoqi.com.br/es/uy/como-migrar-clientes-de-pedidosya-a-pedidos-directos-uruguay',
      },
    ],
    caveat:
      'Los cubiertos por día son una estimación, y el precio de la carne mueve el resultado de un mes a otro.',
  },
  {
    rubro: 'pizzerias',
    format: 'Pizzería de barrio con mostrador, 20 sillas y reparto, abierta de noche',
    m2: {
      low: 40,
      mid: 70,
      high: 130,
    },
    sales: {
      low: 283000,
      mid: 880000,
      high: 2360000,
    },
    drivers: [
      {
        what: 'Pedidos por aplicación, por pedido',
        ticketUyu: 820,
        units: 378,
      },
      {
        what: 'Pedidos por teléfono o WhatsApp con reparto propio, por pedido',
        ticketUyu: 750,
        units: 216,
      },
      {
        what: 'Para llevar en el mostrador, por pedido',
        ticketUyu: 620,
        units: 324,
      },
      {
        what: 'Salón, por persona',
        ticketUyu: 480,
        units: 432,
      },
    ],
    rampMonths: 7,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 26,
      mid: 30,
      high: 35,
    },
    staff: [
      {
        role: 'Pizzero',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 45013,
      },
      {
        role: 'Auxiliar de cocina',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 34822,
      },
      {
        role: 'Mostrador, salón y pedidos',
        count: {
          low: 1,
          mid: 2,
          high: 3,
        },
        nominalUyu: 34822,
      },
    ],
    delivery: {
      sharePct: 35,
      commissionPct: 25,
    },
    owner: {
      role: 'Trabaja en el horno o en la caja',
      payUyu: 45013,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 1000,
      mid: 1700,
      high: 3500,
    },
    other: [
      {
        what: 'Supergás',
        monthlyUyu: 21050,
      },
      {
        what: 'Envases, servilletas y descartables',
        monthlyUyu: 20000,
      },
      {
        what: 'Agua y saneamiento',
        monthlyUyu: 5500,
      },
      {
        what: 'Limpieza',
        monthlyUyu: 4000,
      },
      {
        what: 'Mantenimiento, reparaciones y reposición de vajilla',
        monthlyUyu: 7000,
      },
      {
        what: 'Control de plagas, residuos y limpieza de campana y ducto',
        monthlyUyu: 4000,
      },
      {
        what: 'Internet, sistema de caja y derechos de música',
        monthlyUyu: 4500,
      },
      {
        what: 'Ropa de trabajo',
        monthlyUyu: 1000,
      },
      {
        what: 'Reparto propio',
        monthlyUyu: 10800,
      },
      {
        what: 'Seguro del local',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Horno pizzero a gas de 91 × 91 cm',
        qty: 2,
        usd: 908,
      },
      {
        what: 'Campana de acero inoxidable con extractor',
        qty: 1,
        usd: 867,
      },
      {
        what: 'Amasadora de 25 kg',
        qty: 1,
        usd: 1619,
      },
      {
        what: 'Sobadora o estiradora de masa',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Heladera bajo mesada',
        qty: 1,
        usd: 1500,
      },
      {
        what: 'Heladera exhibidora vertical para bebidas',
        qty: 1,
        usd: 683,
      },
      {
        what: 'Freezer horizontal',
        qty: 1,
        usd: 600,
      },
      {
        what: 'Freidora a gas de 2 cubas',
        qty: 1,
        usd: 351,
      },
      {
        what: 'Mesada de trabajo de acero inoxidable de 1,80 m',
        qty: 3,
        usd: 250,
      },
      {
        what: 'Piletas, grifería, estantes y termotanque',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Mesa',
        qty: 7,
        usd: 112,
      },
      {
        what: 'Silla',
        qty: 20,
        usd: 31,
      },
      {
        what: 'Vajilla, cubiertos, copas y ollas, por asiento',
        qty: 20,
        usd: 45,
      },
      {
        what: 'Aire acondicionado de 18.000 BTU, con instalación',
        qty: 1,
        usd: 770,
      },
      {
        what: 'Computadora, comandera, cobro con tarjeta y cartel',
        qty: 1,
        usd: 1300,
      },
      {
        what: 'Moldes, palas, cortadora de fiambre, balanza y bolsos térmicos',
        qty: 1,
        usd: 900,
      },
    ],
    equipmentUsd: {
      low: 8186,
      mid: 15260,
      high: 29549,
    },
    fitOutUsdM2: {
      low: 440,
      mid: 700,
      high: 1020,
    },
    equipped: {
      fitOutUsdM2: 130,
      equipmentUsd: 5300,
    },
    stockUsd: {
      low: 700,
      mid: 1500,
      high: 3000,
    },
    permitsUsd: {
      low: 1000,
      mid: 1810,
      high: 3670,
    },
    permits: [
      {
        what: 'Registro nacional de locales de alimentos (RUNAEV)',
        who: 'Intendencia',
        url: 'https://www.gub.uy/tramites/habilitacion-local-runaev',
      },
      {
        what: 'Carné de manipulación de alimentos de cada persona',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-de-habilitacion-en-manipulacion-de-alimentos',
      },
      {
        what: 'Habilitación del local, a nombre del dueño nuevo',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
      {
        what: 'Registro para vender bebidas alcohólicas',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.impo.com.uy/bases/decretos/63-2020',
      },
      {
        what: 'Permiso para poner mesas en la vereda',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/colocacion-de-mesas-y-sillas-en-la-via-publica-con-o-sin-entarimado',
      },
    ],
    elasticity: 0.7,
    closedByYear3: 67,
    premises:
      'Lugar para el horno con salida de humo, trifásica o gas afuera, y dónde parar las motos.',
    sources: [
      {
        label:
          'Antojate, análisis de precios de cartas de PedidosYa y de locales de Google Maps en Uruguay',
        url: 'https://antojate.uy/analiticas',
      },
      {
        label: 'Pizza Juan, carta con precios',
        url: 'https://pizzajuan.com.uy',
      },
      {
        label: 'La Mimosa (Paysandú), carta y horario',
        url: 'https://lamimosauy.com',
      },
      {
        label: 'La Pasiva, carta con precios',
        url: 'https://www.lapasiva.uy/menu',
      },
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 12 subgrupos 07 y 07.1 (cafés, bares, pubs, venta de pizza y fainá; carros), acta del 7/12/2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-12/12.7%20y%207.1.pdf',
      },
      {
        label: 'Toby, costeo de recetas de pizzería en Uruguay (ejemplo)',
        url: 'https://tobyapp.fr/es-uy/costeo-de-recetas/pizzeria',
      },
      {
        label: 'INE, proporción de empresas sobrevivientes',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/Demograf%C3%ADa%20de%20Empresas/1%20-%20Proporcion%20de%20empresas%20sobrevivientes.pdf',
      },
      {
        label: 'Montevideo Portal, opinión: del rubro gastronómico, solo el 10 % es rentable',
        url: 'https://www.montevideo.com.uy/Columnistas/Opinion--Del-rubro-gastronomico-solo-el-10-es-rentable-el-resto-empata-o-pierde-uc762621',
      },
      {
        label: 'Zoqi, comisión de PedidosYa en Uruguay',
        url: 'https://zoqi.com.br/es/uy/como-migrar-clientes-de-pedidosya-a-pedidos-directos-uruguay',
      },
      {
        label: 'MostraloWeb, cuánto cobra PedidosYa',
        url: 'https://mostraloweb.com/blog/dependes-de-pedidosya-como-vender-sin-comisiones-en-uruguay',
      },
    ],
    caveat:
      'La parte que se vende por aplicaciones es una estimación: si pasa de 35 a 60 %, el mes da pérdida.',
  },
  {
    rubro: 'hamburgueserias',
    format: 'Hamburguesería y chivitería con 12 sillas y mucho pedido a domicilio',
    m2: {
      low: 25,
      mid: 50,
      high: 100,
    },
    sales: {
      low: 232000,
      mid: 753000,
      high: 2012000,
    },
    drivers: [
      {
        what: 'Pedidos por aplicación, por pedido',
        ticketUyu: 830,
        units: 324,
      },
      {
        what: 'Pedidos propios y para llevar, por pedido',
        ticketUyu: 700,
        units: 432,
      },
      {
        what: 'Mostrador y salón, por persona',
        ticketUyu: 480,
        units: 378,
      },
    ],
    rampMonths: 7,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 30,
      mid: 34,
      high: 39,
    },
    staff: [
      {
        role: 'Minutero o planchero',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 41428,
      },
      {
        role: 'Sandwichero y armado',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 38300,
      },
      {
        role: 'Mostrador, pedidos y salón',
        count: {
          low: 1,
          mid: 1,
          high: 2,
        },
        nominalUyu: 34822,
      },
    ],
    delivery: {
      sharePct: 36,
      commissionPct: 25,
    },
    owner: {
      role: 'Trabaja en la plancha',
      payUyu: 41428,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 900,
      mid: 1500,
      high: 2800,
    },
    other: [
      {
        what: 'Supergás',
        monthlyUyu: 12630,
      },
      {
        what: 'Envases, servilletas y descartables',
        monthlyUyu: 18500,
      },
      {
        what: 'Agua y saneamiento',
        monthlyUyu: 4600,
      },
      {
        what: 'Limpieza',
        monthlyUyu: 4000,
      },
      {
        what: 'Mantenimiento, reparaciones y reposición de vajilla',
        monthlyUyu: 6000,
      },
      {
        what: 'Control de plagas, residuos y limpieza de campana y ducto',
        monthlyUyu: 4000,
      },
      {
        what: 'Internet, sistema de caja y derechos de música',
        monthlyUyu: 4500,
      },
      {
        what: 'Ropa de trabajo',
        monthlyUyu: 1000,
      },
      {
        what: 'Reparto propio',
        monthlyUyu: 7000,
      },
      {
        what: 'Seguro del local',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Plancha chivitera a gas de 90 cm',
        qty: 1,
        usd: 984,
      },
      {
        what: 'Campana de acero inoxidable con extractor',
        qty: 1,
        usd: 867,
      },
      {
        what: 'Freidora a gas de 2 cubas',
        qty: 2,
        usd: 351,
      },
      {
        what: 'Anafe o cocina chica de 4 hornallas',
        qty: 1,
        usd: 600,
      },
      {
        what: 'Heladera bajo mesada',
        qty: 1,
        usd: 1500,
      },
      {
        what: 'Heladera exhibidora vertical para bebidas',
        qty: 1,
        usd: 683,
      },
      {
        what: 'Freezer horizontal',
        qty: 1,
        usd: 600,
      },
      {
        what: 'Mesada de trabajo de acero inoxidable de 1,80 m',
        qty: 2,
        usd: 250,
      },
      {
        what: 'Piletas, grifería, estantes y termotanque',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Mesa',
        qty: 3,
        usd: 112,
      },
      {
        what: 'Silla',
        qty: 12,
        usd: 31,
      },
      {
        what: 'Vajilla, cubiertos, copas y ollas, por asiento',
        qty: 12,
        usd: 45,
      },
      {
        what: 'Aire acondicionado de 18.000 BTU, con instalación',
        qty: 1,
        usd: 770,
      },
      {
        what: 'Computadora, comandera, cobro con tarjeta y cartel',
        qty: 1,
        usd: 1300,
      },
      {
        what: 'Moldeadora, cortadora de fiambre, balanza, baño maría y cuchillos',
        qty: 1,
        usd: 900,
      },
    ],
    equipmentUsd: {
      low: 6581,
      mid: 11554,
      high: 22424,
    },
    fitOutUsdM2: {
      low: 480,
      mid: 760,
      high: 1120,
    },
    equipped: {
      fitOutUsdM2: 130,
      equipmentUsd: 4000,
    },
    stockUsd: {
      low: 600,
      mid: 1300,
      high: 2600,
    },
    permitsUsd: {
      low: 1000,
      mid: 1810,
      high: 3670,
    },
    permits: [
      {
        what: 'Registro nacional de locales de alimentos (RUNAEV)',
        who: 'Intendencia',
        url: 'https://www.gub.uy/tramites/habilitacion-local-runaev',
      },
      {
        what: 'Carné de manipulación de alimentos de cada persona',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-de-habilitacion-en-manipulacion-de-alimentos',
      },
      {
        what: 'Habilitación del local, a nombre del dueño nuevo',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
      {
        what: 'Registro para vender bebidas alcohólicas',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.impo.com.uy/bases/decretos/63-2020',
      },
      {
        what: 'Permiso para poner mesas en la vereda',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/colocacion-de-mesas-y-sillas-en-la-via-publica-con-o-sin-entarimado',
      },
    ],
    elasticity: 0.7,
    closedByYear3: 67,
    premises:
      'Alcanza con 40 a 60 m². La plancha y la freidora necesitan campana y ducto hasta la azotea.',
    sources: [
      {
        label:
          'Antojate, análisis de precios de cartas de PedidosYa y de locales de Google Maps en Uruguay',
        url: 'https://antojate.uy/analiticas',
      },
      {
        label: 'MostraloWeb, cuánto cobra PedidosYa',
        url: 'https://mostraloweb.com/blog/dependes-de-pedidosya-como-vender-sin-comisiones-en-uruguay',
      },
      {
        label: 'Pizza Juan, carta con precios',
        url: 'https://pizzajuan.com.uy',
      },
      {
        label: 'La Pasiva, carta con precios',
        url: 'https://www.lapasiva.uy/menu',
      },
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 12 subgrupos 07 y 07.1 (cafés, bares, pubs, venta de pizza y fainá; carros), acta del 7/12/2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-12/12.7%20y%207.1.pdf',
      },
      {
        label: 'Toby, costeo de recetas de hamburguesería en Uruguay (ejemplo)',
        url: 'https://tobyapp.fr/es-uy/costeo-de-recetas/hamburgueseria',
      },
      {
        label: 'INE, proporción de empresas sobrevivientes',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/Demograf%C3%ADa%20de%20Empresas/1%20-%20Proporcion%20de%20empresas%20sobrevivientes.pdf',
      },
      {
        label: 'Montevideo Portal, opinión: del rubro gastronómico, solo el 10 % es rentable',
        url: 'https://www.montevideo.com.uy/Columnistas/Opinion--Del-rubro-gastronomico-solo-el-10-es-rentable-el-resto-empata-o-pierde-uc762621',
      },
      {
        label: 'Zoqi, comisión de PedidosYa en Uruguay',
        url: 'https://zoqi.com.br/es/uy/como-migrar-clientes-de-pedidosya-a-pedidos-directos-uruguay',
      },
      {
        label: 'La Mañana, gastronómicos consideran desmedido el porcentaje del delivery',
        url: 'https://www.xn--lamaana-7za.uy/actualidad/gastronomicos-consideran-desmedido-el-porcentaje-cobrado-por-delivey/',
      },
    ],
    caveat:
      'Los pedidos por día son una estimación, y el local medio queda casi en cero: un poco menos de venta ya da pérdida.',
  },
  {
    rubro: 'cafeterias',
    format: 'Cafetería de barrio con salón chico: café, pastelería, tostados y brunch',
    m2: {
      low: 40,
      mid: 70,
      high: 130,
    },
    sales: {
      low: 347000,
      mid: 747000,
      high: 1801000,
    },
    drivers: [
      {
        what: 'Desayuno o merienda en la mesa, por persona',
        ticketUyu: 420,
        units: 780,
      },
      {
        what: 'Brunch o almuerzo en la mesa, por persona',
        ticketUyu: 680,
        units: 234,
      },
      {
        what: 'Café y algo para llevar, por compra',
        ticketUyu: 260,
        units: 624,
      },
      {
        what: 'Pedido por aplicación',
        ticketUyu: 750,
        units: 91,
      },
      {
        what: 'Torta entera, encargo o café en grano',
        ticketUyu: 1500,
        units: 20,
      },
    ],
    rampMonths: 10,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 28,
      mid: 34,
      high: 40,
    },
    staff: [
      {
        role: 'Cafetero o barista',
        count: {
          low: 1,
          mid: 1,
          high: 2,
        },
        nominalUyu: 33644,
      },
      {
        role: 'Mozo de mesa o mostrador',
        count: {
          low: 0,
          mid: 1,
          high: 3,
        },
        nominalUyu: 33644,
      },
      {
        role: 'Cocinero o repostero',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 43617,
      },
      {
        role: 'Lavacopas, media jornada',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 15840,
      },
    ],
    delivery: {
      sharePct: 9,
      commissionPct: 25,
    },
    owner: {
      role: 'Trabaja en la barra',
      payUyu: 43617,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 1300,
      mid: 2100,
      high: 3800,
    },
    other: [
      {
        what: 'Gas, agua y saneamiento',
        monthlyUyu: 8000,
      },
      {
        what: 'Mantenimiento de cafetera, frío y ablandador',
        monthlyUyu: 8000,
      },
      {
        what: 'Vajilla rota, limpieza, servilletas y uniformes',
        monthlyUyu: 10000,
      },
      {
        what: 'Redes, música, publicidad y sistema de caja',
        monthlyUyu: 9000,
      },
      {
        what: 'Control de plagas y limpieza de cámara de grasa',
        monthlyUyu: 3000,
      },
      {
        what: 'Seguro del local',
        monthlyUyu: 1700,
      },
      {
        what: 'Internet y teléfono',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Cafetera, molino, vitrina chica y ablandador',
        qty: 1,
        usd: 9780,
      },
      {
        what: 'Horno convector de 4 bandejas',
        qty: 1,
        usd: 1061,
      },
      {
        what: 'Heladera o exhibidor vertical',
        qty: 2,
        usd: 1299,
      },
      {
        what: 'Sandwichera, tostadora, batidora, licuadora y procesadora',
        qty: 1,
        usd: 1200,
      },
      {
        what: 'Lavavajillas bajo mesada',
        qty: 1,
        usd: 2200,
      },
      {
        what: 'Mesadas, piletas, estantes y anafe de acero',
        qty: 1,
        usd: 2200,
      },
      {
        what: 'Silla con su parte de mesa, por asiento',
        qty: 28,
        usd: 75,
      },
      {
        what: 'Vajilla y utensilios',
        qty: 1,
        usd: 1400,
      },
      {
        what: 'Aire acondicionado 18.000 BTU, con instalación',
        qty: 1,
        usd: 770,
      },
      {
        what: 'Computadora, cobro con tarjeta y cartel',
        qty: 1,
        usd: 900,
      },
    ],
    equipmentUsd: {
      low: 10743,
      mid: 24209,
      high: 41759,
    },
    fitOutUsdM2: {
      low: 350,
      mid: 590,
      high: 950,
    },
    equipped: {
      fitOutUsdM2: 130,
      equipmentUsd: 12000,
    },
    stockUsd: {
      low: 600,
      mid: 1300,
      high: 3000,
    },
    permitsUsd: {
      low: 1000,
      mid: 1810,
      high: 3670,
    },
    permits: [
      {
        what: 'Registro nacional de locales de alimentos (RUNAEV)',
        who: 'Intendencia',
        url: 'https://www.gub.uy/tramites/habilitacion-local-runaev',
      },
      {
        what: 'Carné de manipulación de alimentos de cada persona',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-de-habilitacion-en-manipulacion-de-alimentos',
      },
      {
        what: 'Habilitación del local, a nombre del dueño nuevo',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
      {
        what: 'Permiso para poner mesas en la vereda',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/colocacion-de-mesas-y-sillas-en-la-via-publica-con-o-sin-entarimado',
      },
    ],
    elasticity: 0.9,
    closedByYear3: 67,
    premises:
      'Planta baja con vidriera y vereda ancha, desagüe en la barra, baño para clientes y buena potencia eléctrica.',
    sources: [
      {
        label: 'Café del Jardín (Pocitos), carta',
        url: 'https://cafedeljardin.net/carta',
      },
      {
        label: 'Queriéndote, carta',
        url: 'https://www.queriendote.uy/carta',
      },
      {
        label:
          'Antojate, análisis de precios de cartas de PedidosYa y de locales de Google Maps en Uruguay',
        url: 'https://antojate.uy/analiticas',
      },
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 12 subgrupo 07 «Cafés, bares, pubs», expediente 2026-13-2-0003322: mínimos de julio de 2026 y ajuste de enero de 2027',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-12/12.7%20y%207.1.pdf',
      },
      {
        label:
          'Bzz, costos de una cafetería (recopila fuentes del sector; no es encuesta oficial ni uruguaya)',
        url: 'https://www.bzz-app.com/industry-cost-benchmarks/coffee-shop',
      },
      {
        label: 'INE, Demografía de empresas: proporción de empresas sobrevivientes, cohorte 2018',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/Demograf%C3%ADa%20de%20Empresas/',
      },
      {
        label: 'Zoqi, comisión de PedidosYa en Uruguay',
        url: 'https://zoqi.com.br/es/uy/como-migrar-clientes-de-pedidosya-a-pedidos-directos-uruguay',
      },
      {
        label: 'Grupo Edifica, cuánto cuesta reformar por m²',
        url: 'https://grupoedifica.com.uy/blog/cuanto-cuesta-reformar-por-metro-cuadrado-uruguay',
      },
      {
        label: 'INE, Encuesta de Gastos e Ingresos de los Hogares 2016-2017',
        url: 'https://www5.ine.gub.uy/documents/Demograf%C3%ADayEESS/PDF/ENGIH/Principales%20Resultados%20de%20la%20Encuesta%20Nacional%20de%20Gastos%20e%20Ingresos%20de%20los%20Hogares%20(2016-2017).pdf',
      },
    ],
    caveat:
      'Ninguna cafetería uruguaya publica cuánto vende: las personas por día son una estimación.',
  },
  {
    rubro: 'panaderias',
    format: 'Panadería y confitería de barrio que hornea de madrugada y atiende todo el día',
    m2: {
      low: 50,
      mid: 130,
      high: 210,
    },
    sales: {
      low: 415000,
      mid: 1042000,
      high: 2538000,
    },
    drivers: [
      {
        what: 'Pan, por kilo',
        ticketUyu: 290,
        units: 1450,
      },
      {
        what: 'Bizcochos, por kilo',
        ticketUyu: 620,
        units: 480,
      },
      {
        what: 'Masas, tortas y postres, por compra',
        ticketUyu: 750,
        units: 160,
      },
      {
        what: 'Sandwiches, tartas, pizza y rotisería, por compra',
        ticketUyu: 280,
        units: 380,
      },
      {
        what: 'Fiambre, lácteos y bebidas, por compra',
        ticketUyu: 160,
        units: 450,
      },
      {
        what: 'Encargo o pedido a domicilio',
        ticketUyu: 850,
        units: 30,
      },
    ],
    rampMonths: 9,
    vatRate: 17,
    goodsVatRate: 17,
    literalE: true,
    goodsPct: {
      low: 30,
      mid: 36,
      high: 43,
    },
    staff: [
      {
        role: 'Maestro panadero y amasador',
        count: {
          low: 1,
          mid: 1,
          high: 1,
        },
        nominalUyu: 42348,
      },
      {
        role: 'Ayudante facturero',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 33052,
      },
      {
        role: 'Ayudante de cuadra',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 33030,
      },
      {
        role: 'Oficial repostero',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 43615,
      },
      {
        role: 'Vendedor de mostrador',
        count: {
          low: 1,
          mid: 2,
          high: 5,
        },
        nominalUyu: 29689,
      },
      {
        role: 'Vendedor de mostrador, media jornada',
        count: {
          low: 1,
          mid: 1,
          high: 2,
        },
        nominalUyu: 14845,
      },
    ],
    delivery: {
      sharePct: 2.4,
      commissionPct: 25,
    },
    owner: {
      role: 'Hornea, compra y organiza la cuadra',
      payUyu: 42348,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 2000,
      mid: 3700,
      high: 6400,
    },
    other: [
      {
        what: 'Gas o leña del horno',
        monthlyUyu: 20000,
      },
      {
        what: 'Bolsas, bandejas y papel',
        monthlyUyu: 14000,
      },
      {
        what: 'Mantenimiento de hornos, amasadora y frío',
        monthlyUyu: 12000,
      },
      {
        what: 'Agua y saneamiento',
        monthlyUyu: 6500,
      },
      {
        what: 'Limpieza, uniformes y control de plagas',
        monthlyUyu: 9000,
      },
      {
        what: 'Seguro del local',
        monthlyUyu: 1700,
      },
      {
        what: 'Internet y teléfono',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Horno rotativo o turbinado',
        qty: 1,
        usd: 9500,
      },
      {
        what: 'Amasadora de 60 L',
        qty: 1,
        usd: 1690,
      },
      {
        what: 'Sobadora de pie',
        qty: 1,
        usd: 3688,
      },
      {
        what: 'Batidora planetaria',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Cámara fermentadora de 20 bandejas',
        qty: 1,
        usd: 2383,
      },
      {
        what: 'Heladera o freezer vertical',
        qty: 2,
        usd: 1299,
      },
      {
        what: 'Vitrina de confitería refrigerada',
        qty: 2,
        usd: 1670,
      },
      {
        what: 'Armadora de pan, cortadora y rebanadora',
        qty: 1,
        usd: 2000,
      },
      {
        what: 'Mesas de acero, carros, latas y estantería de pan',
        qty: 1,
        usd: 3000,
      },
      {
        what: 'Balanza con impresor',
        qty: 1,
        usd: 1320,
      },
      {
        what: 'Aire acondicionado 18.000 BTU, con instalación',
        qty: 1,
        usd: 770,
      },
      {
        what: 'Computadora, cobro con tarjeta y cartel',
        qty: 1,
        usd: 900,
      },
    ],
    equipmentUsd: {
      low: 13698,
      mid: 32089,
      high: 59324,
    },
    fitOutUsdM2: {
      low: 350,
      mid: 600,
      high: 950,
    },
    equipped: {
      fitOutUsdM2: 130,
      equipmentUsd: 8000,
    },
    stockUsd: {
      low: 1500,
      mid: 3500,
      high: 7000,
    },
    permitsUsd: {
      low: 1000,
      mid: 1810,
      high: 3670,
    },
    permits: [
      {
        what: 'Registro nacional de locales de alimentos (RUNAEV)',
        who: 'Intendencia',
        url: 'https://www.gub.uy/tramites/habilitacion-local-runaev',
      },
      {
        what: 'Carné de manipulación de alimentos de cada persona',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-de-habilitacion-en-manipulacion-de-alimentos',
      },
      {
        what: 'Habilitación del local, a nombre del dueño nuevo',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
    ],
    elasticity: 0.3,
    closedByYear3: 67,
    premises:
      'Calle de barrio con paso, trifásica, gas, ducto del horno a la azotea y entrada para descargar harina.',
    sources: [
      {
        label: 'panaderias.com.uy, cuánto cuesta el kilo de pan (con SIPC de setiembre de 2026)',
        url: 'https://panaderias.com.uy/blog/cuanto-cuesta-kilo-de-pan-uruguay/',
      },
      {
        label:
          'CIPU, revista de julio de 2026: tabla de salarios de panaderías artesanales desde el 1/7/2026 (Grupo 1 subgrupo 12, capítulo Panaderías)',
        url: 'https://cipu.org.uy/web/wp-content/uploads/2026/08/Revista-julio-2026.pdf',
      },
      {
        label: 'Mario Caviedes, consultor (España): ejemplo de cuenta de una panadería',
        url: 'https://mariocaviedesconsultor.es/es-rentable-una-panaderia/',
      },
      {
        label: 'INE, Demografía de empresas: proporción de empresas sobrevivientes, cohorte 2018',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/Demograf%C3%ADa%20de%20Empresas/',
      },
      {
        label: 'Zoqi, comisión de PedidosYa en Uruguay',
        url: 'https://zoqi.com.br/es/uy/como-migrar-clientes-de-pedidosya-a-pedidos-directos-uruguay',
      },
      {
        label: 'Grupo Edifica, cuánto cuesta reformar por m²',
        url: 'https://grupoedifica.com.uy/blog/cuanto-cuesta-reformar-por-metro-cuadrado-uruguay',
      },
      {
        label: 'INE, Encuesta de Gastos e Ingresos de los Hogares 2016-2017',
        url: 'https://www5.ine.gub.uy/documents/Demograf%C3%ADayEESS/PDF/ENGIH/Principales%20Resultados%20de%20la%20Encuesta%20Nacional%20de%20Gastos%20e%20Ingresos%20de%20los%20Hogares%20(2016-2017).pdf',
      },
    ],
    caveat:
      'Los kilos por día son una estimación, y no se suma el recargo de 20 % por trabajar de noche.',
  },
  {
    rubro: 'heladerias',
    format: 'Heladería artesanal de barrio que elabora ahí, con 12 a 18 sabores y pocas mesas',
    m2: {
      low: 45,
      mid: 65,
      high: 110,
    },
    sales: {
      low: 237000,
      mid: 743000,
      high: 2233000,
    },
    drivers: [
      {
        what: 'Cucurucho o vaso, por persona',
        ticketUyu: 230,
        units: 1300,
      },
      {
        what: 'Pote para llevar, por compra de medio kilo a un kilo',
        ticketUyu: 500,
        units: 500,
      },
      {
        what: 'Pedido a domicilio',
        ticketUyu: 640,
        units: 230,
      },
      {
        what: 'Café, bebidas y postres helados, por compra',
        ticketUyu: 180,
        units: 260,
      },
    ],
    rampMonths: 12,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 26,
      mid: 31,
      high: 38,
    },
    staff: [
      {
        role: 'Operario común, mostrador y ayuda en elaboración',
        count: {
          low: 1,
          mid: 2,
          high: 4,
        },
        nominalUyu: 39960,
      },
      {
        role: 'Operario común, fines de semana y feriados',
        count: {
          low: 0,
          mid: 1,
          high: 1,
        },
        nominalUyu: 19980,
      },
      {
        role: 'Peón zafral, en promedio del año',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 11397,
      },
      {
        role: 'Medio oficial heladero',
        count: {
          low: 0,
          mid: 0,
          high: 1,
        },
        nominalUyu: 48686,
      },
    ],
    delivery: {
      sharePct: 12,
      commissionPct: 25,
    },
    owner: {
      role: 'Elabora el helado',
      payUyu: 58828,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 2300,
      mid: 3800,
      high: 6500,
    },
    other: [
      {
        what: 'Mantenimiento de máquinas y frío',
        monthlyUyu: 10000,
      },
      {
        what: 'Agua y saneamiento',
        monthlyUyu: 5000,
      },
      {
        what: 'Limpieza, uniformes y control de plagas',
        monthlyUyu: 6500,
      },
      {
        what: 'Publicidad, redes y sistema de caja',
        monthlyUyu: 8000,
      },
      {
        what: 'Reparto propio',
        monthlyUyu: 6000,
      },
      {
        what: 'Seguro del local',
        monthlyUyu: 1700,
      },
      {
        what: 'Internet y teléfono',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Fabricadora de helado',
        qty: 1,
        usd: 9800,
      },
      {
        what: 'Pasteurizador o tina de maduración',
        qty: 1,
        usd: 4500,
      },
      {
        what: 'Abatidor de temperatura',
        qty: 1,
        usd: 5590,
      },
      {
        what: 'Vitrina de helados de 9 a 12 sabores',
        qty: 1,
        usd: 2990,
      },
      {
        what: 'Freezer vertical de conservación',
        qty: 2,
        usd: 1810,
      },
      {
        what: 'Freezer horizontal y heladera de bebidas',
        qty: 1,
        usd: 1474,
      },
      {
        what: 'Cubetas, batidor, balanza y utensilios',
        qty: 1,
        usd: 1900,
      },
      {
        what: 'Mesadas y piletas de acero',
        qty: 1,
        usd: 1600,
      },
      {
        what: 'Mesas, sillas y bancos',
        qty: 1,
        usd: 1100,
      },
      {
        what: 'Aire acondicionado 18.000 BTU, con instalación',
        qty: 1,
        usd: 770,
      },
      {
        what: 'Computadora, cobro con tarjeta y cartel',
        qty: 1,
        usd: 1100,
      },
    ],
    equipmentUsd: {
      low: 15600,
      mid: 34444,
      high: 57500,
    },
    fitOutUsdM2: {
      low: 330,
      mid: 570,
      high: 900,
    },
    equipped: {
      fitOutUsdM2: 130,
      equipmentUsd: 25000,
    },
    stockUsd: {
      low: 800,
      mid: 2000,
      high: 4000,
    },
    permitsUsd: {
      low: 1000,
      mid: 1810,
      high: 3670,
    },
    permits: [
      {
        what: 'Registro nacional de locales de alimentos (RUNAEV)',
        who: 'Intendencia',
        url: 'https://www.gub.uy/tramites/habilitacion-local-runaev',
      },
      {
        what: 'Carné de manipulación de alimentos de cada persona',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-de-habilitacion-en-manipulacion-de-alimentos',
      },
      {
        what: 'Habilitación del local, a nombre del dueño nuevo',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
      {
        what: 'Permiso para poner mesas en la vereda',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/colocacion-de-mesas-y-sillas-en-la-via-publica-con-o-sin-entarimado',
      },
    ],
    elasticity: 0.7,
    closedByYear3: 67,
    premises:
      'Esquina o vereda ancha cerca de una plaza o de la rambla, trifásica y aire para los motores de frío. No necesita campana.',
    sources: [
      {
        label:
          'heladerias.com.uy, cuánto cuesta el kilo de helado en Montevideo (precios de delivery)',
        url: 'https://heladerias.com.uy/blog/cuanto-cuesta-el-kilo-de-helado-en-montevideo/',
      },
      {
        label:
          'Antojate, análisis de precios de cartas de PedidosYa y de locales de Google Maps en Uruguay',
        url: 'https://antojate.uy/analiticas',
      },
      {
        label:
          'MTSS, Grupo 1 subgrupo 1 capítulo 3 (helados con elaboración), expediente 2026-13-2-0002359',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-09/grupo%201%20sub.%201%20cap.3.pdf',
      },
      {
        label:
          'IFHA (Argentina), rentabilidad de una heladería: precio USD 12 por kilo, costo variable USD 4, equilibrio 375 kg por mes',
        url: 'https://ifha.com.ar/rentabilidad-de-una-heladeria/',
      },
      {
        label: 'INE, Demografía de empresas: proporción de empresas sobrevivientes, cohorte 2018',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/Demograf%C3%ADa%20de%20Empresas/',
      },
      {
        label: 'Zoqi, comisión de PedidosYa en Uruguay',
        url: 'https://zoqi.com.br/es/uy/como-migrar-clientes-de-pedidosya-a-pedidos-directos-uruguay',
      },
      {
        label: 'Grupo Edifica, cuánto cuesta reformar por m²',
        url: 'https://grupoedifica.com.uy/blog/cuanto-cuesta-reformar-por-metro-cuadrado-uruguay',
      },
      {
        label: 'INE, Encuesta de Gastos e Ingresos de los Hogares 2016-2017',
        url: 'https://www5.ine.gub.uy/documents/Demograf%C3%ADayEESS/PDF/ENGIH/Principales%20Resultados%20de%20la%20Encuesta%20Nacional%20de%20Gastos%20e%20Ingresos%20de%20los%20Hogares%20(2016-2017).pdf',
      },
    ],
    caveat:
      'Es el promedio del año. En invierno puede vender la mitad: hay que guardar la plata del verano.',
  },
  {
    rubro: 'fabricas-de-pastas',
    format:
      'Fábrica de pastas frescas de barrio, sin salón, que vende sobre todo de jueves a domingo',
    m2: {
      low: 50,
      mid: 85,
      high: 150,
    },
    sales: {
      low: 253000,
      mid: 618000,
      high: 1426000,
    },
    drivers: [
      {
        what: 'Pastas rellenas, por kilo',
        ticketUyu: 610,
        units: 410,
      },
      {
        what: 'Tallarines, ñoquis y tapas, por kilo',
        ticketUyu: 365,
        units: 410,
      },
      {
        what: 'Salsas y queso rallado, por unidad',
        ticketUyu: 240,
        units: 430,
      },
      {
        what: 'Lasaña, canelones, tartas y platos prontos, por porción',
        ticketUyu: 340,
        units: 210,
      },
      {
        what: 'Pedido a domicilio',
        ticketUyu: 800,
        units: 55,
      },
    ],
    rampMonths: 9,
    vatRate: 13,
    goodsVatRate: 13,
    literalE: true,
    goodsPct: {
      low: 30,
      mid: 38,
      high: 46,
    },
    staff: [
      {
        role: 'Medio oficial de elaboración',
        count: {
          low: 0,
          mid: 1,
          high: 1,
        },
        nominalUyu: 39750,
      },
      {
        role: 'Oficial de elaboración',
        count: {
          low: 0,
          mid: 0,
          high: 1,
        },
        nominalUyu: 45650,
      },
      {
        role: 'Vendedor de mostrador',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 37900,
      },
      {
        role: 'Obrero general o mostrador, jueves a domingo',
        count: {
          low: 1,
          mid: 1,
          high: 2,
        },
        nominalUyu: 18950,
      },
    ],
    delivery: {
      sharePct: 5,
      commissionPct: 25,
    },
    owner: {
      role: 'Elabora las pastas',
      payUyu: 45650,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 1100,
      mid: 1900,
      high: 3300,
    },
    other: [
      {
        what: 'Bandejas, bolsas y etiquetas',
        monthlyUyu: 10000,
      },
      {
        what: 'Gas, agua y saneamiento',
        monthlyUyu: 9000,
      },
      {
        what: 'Mantenimiento de máquinas y frío',
        monthlyUyu: 6000,
      },
      {
        what: 'Limpieza, uniformes y control de plagas',
        monthlyUyu: 5000,
      },
      {
        what: 'Redes, volantes y sistema de caja',
        monthlyUyu: 4000,
      },
      {
        what: 'Seguro del local',
        monthlyUyu: 1700,
      },
      {
        what: 'Internet y teléfono',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Máquina de ravioles, tallarines y ñoquis',
        qty: 1,
        usd: 5040,
      },
      {
        what: 'Sobadora de pie',
        qty: 1,
        usd: 3688,
      },
      {
        what: 'Amasadora de 25 a 60 L',
        qty: 1,
        usd: 1690,
      },
      {
        what: 'Procesadora o cutter para rellenos',
        qty: 1,
        usd: 1200,
      },
      {
        what: 'Cocina industrial, ollas y campana chica',
        qty: 1,
        usd: 2800,
      },
      {
        what: 'Exhibidor vertical y freezer',
        qty: 2,
        usd: 1299,
      },
      {
        what: 'Vitrina refrigerada de 1,50 m',
        qty: 1,
        usd: 1670,
      },
      {
        what: 'Envasadora al vacío',
        qty: 1,
        usd: 1389,
      },
      {
        what: 'Balanza con impresor',
        qty: 1,
        usd: 1320,
      },
      {
        what: 'Mesadas, piletas, zarandas y estantes',
        qty: 1,
        usd: 2000,
      },
      {
        what: 'Aire acondicionado 18.000 BTU, con instalación',
        qty: 1,
        usd: 770,
      },
      {
        what: 'Computadora, cobro con tarjeta y cartel',
        qty: 1,
        usd: 900,
      },
    ],
    equipmentUsd: {
      low: 10264,
      mid: 25065,
      high: 45864,
    },
    fitOutUsdM2: {
      low: 330,
      mid: 600,
      high: 950,
    },
    equipped: {
      fitOutUsdM2: 130,
      equipmentUsd: 13000,
    },
    stockUsd: {
      low: 700,
      mid: 1600,
      high: 3500,
    },
    permitsUsd: {
      low: 1000,
      mid: 1810,
      high: 3670,
    },
    permits: [
      {
        what: 'Registro nacional de locales de alimentos (RUNAEV)',
        who: 'Intendencia',
        url: 'https://www.gub.uy/tramites/habilitacion-local-runaev',
      },
      {
        what: 'Carné de manipulación de alimentos de cada persona',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-de-habilitacion-en-manipulacion-de-alimentos',
      },
      {
        what: 'Habilitación del local, a nombre del dueño nuevo',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
    ],
    elasticity: 0.3,
    closedByYear3: 67,
    premises:
      'Calle de barrio con lugar para parar el auto y una sala de elaboración separada, con desagües y gas.',
    sources: [
      {
        label: 'Fábrica de pastas Doña Petrona, lista de precios 2026',
        url: 'https://www.xn--fabricadepastasdoapetrona-poc.com.uy/',
      },
      {
        label:
          'Antojate, análisis de precios de cartas de PedidosYa y de locales de Google Maps en Uruguay',
        url: 'https://antojate.uy/analiticas',
      },
      {
        label: 'Convenio colectivo de Fábricas de pastas, Grupo 1 subgrupo 12.2, 31/8/2026',
        url: 'http://www.impo.com.uy/bases/otras-normas-originales/SN20260921002-2026',
      },
      {
        label: 'INE, Demografía de empresas: proporción de empresas sobrevivientes, cohorte 2018',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/Demograf%C3%ADa%20de%20Empresas/',
      },
      {
        label: 'Zoqi, comisión de PedidosYa en Uruguay',
        url: 'https://zoqi.com.br/es/uy/como-migrar-clientes-de-pedidosya-a-pedidos-directos-uruguay',
      },
      {
        label: 'Grupo Edifica, cuánto cuesta reformar por m²',
        url: 'https://grupoedifica.com.uy/blog/cuanto-cuesta-reformar-por-metro-cuadrado-uruguay',
      },
      {
        label: 'INE, Encuesta de Gastos e Ingresos de los Hogares 2016-2017',
        url: 'https://www5.ine.gub.uy/documents/Demograf%C3%ADayEESS/PDF/ENGIH/Principales%20Resultados%20de%20la%20Encuesta%20Nacional%20de%20Gastos%20e%20Ingresos%20de%20los%20Hogares%20(2016-2017).pdf',
      },
    ],
    caveat:
      'El costo de la mercadería es una estimación sin fuente publicada: cada punto mueve unos $ 5.500 por mes.',
  },
  {
    rubro: 'rotiserias',
    format:
      'Rotisería de barrio que cocina ahí: plato del día, tartas, milanesas y pollo al spiedo',
    m2: {
      low: 22,
      mid: 45,
      high: 90,
    },
    sales: {
      low: 299000,
      mid: 545000,
      high: 997000,
    },
    drivers: [
      {
        what: 'Plato del día o vianda, con bebida a veces',
        ticketUyu: 345,
        units: 540,
      },
      {
        what: 'Tartas, empanadas, milanesas y minutas para llevar',
        ticketUyu: 410,
        units: 550,
      },
      {
        what: 'Pollo al spiedo, guarniciones y comida por peso para la casa',
        ticketUyu: 650,
        units: 100,
      },
      {
        what: 'Pedidos por aplicación',
        ticketUyu: 620,
        units: 110,
      },
    ],
    rampMonths: 6,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 32,
      mid: 37,
      high: 42,
    },
    staff: [
      {
        role: 'Cocinero',
        count: {
          low: 0,
          mid: 1,
          high: 1,
        },
        nominalUyu: 40181,
      },
      {
        role: 'Vendedor que también cobra',
        count: {
          low: 1,
          mid: 1,
          high: 2,
        },
        nominalUyu: 33690,
      },
    ],
    delivery: {
      sharePct: 13,
      commissionPct: 25,
    },
    owner: {
      role: 'Cocina, compra y arma el menú del día',
      payUyu: 45826,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 700,
      mid: 1500,
      high: 3000,
    },
    other: [
      {
        what: 'Supergás',
        monthlyUyu: 8600,
      },
      {
        what: 'Envases, bolsas y cubiertos',
        monthlyUyu: 12000,
      },
      {
        what: 'Agua y saneamiento',
        monthlyUyu: 4500,
      },
      {
        what: 'Limpieza y ropa de trabajo',
        monthlyUyu: 3500,
      },
      {
        what: 'Mantenimiento de frío y cocina',
        monthlyUyu: 4500,
      },
      {
        what: 'Control de plagas y limpieza de la cámara de grasa',
        monthlyUyu: 2200,
      },
      {
        what: 'Seguro del local',
        monthlyUyu: 1700,
      },
      {
        what: 'Internet y teléfono',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Cocina industrial de 6 hornallas',
        qty: 1,
        usd: 1610,
      },
      {
        what: 'Horno a gas de convección o pizzero',
        qty: 1,
        usd: 1470,
      },
      {
        what: 'Spiedo a gas',
        qty: 1,
        usd: 683,
      },
      {
        what: 'Freidora a gas de 2 cubas',
        qty: 1,
        usd: 351,
      },
      {
        what: 'Heladera comercial de 4 puertas',
        qty: 1,
        usd: 2258,
      },
      {
        what: 'Bajo mesada refrigerado',
        qty: 1,
        usd: 1500,
      },
      {
        what: 'Vitrina refrigerada de mostrador',
        qty: 1,
        usd: 1800,
      },
      {
        what: 'Vitrina caliente de mostrador',
        qty: 1,
        usd: 408,
      },
      {
        what: 'Freezer horizontal',
        qty: 1,
        usd: 600,
      },
      {
        what: 'Mesadas de acero y pileta doble',
        qty: 1,
        usd: 1250,
      },
      {
        what: 'Ollas, asaderas, cortadora, balanza y utensilios',
        qty: 1,
        usd: 1200,
      },
      {
        what: 'Caja, impresora y cartelería interior',
        qty: 1,
        usd: 600,
      },
      {
        what: 'Aire acondicionado de 18.000 BTU, sin instalación',
        qty: 1,
        usd: 520,
      },
    ],
    equipmentUsd: {
      low: 8519,
      mid: 14250,
      high: 21751,
    },
    fitOutUsdM2: {
      low: 490,
      mid: 780,
      high: 1150,
    },
    equipped: {
      fitOutUsdM2: 130,
      equipmentUsd: 2500,
    },
    stockUsd: {
      low: 700,
      mid: 1500,
      high: 3000,
    },
    permitsUsd: {
      low: 1000,
      mid: 1810,
      high: 3670,
    },
    permits: [
      {
        what: 'Registro nacional de locales de alimentos (RUNAEV)',
        who: 'Intendencia',
        url: 'https://www.gub.uy/tramites/habilitacion-local-runaev',
      },
      {
        what: 'Carné de manipulación de alimentos de cada persona',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-de-habilitacion-en-manipulacion-de-alimentos',
      },
      {
        what: 'Habilitación del local, a nombre del dueño nuevo',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
    ],
    elasticity: 0.5,
    closedByYear3: 67,
    premises:
      'Alcanza con 30 a 50 m² con vidriera, salida para el ducto de la campana, gas y cámara de grasa.',
    sources: [
      {
        label: 'OSO Viandas, precios',
        url: 'https://osoviandas.uy',
      },
      {
        label: 'Tottis Viandas, precios',
        url: 'https://tottisviandas.com',
      },
      {
        label: 'La Numancia, rotisería (Montevideo)',
        url: 'https://lanumancia.com.uy/12-rotiseria',
      },
      {
        label: 'INE, Metodología del IPC base octubre 2022: ponderaciones por producto, total país',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/IPC/2022/Metodolog%C3%ADa%20IPC%202022.pdf',
      },
      {
        label: 'INE, Encuesta de Gastos e Ingresos de los Hogares 2016-2017',
        url: 'https://www5.ine.gub.uy/documents/Demograf%C3%ADayEESS/PDF/ENGIH/Principales%20Resultados%20de%20la%20Encuesta%20Nacional%20de%20Gastos%20e%20Ingresos%20de%20los%20Hogares%20(2016-2017).pdf',
      },
      {
        label: 'INE, Censo 2023, resultados finales',
        url: 'https://www.gub.uy/instituto-nacional-estadistica/comunicacion/noticias/resultados-finales',
      },
      {
        label:
          'Antojate, análisis de precios de cartas de PedidosYa y de locales de Google Maps en Uruguay',
        url: 'https://antojate.uy/analiticas',
      },
      {
        label: 'Cambadu Hoy 310, nota de tapa «¿Estás ganando dinero o sólo sobreviviendo?»',
        url: 'https://www.cambadu.com.uy/cambadu-hoy/310.pdf',
      },
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 12 subgrupo 08 (rotiserías), acta de ajuste de julio de 2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-07/12.8.pdf',
      },
      {
        label: 'MTSS, Grupo 12 subgrupo 08 (rotiserías), ajuste de enero de 2027',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-12/12.8%20ajuste%20enero%202027.pdf',
      },
    ],
    caveat:
      'Las porciones por día son una estimación: con tres puntos más de costo de mercadería, el mes da pérdida.',
  },
  {
    rubro: 'sushi',
    format: 'Local de sushi que vive del pedido a domicilio, con mostrador y pocas mesas',
    m2: {
      low: 30,
      mid: 60,
      high: 110,
    },
    sales: {
      low: 315000,
      mid: 751000,
      high: 1642000,
    },
    drivers: [
      {
        what: 'Pedido por aplicación',
        ticketUyu: 1450,
        units: 195,
      },
      {
        what: 'Pedido por WhatsApp, teléfono o web propia, con reparto propio',
        ticketUyu: 1550,
        units: 110,
      },
      {
        what: 'Retiro en el mostrador',
        ticketUyu: 1250,
        units: 100,
      },
      {
        what: 'Cubierto en el salón, con bebida',
        ticketUyu: 1150,
        units: 150,
      },
    ],
    rampMonths: 9,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 31,
      mid: 36,
      high: 42,
    },
    staff: [
      {
        role: 'Sushiman',
        count: {
          low: 1,
          mid: 1,
          high: 2,
        },
        nominalUyu: 36559,
      },
      {
        role: 'Ayudante de cocina',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 33352,
      },
      {
        role: 'Mozo que también despacha pedidos y cobra',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 33352,
      },
    ],
    delivery: {
      sharePct: 38,
      commissionPct: 25,
    },
    owner: {
      role: 'Arma las piezas con el sushiman',
      payUyu: 38706,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 1100,
      mid: 2000,
      high: 3800,
    },
    other: [
      {
        what: 'Bandejas, palitos, salsas en sobre y bolsas',
        monthlyUyu: 17000,
      },
      {
        what: 'Supergás',
        monthlyUyu: 3500,
      },
      {
        what: 'Agua y saneamiento',
        monthlyUyu: 4500,
      },
      {
        what: 'Limpieza y ropa de trabajo',
        monthlyUyu: 4000,
      },
      {
        what: 'Mantenimiento de frío y afilado',
        monthlyUyu: 5000,
      },
      {
        what: 'Control de plagas y limpieza de la cámara de grasa',
        monthlyUyu: 2200,
      },
      {
        what: 'Publicidad en redes y fotos',
        monthlyUyu: 7000,
      },
      {
        what: 'Seguro del local',
        monthlyUyu: 1700,
      },
      {
        what: 'Internet y teléfono',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Vitrina refrigerada de sushi de 1,2 m o más',
        qty: 1,
        usd: 1100,
      },
      {
        what: 'Bajo mostrador refrigerado de 3 puertas',
        qty: 1,
        usd: 1769,
      },
      {
        what: 'Heladera comercial de 4 puertas',
        qty: 1,
        usd: 2258,
      },
      {
        what: 'Freezer para el pescado congelado',
        qty: 2,
        usd: 600,
      },
      {
        what: 'Arrocera comercial de 30 tazas',
        qty: 2,
        usd: 450,
      },
      {
        what: 'Cocina de 6 hornallas o anafe',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Freidora a gas de 2 cubas',
        qty: 1,
        usd: 351,
      },
      {
        what: 'Mesadas de acero y pileta doble',
        qty: 1,
        usd: 1250,
      },
      {
        what: 'Cuchillos, tablas, esteras, moldes y utensilios',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Mesa con 4 sillas',
        qty: 4,
        usd: 235,
      },
      {
        what: 'Vajilla y cristalería',
        qty: 1,
        usd: 450,
      },
      {
        what: 'Caja, comandera, computadora y cartelería interior',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Aire acondicionado de 18.000 BTU, sin instalación',
        qty: 2,
        usd: 520,
      },
    ],
    equipmentUsd: {
      low: 9178,
      mid: 13958,
      high: 20631,
    },
    fitOutUsdM2: {
      low: 440,
      mid: 700,
      high: 1020,
    },
    equipped: {
      fitOutUsdM2: 130,
      equipmentUsd: 6000,
    },
    stockUsd: {
      low: 1200,
      mid: 2200,
      high: 4000,
    },
    permitsUsd: {
      low: 1000,
      mid: 1810,
      high: 3670,
    },
    permits: [
      {
        what: 'Registro nacional de locales de alimentos (RUNAEV)',
        who: 'Intendencia',
        url: 'https://www.gub.uy/tramites/habilitacion-local-runaev',
      },
      {
        what: 'Carné de manipulación de alimentos de cada persona',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-de-habilitacion-en-manipulacion-de-alimentos',
      },
      {
        what: 'Habilitación del local, a nombre del dueño nuevo',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
      {
        what: 'Registro para vender bebidas alcohólicas',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.impo.com.uy/bases/decretos/63-2020',
      },
    ],
    elasticity: 1.1,
    closedByYear3: 67,
    premises:
      'De 40 a 70 m² con desagüe, trifásica para los equipos de frío y lugar para que paren las motos. La vidriera importa poco.',
    sources: [
      {
        label: 'Maki Sushi, carta',
        url: 'https://www.makisushi.com.uy',
      },
      {
        label:
          'Antojate, análisis de precios de cartas de PedidosYa y de locales de Google Maps en Uruguay',
        url: 'https://antojate.uy/analiticas',
      },
      {
        label: 'INE, Metodología del IPC base octubre 2022: ponderaciones por producto, total país',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/IPC/2022/Metodolog%C3%ADa%20IPC%202022.pdf',
      },
      {
        label: 'INE, Encuesta de Gastos e Ingresos de los Hogares 2016-2017',
        url: 'https://www5.ine.gub.uy/documents/Demograf%C3%ADayEESS/PDF/ENGIH/Principales%20Resultados%20de%20la%20Encuesta%20Nacional%20de%20Gastos%20e%20Ingresos%20de%20los%20Hogares%20(2016-2017).pdf',
      },
      {
        label: 'Cadena del Mar, turismo receptivo 2025: USD 2.040 millones, 30,5 % en alimentación',
        url: 'https://cadenadelmar.uy/local/punta-del-este-y-montevideo-concentraron-el-mayor-gasto-del-turismo-receptivo-en-2025-ingresaron-mas-de-2040-millones-de-dolares-en-uruguay-16270',
      },
      {
        label: 'Cambadu Hoy 310, nota de tapa «¿Estás ganando dinero o sólo sobreviviendo?»',
        url: 'https://www.cambadu.com.uy/cambadu-hoy/310.pdf',
      },
      {
        label: 'InfoNegocios, BBC: hamburguesas y sushi, modelo de franquicia',
        url: 'https://infonegocios.biz/plus/de-comenzar-en-un-local-de-las-piedras-a-expandirse-con-un-modelo-de-franquicias-bbc-abre-en-parque-rodo-y-ciudad-de-la-costa',
      },
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 12 subgrupo 04 (restaurantes, parrilladas y cantinas), acta del 7/12/2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-12/12.4.pdf',
      },
      {
        label: 'INE, proporción de empresas sobrevivientes',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/Demograf%C3%ADa%20de%20Empresas/1%20-%20Proporcion%20de%20empresas%20sobrevivientes.pdf',
      },
      {
        label: 'Montevideo Portal, opinión: del rubro gastronómico, solo el 10 % es rentable',
        url: 'https://www.montevideo.com.uy/Columnistas/Opinion--Del-rubro-gastronomico-solo-el-10-es-rentable-el-resto-empata-o-pierde-uc762621',
      },
    ],
    caveat:
      'El costo de la mercadería es una estimación sin fuente uruguaya, y es lo que más mueve el resultado.',
  },
  {
    rubro: 'bares',
    format: 'Bar o cervecería de barrio que abre de noche, con 50 asientos y cocina corta',
    m2: {
      low: 60,
      mid: 100,
      high: 200,
    },
    sales: {
      low: 453000,
      mid: 891000,
      high: 1729000,
    },
    drivers: [
      {
        what: 'Comida por cubierto',
        ticketUyu: 640,
        units: 680,
      },
      {
        what: 'Cerveza y tragos por cubierto',
        ticketUyu: 330,
        units: 680,
      },
      {
        what: 'Refrescos, agua y café por cubierto',
        ticketUyu: 110,
        units: 680,
      },
      {
        what: 'Pedido en el mostrador',
        ticketUyu: 640,
        units: 70,
      },
      {
        what: 'Pedido por aplicación',
        ticketUyu: 930,
        units: 120,
      },
    ],
    rampMonths: 9,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 28,
      mid: 32,
      high: 37,
    },
    staff: [
      {
        role: 'Cocinero o parrillero',
        count: {
          low: 1,
          mid: 1,
          high: 2,
        },
        nominalUyu: 43617,
      },
      {
        role: 'Minutero o planchero',
        count: {
          low: 0,
          mid: 1,
          high: 1,
        },
        nominalUyu: 40144,
      },
      {
        role: 'Mozo de mesa y mostrador',
        count: {
          low: 1,
          mid: 2,
          high: 4,
        },
        nominalUyu: 33644,
      },
    ],
    delivery: {
      sharePct: 12,
      commissionPct: 25,
    },
    owner: {
      role: 'Está en la barra y en la caja',
      payUyu: 43617,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 1800,
      mid: 3200,
      high: 7000,
    },
    other: [
      {
        what: 'Personal por jornada los viernes y sábados',
        monthlyUyu: 26000,
      },
      {
        what: 'Supergás',
        monthlyUyu: 10400,
      },
      {
        what: 'Agua y saneamiento',
        monthlyUyu: 7500,
      },
      {
        what: 'Limpieza, mantelería y ropa de trabajo',
        monthlyUyu: 6000,
      },
      {
        what: 'Mantenimiento de frío, choperas y cocina',
        monthlyUyu: 8000,
      },
      {
        what: 'Reposición de vasos y vajilla',
        monthlyUyu: 3500,
      },
      {
        what: 'Control de plagas y limpieza de la cámara de grasa',
        monthlyUyu: 3000,
      },
      {
        what: 'Derechos de autor y servicio de música',
        monthlyUyu: 2800,
      },
      {
        what: 'Mesas en la vereda',
        monthlyUyu: 2000,
      },
      {
        what: 'Envases para llevar',
        monthlyUyu: 4500,
      },
      {
        what: 'Publicidad en redes',
        monthlyUyu: 5000,
      },
      {
        what: 'Seguro del local',
        monthlyUyu: 1700,
      },
      {
        what: 'Internet y teléfono',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Cocina industrial de 6 hornallas',
        qty: 1,
        usd: 1610,
      },
      {
        what: 'Plancha chivitera a gas',
        qty: 1,
        usd: 984,
      },
      {
        what: 'Freidora a gas de 35 litros',
        qty: 1,
        usd: 749,
      },
      {
        what: 'Horno pizzero a gas',
        qty: 1,
        usd: 908,
      },
      {
        what: 'Heladera comercial de 4 puertas',
        qty: 1,
        usd: 2258,
      },
      {
        what: 'Bajo mostrador refrigerado para la barra',
        qty: 1,
        usd: 1769,
      },
      {
        what: 'Exhibidora de bebidas de 2 puertas',
        qty: 1,
        usd: 980,
      },
      {
        what: 'Chopera',
        qty: 2,
        usd: 790,
      },
      {
        what: 'Freezer horizontal',
        qty: 2,
        usd: 600,
      },
      {
        what: 'Lavavajillas de capota',
        qty: 1,
        usd: 2809,
      },
      {
        what: 'Mesadas de acero y piletas',
        qty: 1,
        usd: 1700,
      },
      {
        what: 'Mesa con 4 sillas',
        qty: 13,
        usd: 235,
      },
      {
        what: 'Barra y estantería',
        qty: 1,
        usd: 2000,
      },
      {
        what: 'Vajilla, vasos, ollas y utensilios',
        qty: 1,
        usd: 2000,
      },
      {
        what: 'Sonido, pantallas y luces',
        qty: 1,
        usd: 1200,
      },
      {
        what: 'Caja, comandera y cámaras',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Aire acondicionado de 18.000 BTU, sin instalación',
        qty: 2,
        usd: 520,
      },
    ],
    equipmentUsd: {
      low: 11293,
      mid: 26742,
      high: 41965,
    },
    fitOutUsdM2: {
      low: 380,
      mid: 580,
      high: 840,
    },
    equipped: {
      fitOutUsdM2: 130,
      equipmentUsd: 5000,
    },
    stockUsd: {
      low: 2000,
      mid: 4000,
      high: 8000,
    },
    permitsUsd: {
      low: 1000,
      mid: 1810,
      high: 3670,
    },
    permits: [
      {
        what: 'Registro nacional de locales de alimentos (RUNAEV)',
        who: 'Intendencia',
        url: 'https://www.gub.uy/tramites/habilitacion-local-runaev',
      },
      {
        what: 'Carné de manipulación de alimentos de cada persona',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/certificado-de-habilitacion-en-manipulacion-de-alimentos',
      },
      {
        what: 'Habilitación del local, a nombre del dueño nuevo',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
      {
        what: 'Registro para vender bebidas alcohólicas',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.impo.com.uy/bases/decretos/63-2020',
      },
      {
        what: 'Permiso para poner mesas en la vereda',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/colocacion-de-mesas-y-sillas-en-la-via-publica-con-o-sin-entarimado',
      },
      {
        what: 'Permiso para bares, por la presencia de menores',
        who: 'INAU',
        url: 'https://www.gub.uy/tramites/solicitud-permiso-bares-afines',
      },
    ],
    elasticity: 0.9,
    closedByYear3: 67,
    premises:
      'Vereda ancha, dos baños, ducto y cámara de grasa, sin dormitorios pegados ni arriba. Con música fuerte, aislar el ruido.',
    sources: [
      {
        label: 'Capi, bar de Montevideo, carta',
        url: 'https://www.capibar.com.uy',
      },
      {
        label: 'La Pasiva, carta',
        url: 'https://www.lapasiva.uy/menu',
      },
      {
        label:
          'Antojate, análisis de precios de cartas de PedidosYa y de locales de Google Maps en Uruguay',
        url: 'https://antojate.uy/analiticas',
      },
      {
        label: 'INE, Metodología del IPC base octubre 2022: ponderaciones por producto, total país',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/IPC/2022/Metodolog%C3%ADa%20IPC%202022.pdf',
      },
      {
        label: 'INE, Encuesta de Gastos e Ingresos de los Hogares 2016-2017',
        url: 'https://www5.ine.gub.uy/documents/Demograf%C3%ADayEESS/PDF/ENGIH/Principales%20Resultados%20de%20la%20Encuesta%20Nacional%20de%20Gastos%20e%20Ingresos%20de%20los%20Hogares%20(2016-2017).pdf',
      },
      {
        label: 'INE, Censo 2023, resultados finales',
        url: 'https://www.gub.uy/instituto-nacional-estadistica/comunicacion/noticias/resultados-finales',
      },
      {
        label: 'InfoCasas, llave de bar-restaurante en La Blanqueada',
        url: 'https://www.infocasas.com.uy/llave-de-negocio-en-venta-ubicado-en-la-blanqueada/194760841',
      },
      {
        label: 'Cambadu Hoy 310, nota de tapa «¿Estás ganando dinero o sólo sobreviviendo?»',
        url: 'https://www.cambadu.com.uy/cambadu-hoy/310.pdf',
      },
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 12 subgrupos 07 y 07.1 (cafés, bares, pubs, venta de pizza y fainá; carros), acta del 7/12/2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-12/12.7%20y%207.1.pdf',
      },
      {
        label: 'Toby, costeo de recetas de hamburguesería en Uruguay (ejemplo)',
        url: 'https://tobyapp.fr/es-uy/costeo-de-recetas/hamburgueseria',
      },
    ],
    caveat:
      'Vive de llenarse: con 20 personas por noche en vez de 26, el mes da pérdida. No incluye aislar el ruido.',
  },
]
