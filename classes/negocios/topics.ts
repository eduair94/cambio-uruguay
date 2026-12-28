// Los temas de las opiniones de Google que se cuentan. Aparte y sin imports: el app compara estas claves con las
// de app/utils/negocioQuality.ts.
export const OPINION_TOPICS: readonly { key: string; about: string; only?: readonly string[] }[] = [
  { key: "trato", about: "si tratan bien o mal a la gente: amables, cálidos, pacientes, o maleducados" },
  { key: "resultado", about: "si el trabajo o el producto quedó bien o mal, si resolvieron el problema o hubo que rehacerlo" },
  { key: "explican", about: "si explican, asesoran o contestan las dudas, o si no informan" },
  { key: "dolor", about: "si no dolió, si son cuidadosos o dan tranquilidad a quien tiene miedo, o si dolió", only: ["dentistas"] },
  { key: "rapidez", about: "si atienden en hora, rápido o dan turno pronto, o si hacen esperar o cancelan" },
  { key: "precio", about: "si el precio les pareció bueno o justo, o caro, o si cobraron de más. Sólo si habla de plata" },
  { key: "variedad", about: "si tienen de todo o les faltan cosas", only: ["ferreterias", "farmacias", "gomerias"] },
];
