// Preguntas que se publican aunque ningún hilo las haya hecho esta semana: las que más se buscan en
// Google Uruguay (DataForSEO, 22/12/2026, búsquedas por mes): «autos automaticos usados» 170, «auto
// automatico barato» 140, «autos electricos usados uruguay» 110, «autos hibridos usados uruguay» 30.
// Las preguntas largas del foro rondan las 10 cada una: suman por cantidad, no por una sola.
import { EMPTY_CRITERIA, type CarQuestionCriteria } from "./criteria";

export const SEED_SEARCHES: readonly CarQuestionCriteria[] = Object.freeze([
  { ...EMPTY_CRITERIA, transmission: "automatica" },
  { ...EMPTY_CRITERIA, transmission: "automatica", priceMax: 10_000 },
  { ...EMPTY_CRITERIA, transmission: "automatica", priceMax: 10_000, yearMin: 2020 },
  { ...EMPTY_CRITERIA, fuel: "electrico" },
  { ...EMPTY_CRITERIA, fuel: "hibrido" },
  { ...EMPTY_CRITERIA, fuel: "diesel" },
]);

export const SEED_COMPARES: readonly (readonly string[])[] = Object.freeze([
  ["chevrolet-onix", "hyundai-hb20"],
  ["chevrolet-onix", "hyundai-hb20", "suzuki-swift"],
]);
