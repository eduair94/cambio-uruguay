// Cuánto vende, cuesta y necesita un local de cada rubro: lo que usa la cuenta de /donde-abrir-un-negocio-uruguay.
//
// Relevado el 30/12/2026, rubro por rubro, con laudos, normas, precios publicados y estadísticas; cada ficha enlaza sus fuentes
// y dice qué es lo más flojo. Pesos de diciembre de 2026. Los sueldos son los mínimos del laudo; las ventas, de un local ya
// instalado en un barrio típico, se contrastaron con el gasto de los hogares dividido por los negocios que hay. Cómo se armó y
// cómo actualizarlo: docs/app/NICHOS_DE_NEGOCIOS.md. Lo lee sólo el servidor: la página recibe la ficha del rubro elegido.
import { NEGOCIO_ECONOMIA_COMIDA } from './negocioEconomiaComida'
import type { RubroEconomia } from './negocioRentabilidad'

export const NEGOCIO_ECONOMIA: readonly RubroEconomia[] = [
  ...NEGOCIO_ECONOMIA_COMIDA,
  {
    rubro: 'dentistas',
    format: 'Consultorio de un sillón, con una asistente a medio horario',
    m2: {
      low: 25,
      mid: 45,
      high: 80,
    },
    sales: {
      low: 106000,
      mid: 312000,
      high: 562000,
    },
    drivers: [
      {
        what: 'Consulta cobrada o urgencia',
        ticketUyu: 1200,
        units: 20,
      },
      {
        what: 'Limpieza',
        ticketUyu: 1600,
        units: 28,
      },
      {
        what: 'Arreglo de caries (obturación)',
        ticketUyu: 2500,
        units: 38,
      },
      {
        what: 'Extracción',
        ticketUyu: 2100,
        units: 10,
      },
      {
        what: 'Tratamiento de conducto',
        ticketUyu: 7500,
        units: 4,
      },
      {
        what: 'Corona, prótesis o placa',
        ticketUyu: 14000,
        units: 4,
      },
      {
        what: 'Control mensual de ortodoncia',
        ticketUyu: 1700,
        units: 15,
      },
      {
        what: 'Blanqueamiento en consultorio',
        ticketUyu: 7850,
        units: 2,
      },
    ],
    rampMonths: 18,
    vatRate: 10,
    goodsVatRate: 22,
    literalE: false,
    goodsPct: {
      low: 14,
      mid: 20,
      high: 28,
    },
    staff: [
      {
        role: 'Asistente dental',
        count: {
          low: 0,
          mid: 0.7,
          high: 1,
        },
        nominalUyu: 49638,
      },
      {
        role: 'Recepción y administración',
        count: {
          low: 0,
          mid: 0,
          high: 1,
        },
        nominalUyu: 40877,
      },
    ],
    owner: {
      role: 'Es el odontólogo y atiende a todos los pacientes',
      payUyu: 90000,
      feeUyu: 20283,
    },
    professional: {
      title: 'odontólogo',
      monthlyUyu: 115000,
      replacesOwner: true,
      usual: true,
    },
    energyKwh: {
      low: 180,
      mid: 300,
      high: 650,
    },
    other: [
      {
        what: 'Retiro de residuos sanitarios',
        monthlyUyu: 2500,
      },
      {
        what: 'Software de gestión, teléfono e internet',
        monthlyUyu: 2500,
      },
      {
        what: 'Mantenimiento del equipo dental y repuestos',
        monthlyUyu: 4000,
      },
      {
        what: 'Limpieza del local',
        monthlyUyu: 6000,
      },
      {
        what: 'Seguro del local y responsabilidad profesional',
        monthlyUyu: 2500,
      },
      {
        what: 'Publicidad',
        monthlyUyu: 5000,
      },
      {
        what: 'Agua y tasas',
        monthlyUyu: 1500,
      },
    ],
    equipment: [
      {
        what: 'Equipo dental completo (sillón, unidad, foco, salivadera, banqueta)',
        qty: 1,
        usd: 3500,
      },
      {
        what: 'Compresor sin aceite',
        qty: 1,
        usd: 608,
      },
      {
        what: 'Autoclave (8 a 23 litros)',
        qty: 1,
        usd: 1150,
      },
      {
        what: 'Equipo de rayos X periapical',
        qty: 1,
        usd: 650,
      },
      {
        what: 'Captura digital de radiografía (sensor o escáner de placas)',
        qty: 1,
        usd: 1500,
      },
      {
        what: 'Turbinas, micromotor e instrumental de mano',
        qty: 1,
        usd: 1800,
      },
      {
        what: 'Ultrasonido para limpieza y lámpara de fotocurado',
        qty: 1,
        usd: 600,
      },
      {
        what: 'Muebles, sala de espera, computadora y aire acondicionado',
        qty: 1,
        usd: 3000,
      },
    ],
    equipmentUsd: {
      low: 3777,
      mid: 12808,
      high: 28997,
    },
    fitOutUsdM2: {
      low: 150,
      mid: 350,
      high: 700,
    },
    stockUsd: {
      low: 600,
      mid: 1500,
      high: 3000,
    },
    permitsUsd: {
      low: 500,
      mid: 1500,
      high: 4000,
    },
    permits: [
      {
        what: 'Título inscripto para poder atender',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.impo.com.uy/bases/leyes/9202-1934',
      },
      {
        what: 'Plan de residuos sanitarios',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.impo.com.uy/bases/decretos/586-2009',
      },
      {
        what: 'Autorización del equipo de rayos X',
        who: 'Autoridad Reguladora en Radioprotección',
        url: 'https://www.impo.com.uy/bases/leyes/19056-2013',
      },
      {
        what: 'Habilitación del local',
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
    premises:
      'Agua y desagüe donde va el sillón, lugar aislado para el compresor y acceso sin escaleras. La vidriera importa poco.',
    sources: [
      {
        label: 'Ley 9.202, Orgánica de Salud Pública, art. 13',
        url: 'https://www.impo.com.uy/bases/leyes/9202-1934',
      },
      {
        label:
          'MTSS, Consejo de Salarios Grupo 15 «Servicios de Salud y Anexos», no médicos, acta del 26/6/2026, planilla al 1/7/2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-06/Grupo%2015%20-%20No%20m%C3%A9dicos.pdf',
      },
      {
        label: 'Encuesta a odontólogos, revista Odontología Uruguaya',
        url: 'https://bases.bvsodon.org.uy/wp-content/uploads/tainacan-items/113/4486/Situacion-profesional-ocupacional-y-social-de-los-odontologos-en-Uruguay.pdf',
      },
      {
        label: 'Clibora, corona y puente dental: aranceles 2026 de la Facultad de Odontología',
        url: 'https://clibora.com/blog/corona-y-puente-dental-uruguay/',
      },
      {
        label: 'GS Contadores, contador para odontólogos',
        url: 'https://gscontadores.uy/contador-para-odontologos',
      },
      {
        label: 'Decreto 586/009, residuos sanitarios',
        url: 'https://www.impo.com.uy/bases/decretos/586-2009',
      },
      {
        label: 'Mercado Libre Uruguay: autoclave odontológico',
        url: 'https://www.mercadolibre.com.uy/autoclave-odontologico-23-lt/up/MLUU4083884392',
      },
      {
        label: 'Mercado Libre Uruguay: equipos dentales usados',
        url: 'https://www.mercadolibre.com.uy/equipo-sillon-odontologico-gnatus/up/MLUU5082752569',
      },
    ],
    caveat: 'La cantidad de pacientes es una estimación: ninguna fuente uruguaya la publica.',
  },
  {
    rubro: 'ferreterias',
    format: 'Ferretería de barrio con mostrador, góndolas y depósito chico',
    m2: {
      low: 50,
      mid: 95,
      high: 160,
    },
    sales: {
      low: 255000,
      mid: 570000,
      high: 1140000,
    },
    drivers: [
      {
        what: 'Venta de mostrador',
        ticketUyu: 480,
        units: 950,
      },
      {
        what: 'Compra grande: pintura, herramienta, oficios y empresas',
        ticketUyu: 3200,
        units: 32,
      },
      {
        what: 'Copia de llaves y servicios chicos',
        ticketUyu: 90,
        units: 130,
      },
    ],
    rampMonths: 18,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 58,
      mid: 65,
      high: 72,
    },
    staff: [
      {
        role: 'Vendedor de mostrador',
        count: {
          low: 0,
          mid: 0.7,
          high: 2,
        },
        nominalUyu: 47719,
      },
    ],
    owner: {
      role: 'Atiende, compra, repone y lleva las cuentas',
      payUyu: 51251,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 200,
      mid: 400,
      high: 800,
    },
    other: [
      {
        what: 'Mercadería vencida, rota o robada (1 % de las ventas)',
        monthlyUyu: 4700,
      },
      {
        what: 'Flete y combustible para buscar mercadería y entregar',
        monthlyUyu: 4000,
      },
      {
        what: 'Seguro contra incendio y robo',
        monthlyUyu: 2500,
      },
      {
        what: 'Programa de stock y facturación',
        monthlyUyu: 2000,
      },
      {
        what: 'Publicidad y ficha en internet',
        monthlyUyu: 1500,
      },
      {
        what: 'Agua',
        monthlyUyu: 1900,
      },
    ],
    equipment: [
      {
        what: 'Góndola de pared',
        qty: 12,
        usd: 256,
      },
      {
        what: 'Góndola central doble',
        qty: 4,
        usd: 369,
      },
      {
        what: 'Estantería de depósito',
        qty: 8,
        usd: 70,
      },
      {
        what: 'Mostrador',
        qty: 2,
        usd: 400,
      },
      {
        what: 'Máquina de copiar llaves',
        qty: 1,
        usd: 240,
      },
      {
        what: 'Punto de venta con facturación electrónica',
        qty: 1,
        usd: 1423,
      },
      {
        what: 'Balanza, cortadora de vidrio y de caño, herramientas de banco',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Cartel, alarma y cámaras',
        qty: 1,
        usd: 1200,
      },
      {
        what: 'Aire acondicionado, con instalación',
        qty: 1,
        usd: 770,
      },
    ],
    equipmentUsd: {
      low: 5632,
      mid: 10441,
      high: 17962,
    },
    fitOutUsdM2: {
      low: 30,
      mid: 70,
      high: 180,
    },
    stockUsd: {
      low: 20000,
      mid: 40000,
      high: 80000,
    },
    permitsUsd: {
      low: 500,
      mid: 1200,
      high: 2500,
    },
    permits: [
      {
        what: 'Habilitación del local',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
      {
        what: 'Declarar los líquidos inflamables que se venden',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
    ],
    elasticity: 0.77,
    premises: 'De 50 a 160 m² a la calle, con depósito al fondo y lugar para descargar.',
    sources: [
      {
        label:
          'Consejo de Salarios, Grupo 10 subgrupo 04 «Bazares, Ferreterías, Pinturerías, Jugueterías, Electricidad y Electrónica», acta del 27/03/2026',
        url: 'http://www.impo.com.uy/bases/otras-normas-originales/SN20260427003-2026',
      },
      {
        label: 'NegociosUY, llave de ferretería en La Blanqueada, USD 98.000 (ref. 1497)',
        url: 'https://negociosuy.com.uy/negocios/se-vende-llave-de-ferreteria-la-blanqueada-montevideo/',
      },
      {
        label: 'Mercado Libre Uruguay, llave de ferretería en Las Piedras',
        url: 'https://inmueble.mercadolibre.com.uy/MLU-1537846858',
      },
      {
        label:
          'Modelos de plan de negocios, rentabilidad de una ferretería (guía comercial, sin país ni muestra)',
        url: 'https://modelosdeplandenegocios.com/blogs/news/rentabilidad-ferreteria',
      },
      {
        label:
          'Faroma, costos de la habilitación de Bomberos por departamento (cifras de un gestor)',
        url: 'https://faroma.com.uy/blog/estado-habilitaciones-bomberos-uruguay-2026/',
      },
      {
        label: 'Mercado Libre Uruguay, góndola de pared de 2,02 m, continuación',
        url: 'https://www.mercadolibre.com.uy/gondola-modulo-continuacion-pared-202-mt-6-estantes-amapa/up/MLUU4974464339',
      },
      {
        label: 'Mercado Libre Uruguay, góndola central de 1,70 m',
        url: 'https://www.mercadolibre.com.uy/gondola-modulo-inicial-central-amapa-17-mt-10-estantes/up/MLUU5004982918',
      },
      {
        label: 'Mercado Libre Uruguay, estantería de 5 niveles',
        url: 'https://www.mercadolibre.com.uy/gondola-estanteria-5-niveles-1800x900x400mm-wts1a94-wadfow/up/MLUU5453055281',
      },
    ],
    caveat:
      'No hay ventas ni márgenes publicados de ferreterías uruguayas: los de acá se apoyan en España y Estados Unidos.',
  },
  {
    rubro: 'farmacias',
    format: 'Farmacia de barrio que no es de cadena, abierta de lunes a sábado',
    m2: {
      low: 42,
      mid: 70,
      high: 110,
    },
    sales: {
      low: 835000,
      mid: 1654000,
      high: 3141000,
    },
    drivers: [
      {
        what: 'Medicamentos',
        ticketUyu: 780,
        units: 1270,
      },
      {
        what: 'Perfumería, higiene, pañales, cosmética y otros',
        ticketUyu: 610,
        units: 1088,
      },
    ],
    rampMonths: 12,
    vatRate: 14.5,
    goodsVatRate: 14.5,
    literalE: true,
    goodsPct: {
      low: 64,
      mid: 70,
      high: 74,
    },
    staff: [
      {
        role: 'Vendedor de primera',
        count: {
          low: 1,
          mid: 1,
          high: 2,
        },
        nominalUyu: 33309,
      },
      {
        role: 'Vendedor de segunda / cajero',
        count: {
          low: 1,
          mid: 2,
          high: 3,
        },
        nominalUyu: 32502,
      },
      {
        role: 'Mandadero y limpieza',
        count: {
          low: 0,
          mid: 1,
          high: 1,
        },
        nominalUyu: 30180,
      },
    ],
    owner: {
      role: 'Compra, atiende y lleva los papeles',
      payUyu: 50000,
      feeUyu: null,
    },
    professional: {
      title: 'químico farmacéutico',
      monthlyUyu: 39020,
      replacesOwner: false,
      usual: false,
    },
    energyKwh: {
      low: 500,
      mid: 900,
      high: 1500,
    },
    other: [
      {
        what: 'Medicamentos vencidos y merma (0,5 % de las ventas netas)',
        monthlyUyu: 8300,
      },
      {
        what: 'Entregas a domicilio (combustible y mantenimiento de una moto)',
        monthlyUyu: 7000,
      },
      {
        what: 'Alarma, cámaras y seguro contra robo',
        monthlyUyu: 6000,
      },
      {
        what: 'Software de farmacia y factura electrónica',
        monthlyUyu: 4000,
      },
      {
        what: 'Internet y teléfono',
        monthlyUyu: 1700,
      },
      {
        what: 'Agua',
        monthlyUyu: 1900,
      },
    ],
    equipment: [
      {
        what: 'Góndola contra pared 2,20 x 0,90 m',
        qty: 12,
        usd: 162,
      },
      {
        what: 'Góndola central doble faz',
        qty: 4,
        usd: 167,
      },
      {
        what: 'Mostrador',
        qty: 2,
        usd: 600,
      },
      {
        what: 'Heladera para medicamentos con termómetro',
        qty: 1,
        usd: 870,
      },
      {
        what: 'Puesto de caja: equipo táctil, impresora, lector',
        qty: 2,
        usd: 1000,
      },
      {
        what: 'Aire acondicionado',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Laboratorio: mesada, balanzas, mueble con llave para psicofármacos',
        qty: 1,
        usd: 1400,
      },
      {
        what: 'Cruz luminosa y cartel',
        qty: 1,
        usd: 700,
      },
      {
        what: 'Alarma y cámaras',
        qty: 1,
        usd: 500,
      },
    ],
    equipmentUsd: {
      low: 6585,
      mid: 10182,
      high: 15942,
    },
    fitOutUsdM2: {
      low: 150,
      mid: 300,
      high: 550,
    },
    stockUsd: {
      low: 20000,
      mid: 42000,
      high: 80000,
    },
    permitsUsd: {
      low: 3500,
      mid: 5500,
      high: 9000,
    },
    permits: [
      {
        what: 'Habilitación de la farmacia',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.gub.uy/tramites/habilitacion-apertura-farmacia-primera-categoria',
      },
      {
        what: 'Límite de habitantes y de 300 metros',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.impo.com.uy/bases/decretos-ley/15703-1985/6',
      },
      {
        what: 'Habilitación del local',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
    ],
    elasticity: 0.25,
    premises:
      'Al menos 42 m² en una sola planta, con entrada directa desde la calle y laboratorio con pileta.',
    sources: [
      {
        label: 'MTSS, Consejo de Salarios Grupo 10 subgrupo 09 Farmacias, acta del 23/07/2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-07/10.9.pdf',
      },
      {
        label: 'Asociación de Química y Farmacia del Uruguay, aranceles profesionales',
        url: 'https://www.aqfu.org.uy/aranceles/',
      },
      {
        label:
          'Búsqueda, informe de la Comisión de Defensa de la Competencia sobre farmacias (datos DGI)',
        url: 'https://www.busqueda.com.uy/Secciones/Tres-cadenas-concentran-casi-un-tercio-del-mercado-de-farmacias-que-vende-US-500-millones-anuales-incluidos-los-cosmeticos-uc51666',
      },
      {
        label: 'Búsqueda, las farmacias de barrio tienen la rentabilidad muy castigada',
        url: 'https://www.busqueda.com.uy/Secciones/Las-farmacias-de-barrio-tienen-la-rentabilidad-muy-castigada--mientras-crece-la-competencia-de-las-cadenas-y-el-mutualismo-uc25677',
      },
      {
        label: 'Ley 20.446, Presupuesto Nacional 2025-2029',
        url: 'https://www.impo.com.uy/bases/leyes/20446-2025',
      },
      {
        label: 'Decreto 801/986, reglamento de farmacias de primera categoría',
        url: 'https://www.impo.com.uy/bases/decretos-originales/801-1986',
      },
      {
        label: 'Rolty (España), modelo de óptica: margen por rama y desglose de inversión',
        url: 'https://rolty.com/modelos/optica',
      },
      {
        label: 'Mercado Libre Uruguay, góndola contra pared 2,20 x 0,90 m (Vitrimport)',
        url: 'https://www.mercadolibre.com.uy/gondola-estanteria-contra-pared-220-x-090-metros/up/MLUU2442679165',
      },
    ],
    caveat:
      'El margen viene de farmacias españolas y de Farmashop: no hay uno publicado de farmacias chicas uruguayas.',
  },
  {
    rubro: 'veterinarias',
    format: 'Clínica de barrio con pet shop: consulta, vacunas, castraciones y alimento',
    m2: {
      low: 40,
      mid: 70,
      high: 130,
    },
    sales: {
      low: 182000,
      mid: 521000,
      high: 1005000,
    },
    drivers: [
      {
        what: 'Alimento balanceado (bolsa o suelto)',
        ticketUyu: 1500,
        units: 130,
      },
      {
        what: 'Medicamentos, antiparasitarios y accesorios',
        ticketUyu: 700,
        units: 150,
      },
      {
        what: 'Consulta a no socios',
        ticketUyu: 1376,
        units: 55,
      },
      {
        what: 'Vacunación',
        ticketUyu: 1250,
        units: 35,
      },
      {
        what: 'Cuota mensual de socio',
        ticketUyu: 423,
        units: 120,
      },
      {
        what: 'Castración',
        ticketUyu: 3725,
        units: 7,
      },
      {
        what: 'Ecografía, radiografía, limpieza dental y otros',
        ticketUyu: 2050,
        units: 12,
      },
    ],
    rampMonths: 18,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: false,
    goodsPct: {
      low: 42,
      mid: 48,
      high: 58,
    },
    staff: [
      {
        role: 'Atención del mostrador y recepción',
        count: {
          low: 0.5,
          mid: 1,
          high: 2,
        },
        nominalUyu: 38076,
      },
      {
        role: 'Segundo veterinario',
        count: {
          low: 0,
          mid: 0,
          high: 1,
        },
        nominalUyu: 90000,
      },
    ],
    owner: {
      role: 'Es el veterinario: atiende, opera y compra',
      payUyu: 90000,
      feeUyu: 20283,
    },
    professional: {
      title: 'veterinario',
      monthlyUyu: 115200,
      replacesOwner: true,
      usual: true,
    },
    energyKwh: {
      low: 350,
      mid: 550,
      high: 1000,
    },
    other: [
      {
        what: 'Retiro de residuos sanitarios',
        monthlyUyu: 2500,
      },
      {
        what: 'Tasa anual del MGAP por vender productos veterinarios (11 UR)',
        monthlyUyu: 1788,
      },
      {
        what: 'Software, teléfono e internet',
        monthlyUyu: 3000,
      },
      {
        what: 'Envíos y publicidad',
        monthlyUyu: 8000,
      },
      {
        what: 'Limpieza, desinfección, agua y tasas',
        monthlyUyu: 7500,
      },
      {
        what: 'Seguro y alarma',
        monthlyUyu: 5000,
      },
    ],
    equipment: [
      {
        what: 'Mesa de consulta de acero inoxidable',
        qty: 1,
        usd: 449,
      },
      {
        what: 'Mesa de cirugía, lámpara e instrumental quirúrgico',
        qty: 1,
        usd: 1800,
      },
      {
        what: 'Autoclave',
        qty: 1,
        usd: 650,
      },
      {
        what: 'Anestesia inhalatoria',
        qty: 1,
        usd: 0,
      },
      {
        what: 'Ecógrafo portátil',
        qty: 1,
        usd: 0,
      },
      {
        what: 'Microscopio',
        qty: 1,
        usd: 491,
      },
      {
        what: 'Heladera para vacunas con termómetro',
        qty: 1,
        usd: 500,
      },
      {
        what: 'Jaulas de internación y balanza',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Estanterías, mostrador, computadora, cobro y aire acondicionado',
        qty: 1,
        usd: 3500,
      },
    ],
    equipmentUsd: {
      low: 3478,
      mid: 8290,
      high: 24768,
    },
    fitOutUsdM2: {
      low: 100,
      mid: 220,
      high: 450,
    },
    stockUsd: {
      low: 2000,
      mid: 5000,
      high: 12000,
    },
    permitsUsd: {
      low: 1200,
      mid: 2200,
      high: 4500,
    },
    permits: [
      {
        what: 'Inscripción en el Colegio Veterinario',
        who: 'Colegio Veterinario',
        url: 'https://www.impo.com.uy/bases/leyes/19258-2014/2',
      },
      {
        what: 'Registro para vender productos veterinarios',
        who: 'Ministerio de Ganadería',
        url: 'https://www.gub.uy/tramites/habilitacion-elaboradores-importadores-depositos-distribuidores-comercios-productos-veterinarios',
      },
      {
        what: 'Plan de residuos sanitarios',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.impo.com.uy/bases/decretos/586-2009',
      },
      {
        what: 'Habilitación del local',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
    ],
    elasticity: 0.67,
    premises:
      'Planta baja con vidriera, lugar para bajar bolsas, depósito sin humedad y agua en el consultorio.',
    sources: [
      {
        label: 'SUVEPA, aranceles 2026',
        url: 'https://suvepa.org.uy/uy/index.php/aranceles-y-honorarios',
      },
      {
        label: 'SMVU, aranceles de referencia SUVEPA 2026',
        url: 'https://smvu.com.uy/aranceles-suvepa/',
      },
      {
        label: 'SMVU, valores de referencia para honorarios profesionales 2026',
        url: 'https://smvu.com.uy/aranceles-smvu/',
      },
      {
        label: 'Román y Benítez, Gestión de Clínicas Veterinarias, Facultad de Veterinaria, Udelar',
        url: 'https://www.fvet.edu.uy/wp-content/uploads/2024/09/Gestion-de-clinicas-veterinarias.pdf',
      },
      {
        label: 'Laudo del Grupo 10, subgrupo 1 Tiendas, julio a diciembre de 2026',
        url: 'https://misalario.uy/grupo-10-subgrupo-1',
      },
      {
        label: 'MGAP, requisitos básicos para comercios expendedores de productos veterinarios',
        url: 'https://www.gub.uy/tramites/sites/catalogo-tramites/files/2020-10/560314949Requisitos%2520para%2520habilitacin%2520para%2520registro%2520de%2520productos%2520veterinarios.pdf',
      },
      {
        label: 'GS Contadores, contador para veterinarias',
        url: 'https://gscontadores.uy/contador-para-veterinarias',
      },
      {
        label:
          'Veteris, requisitos para abrir una clínica veterinaria (costos leídos por ellos en gub.uy)',
        url: 'https://veteris.lat/blog/requisitos-abrir-clinica-veterinaria-uruguay',
      },
    ],
    caveat:
      'El margen del alimento es una estimación: con cinco puntos menos, la ganancia de la clínica media desaparece.',
  },
  {
    rubro: 'talleres-mecanicos',
    format:
      'Taller de un elevador: service, frenos, tren delantero y diagnóstico, con el dueño y un ayudante',
    m2: {
      low: 60,
      mid: 110,
      high: 220,
    },
    sales: {
      low: 180000,
      mid: 449000,
      high: 900000,
    },
    drivers: [
      {
        what: 'Service con aceite y filtros, sin alineación',
        ticketUyu: 6000,
        units: 22,
      },
      {
        what: 'Frenos: pastillas, o discos y pastillas, con repuestos',
        ticketUyu: 6500,
        units: 11,
      },
      {
        what: 'Diagnóstico con escáner',
        ticketUyu: 1900,
        units: 14,
      },
      {
        what: 'Tren delantero y amortiguadores, con repuestos',
        ticketUyu: 9000,
        units: 8,
      },
      {
        what: 'Embrague o distribución, con repuestos',
        ticketUyu: 20000,
        units: 4,
      },
      {
        what: 'Otros arreglos por hora, de tres horas cada uno',
        ticketUyu: 4200,
        units: 16,
      },
    ],
    rampMonths: 12,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 30,
      mid: 40,
      high: 50,
    },
    staff: [
      {
        role: 'Medio oficial mecánico',
        count: {
          low: 0,
          mid: 1,
          high: 3,
        },
        nominalUyu: 45382,
      },
    ],
    owner: {
      role: 'Diagnostica, repara, presupuesta y cobra',
      payUyu: 57610,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 250,
      mid: 500,
      high: 1100,
    },
    other: [
      {
        what: 'Seguro contra incendio, robo y responsabilidad civil, con los autos en custodia',
        monthlyUyu: 5000,
      },
      {
        what: 'Agua, teléfono, internet y limpieza',
        monthlyUyu: 4500,
      },
      {
        what: 'Mantenimiento del elevador y del compresor, herramientas que se rompen y ropa de trabajo',
        monthlyUyu: 5000,
      },
      {
        what: 'Retiro de aceite usado, filtros y trapos',
        monthlyUyu: 2000,
      },
    ],
    equipment: [
      {
        what: 'Elevador de dos columnas y 4 toneladas, monofásico',
        qty: 1,
        usd: 2720,
      },
      {
        what: 'Compresor de 200 litros y 4 HP',
        qty: 1,
        usd: 790,
      },
      {
        what: 'Escáner multimarca',
        qty: 1,
        usd: 902,
      },
      {
        what: 'Carro con 328 herramientas',
        qty: 1,
        usd: 1429,
      },
      {
        what: 'Prensa hidráulica de 20 toneladas',
        qty: 1,
        usd: 461,
      },
      {
        what: 'Guinche plegable para motores, de 2 toneladas',
        qty: 1,
        usd: 370,
      },
      {
        what: 'Gato de carro de 3 toneladas',
        qty: 1,
        usd: 312,
      },
      {
        what: 'Recolector de aceite usado',
        qty: 1,
        usd: 290,
      },
      {
        what: 'Caballetes, llave de impacto, torquímetro, extractores y manguera',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Banco, morsa, computadora y lector de tarjetas',
        qty: 1,
        usd: 500,
      },
    ],
    equipmentUsd: {
      low: 4500,
      mid: 8674,
      high: 20000,
    },
    fitOutUsdM2: {
      low: 30,
      mid: 80,
      high: 180,
    },
    stockUsd: {
      low: 500,
      mid: 1500,
      high: 5000,
    },
    permitsUsd: {
      low: 400,
      mid: 1200,
      high: 3000,
    },
    permits: [
      {
        what: 'Habilitación edilicia de local comercial o industrial',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Plan o declaración jurada de residuos: el taller responde por el aceite usado, los filtros y los trapos',
        who: 'Intendencia',
        url: 'https://montevideo.gub.uy/areas-tematicas/ambiente/limpieza-y-gestion-de-residuos/normativa-para-empresas-comercios-e-instituciones',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
    ],
    elasticity: 0.5,
    premises:
      'Galpón o local con entrada para autos, techo de unos 4 metros para el elevador y piso de hormigón. Antes de firmar, consultar si la zona admite un taller.',
    sources: [
      {
        label:
          'Laudo del grupo 8, talleres mecánicos: medio oficial $ 45.382 y oficial $ 57.610 desde julio de 2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-08/G8%20s5%20c1.pdf',
      },
      {
        label:
          'Autocentro Soriano: mantenimiento de 10.000 km de un auto, $ 9.840 de lista y $ 6.888 con descuento',
        url: 'https://www.sorianoautocentro.com.uy/catalogo?grp=14',
      },
      {
        label: 'Autocentro Soriano: revisión con escáner y borrado de fallas, $ 1.900 de lista',
        url: 'https://www.sorianoautocentro.com.uy/catalogo?grp=13',
      },
      {
        label: 'Taller BND: hora de taller desde $ 1.400',
        url: 'https://tallerbnd.com.uy/especiales/',
      },
      {
        label:
          'Mecánicos: cambio de discos y pastillas delanteros con mano de obra, $ 10.528 a $ 18.863',
        url: 'https://mecanicos.com.uy/blog/reparacion-de-frenos-cuanto-cuesta-uruguay/',
      },
      {
        label: 'Mecánicos: kit de distribución colocado, $ 21.200 y $ 25.600',
        url: 'https://mecanicos.com.uy/blog/cuanto-cuesta-service-del-auto-uruguay/',
      },
      {
        label: 'Mecánicos: kit de embrague colocado, $ 16.698 a $ 26.760',
        url: 'https://mecanicos.com.uy/blog/cuanto-cobra-mecanico-a-domicilio-uruguay/',
      },
      {
        label: 'Mecánicos: 4 litros de aceite, $ 2.460 a $ 3.396, y filtro, $ 108 a $ 219',
        url: 'https://mecanicos.com.uy/blog/cuanto-cuesta-cambio-de-aceite-uruguay/',
      },
      {
        label:
          'INE: las reparaciones mecánicas de vehículos son el 0,40 % del gasto de los hogares de Montevideo en la canasta del IPC',
        url: 'https://www5.ine.gub.uy/documents/Estad%C3%ADsticasecon%C3%B3micas/PDF/IPC/2022/Metodolog%C3%ADa%20IPC%202022.pdf',
      },
      {
        label: 'Multishop: elevador de dos columnas y 4.000 kg, $ 112.750',
        url: 'https://www.multishop.com.uy/products/elevador-electrico-2-columnas-monofasico-3500-kilos',
      },
      {
        label: 'Mercado Libre: escáner Autel MX900, US$ 902,50',
        url: 'https://www.mercadolibre.com.uy/escaner-automotriz-multimarca-autel-maxicheck-mx900-obd2/up/MLUU2446436404',
      },
      {
        label: 'Mercado Libre: carro de taller con 328 herramientas, US$ 1.429',
        url: 'https://www.mercadolibre.com.uy/gabinete-carro-de-taller-con-328-herramientas-ingco-naranja-claro/p/MLU55827777',
      },
      {
        label: 'Mercado Libre: compresor de 200 litros y 4 HP, US$ 790',
        url: 'https://www.mercadolibre.com.uy/compresor-4hp-equus-200-lts-a-correa-monofasica/p/MLU57494815',
      },
    ],
    caveat:
      'Cuántos trabajos entran por mes es una estimación: no encontramos una cifra uruguaya publicada. También es estimado el margen de los repuestos.',
  },
  {
    rubro: 'gomerias',
    format: 'Gomería de un puesto: pinchazos, montaje, balanceo y algunas cubiertas',
    m2: {
      low: 45,
      mid: 70,
      high: 140,
    },
    sales: {
      low: 78000,
      mid: 199000,
      high: 433000,
    },
    drivers: [
      {
        what: 'Arreglo de pinchazo (auto, camioneta, moto)',
        ticketUyu: 420,
        units: 180,
      },
      {
        what: 'Venta de cubiertas (económicas nuevas y usadas)',
        ticketUyu: 2700,
        units: 20,
      },
      {
        what: 'Montaje de una cubierta',
        ticketUyu: 270,
        units: 55,
      },
      {
        what: 'Balanceo por rueda',
        ticketUyu: 320,
        units: 80,
      },
      {
        what: 'Moto y bicicleta: cámara o cambio de cubierta',
        ticketUyu: 400,
        units: 40,
      },
      {
        what: 'Válvulas, enderezado de llanta, rotación y auxilio',
        ticketUyu: 900,
        units: 14,
      },
    ],
    rampMonths: 9,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 20,
      mid: 28,
      high: 38,
    },
    staff: [
      {
        role: 'Medio oficial gomero o ayudante',
        count: {
          low: 0,
          mid: 0.5,
          high: 2,
        },
        nominalUyu: 36129,
      },
    ],
    owner: {
      role: 'Repara, monta, balancea y cobra',
      payUyu: 39599,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 200,
      mid: 400,
      high: 900,
    },
    other: [
      {
        what: 'Seguro contra incendio, robo y responsabilidad civil',
        monthlyUyu: 3500,
      },
      {
        what: 'Agua, teléfono, internet y limpieza',
        monthlyUyu: 4000,
      },
      {
        what: 'Mantenimiento de compresor y máquinas, herramientas que se rompen y ropa de trabajo',
        monthlyUyu: 3500,
      },
      {
        what: 'Traslado o acopio de cubiertas en desuso',
        monthlyUyu: 1000,
      },
    ],
    equipment: [
      {
        what: 'Desmontadora de cubiertas',
        qty: 1,
        usd: 1709,
      },
      {
        what: 'Balanceadora computarizada',
        qty: 1,
        usd: 1450,
      },
      {
        what: 'Compresor de 200 litros y 4 HP',
        qty: 1,
        usd: 886,
      },
      {
        what: 'Gato neumático de carro de 3 toneladas',
        qty: 2,
        usd: 198,
      },
      {
        what: 'Llave de impacto neumática de 1/2 con dados',
        qty: 1,
        usd: 181,
      },
      {
        what: 'Vulcanizadora de cámaras y cubiertas',
        qty: 1,
        usd: 183,
      },
      {
        what: 'Batea de prueba, manómetros, mangueras, llaves, palancas y primeros parches y contrapesos',
        qty: 1,
        usd: 500,
      },
      {
        what: 'Mostrador, computadora o celular y lector de tarjetas',
        qty: 1,
        usd: 400,
      },
    ],
    equipmentUsd: {
      low: 3873,
      mid: 5705,
      high: 10245,
    },
    fitOutUsdM2: {
      low: 30,
      mid: 70,
      high: 160,
    },
    stockUsd: {
      low: 700,
      mid: 2500,
      high: 8000,
    },
    permitsUsd: {
      low: 300,
      mid: 800,
      high: 2000,
    },
    permits: [
      {
        what: 'Habilitación del local',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
      {
        what: 'Recibir las cubiertas usadas y entregarlas a un plan de reciclaje',
        who: 'Ministerio de Ambiente',
        url: 'https://www.impo.com.uy/bases/decretos/358-2015',
      },
    ],
    elasticity: 0.45,
    premises: 'Entrada para autos o lugar para trabajar en el retiro, cortina ancha y techo alto.',
    sources: [
      {
        label: 'Autocentro Soriano, lista de servicios',
        url: 'https://www.sorianoautocentro.com.uy/catalogo?grp=12',
      },
      {
        label: 'Daniel Iglesias, reparación de pinchadura',
        url: 'https://danieliglesias.com.uy/servicios-para-autos-y-camionetas/servicio-de-gomeria-reparacion-de-pinchadura/',
      },
      {
        label: 'gomerias.com.uy, cuánto se cobra por una alineación y balanceo',
        url: 'https://gomerias.com.uy/blog/cuanto-se-cobra-por-una-alineacion-y-balanceo/',
      },
      {
        label: 'Consejo de Salarios, Grupo 19 subgrupo 10 capítulo 10.2 Gomerías',
        url: 'http://www.impo.com.uy/bases/otras-normas-originales/SN20260119001-2025',
      },
      {
        label: 'Decreto 358/015, art. 4',
        url: 'https://www.impo.com.uy/bases/decretos/358-2015',
      },
      {
        label: 'Mercado Libre, cubierta Bartl 175/70 R13',
        url: 'https://www.mercadolibre.com.uy/cubierta-1757013-bartl-neumaticos/p/MLU19795241',
      },
      {
        label: 'Mercado Libre, desmontadora Stempel',
        url: 'https://www.mercadolibre.com.uy/desenllantadora-cubiertas-para-gomeria-stempel/up/MLUU2443835154',
      },
      {
        label: 'Mercado Libre, balanceadora Solupark U-800',
        url: 'https://www.mercadolibre.com.uy/balanceadora-computarizada-de-neumaticos-solupark-u-800/up/MLUU2434811139',
      },
    ],
    caveat:
      'Cuántos autos atiende por día es una estimación; una gomería sobre una ruta vende otra cosa.',
  },
  {
    rubro: 'cerrajerias',
    format: 'Cerrajería con mostrador que también sale a domicilio',
    m2: {
      low: 12,
      mid: 25,
      high: 45,
    },
    sales: {
      low: 81000,
      mid: 234000,
      high: 548000,
    },
    drivers: [
      {
        what: 'Copia de llave común',
        ticketUyu: 220,
        units: 280,
      },
      {
        what: 'Llave de seguridad, multipunto o magnética',
        ticketUyu: 850,
        units: 28,
      },
      {
        what: 'Apertura de puerta o auto a domicilio',
        ticketUyu: 2100,
        units: 22,
      },
      {
        what: 'Cambio o colocación de cerradura o cilindro, con el producto',
        ticketUyu: 3200,
        units: 18,
      },
      {
        what: 'Llave de auto con chip',
        ticketUyu: 4500,
        units: 5,
      },
      {
        what: 'Venta de mostrador: candados, cilindros, cerrojos',
        ticketUyu: 900,
        units: 25,
      },
    ],
    rampMonths: 12,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 18,
      mid: 25,
      high: 35,
    },
    staff: [
      {
        role: 'Ayudante de mostrador que copia llaves',
        count: {
          low: 0,
          mid: 0.5,
          high: 1.5,
        },
        nominalUyu: 39393,
      },
    ],
    owner: {
      role: 'Abre, instala, programa llaves y atiende',
      payUyu: 55000,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 80,
      mid: 150,
      high: 300,
    },
    other: [
      {
        what: 'Moto o auto para las salidas: combustible, patente, seguro y mantenimiento',
        monthlyUyu: 9000,
      },
      {
        what: 'Publicidad en internet, teléfono y conexión',
        monthlyUyu: 6000,
      },
      {
        what: 'Seguro del local, agua y limpieza',
        monthlyUyu: 3500,
      },
      {
        what: 'Fresas, cuchillas, pilas y mantenimiento de máquinas',
        monthlyUyu: 2000,
      },
    ],
    equipment: [
      {
        what: 'Copiadora de llaves tipo Yale y doble paleta',
        qty: 1,
        usd: 941,
      },
      {
        what: 'Copiadora de llaves multipunto',
        qty: 1,
        usd: 258,
      },
      {
        what: 'Programador de llaves de auto con chip',
        qty: 1,
        usd: 1200,
      },
      {
        what: 'Juego de apertura, taladro, amoladora, morsa, banco y copiador de tarjetas',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Exhibidores de llaves, mostrador, computadora o celular y lector de tarjetas',
        qty: 1,
        usd: 800,
      },
    ],
    equipmentUsd: {
      low: 1472,
      mid: 4099,
      high: 13810,
    },
    fitOutUsdM2: {
      low: 50,
      mid: 120,
      high: 250,
    },
    stockUsd: {
      low: 800,
      mid: 3000,
      high: 8000,
    },
    permitsUsd: {
      low: 200,
      mid: 600,
      high: 1500,
    },
    permits: [
      {
        what: 'Habilitación del local',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
    ],
    elasticity: 0.45,
    premises: 'Alcanza un local de 12 a 45 m² con vidriera. No necesita instalación especial.',
    sources: [
      {
        label: 'cerrajero.uy, lista de precios',
        url: 'https://cerrajero.uy/precios',
      },
      {
        label: 'Todo Resuelto, precios de cerrajería en Uruguay',
        url: 'https://todoresuelto.com/uy/precios/cerrajeria',
      },
      {
        label: 'Consejo de Salarios, Grupo 10 subgrupo 4 (ferreterías y afines)',
        url: 'http://www.impo.com.uy/bases/otras-normas-originales/SN20260427003-2026',
      },
      {
        label: 'Mercado Libre, copiadora TH100E',
        url: 'https://www.mercadolibre.com.uy/maquina-duplicadora-de-llave-de-yale-doble-paleta-th100e/up/MLUU2441475795',
      },
      {
        label: 'Mercado Libre, copiadora multipunto RH368A',
        url: 'https://www.mercadolibre.com.uy/maquina-duplicadora-de-llave-multipunto-rh368a/up/MLUU2872273568',
      },
      {
        label: 'Mercado Libre, programador CK-100',
        url: 'https://www.mercadolibre.com.uy/programador-de-llaves-ck-100-ultima-version-multilengua/up/MLUU2434287777',
      },
      {
        label: 'Mercado Libre, 60 llaves vírgenes',
        url: 'https://www.mercadolibre.com.uy/llave-virgen-doble-paleta-kit-variado-star-x-60u/up/MLUU4246531273',
      },
      {
        label: 'Mercado Libre, cilindro Yale europerfil',
        url: 'https://www.mercadolibre.com.uy/cilindro-europerfil-yale-10978-3535-mm-con-perilla-3-llaves/up/MLUU6067440056',
      },
    ],
    caveat:
      'No hay ninguna estadística de cerrajerías: las ventas salen de precios publicados y de salidas por semana estimadas.',
  },
  {
    rubro: 'opticas',
    format: 'Óptica de barrio con taller chico propio y sin consultorio',
    m2: {
      low: 22,
      mid: 40,
      high: 60,
    },
    sales: {
      low: 213000,
      mid: 513000,
      high: 1308000,
    },
    drivers: [
      {
        what: 'Lentes de receta monofocales completos (armazón y cristales)',
        ticketUyu: 5200,
        units: 50,
      },
      {
        what: 'Lentes multifocales o bifocales completos',
        ticketUyu: 14500,
        units: 10,
      },
      {
        what: 'Lentes de contacto y líquidos',
        ticketUyu: 3200,
        units: 14,
      },
      {
        what: 'Lentes de sol',
        ticketUyu: 4000,
        units: 12,
      },
      {
        what: 'Arreglos, estuches y accesorios',
        ticketUyu: 500,
        units: 30,
      },
    ],
    rampMonths: 15,
    vatRate: 11.3,
    goodsVatRate: 11.3,
    literalE: true,
    goodsPct: {
      low: 35,
      mid: 45,
      high: 52,
    },
    staff: [
      {
        role: 'Vendedor',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 41862,
      },
    ],
    owner: {
      role: 'Es el óptico responsable: receta, mide y arma los lentes',
      payUyu: 71766,
      feeUyu: null,
    },
    professional: {
      title: 'técnico óptico',
      monthlyUyu: 91860,
      replacesOwner: true,
      usual: true,
    },
    energyKwh: {
      low: 200,
      mid: 350,
      high: 600,
    },
    other: [
      {
        what: 'Publicidad en redes',
        monthlyUyu: 6000,
      },
      {
        what: 'Limpieza por horas',
        monthlyUyu: 4000,
      },
      {
        what: 'Alarma y seguro contra robo',
        monthlyUyu: 4000,
      },
      {
        what: 'Software de óptica y factura electrónica',
        monthlyUyu: 2500,
      },
      {
        what: 'Mantenimiento y repuestos del taller',
        monthlyUyu: 2000,
      },
      {
        what: 'Internet y teléfono',
        monthlyUyu: 1700,
      },
      {
        what: 'Agua',
        monthlyUyu: 1900,
      },
    ],
    equipment: [
      {
        what: 'Frontofocómetro',
        qty: 1,
        usd: 900,
      },
      {
        what: 'Biseladora',
        qty: 1,
        usd: 5500,
      },
      {
        what: 'Caja de prueba, pupilómetro, calentador, ranuradora y herramientas',
        qty: 1,
        usd: 1200,
      },
      {
        what: 'Exhibidores de armazones con luz y vitrina',
        qty: 1,
        usd: 2500,
      },
      {
        what: 'Mostrador, mesa de atención, sillas y espejos',
        qty: 1,
        usd: 1500,
      },
      {
        what: 'Puesto de caja',
        qty: 1,
        usd: 1000,
      },
      {
        what: 'Cartel, aire acondicionado y alarma',
        qty: 1,
        usd: 1900,
      },
    ],
    equipmentUsd: {
      low: 5950,
      mid: 14500,
      high: 31900,
    },
    fitOutUsdM2: {
      low: 180,
      mid: 350,
      high: 600,
    },
    stockUsd: {
      low: 8000,
      mid: 15000,
      high: 30000,
    },
    permitsUsd: {
      low: 1500,
      mid: 3500,
      high: 6000,
    },
    permits: [
      {
        what: 'Habilitación de casa de óptica',
        who: 'Ministerio de Salud Pública',
        url: 'https://www.gub.uy/tramites/habilitacion-establecimientos-casas-opticas',
      },
      {
        what: 'Técnico óptico presente toda la jornada',
        who: 'Ministerio de Salud Pública',
        url: 'http://www.cco.com.uy/assets/docs/decreto%20474-968.pdf',
      },
      {
        what: 'Habilitación del local',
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
    premises:
      'Dos ambientes comunicados de 8 m² o más cada uno, planta baja y vidriera a la calle.',
    sources: [
      {
        label: 'MTSS, Consejo de Salarios Grupo 10 subgrupo 10 Ópticas, acta del 24/07/2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-07/10.10.pdf',
      },
      {
        label: 'Decreto 474/968, casas de óptica (copia del Centro de Casas de Óptica)',
        url: 'http://www.cco.com.uy/assets/docs/decreto%20474-968.pdf',
      },
      {
        label: 'BPS, Comentarios de Seguridad Social 105: lentes, prótesis y órtesis',
        url: 'https://www.bps.gub.uy/21238/105-lentes-protesis-y-ortesis-actualizacion.html',
      },
      {
        label: 'Óptica Censa, precios',
        url: 'https://www.opticacensa.uy/pricing',
      },
      {
        label: 'Eternity Óptica, precios de multifocales',
        url: 'https://www.eternityoptica.com/pages/lentes-multifocales',
      },
      {
        label: 'Svet, historia de Eternity (ventas, locales y franquicia)',
        url: 'https://svet.com.uy/vendia-lentes-de-sol-por-facebook-creo-un-negocio-que-hoy-factura-us-4-millones-al-ano-y-crece-con-franquicias/',
      },
      {
        label: 'Alibaba, guía de biseladoras automáticas',
        url: 'https://smartbuy.alibaba.com/buyingguides/automatic-lens-edger',
      },
      {
        label: 'Rolty (España), modelo de óptica: margen por rama y desglose de inversión',
        url: 'https://rolty.com/modelos/optica',
      },
    ],
    caveat:
      'Cuántos lentes vende sale de las prestaciones del BPS y de las importaciones, no de ópticas que muestren sus ventas.',
  },
  {
    rubro: 'gimnasios',
    format: 'Gimnasio de barrio con sala de musculación y un salón de clases, unos 200 socios',
    m2: {
      low: 150,
      mid: 250,
      high: 400,
    },
    sales: {
      low: 153000,
      mid: 368000,
      high: 783000,
    },
    drivers: [
      {
        what: 'Cuota mensual de socios que pagan',
        ticketUyu: 1600,
        units: 200,
      },
      {
        what: 'Pase por día',
        ticketUyu: 250,
        units: 40,
      },
      {
        what: 'Visitas pagadas por Paselibre u otro convenio de empresas',
        ticketUyu: 150,
        units: 100,
      },
      {
        what: 'Bebidas, barras y accesorios',
        ticketUyu: 110,
        units: 150,
      },
      {
        what: 'Inscripción de socios nuevos',
        ticketUyu: 450,
        units: 14,
      },
    ],
    rampMonths: 12,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 1,
      mid: 3,
      high: 6,
    },
    staff: [
      {
        role: 'Instructor de sala y clases',
        count: {
          low: 0.5,
          mid: 1,
          high: 2.5,
        },
        nominalUyu: 88200,
      },
      {
        role: 'Limpieza',
        count: {
          low: 0.2,
          mid: 0.3,
          high: 0.7,
        },
        nominalUyu: 35811,
      },
      {
        role: 'Recepcionista',
        count: {
          low: 0,
          mid: 0,
          high: 1,
        },
        nominalUyu: 39247,
      },
    ],
    owner: {
      role: 'Atiende, cobra y cubre la mitad del horario de sala',
      payUyu: 59567,
      feeUyu: null,
    },
    professional: {
      title: 'profesor de educación física',
      monthlyUyu: 27700,
      replacesOwner: false,
      usual: true,
    },
    energyKwh: {
      low: 1200,
      mid: 2500,
      high: 5000,
    },
    other: [
      {
        what: 'Mantenimiento y repuestos de máquinas',
        monthlyUyu: 6000,
      },
      {
        what: 'Publicidad en redes',
        monthlyUyu: 6000,
      },
      {
        what: 'Agua',
        monthlyUyu: 5000,
      },
      {
        what: 'Artículos de limpieza',
        monthlyUyu: 4000,
      },
      {
        what: 'Seguro de responsabilidad civil y del local',
        monthlyUyu: 3000,
      },
      {
        what: 'Derechos de música en público',
        monthlyUyu: 2500,
      },
      {
        what: 'Programa de socios',
        monthlyUyu: 1100,
      },
      {
        what: 'Internet y teléfono',
        monthlyUyu: 1700,
      },
    ],
    equipment: [
      {
        what: 'Cinta de correr de uso comercial',
        qty: 3,
        usd: 2900,
      },
      {
        what: 'Bicicleta de spinning profesional',
        qty: 4,
        usd: 1100,
      },
      {
        what: 'Máquina de musculación con placas (piernas, espalda, pecho)',
        qty: 8,
        usd: 1500,
      },
      {
        what: 'Cruce de poleas',
        qty: 1,
        usd: 3400,
      },
      {
        what: 'Jaula o rack de sentadillas',
        qty: 2,
        usd: 1790,
      },
      {
        what: 'Juego de mancuernas de 180 kg',
        qty: 2,
        usd: 914,
      },
      {
        what: 'Disco olímpico de 20 kg',
        qty: 15,
        usd: 87,
      },
      {
        what: 'Barras y bancos',
        qty: 1,
        usd: 1200,
      },
      {
        what: 'Piso de goma, por m²',
        qty: 80,
        usd: 90,
      },
      {
        what: 'Colchonetas, elásticos, pesas rusas y steps',
        qty: 1,
        usd: 1200,
      },
      {
        what: 'Espejos, música y luces de sala',
        qty: 1,
        usd: 1800,
      },
      {
        what: 'Aire acondicionado, con instalación',
        qty: 2,
        usd: 900,
      },
      {
        what: 'Recepción, computadora, control de acceso y cartel',
        qty: 1,
        usd: 1500,
      },
    ],
    equipmentUsd: {
      low: 29280,
      mid: 49913,
      high: 100105,
    },
    fitOutUsdM2: {
      low: 30,
      mid: 80,
      high: 200,
    },
    stockUsd: {
      low: 100,
      mid: 400,
      high: 1000,
    },
    permitsUsd: {
      low: 1000,
      mid: 2500,
      high: 5000,
    },
    permits: [
      {
        what: 'Habilitación del local',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
    ],
    elasticity: 0.67,
    premises:
      'Planta abierta de 150 a 400 m², piso que aguante peso, dos vestuarios con ducha y sin vecinos pegados abajo.',
    sources: [
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 20 subgrupo 01 «Entidades deportivas (Clubes y Gimnasios)», acta de ajuste de julio de 2026',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-08/20.1.pdf',
      },
      {
        label:
          'gimnasios.com.uy, precio «desde» de 82 gimnasios y estudios de Montevideo (4 páginas de la lista; 62 sin cadenas de estudio)',
        url: 'https://www.gimnasios.com.uy/montevideo/gimnasios/',
      },
      {
        label: 'Tu Lugar Gym (Centro), planes',
        url: 'https://gimnasiotulugar.com.uy/',
      },
      {
        label: 'InfoNegocios, radiografía del fitness en Uruguay con datos de Mercado Fitness',
        url: 'https://infonegocios.biz/plus/radiografia-del-fitness-en-uy-retener-socios-captar-nuevos-y-mejorar-equipos-son-los-grandes-desafios',
      },
      {
        label: 'GymGestión, cómo abrir un gimnasio en Uruguay (vende un programa para gimnasios)',
        url: 'https://gymgestion.com/blog/como-abrir-gimnasio-uruguay.html',
      },
      {
        label: 'Paselibre, sumá tu centro deportivo',
        url: 'https://www.paselibre.fit/suma-tu-centro-deportivo',
      },
      {
        label: 'Intendencia de Montevideo, Resolución 2303/12: proyecto de decreto sobre gimnasios',
        url: 'https://www.montevideo.gub.uy/asl/sistemas/Gestar/resoluci.nsf/678a9bb12579e33d03256f000044a0e3/b94ed0bed545b57383257a1e004cb4e8?OpenDocument',
      },
      {
        label: 'Aholuz, consumo eléctrico de un gimnasio (España)',
        url: 'https://aholuz.com/consumo-electrico-gimnasio',
      },
    ],
    caveat:
      'Las fuentes no coinciden en cuánta gente va al gimnasio en el país: con el número más bajo, el local medio pierde.',
  },
  {
    rubro: 'peluquerias',
    format: 'Peluquería de dos puestos: el dueño y un oficial',
    m2: {
      low: 25,
      mid: 45,
      high: 80,
    },
    sales: {
      low: 85000,
      mid: 188000,
      high: 372000,
    },
    drivers: [
      {
        what: 'Corte de mujer',
        ticketUyu: 800,
        units: 70,
      },
      {
        what: 'Corte de hombre o niño',
        ticketUyu: 480,
        units: 45,
      },
      {
        what: 'Color o retoque de raíz',
        ticketUyu: 1600,
        units: 35,
      },
      {
        what: 'Mechas, claritos o balayage',
        ticketUyu: 3200,
        units: 7,
      },
      {
        what: 'Brushing o peinado',
        ticketUyu: 500,
        units: 45,
      },
      {
        what: 'Tratamientos y venta de productos',
        ticketUyu: 900,
        units: 10,
      },
    ],
    rampMonths: 12,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 12,
      mid: 15,
      high: 22,
    },
    staff: [
      {
        role: 'Oficial peinador',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 40911,
      },
      {
        role: 'Ayudante de primera',
        count: {
          low: 0,
          mid: 0,
          high: 1,
        },
        nominalUyu: 34717,
      },
    ],
    owner: {
      role: 'Corta, tiñe, peina y lleva la agenda',
      payUyu: 44749,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 250,
      mid: 525,
      high: 1000,
    },
    other: [
      {
        what: 'Lavado de toallas y capas',
        monthlyUyu: 2500,
      },
      {
        what: 'Agua',
        monthlyUyu: 2500,
      },
      {
        what: 'Limpieza y desinfección de herramientas',
        monthlyUyu: 2000,
      },
      {
        what: 'Agenda online y publicidad en redes',
        monthlyUyu: 2000,
      },
      {
        what: 'Mantenimiento y reposición de herramientas',
        monthlyUyu: 1500,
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
        what: 'Sillón de corte hidráulico',
        qty: 2,
        usd: 190,
      },
      {
        what: 'Lavacabezas con sillón',
        qty: 1,
        usd: 300,
      },
      {
        what: 'Tocador con espejo',
        qty: 2,
        usd: 300,
      },
      {
        what: 'Secador profesional',
        qty: 2,
        usd: 155,
      },
      {
        what: 'Plancha o rizador profesional',
        qty: 2,
        usd: 155,
      },
      {
        what: 'Máquina de corte y tijeras',
        qty: 1,
        usd: 500,
      },
      {
        what: 'Aire acondicionado 18.000 BTU, con instalación',
        qty: 1,
        usd: 770,
      },
      {
        what: 'Esterilizador UV',
        qty: 1,
        usd: 45,
      },
      {
        what: 'Calentador de agua',
        qty: 1,
        usd: 250,
      },
      {
        what: 'Carros, recepción y espera',
        qty: 1,
        usd: 750,
      },
      {
        what: 'Computadora, cobro con tarjeta y cartel',
        qty: 1,
        usd: 600,
      },
    ],
    equipmentUsd: {
      low: 2794,
      mid: 4815,
      high: 8465,
    },
    fitOutUsdM2: {
      low: 60,
      mid: 150,
      high: 350,
    },
    stockUsd: {
      low: 400,
      mid: 800,
      high: 1800,
    },
    permitsUsd: {
      low: 300,
      mid: 900,
      high: 2000,
    },
    permits: [
      {
        what: 'Habilitación del local',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
    ],
    elasticity: 0.45,
    premises:
      'Baño, agua caliente, desagüe para el lavacabezas y tomas para varios secadores a la vez.',
    sources: [
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 19 subgrupo 15 «Peluquerías Unisex, de damas, hombres y/o niños», acta de ajuste',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-08/19.15.pdf',
      },
      {
        label:
          'peluquerias.com.uy, cuánto cobra un barbero en Uruguay (relevamiento de listas públicas)',
        url: 'https://peluquerias.com.uy/blog/cuanto-cobra-un-barbero-en-uruguay/',
      },
      {
        label: 'peluquerias.com.uy, corte de pelo de mujer',
        url: 'https://peluquerias.com.uy/blog/cuanto-cuesta-corte-de-pelo-mujer-uruguay/',
      },
      {
        label: 'peluquerias.com.uy, coloración',
        url: 'https://peluquerias.com.uy/blog/coloracion-de-cabello-cuanto-cuesta-tenirse-el-pelo/',
      },
      {
        label: 'peluquerias.com.uy, peinados y brushing',
        url: 'https://peluquerias.com.uy/blog/peinados-para-eventos-cuanto-se-cobra/',
      },
      {
        label:
          'Kiko Medina (España), porcentajes de los salones que audita; no es estadística oficial',
        url: 'https://kikomedina.com/blog/es-rentable-una-peluqueria/',
      },
      {
        label: 'aholuz.com (España), consumo eléctrico de una peluquería por cantidad de puestos',
        url: 'https://aholuz.com/luz-peluqueria-consumo-potencia',
      },
      {
        label:
          'Mercado Libre UY, sillón hidráulico de peluquería, $ 7.766 (rango visto $ 4.200 a 12.900)',
        url: 'https://www.mercadolibre.com.uy/sillon-de-peluqueria-y-barberia-hidraulico-giratorio-color-negro/p/MLU37056140',
      },
    ],
    caveat: 'Muchos salones pagan a comisión y no un sueldo fijo; acá se usa el sueldo del laudo.',
  },
  {
    rubro: 'barberias',
    format: 'Barbería de dos sillones: el dueño y un barbero',
    m2: {
      low: 18,
      mid: 30,
      high: 50,
    },
    sales: {
      low: 58000,
      mid: 148000,
      high: 330000,
    },
    drivers: [
      {
        what: 'Corte de hombre',
        ticketUyu: 480,
        units: 167,
      },
      {
        what: 'Corte y barba',
        ticketUyu: 600,
        units: 66,
      },
      {
        what: 'Barba sola',
        ticketUyu: 300,
        units: 18,
      },
      {
        what: 'Corte de niño',
        ticketUyu: 420,
        units: 31,
      },
      {
        what: 'Color, mechas o alisado',
        ticketUyu: 1300,
        units: 4,
      },
      {
        what: 'Venta de cera, pomada y productos',
        ticketUyu: 500,
        units: 9,
      },
    ],
    rampMonths: 9,
    vatRate: 22,
    goodsVatRate: 22,
    literalE: true,
    goodsPct: {
      low: 3,
      mid: 6,
      high: 10,
    },
    staff: [
      {
        role: 'Barbero',
        count: {
          low: 0,
          mid: 1,
          high: 3,
        },
        nominalUyu: 36877,
      },
    ],
    owner: {
      role: 'Corta y maneja turnos, caja y redes',
      payUyu: 40911,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 150,
      mid: 280,
      high: 500,
    },
    other: [
      {
        what: 'Lavado de toallas y capas',
        monthlyUyu: 1500,
      },
      {
        what: 'Agua',
        monthlyUyu: 1200,
      },
      {
        what: 'Desinfección, papel y descartables de higiene',
        monthlyUyu: 1500,
      },
      {
        what: 'Agenda online y publicidad en redes',
        monthlyUyu: 2000,
      },
      {
        what: 'Afilado y mantenimiento de máquinas',
        monthlyUyu: 1000,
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
        what: 'Sillón de barbero reclinable',
        qty: 2,
        usd: 430,
      },
      {
        what: 'Mueble con espejo por puesto',
        qty: 2,
        usd: 300,
      },
      {
        what: 'Lavacabezas',
        qty: 1,
        usd: 250,
      },
      {
        what: 'Juego de máquinas, patillera y tijeras',
        qty: 2,
        usd: 540,
      },
      {
        what: 'Secador profesional',
        qty: 1,
        usd: 155,
      },
      {
        what: 'Aire acondicionado 18.000 BTU, con instalación',
        qty: 1,
        usd: 770,
      },
      {
        what: 'Esterilizador UV',
        qty: 1,
        usd: 45,
      },
      {
        what: 'Calentador de agua',
        qty: 1,
        usd: 200,
      },
      {
        what: 'Espera, mostrador y decoración',
        qty: 1,
        usd: 700,
      },
      {
        what: 'Cobro con tarjeta, sonido y cartel',
        qty: 1,
        usd: 500,
      },
    ],
    equipmentUsd: {
      low: 3102,
      mid: 5160,
      high: 9575,
    },
    fitOutUsdM2: {
      low: 50,
      mid: 140,
      high: 350,
    },
    stockUsd: {
      low: 100,
      mid: 300,
      high: 800,
    },
    permitsUsd: {
      low: 300,
      mid: 900,
      high: 2000,
    },
    permits: [
      {
        what: 'Habilitación del local',
        who: 'Intendencia',
        url: 'https://tramites.montevideo.gub.uy/tramites-y-tributos/solicitud/habilitaci%C3%B3n-edilicia-de-local-comercial-y/o-industrial',
      },
      {
        what: 'Habilitación de Bomberos',
        who: 'Dirección Nacional de Bomberos',
        url: 'https://www.impo.com.uy/bases/decretos/372-2023',
      },
    ],
    elasticity: 0.45,
    premises: 'Alcanza un local chico en planta baja con vidriera, baño y un punto de agua.',
    sources: [
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 19 subgrupo 15 «Peluquerías Unisex, de damas, hombres y/o niños», acta de ajuste',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-08/19.15.pdf',
      },
      {
        label:
          'peluquerias.com.uy, cuánto cobra un barbero en Uruguay (relevamiento de listas públicas)',
        url: 'https://peluquerias.com.uy/blog/cuanto-cobra-un-barbero-en-uruguay/',
      },
      {
        label: 'peluquerias.com.uy, coloración',
        url: 'https://peluquerias.com.uy/blog/coloracion-de-cabello-cuanto-cuesta-tenirse-el-pelo/',
      },
      {
        label: 'peluquerias.com.uy, corte de pelo en Uruguay',
        url: 'https://peluquerias.com.uy/blog/cuanto-cuesta-corte-de-pelo-uruguay/',
      },
      {
        label: 'aholuz.com (España), consumo eléctrico de una peluquería por cantidad de puestos',
        url: 'https://aholuz.com/luz-peluqueria-consumo-potencia',
      },
      {
        label: 'InfoNegocios, proveedor de productos para barberías',
        url: 'https://infonegocios.biz/plus/sin-querer-queriendo-aprendio-de-marketing-sobre-la-marcha-y-hoy-es-el-principal-proveedor-de-las-barberias-en-uruguay',
      },
      {
        label:
          'Mercado Libre UY, sillón reclinable de barbero, $ 17.503 (rango visto $ 11.700 a 29.900)',
        url: 'https://www.mercadolibre.com.uy/sillon-reclinable-para-barbero-salon-de-maquillaje-dompel-color-negro/p/MLU25298325',
      },
      {
        label: 'Mercado Libre UY, lavacabezas, $ 8.780 (rango visto con sillón $ 6.150 a 22.800)',
        url: 'https://www.mercadolibre.com.uy/lavatorio-lavacabeza-pileta-movil-reclinable/p/MLU2069321580',
      },
    ],
    caveat:
      'El gasto de los hogares en cortes de hombre viene de una encuesta anterior al auge de las barberías.',
  },
  {
    rubro: 'carnicerias',
    format: 'Carnicería de barrio con mostrador, un cortador y un vendedor',
    m2: {
      low: 35,
      mid: 55,
      high: 90,
    },
    sales: {
      low: 605000,
      mid: 1478000,
      high: 2859000,
    },
    drivers: [
      {
        what: 'Asado y cortes con hueso, por kilo',
        ticketUyu: 440,
        units: 650,
      },
      {
        what: 'Pulpas y cortes sin hueso, por kilo',
        ticketUyu: 550,
        units: 1000,
      },
      {
        what: 'Carne picada, por kilo',
        ticketUyu: 400,
        units: 430,
      },
      {
        what: 'Pollo entero, muslo y suprema, por kilo',
        ticketUyu: 220,
        units: 900,
      },
      {
        what: 'Cerdo, por kilo',
        ticketUyu: 240,
        units: 320,
      },
      {
        what: 'Elaborados propios: milanesas, chorizos y rellenos, por kilo',
        ticketUyu: 380,
        units: 270,
      },
      {
        what: 'Cordero y menudencias, por kilo',
        ticketUyu: 300,
        units: 130,
      },
      {
        what: 'Fiambre, carbón, leña, aderezos y bebidas, por venta',
        ticketUyu: 180,
        units: 300,
      },
    ],
    rampMonths: 9,
    vatRate: 10,
    goodsVatRate: 10,
    literalE: true,
    goodsPct: {
      low: 72,
      mid: 77,
      high: 83,
    },
    staff: [
      {
        role: 'Cortador',
        count: {
          low: 0,
          mid: 1,
          high: 2,
        },
        nominalUyu: 40773,
      },
      {
        role: 'Vendedor o ayudante de cortador',
        count: {
          low: 0,
          mid: 1,
          high: 1,
        },
        nominalUyu: 34844,
      },
      {
        role: 'Cajero',
        count: {
          low: 0,
          mid: 0,
          high: 1,
        },
        nominalUyu: 36606,
      },
    ],
    owner: {
      role: 'Compra, despieza, corta y atiende el mostrador',
      payUyu: 40773,
      feeUyu: null,
    },
    professional: null,
    energyKwh: {
      low: 1300,
      mid: 2200,
      high: 4000,
    },
    other: [
      {
        what: 'Bolsas, bandejas, film y etiquetas',
        monthlyUyu: 9000,
      },
      {
        what: 'Mantenimiento de frío, afilado y hojas de sierra',
        monthlyUyu: 8000,
      },
      {
        what: 'Agua (unos 12 m³) y saneamiento',
        monthlyUyu: 5000,
      },
      {
        what: 'Limpieza y desinfección',
        monthlyUyu: 3500,
      },
      {
        what: 'Control de plagas y retiro de hueso y grasa',
        monthlyUyu: 2500,
      },
      {
        what: 'Ropa de trabajo',
        monthlyUyu: 1500,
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
        what: 'Vitrina carnicera refrigerada de 1,75 a 2 m',
        qty: 2,
        usd: 3300,
      },
      {
        what: 'Cámara frigorífica (unos 14 m³) con equipo, instalada en Montevideo',
        qty: 1,
        usd: 9160,
      },
      {
        what: 'Exhibidor vertical refrigerado',
        qty: 1,
        usd: 1299,
      },
      {
        what: 'Freezer horizontal para congelados',
        qty: 1,
        usd: 600,
      },
      {
        what: 'Sierra sin fin',
        qty: 1,
        usd: 1235,
      },
      {
        what: 'Picadora boca 22 o 32',
        qty: 1,
        usd: 979,
      },
      {
        what: 'Balanza de 30 kg con impresor de ticket o etiqueta',
        qty: 2,
        usd: 1320,
      },
      {
        what: 'Envasadora al vacío de campana',
        qty: 1,
        usd: 1389,
      },
      {
        what: 'Mesadas y piletas de acero inoxidable, ganchera, embutidora, tiernizadora y cuchillos',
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
      low: 14352,
      mid: 27572,
      high: 38257,
    },
    fitOutUsdM2: {
      low: 250,
      mid: 450,
      high: 800,
    },
    stockUsd: {
      low: 2000,
      mid: 5000,
      high: 9000,
    },
    permitsUsd: {
      low: 1400,
      mid: 2250,
      high: 4100,
    },
    permits: [
      {
        what: 'Habilitación de carnicería, hasta por 5 años',
        who: 'Instituto Nacional de Carnes',
        url: 'https://www.inac.uy/innovaportal/file/26393/1/estatuto-carnicerias---oct-2025.pdf',
      },
      {
        what: 'Declaración jurada mensual de la carne recibida',
        who: 'Instituto Nacional de Carnes',
        url: 'https://www.inac.uy/innovaportal/file/26393/1/estatuto-carnicerias---oct-2025.pdf',
      },
      {
        what: 'Balanzas de modelo aprobado y verificadas',
        who: 'LATU',
        url: 'https://www.latu.org.uy/certificacion-control/metrologia-legal/control-de-instrumentos-de-medicion-reglamentados',
      },
      {
        what: 'Habilitación del local',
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
    premises:
      'Planta baja a la calle, 18 m² de trabajo sin contar cámaras, paredes revestidas hasta 2 m, desagües y baño. Uno que ya fue carnicería ahorra la obra más cara.',
    sources: [
      {
        label:
          'MTSS, Consejo de Salarios, Grupo 11 «Comercio Minorista de la Alimentación» subgrupo 01, capítulo D Carnicerías, acta de ajuste',
        url: 'https://www.gub.uy/ministerio-trabajo-seguridad-social/sites/ministerio-trabajo-seguridad-social/files/2026-07/11.1.pdf',
      },
      {
        label: 'INAC, Estatuto de las Carnicerías y Locales de Venta',
        url: 'https://www.inac.uy/innovaportal/file/26393/1/estatuto-carnicerias---oct-2025.pdf',
      },
      {
        label:
          'DGI, Resolución 2.661/2026, precios fictos de venta al público de carne desde el 1/12/2026 (Diario Oficial)',
        url: 'https://www.impo.com.uy/diariooficial/2026/11/30/um.pdf',
      },
      {
        label:
          'El Observador, precios de las carnes para las fiestas, con la Unión de Vendedores de Carne',
        url: 'https://www.elobservador.com.uy/agro/asi-estan-los-precios-las-carnes-las-fiestas-navidad-y-ano-nuevo-n6067743',
      },
      {
        label: 'El Observador, carniceros preocupados: baja el consumo de carne vacuna',
        url: 'https://www.elobservador.com.uy/agro/carniceros-preocupados-baja-el-consumo-carne-vacuna-contramano-del-pollo-y-el-cerdo-los-precios-n6062085',
      },
      {
        label: 'carniceria.uy, precios por corte en tres comercios',
        url: 'https://carniceria.uy/precios/',
      },
      {
        label:
          'Mercado Libre UY, aire inverter 18.000 BTU, $ 21.490 (otros hasta USD 732), sin instalación',
        url: 'https://www.mercadolibre.com.uy/aire-acondicionado-greenwind-inverter-18000-btu-color-blanco/p/MLU22460514',
      },
      {
        label: 'Grupo Edifica, cuánto cuesta reformar por m²',
        url: 'https://grupoedifica.com.uy/blog/cuanto-cuesta-reformar-por-metro-cuadrado-uruguay',
      },
    ],
    caveat:
      'Lo que más pesa es a cuánto se compra la carne: cada punto de costo mueve unos $ 13.000 por mes. Los kilos que vende son una estimación.',
  },
]

export const economiaOf = (rubro: string): RubroEconomia | null =>
  NEGOCIO_ECONOMIA.find(one => one.rubro === rubro) ?? null
