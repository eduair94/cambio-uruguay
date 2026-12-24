// La cola de Merchant de DataForSEO (Amazon y Google Shopping en EE.UU.). Sólo transporte: qué se
// pregunta y cómo se lee lo decide `../abroad.ts`. La credencial es la de la cola de demanda
// (`classes/demand/dataforseo.ts`) y nunca se imprime, tampoco dentro de un error.
import axios from "axios";
import type { AbroadTask } from "../types";

const BASE = "https://api.dataforseo.com/v3/merchant";
/** Estados Unidos, en los catálogos de ubicación de DataForSEO (2000 + código ISO numérico). */
const LOCATION_US = 2840;
const DONE = 20000;
const CREATED = 20100;
/** «En cola» y «procesando»: se vuelve a preguntar en la próxima corrida. */
const WAITING = new Set([40601, 40602]);

export interface AbroadQuestion {
  slug: string;
  query: string;
}

const headers = (auth: string) => ({ Authorization: `Basic ${auth}`, "Content-Type": "application/json" });
const reasonOf = (error: unknown): string => {
  const failure = error as { response?: { status?: number }; code?: string };
  return failure.response?.status ? `HTTP ${failure.response.status}` : (failure.code ?? "sin respuesta");
};

/** Encola las preguntas de una fuente en un solo pedido. */
export async function postAbroadTasks(source: AbroadTask["source"], questions: readonly AbroadQuestion[], auth: string, at: string): Promise<{ tasks: AbroadTask[]; costUsd: number; error: string | null }> {
  if (!questions.length) return { tasks: [], costUsd: 0, error: null };
  try {
    const { data } = await axios.post(
      `${BASE}/${source}/products/task_post`,
      questions.map(({ slug, query }) => ({ keyword: query, location_code: LOCATION_US, language_code: source === "google" ? "en" : "en_US", depth: source === "google" ? 40 : 100, tag: slug })),
      { timeout: 60_000, headers: headers(auth) }
    );
    const tasks: AbroadTask[] = [];
    for (const task of data?.tasks ?? []) {
      if (task?.status_code === CREATED && task.id && task.data?.tag) tasks.push({ id: String(task.id), source, slug: String(task.data.tag), at });
    }
    return { tasks, costUsd: Number(data?.cost) || 0, error: tasks.length ? null : `ningún pedido aceptado (${data?.status_code ?? "?"})` };
  } catch (error) {
    return { tasks: [], costUsd: 0, error: reasonOf(error) };
  }
}

export type AbroadAnswer = { state: "done"; items: Record<string, unknown>[] } | { state: "waiting" } | { state: "failed"; reason: string };

/** Recoge un pedido. Leerlo es gratis y se puede repetir. */
export async function fetchAbroadTask(task: AbroadTask, auth: string): Promise<AbroadAnswer> {
  try {
    const { data } = await axios.get(`${BASE}/${task.source}/products/task_get/advanced/${encodeURIComponent(task.id)}`, { timeout: 45_000, headers: headers(auth) });
    const answer = data?.tasks?.[0];
    if (WAITING.has(answer?.status_code)) return { state: "waiting" };
    if (answer?.status_code !== DONE) return { state: "failed", reason: String(answer?.status_code ?? "respuesta vacía") };
    const items = (answer.result?.[0]?.items ?? []) as Array<Record<string, unknown> & { items?: Record<string, unknown>[] }>;
    // Un carrusel trae sus productos adentro.
    return { state: "done", items: items.flatMap((item) => item.items ?? [item]) };
  } catch (error) {
    // Sin respuesta no es una respuesta mala: el pedido ya está pago y se vuelve a buscar.
    return (error as { response?: { status?: number } }).response?.status === 404 ? { state: "failed", reason: "404" } : { state: "waiting" };
  }
}
