// Cómo se opera en cada entidad, según lo que la propia entidad publica.
//
// SÓLO DEL LADO DEL SERVIDOR (lo importa `casaProfile.ts`).
//
// LA REGLA DE ESTE ARCHIVO. Cada dato salió de una página del sitio oficial de la entidad —o de su
// tarifario, su ayuda o sus términos—, leída el día de `checkedOn`, y la página está en `sources`.
// Nada viene de un directorio, de una nota de prensa, de una red social ni de lo que «se sabe».
// Cuando una entidad no publica algo, acá no figura: el bloque muestra entonces los pasos genéricos
// de su clase de canal, que son ciertos para toda la clase, y sus sucursales con horario.
//
// CÓMO SE ARMÓ (30/11/2026). Seis lecturas en paralelo de los 44 sitios, cada dato con la cita
// textual y la URL donde aparece. Después un verificador aparte volvió a bajar cada URL y buscó la
// cita en el texto de la página: lo que no apareció no entró. Y cada oración de acá se revisó
// contra su cita, para que no diga más que la fuente. De lo verificado quedó afuera lo que no
// ayuda a cambiar: frases de venta («la mejor cotización»), «compra y venta de moneda extranjera» a
// secas y los horarios de sucursal, que ya salen del registro.
//
// LOS WHATSAPP (30/11/2026). Un número entra sólo si se cumplen las dos puntas: la entidad lo
// enlaza desde su propio sitio (un botón, el ícono de una sucursal o el pie) y el número es una
// cuenta de WhatsApp Business cuyo perfil apunta a la misma entidad (su sitio, su correo o su
// dirección). Se consultó el perfil con la API de WhatsApp del dueño del sitio, sólo lectura, sin
// mandar ningún mensaje. Para qué sirve cada uno (`purpose`) sale del texto del botón en el sitio
// o de la descripción del perfil. Los de sucursal se asignan por el orden explícito del sitio
// (cada sucursal con su número) y se cotejan contra la dirección del perfil. La búsqueda por nombre
// en el directorio de cuentas de empresa no sirvió: devolvía homónimos, y para «Prex» una cuenta
// de soporte que no es de Prex. Nada de esa búsqueda entró. Los horarios del perfil vienen vacíos y
// tampoco se usaron.
//
// LO QUE NO SE PUDO LEER ESE DÍA. `cambio_minas` (el sitio respondía error 500), `cambio_argentino`
// (el dominio no resolvía) y `cambio_romantico` (página de verificación anti-bot). Y varios números
// de WhatsApp —Gales, Suizo, Matriz, Indumex, Cambilex, Cambial, Oriental— que el sitio sólo trae
// dentro de un enlace o de un script y no como texto: sin cita no hay dato, así que el número no
// está como texto (varios entraron después como WhatsApp, con la verificación de arriba). Tampoco entró el tope anual de cliente ocasional de Eurodracma, que dos páginas del mismo
// sitio dan distinto.
//
// PARA SUMAR O CORREGIR UNA ENTIDAD: leer la fuente, escribir el dato en una oración llana (lo que
// la entidad afirma, sin adjetivos), y poner la página en `sources` con la fecha. `facts` es para
// cómo se opera; `costs` para comisiones y límites con su cifra; `steps` sólo cuando la fuente
// alcanza para escribir el recorrido entero de ESE canal. Los datos de un mismo tema van seguidos:
// el bloque los agrupa en el orden en que están.

import type { CasaAccessProfile } from './casaProfile'

const CHECKED = '2026-11-30'

export const CASA_ACCESS: Readonly<Record<string, CasaAccessProfile>> = {
  // ---------------------------------------------------------------------------------------------
  // Fintech
  // ---------------------------------------------------------------------------------------------

  // Portada de prexcard.com («Comprá y vendé dólares 24/7», «Cargá pesos o dólares desde cualquier
  // banco o Abitab», el pie legal con Econstar y Fortigold) y su Cartilla de uso (la tabla de
  // cargos, comisiones y tarifas, y el párrafo de límites de carga). La cartilla no lista ninguna
  // comisión por cambiar moneda, y el texto dice exactamente eso: que no la lista.
  prex: {
    steps: {
      app: [
        'Pedí tu cuenta Prex desde la app o la web: se solicita con un formulario y no tiene costo de solicitud, de mantenimiento ni de renovación.',
        'Cargá pesos o dólares desde cualquier banco o en Abitab. Por banco, una carga de menos de $ 1.500 o US$ 50 paga comisión; por encima es gratis.',
        'En la app, comprá o vendé dólares: Prex lo ofrece las 24 horas, todos los días. El precio que ves en esta página es el que Prex le muestra a un usuario con la sesión iniciada.',
        'Los dólares quedan en tu cuenta Prex: los gastás con la tarjeta, los transferís o los retirás en efectivo, cada cosa con su costo.',
      ],
    },
    availability: 'Las 24 horas, todos los días.',
    facts: [],
    costs: [
      {
        label: 'Cambiar moneda',
        value:
          'La cartilla de Prex no lista una comisión por el cambio: lo que pagás es la diferencia entre compra y venta.',
      },
      {
        label: 'Cargar saldo',
        value:
          'Gratis desde US$ 50 o $ 1.500 por banco, y desde US$ 50 o $ 500 por red de cobranza. Por debajo: US$ 1,97 + IVA en dólares; en pesos, $ 56,56 + IVA por banco o $ 34,60 + IVA por red.',
      },
      {
        label: 'Retirar efectivo',
        value:
          'En cajero en Uruguay, US$ 3 + IVA si retirás dólares o $ 45 + IVA si retirás pesos. En una red de cobranza, US$ 1,90 + IVA o $ 35 + IVA.',
      },
      {
        label: 'Transferir a un banco',
        value:
          '$ 45 en pesos o US$ 1,90 en dólares por transferencia, IVA incluido. A Itaú y entre cuentas Prex, gratis.',
      },
      {
        label: 'Límites de carga',
        value:
          'Hasta US$ 10.000 por carga y por día, y US$ 15.000 acumulados; para pasar ese tope Prex pide información adicional.',
      },
    ],
    notes: [
      'Según el propio sitio de Prex, la cuenta la emite Econstar S.A. y la conversión de divisas la realiza Fortigold S.A.; las dos figuran como reguladas y supervisadas por el Banco Central del Uruguay.',
    ],
    sources: [
      { label: 'Cartilla de uso de Prex', url: 'https://www.prexcard.com/html/cartillaUso' },
      { label: 'Prex — sitio oficial', url: 'https://www.prexcard.com/' },
    ],
    checkedOn: CHECKED,
  },

  // La cuenta OCA Blue. Lo del tipo de cambio sale de su cartilla: OCA no fija uno propio para
  // transferir en otra moneda, usa el que Itaú da a sus clientes por internet.
  oca: {
    whatsapp: { number: '59898331730', purpose: 'Atención al cliente' },
    facts: [
      {
        topic: 'canal_digital',
        text: 'La cuenta OCA Blue es una cuenta digital en pesos y en dólares.',
      },
      {
        topic: 'otros',
        text: 'Según la cartilla de OCA Blue, cuando se transfiere en una moneda distinta a la del saldo se aplica el tipo de cambio que Banco Itaú ofrece a sus clientes por internet.',
      },
    ],
    costs: [
      {
        label: 'Retirar o depositar en sucursales OCA',
        value: 'Sin costo, según la cartilla de OCA Blue.',
      },
      {
        label: 'Topes de retiro',
        value:
          'En la caja de Casa Central se puede retirar cualquier monto. En las demás sucursales OCA, hasta $ 300.000 por día o su equivalente en dólares. En corresponsales y cajeros automáticos, hasta $ 20.000 y US$ 520 por día.',
      },
    ],
    notes: [],
    sources: [
      { label: 'Cartilla de OCA Blue', url: 'https://oca.uy/download/Cartilla_OCABlue.pdf' },
      { label: 'OCA — sitio oficial', url: 'https://oca.uy/' },
    ],
    checkedOn: CHECKED,
  },

  // ---------------------------------------------------------------------------------------------
  // Bancos. Ninguno dice en su sitio si alguien que no es cliente puede cambiar efectivo en una
  // sucursal, así que acá tampoco se dice. Las comisiones son las de manejo de efectivo: lo que
  // cuesta sacar en billetes los dólares que se compraron en la cuenta.
  // ---------------------------------------------------------------------------------------------

  brou: {
    whatsapp: { number: '59821996000', purpose: 'Atención al cliente' },
    facts: [
      {
        topic: 'canal_digital',
        text: 'El Dólar eBROU es la cotización del banco para cambiar moneda desde eBROU. Todos sus rangos son más convenientes que la pizarra de sucursal.',
      },
      {
        topic: 'canal_digital',
        text: 'Se aplica en eBROU a las transferencias entre cuentas propias, a cuentas de terceros y a otros bancos.',
      },
      {
        topic: 'canal_digital',
        text: 'La cotización mejora por rangos según el monto operado.',
      },
      {
        topic: 'horario',
        text: 'El Dólar eBROU está disponible las 24 horas.',
      },
      {
        topic: 'limites',
        text: 'En eBROU aplican topes de montos diarios.',
      },
      {
        topic: 'otros',
        text: 'Los valores de la pizarra que publica el banco están sujetos a confirmación.',
      },
    ],
    costs: [
      {
        label: 'Manejo de efectivo',
        value:
          'A un cliente general le cobra 0,80 % cuando los retiros del día suman más de $ 300.000 o US$ 3.000, y 0,20 % cuando los depósitos suman más de $ 350.000 o US$ 7.000.',
      },
    ],
    notes: [],
    sources: [
      {
        label: 'BROU — Dólar eBROU',
        url: 'https://www.brou.com.uy/dolar-ebrou-cotizacion-preferencial/',
      },
      {
        label: 'BROU — comisión por manejo de efectivo',
        url: 'https://www.brou.com.uy/institucional/comision-manejo-efectivo',
      },
      { label: 'BROU — cotizaciones', url: 'https://www.brou.com.uy/cotizaciones' },
      { label: 'BROU — sitio oficial', url: 'https://www.brou.com.uy/' },
    ],
    checkedOn: CHECKED,
  },

  itau: {
    facts: [
      {
        topic: 'otros',
        text: 'Las cotizaciones que publica en su web están en pesos uruguayos y son sólo a título informativo.',
      },
    ],
    costs: [
      {
        label: 'Retirar efectivo',
        value:
          'A un cliente residente le cobra, sobre el acumulado del día, 0,3 % por encima de $ 300.000 y 0,6 % por encima de US$ 5.000 y hasta US$ 50.000.',
      },
      {
        label: 'Depositar efectivo por caja',
        value: '0,2 % del monto depositado cuando supera US$ 7.000, € 7.000 o $ 300.000.',
      },
      {
        label: 'Sacar en billetes dólares que entraron por transferencia',
        value:
          'Al retirar en efectivo fondos que vienen de una transacción en «Dólar Fondo», se aplica la diferencia de cambio entre billete y transferencia.',
      },
      {
        label: 'Movimientos por caja',
        value:
          'En las cuentas PAS, Pocket, Básica y Unipersonales cada movimiento por caja o dispensador Itaú cuesta US$ 5.',
      },
    ],
    notes: [],
    sources: [
      { label: 'Itaú — tarifario', url: 'https://www.itau.com.uy/inst/aci/docs/tarifario.pdf' },
      { label: 'Itaú — sitio oficial', url: 'https://www.itau.com.uy/inst/' },
    ],
    checkedOn: CHECKED,
  },

  santander: {
    facts: [
      {
        topic: 'canal_digital',
        text: 'La App Santander permite comprar y vender moneda, y muestra la pizarra de cotizaciones.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      {
        label: 'Santander — App Santander',
        url: 'https://www.santander.com.uy/santander-digital/app-santander-uruguay',
      },
    ],
    checkedOn: CHECKED,
  },

  // BBVA y Scotiabank publican sólo precio de transferencia: cuando no hay precio del día, los
  // pasos que corresponden son los de operar entre cuentas, no los de mostrador.
  bbva: {
    defaultJourney: 'account',
    facts: [
      {
        topic: 'canal_digital',
        text: 'En BBVA net, su banca online, se compran dólares y euros. La App BBVA también permite comprar y vender moneda.',
      },
      {
        topic: 'requisitos',
        text: 'Para operar en BBVA net hay que darse de alta como usuario, por autogestión.',
      },
      {
        topic: 'horario',
        text: 'BBVA net está disponible las 24 horas, los 365 días del año.',
      },
    ],
    costs: [
      {
        label: 'Retirar efectivo',
        value: '0,80 % del importe retirado en retiros de más de US$ 7.000.',
      },
    ],
    notes: [],
    sources: [
      {
        label: 'BBVA — BBVA net',
        url: 'https://www.bbva.com.uy/personas/servicios/bbva-net.html',
      },
      {
        label: 'BBVA — App BBVA',
        url: 'https://www.bbva.com.uy/personas/servicios/app-bbva.html',
      },
      {
        label: 'BBVA — tarifario',
        url: 'https://www.bbva.com.uy/content/dam/public-web/uruguay/documents/NuevoTarifario2024.pdf',
      },
    ],
    checkedOn: CHECKED,
  },

  scotiabank: {
    defaultJourney: 'account',
    facts: [],
    costs: [
      {
        label: 'Efectivo por caja',
        value:
          'Su tarifario fija el umbral en $ 300.000, US$ 7.000 o € 7.000, con 0,3 % para los retiros y 0,2 % para los depósitos en efectivo.',
      },
      {
        label: 'Depositar por Abitab o Redpagos',
        value: 'UI 17,93 por cada $ 65.000 o su equivalente en dólares.',
      },
    ],
    notes: [
      'El tarifario de Scotiabank que se leyó es el que su sitio publica en un archivo fechado en noviembre de 2024.',
    ],
    sources: [
      {
        label: 'Scotiabank — tarifario',
        url: 'https://cdn.aglty.io/scotiabank-uruguay/tarifario/MTTA20241101.pdf',
      },
    ],
    checkedOn: CHECKED,
  },

  // ---------------------------------------------------------------------------------------------
  // Casas de cambio que publican otra forma de operar además del mostrador
  // ---------------------------------------------------------------------------------------------

  fortex: {
    facts: [
      {
        topic: 'canales',
        text: 'Además del mostrador, se puede pedir el cambio desde el celular, la tablet o la computadora y recibir el dinero donde elijas.',
      },
      {
        topic: 'canales',
        text: 'Si pedís que te lo lleven a tu casa, agendás día y hora a partir del siguiente día hábil.',
      },
      {
        topic: 'requisitos',
        text: 'Puede ser cliente cualquier persona mayor de 18 años con documento de identidad vigente.',
      },
      {
        topic: 'requisitos',
        text: 'Sólo vos podés recibir o retirar tu pedido, y tenés que presentar tu documento de identidad.',
      },
      {
        topic: 'horario',
        text: 'El canal digital opera las 24 horas, todos los días del año.',
      },
      {
        topic: 'medios_de_pago',
        text: 'Si lo que entregás son dólares, euros o pesos, pagás transfiriendo o depositando en una de sus cuentas bancarias locales. Otras monedas se llevan a una sucursal.',
      },
      {
        topic: 'otros',
        text: 'Un pedido vale hasta el próximo día hábil: si en ese plazo no enviás el comprobante de pago, se cancela solo.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      {
        label: 'Fortex — preguntas frecuentes',
        url: 'https://www.fortex.com.uy/preguntas-frecuentes',
      },
      { label: 'Fortex Digital', url: 'https://www.fortex.com.uy/fortex-digital' },
      { label: 'Fortex — sitio oficial', url: 'https://www.fortex.com.uy/' },
    ],
    checkedOn: CHECKED,
  },

  cambio18: {
    whatsapp: { number: '59899237680', purpose: 'Cambio online por transferencia y cotizaciones' },
    facts: [
      {
        topic: 'canales',
        text: 'Además de las sucursales, hace cambio online por transferencia bancaria: escribís por WhatsApp, te pasan una cotización personalizada y recibís el dinero en tu cuenta.',
      },
      {
        topic: 'horario',
        text: 'El mostrador online por WhatsApp atiende de 10:00 a 18:30.',
      },
      {
        topic: 'medios_de_pago',
        text: 'En efectivo la operación se procesa en el acto. Por transferencia, cuando los fondos entran en la cuenta de Cambio 18.',
      },
      {
        topic: 'otros',
        text: 'No se puede reservar un tipo de cambio: se aplica el del momento de la transacción.',
      },
      {
        topic: 'otros',
        text: 'La pizarra de su web es informativa: por otras monedas y más información hay que consultar.',
      },
    ],
    costs: [
      {
        label: 'Tarifa mínima',
        value:
          'Para transacciones por encima de cierto monto puede haber una tarifa mínima, que te informan antes de operar.',
      },
    ],
    notes: [],
    sources: [
      {
        label: 'Cambio 18 — preguntas frecuentes',
        url: 'https://www.cambio18.com/preguntas-frecuentes',
      },
      { label: 'Cambio 18 — cambio online', url: 'https://www.cambio18.com/cambio-online' },
      {
        label: 'Cambio 18 — cómo cambiar dólares y otras monedas',
        url: 'https://www.cambio18.com/post/cambiar-d%C3%B3lares-y-otras-monedas-en-cambio-18-f%C3%A1cil-r%C3%A1pido-y-seguro',
      },
      { label: 'Cambio 18 — cotizaciones', url: 'https://www.cambio18.com/cotizaciones' },
    ],
    checkedOn: CHECKED,
  },

  cambilex: {
    whatsapp: { number: '59891419359', purpose: 'Cotizaciones para empresas' },
    facts: [
      {
        topic: 'canales',
        text: 'Se opera en Casa Central y en su red de corresponsales habilitados.',
      },
      {
        topic: 'canal_digital',
        text: 'Con la app finza se cambia desde el celular: ingresás el monto y la moneda, confirmás, hacés la transferencia bancaria y enviás el comprobante.',
      },
      {
        topic: 'canal_digital',
        text: 'En finza sólo se compran y venden pesos uruguayos y dólares.',
      },
      {
        topic: 'requisitos',
        text: 'finza es para residentes mayores de 18 años con cuenta bancaria o billetera electrónica. El registro pide una selfie, foto de la cédula vigente y el formulario firmado.',
      },
      {
        topic: 'horario',
        text: 'finza está disponible las 24 horas, los 7 días, para consultar y para iniciar un cambio.',
      },
      {
        topic: 'otros',
        text: 'En finza, una operación que no se completa se cancela sola a las 10:00 del siguiente día hábil.',
      },
      {
        topic: 'otros',
        text: 'La cotización puede variar: Cambilex pide confirmarla antes de operar.',
      },
    ],
    costs: [
      {
        label: 'Comisión en finza',
        value: 'finza no cobra comisiones ni cargos por comprar o vender moneda extranjera.',
      },
      {
        label: 'Montos en finza',
        value:
          'Mínimo US$ 150 o su equivalente, y máximo US$ 14.999 con los datos del registro. Para operar por más hay que escribir a finza.',
      },
    ],
    notes: [],
    sources: [
      {
        label: 'Cambilex — preguntas frecuentes de finza',
        url: 'https://cambilex.com.uy/preguntas-frecuentes-finza/',
      },
      {
        label: 'Cambilex — preguntas frecuentes',
        url: 'https://cambilex.com.uy/preguntas-frecuentes/',
      },
      { label: 'Cambilex — cambio de moneda', url: 'https://cambilex.com.uy/cambio-de-moneda/' },
    ],
    checkedOn: CHECKED,
  },

  gales: {
    branchWhatsapp: {
      'cambio-gales-av-dr-luis-alberto-de-herrera-1248-local-020': '59899493872',
      'cambio-gales-av-18-de-julio-1046': '59892300889',
      'cambio-gales-av-gorlero-esq-29': '59891899304',
      'cambio-gales-rincon-483': '59891772177',
      'cambio-gales-21-de-setiembre-2850': '59898664990',
      'cambio-gales-av-alfredo-arocena-1625': '59892319990',
      'cambio-gales-avda-de-las-americas-6000-local-003': '59891411611',
      'cambio-gales-juan-carlos-patron-1804-bis': '59891500004',
    },
    whatsapp: { number: '59891001976', purpose: 'Operativa online y consultas' },
    facts: [
      {
        topic: 'canales',
        text: 'Además del mostrador, puede depositarte el cambio en pesos, dólares o euros sin que vayas al local.',
      },
      {
        topic: 'canales',
        text: 'Por montos importantes se puede reservar la moneda y consultar por tarifas especiales.',
      },
      {
        topic: 'requisitos',
        text: 'El registro de clientes de su web pide adjuntar copia del documento de identidad vigente.',
      },
      {
        topic: 'otros',
        text: 'Tiene sectores privados para operaciones de más de US$ 3.000 en efectivo, o su equivalente.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      {
        label: 'Gales — cambio de moneda',
        url: 'https://www.gales.com.uy/servicios/cambio-de-moneda/',
      },
      { label: 'Gales — registro', url: 'https://www.gales.com.uy/registro/' },
      { label: 'Gales — sucursales', url: 'https://www.gales.com.uy/sucursales' },
    ],
    checkedOn: CHECKED,
  },

  cambio_sir: {
    facts: [
      {
        topic: 'canales',
        text: 'Compra y vende de forma presencial en cualquiera de sus sucursales, y también por transferencia, cheque o depósito en efectivo, sin que vayas al local.',
      },
      {
        topic: 'requisitos',
        text: 'Identifica a sus clientes. Quedan exceptuadas las operaciones de clientes ocasionales por menos de US$ 3.000.',
      },
      {
        topic: 'otros',
        text: 'La pizarra de su web lleva la aclaración «Válido únicamente en Casa Central», y los valores pueden variar durante el día.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      { label: 'Cambio Sir — sitio oficial', url: 'https://www.cambiosir.com.uy/' },
      { label: 'Cambio Sir — cumplimiento', url: 'https://www.cambiosir.com.uy/cumplimiento' },
    ],
    checkedOn: CHECKED,
  },

  la_favorita: {
    whatsapp: { number: '59824004577', purpose: 'Cotizaciones para comprar o vender' },
    facts: [
      {
        topic: 'canales',
        text: 'Da cotizaciones por WhatsApp para comprar o vender dólares, pesos argentinos, reales, euros u otras monedas.',
      },
      {
        topic: 'otros',
        text: 'La compra y venta está sujeta a disponibilidad: pide contactarla para obtener la cotización operativa.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      {
        label: 'La Favorita — cotizaciones',
        url: 'https://lafavorita.com.uy/cotizaciones/',
      },
    ],
    checkedOn: CHECKED,
  },

  suizo: {
    whatsapp: { number: '59896704056', purpose: 'Cotización preferencial personalizada' },
    facts: [
      {
        topic: 'canales',
        text: 'Por WhatsApp ofrece una cotización preferencial personalizada.',
      },
    ],
    costs: [],
    notes: [],
    sources: [{ label: 'Cambio Suizo — sitio oficial', url: 'https://www.cambiosuizo.com.uy/' }],
    checkedOn: CHECKED,
  },

  cambio_fenix: {
    whatsapp: { number: '59892244849', purpose: 'Cotizaciones' },
    facts: [
      {
        topic: 'requisitos',
        text: 'Para registrar a una persona pide el formulario de registro firmado, copia del documento de identidad y copia de un comprobante de domicilio.',
      },
      {
        topic: 'requisitos',
        text: 'Tiene fichas distintas para cliente ocasional y cliente habitual, y un formulario de declaración de origen de fondos.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      { label: 'Cambio Fénix — contacto', url: 'https://cambiofenix.com/contact-us/' },
      { label: 'Cambio Fénix — servicios', url: 'https://cambiofenix.com/our-services/' },
    ],
    checkedOn: CHECKED,
  },

  cambio_obelisco: {
    facts: [
      {
        topic: 'canales',
        text: 'Ofrece sus servicios por teléfono, sin que vayas al local.',
      },
      {
        topic: 'contacto',
        text: 'Teléfono 2400 9882, en Av. 18 de Julio 2063.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      { label: 'Cambio Obelisco — sitio oficial', url: 'http://www.cambioobelisco.com.uy/' },
    ],
    checkedOn: CHECKED,
  },

  cambio_oriental: {
    branchWhatsapp: {
      'cambio-oriental-juan-antonio-lavalleja-1261': '59899993659',
      'cambio-oriental-coronel-carlos-lecuder-454': '59898126195',
      'cambio-oriental-juan-antonio-lavalleja-1774': '59899993894',
    },
    facts: [
      {
        topic: 'canales',
        text: 'A empresas les ofrece hacer las transacciones sin moverse de la empresa.',
      },
    ],
    costs: [],
    notes: [],
    sources: [{ label: 'Cambio Oriental — sitio oficial', url: 'https://www.cambiooriental.com/' }],
    checkedOn: CHECKED,
  },

  nonica: {
    facts: [
      {
        topic: 'canales',
        text: 'Da cotizaciones personalizadas según la operación: pide contarle qué necesitás.',
      },
      {
        topic: 'contacto',
        text: 'Avenida 18 de Julio 1395. Teléfonos (598) 2900 64 23 y (598) 2901 63 55.',
      },
      {
        topic: 'otros',
        text: 'Los valores que publica están sujetos a confirmación.',
      },
    ],
    costs: [],
    notes: [],
    sources: [{ label: 'Cambio El Trébol — sitio oficial', url: 'https://cambioeltrebol.com/' }],
    checkedOn: CHECKED,
  },

  // ---------------------------------------------------------------------------------------------
  // Casas de cambio de mostrador: lo que publican sobre el precio, el contacto y los requisitos
  // ---------------------------------------------------------------------------------------------

  matriz: {
    whatsapp: {
      number: '59899045303',
      purpose: 'Cotización preferencial y consultas de operativa',
    },
    facts: [
      {
        topic: 'contacto',
        text: 'Por mejores u otras cotizaciones indica consultar a los teléfonos 29150800, 24011646 y 27115194.',
      },
      {
        topic: 'otros',
        text: 'La pizarra que publica en su web vale únicamente en su agencia de Pocitos.',
      },
    ],
    costs: [],
    notes: [],
    sources: [{ label: 'Cambio Matriz — sitio oficial', url: 'https://www.cambiomatriz.com.uy/' }],
    checkedOn: CHECKED,
  },

  indumex: {
    whatsapp: { number: '59895158410', purpose: 'Consultas' },
    facts: [
      {
        topic: 'contacto',
        text: 'Para tener la cotización operativa hay que comunicarse con una de sus agencias o consultar por su web. Teléfono 2915 16 15, interno 10.',
      },
      {
        topic: 'otros',
        text: 'Las cotizaciones del convertidor de su web son sólo informativas: la compra y la venta quedan sujetas a disponibilidad.',
      },
      {
        topic: 'otros',
        text: 'La pizarra de su web lleva la aclaración «Válido únicamente en Casa Central».',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      { label: 'Indumex — sitio oficial', url: 'https://www.indumex.com/' },
      { label: 'Indumex — contacto', url: 'https://www.indumex.com/Contacto' },
    ],
    checkedOn: CHECKED,
  },

  varlix: {
    whatsapp: { number: '59897198514', purpose: 'Consultas' },
    facts: [
      {
        topic: 'contacto',
        text: 'Para comprar o vender moneda indica contactar a sus sucursales o llamar a Casa Central al 2600-6002.',
      },
      {
        topic: 'requisitos',
        text: 'Para abrir cuenta como persona física pide fotocopia del documento de identidad y documentación que acredite el domicilio.',
      },
      {
        topic: 'otros',
        text: 'La pizarra de su web es informativa: por otras monedas hay que consultar.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      { label: 'Varlix — servicios', url: 'https://www.varlix.com.uy/servicios' },
      { label: 'Varlix — sitio oficial', url: 'https://www.varlix.com.uy/' },
      {
        label: 'Varlix — personas físicas',
        url: 'https://www.varlix.com.uy/personas-f%C3%ADsicas',
      },
    ],
    checkedOn: CHECKED,
  },

  cambio_ingles: {
    facts: [
      {
        topic: 'horario',
        text: 'Sus cuatro locales están dentro de supermercados Disco y atienden de lunes a domingo de 8 a 22.',
      },
      {
        topic: 'requisitos',
        text: 'Para registrarse como cliente, ocasional o habitual, una persona presenta fotocopia del documento de identidad y documentación que acredite el domicilio.',
      },
      {
        topic: 'requisitos',
        text: 'Cuando corresponde, pide además respaldo del origen de los fondos y del nivel de ingresos.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      { label: 'Cambio Inglés — sitio oficial', url: 'https://www.cambioingles.com.uy/' },
      {
        label: 'Cambio Inglés — operá con nosotros',
        url: 'https://www.cambioingles.com.uy/opera-con-nosotros/',
      },
    ],
    checkedOn: CHECKED,
  },

  cambio_principal: {
    facts: [
      {
        topic: 'contacto',
        text: 'Por otras monedas y cotizaciones indica consultar al teléfono (+598) 462 24521.',
      },
      {
        topic: 'otros',
        text: 'Los valores que publica en su web están sujetos a confirmación.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      { label: 'Cambio Principal — sitio oficial', url: 'https://cambioprincipal.com.uy/' },
    ],
    checkedOn: CHECKED,
  },

  cambio_maiorano: {
    whatsapp: { number: '59897913911', purpose: 'Consultas' },
    facts: [
      {
        topic: 'contacto',
        text: 'Para operar indica ponerse en contacto con Casa Central o con cualquiera de sus sucursales.',
      },
      {
        topic: 'otros',
        text: 'La pizarra de su web es informativa: por otras monedas y más información hay que consultar.',
      },
    ],
    costs: [],
    notes: [],
    sources: [{ label: 'Cambio Maiorano — sitio oficial', url: 'https://cambiomaiorano.com/' }],
    checkedOn: CHECKED,
  },

  aeromar: {
    branchWhatsapp: {
      'aeromar-emilio-inzaurraga-calle-31-esquina-avda-gorlero': '59894648540',
      'aeromar-aparicio-saravia-esq-tacuarembo-local-2-maldoando': '59894283546',
      'aeromar-calle-cecilia-burgueno-entre-sarandi-y-18-de-julio-local-006': '59894307793',
      'aeromar-ruta-39-y-luis-alberto-de-herrera': '59894309701',
    },
    facts: [
      {
        topic: 'contacto',
        text: 'Indica consultar la cotización contactando a sus operadores, y consultar por las que no publica en su web.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      {
        label: 'Aeromar — compra y venta de monedas',
        url: 'https://aeromar.com.uy/compra-venta-monedas.php',
      },
      { label: 'Aeromar — sitio oficial', url: 'https://aeromar.com.uy/' },
      { label: 'Aeromar — sucursales y contacto', url: 'https://aeromar.com.uy/contacto.php' },
      { label: 'Cambio Maiorano — contacto', url: 'https://www.cambiomaiorano.com/contacto' },
    ],
    checkedOn: CHECKED,
  },

  cambio_pando: {
    facts: [
      {
        topic: 'requisitos',
        text: 'Publica un formulario obligatorio para declarar el origen de los fondos a operar, y otro de registro para personas físicas.',
      },
      {
        topic: 'otros',
        text: 'Las cotizaciones que publica están sujetas a cambio sin previo aviso.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      { label: 'Cambio Pando — sitio oficial', url: 'https://www.cambiopando.com.uy/' },
      { label: 'Cambio Pando — documentos', url: 'https://www.cambiopando.com.uy/documentos/' },
    ],
    checkedOn: CHECKED,
  },

  eurodracma: {
    facts: [
      {
        topic: 'requisitos',
        text: 'No tramita ninguna transacción sin identificar al cliente, sea ocasional o habitual.',
      },
      {
        topic: 'requisitos',
        text: 'A un cliente ocasional le pide la ficha de identificación completa y firmada, copia del documento de identidad o del pasaporte, y constancia de domicilio.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      {
        label: 'Eurodracma — registro de clientes',
        url: 'https://eurodracma.com/registro-de-clientes/',
      },
      {
        label: 'Eurodracma — clientes ocasionales',
        url: 'https://eurodracma.com/clientes-ocasionales/',
      },
    ],
    checkedOn: CHECKED,
  },

  alter_cambio: {
    facts: [
      {
        topic: 'requisitos',
        text: 'Su manual de prevención de lavado, de 2021, indica identificar a todo cliente, ocasional o habitual, que opere por más de US$ 3.000 o su equivalente.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      {
        label: 'Alter Cambio — manual de prevención (2021)',
        url: 'https://altercambio.com.uy/descargas/Manual_Altercambio_2021_PLA-FT_PADM.doc',
      },
    ],
    checkedOn: CHECKED,
  },

  cambio_misiones: {
    facts: [
      {
        topic: 'requisitos',
        text: 'Invita a registrarse como cliente completando un formulario de registro.',
      },
      {
        topic: 'otros',
        text: 'Por cotizaciones que no publica en su web hay que consultar.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      { label: 'Cambio Misiones — sitio oficial', url: 'https://www.cambiomisiones.com.uy/' },
      {
        label: 'Cambio Misiones — ser cliente',
        url: 'https://www.cambiomisiones.com.uy/ser_cliente.php',
      },
    ],
    checkedOn: CHECKED,
  },

  cambistar: {
    facts: [
      {
        topic: 'contacto',
        text: 'Su local está en Misiones 1544, Montevideo, y atiende de lunes a viernes de 10 a 18. Teléfono (598) 2 916 55 55.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      { label: 'Investa (Cambistar S.A.) — sitio oficial', url: 'https://www.investa.com.uy/' },
    ],
    checkedOn: CHECKED,
  },

  tradelix: {
    facts: [
      {
        topic: 'contacto',
        text: 'Teléfonos de servicio al cliente: (+598) 2682 4509 y (+598) 2682 8938.',
      },
    ],
    costs: [],
    notes: [],
    sources: [{ label: 'Tradelix — contacto', url: 'https://tradelix.com.uy/contacto/' }],
    checkedOn: CHECKED,
  },

  baluma_cambio: {
    facts: [
      {
        topic: 'otros',
        text: 'Está dentro del Casino del Hotel Enjoy Punta del Este.',
      },
    ],
    costs: [],
    notes: [],
    sources: [
      {
        label: 'Baluma Cambio — sitio oficial',
        url: 'http://balumacambio.enjoypuntadeleste.com.uy/baluma.html',
      },
    ],
    checkedOn: CHECKED,
  },
}
