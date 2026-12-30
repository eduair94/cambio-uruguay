// Los rubros de /negocios-uruguay: cómo se nombra cada uno y qué servicios se pueden filtrar. Las claves,
// el orden y los nombres de los servicios son los del job (classes/negocios/rubros.ts); los compara
// tests/unit/negociosRubrosParity.test.ts.

export interface NegocioRubroService {
  key: string
  label: string
}
export interface NegocioRubro {
  key: string
  /** «Dentistas»: el título, y en minúscula lo que se cuenta. */
  title: string
  singular: string
  /** Las ferreterías, los dentistas. */
  feminine: boolean
  /** Para la portada: qué se encuentra adentro. */
  summary: string
  icon: string
  /** El tipo de schema.org de cada negocio. */
  schemaType: string
  /** Si algún servicio del rubro se publica con su precio. */
  prices: boolean
  services: readonly NegocioRubroService[]
}

const services = (labels: Readonly<Record<string, string>>): NegocioRubroService[] =>
  Object.entries(labels).map(([key, label]) => ({ key, label }))

export const NEGOCIO_RUBROS: readonly NegocioRubro[] = Object.freeze([
  {
    key: 'dentistas',
    title: 'Dentistas',
    singular: 'dentista',
    feminine: false,
    summary: 'Consultorios y clínicas dentales, con los tratamientos que hacen y sus precios.',
    icon: 'mdi-tooth-outline',
    schemaType: 'Dentist',
    prices: true,
    services: services({
      consulta: 'Consulta',
      urgencias: 'Urgencias',
      limpieza: 'Limpieza',
      arreglo: 'Arreglo de caries',
      extraccion: 'Extracción',
      'muela-de-juicio': 'Muela de juicio',
      conducto: 'Tratamiento de conducto',
      corona: 'Corona',
      implante: 'Implantes',
      brackets: 'Brackets y ortodoncia',
      alineadores: 'Alineadores invisibles',
      blanqueamiento: 'Blanqueamiento',
      carillas: 'Carillas',
      protesis: 'Prótesis',
      ninos: 'Odontopediatría',
      placa: 'Placa para bruxismo',
      panoramica: 'Radiografía panorámica',
      plan: 'Plan o cuota mensual',
    }),
  },
  {
    key: 'ferreterias',
    title: 'Ferreterías',
    singular: 'ferretería',
    feminine: true,
    summary: 'Copia de llaves, pinturería, sanitaria, materiales y alquiler de herramientas.',
    icon: 'mdi-hammer-screwdriver',
    schemaType: 'HardwareStore',
    prices: false,
    services: services({
      llaves: 'Copia de llaves',
      pintureria: 'Pinturería',
      sanitaria: 'Sanitaria',
      electricidad: 'Electricidad',
      barraca: 'Materiales de construcción',
      herramientas: 'Alquiler de herramientas',
      envio: 'Envío a domicilio',
      'compra-online': 'Compra por la web',
    }),
  },
  {
    key: 'farmacias',
    title: 'Farmacias',
    singular: 'farmacia',
    feminine: true,
    summary: 'Envío a domicilio, compra por la web, homeopatía y fórmulas magistrales.',
    icon: 'mdi-pill',
    schemaType: 'Pharmacy',
    prices: false,
    services: services({
      envio: 'Envío a domicilio',
      'compra-online': 'Compra por la web',
      homeopatia: 'Homeopatía',
      formulas: 'Fórmulas magistrales',
      perfumeria: 'Perfumería',
      inyectables: 'Inyectables',
      presion: 'Toma de presión',
    }),
  },
  {
    key: 'veterinarias',
    title: 'Veterinarias',
    singular: 'veterinaria',
    feminine: true,
    summary: 'Urgencias, consulta a domicilio, castración, vacunas y peluquería, con sus precios.',
    icon: 'mdi-paw',
    schemaType: 'VeterinaryCare',
    prices: true,
    services: services({
      urgencias: 'Urgencias',
      domicilio: 'Consulta a domicilio',
      consulta: 'Consulta',
      castracion: 'Castración',
      vacunas: 'Vacunas',
      cirugia: 'Cirugía',
      internacion: 'Internación',
      peluqueria: 'Peluquería y baño',
      imagenes: 'Ecografía o rayos X',
      exoticos: 'Animales exóticos',
    }),
  },
  {
    key: 'gomerias',
    title: 'Gomerías',
    singular: 'gomería',
    feminine: true,
    summary: 'Gomerías móviles y las que atienden de noche, alineación y venta de neumáticos.',
    icon: 'mdi-tire',
    schemaType: 'TireShop',
    prices: true,
    services: services({
      '24-horas': 'Atiende las 24 horas',
      movil: 'Gomería móvil',
      alineacion: 'Alineación y balanceo',
      neumaticos: 'Venta de neumáticos',
      motos: 'Motos',
      camiones: 'Camiones',
      mecanica: 'Mecánica ligera',
    }),
  },
  {
    key: 'cerrajerias',
    title: 'Cerrajerías',
    singular: 'cerrajería',
    feminine: true,
    summary:
      'Las que van a domicilio, las que atienden las 24 horas y las que hacen llaves de autos.',
    icon: 'mdi-key-variant',
    schemaType: 'Locksmith',
    prices: false,
    services: services({
      '24-horas': 'Atiende las 24 horas',
      domicilio: 'Va a domicilio',
      autos: 'Llaves y aperturas de autos',
      copias: 'Copia de llaves',
      'cajas-fuertes': 'Cajas fuertes',
      cerraduras: 'Cerraduras de seguridad',
    }),
  },
  {
    key: 'opticas',
    title: 'Ópticas',
    singular: 'óptica',
    feminine: true,
    summary: 'Lentes de contacto, con receta y de sol, examen de la vista y convenios.',
    icon: 'mdi-glasses',
    schemaType: 'Optician',
    prices: false,
    services: services({
      contacto: 'Lentes de contacto',
      receta: 'Lentes con receta',
      sol: 'Lentes de sol',
      examen: 'Examen de la vista',
      'compra-online': 'Compra por la web',
      convenios: 'Convenios',
    }),
  },
  {
    key: 'gimnasios',
    title: 'Gimnasios',
    singular: 'gimnasio',
    feminine: false,
    summary: 'Musculación, CrossFit, pilates, yoga y piscina, con la cuota si la publican.',
    icon: 'mdi-dumbbell',
    schemaType: 'ExerciseGym',
    prices: true,
    services: services({
      cuota: 'Cuota mensual',
      musculacion: 'Musculación',
      crossfit: 'CrossFit y funcional',
      pilates: 'Pilates',
      yoga: 'Yoga',
      piscina: 'Piscina',
      'artes-marciales': 'Artes marciales y boxeo',
      spinning: 'Spinning',
    }),
  },
  {
    key: 'peluquerias',
    title: 'Peluquerías',
    singular: 'peluquería',
    feminine: true,
    summary: 'Corte, color, alisado, peinados y uñas, con los precios que publica cada una.',
    icon: 'mdi-hair-dryer-outline',
    schemaType: 'HairSalon',
    prices: true,
    services: services({
      corte: 'Corte',
      color: 'Color y mechas',
      alisado: 'Alisado',
      peinado: 'Peinados y brushing',
      tratamiento: 'Tratamientos capilares',
      unas: 'Uñas',
      depilacion: 'Depilación',
      maquillaje: 'Maquillaje',
      barberia: 'Barbería',
      ninos: 'Niños',
      domicilio: 'Va a domicilio',
      reserva: 'Reserva por la web',
    }),
  },
  {
    key: 'barberias',
    title: 'Barberías',
    singular: 'barbería',
    feminine: true,
    summary: 'Corte, barba y afeitado a navaja, y las que dan hora por la web.',
    icon: 'mdi-mustache',
    schemaType: 'HairSalon',
    prices: true,
    services: services({
      corte: 'Corte',
      barba: 'Barba',
      afeitado: 'Afeitado a navaja',
      color: 'Color',
      ninos: 'Niños',
      domicilio: 'Va a domicilio',
      reserva: 'Reserva por la web',
    }),
  },
  {
    key: 'carnicerias',
    title: 'Carnicerías',
    singular: 'carnicería',
    feminine: true,
    summary: 'Las que llevan a domicilio, las que venden por la web, y pollo, cordero y embutidos.',
    icon: 'mdi-food-steak',
    schemaType: 'GroceryStore',
    prices: false,
    services: services({
      envio: 'Envío a domicilio',
      'compra-online': 'Compra por la web',
      pollo: 'Pollo',
      cerdo: 'Cerdo',
      cordero: 'Cordero',
      achuras: 'Achuras',
      embutidos: 'Chorizos y embutidos',
      milanesas: 'Milanesas y preparados',
      vacio: 'Envasado al vacío',
      premium: 'Carnes maduradas o de raza',
      fiambreria: 'Fiambrería y quesos',
      almacen: 'Almacén o autoservicio',
      verduleria: 'Frutas y verduras',
      parrilla: 'Leña y carbón',
    }),
  },
])

export const negocioRubro = (key: unknown): NegocioRubro | null =>
  NEGOCIO_RUBROS.find(rubro => rubro.key === key) ?? null
/** «dentistas», «ferreterías»: lo que se cuenta. */
export const negocioPlural = (rubro: Pick<NegocioRubro, 'title'>): string =>
  rubro.title.toLowerCase()
export const negocioServiceLabel = (rubro: NegocioRubro, key: string): string =>
  rubro.services.find(service => service.key === key)?.label ?? key
