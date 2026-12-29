/**
 * El plan privado, resumido para el ejecutor diario (docs/seo/daily-improvement-agent.md).
 *
 *   npm run agent_plan
 *
 * Corre en el VPS, que es donde está la base, y lo pide el mini PC por una clave SSH cuyo comando
 * forzado sólo sabe ejecutar esto. SÓLO LEE, y A PROPÓSITO no imprime ningún monto: el agente trabaja
 * sobre un repo público y para elegir le alcanza el valor relativo (`weightedClicks`, `multiplier`).
 * La sección de usuarios y aportes son conteos (classes/audience/): cuántos se registran, qué hacen
 * después y cuántos aportan, para que una mejora también pueda apuntar a eso y no sólo al clic.
 */
import "dotenv/config";
import { appDbConfigured } from "../../classes/appdb";
import { loadApoyo } from "../../classes/apoyo/load";
import { apoyoLines } from "../../classes/apoyo/summary";
import { loadAudience } from "../../classes/audience/load";
import { audienceLines, audienceSignals } from "../../classes/audience/summary";
import { loadDemandQueue } from "../../classes/demand/store";
import { loadRevenuePlan } from "../../classes/revenueplan/store";
import type { ExperimentResult, PricedAction } from "../../classes/revenueplan/types";

const TOP = 25;

const actionLine = (a: PricedAction): string =>
  `- [${a.kind}] ${a.subject} → ${a.url ?? "sin URL"} · valor relativo ${a.weightedClicks.toFixed(1)} · posición ${a.position.toFixed(1)} · ${a.impressions} impresiones, ${a.clicks} clics\n  ${a.note}`;

const experimentLine = (e: ExperimentResult): string =>
  `- ${e.verdict}${e.relativeLift === null ? "" : ` (×${e.relativeLift.toFixed(2)} contra el sitio)`} · ${e.id} (${e.shippedOn}) · ${e.routes.join(" ")}\n  ${e.hypothesis.slice(0, 220)}`;

const section = (title: string, lines: string[]): string => `\n## ${title}\n\n${lines.join("\n") || "Nada."}`;

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("falta APP_MONGO_URI");
  const [plan, queue] = await Promise.all([loadRevenuePlan(), loadDemandQueue()]);
  if (!plan) throw new Error("todavía no corrió currency-revenue-plan");

  const closed = plan.experiments.filter((e) => e.verdict !== "esperando" && e.verdict !== "sin datos");
  const byShipped = (a: ExperimentResult, b: ExperimentResult): number => b.shippedOn.localeCompare(a.shippedOn);

  console.log(`# Plan del ${plan.asOf} (Search Console ${plan.searchWindow.startDate} a ${plan.searchWindow.endDate})`);
  console.log(section("En riesgo: ya pagaban y están perdiendo clics", plan.defend.slice(0, TOP).map(actionLine)));
  console.log(section("Acciones por valor relativo", plan.actions.slice(0, TOP).map(actionLine)));
  console.log(
    section(
      "Valor del clic por familia (1 = promedio del sitio)",
      [...plan.families]
        .sort((a, b) => b.searchClicks - a.searchClicks)
        .slice(0, TOP)
        .map((f) => `- ${f.bucket}: ×${f.multiplier.toFixed(2)} (${f.basis}, tramo ${f.tier})`)
    )
  );
  console.log(section("Veredictos del libro de cambios", closed.sort(byShipped).slice(0, 40).map(experimentLine)));
  console.log(
    section(
      `Demanda sin contestar (autocompletado uruguayo, ${queue?.asOf ?? "sin cola"})`,
      (queue?.items ?? []).slice(0, TOP).map((c) => `- [${c.serp?.verdict ?? "sin SERP"}] «${c.query}» · cobertura ${c.coverage.toFixed(2)} · más parecida: ${c.bestPath ?? "ninguna"}\n  ${c.why}`)
    )
  );
  // Aparte y en su propio try: una colección del app que no contesta no puede dejar al agente sin el plan.
  try {
    const audience = await loadAudience();
    console.log(section("Usuarios, listas y aportes (conteos, sin montos)", audienceLines(audience)));
    console.log(section("Qué mirar de usuarios y aportes", audienceSignals(audience)));
  } catch (error) {
    console.log(section("Usuarios, listas y aportes", [`NO DISPONIBLE: ${(error as Error).message}`]));
  }
  try {
    const apoyo = await loadApoyo();
    console.log(section("Prueba A/B «apoyo»: el aviso a quien usa un bloqueador", apoyo ? apoyoLines(apoyo) : ["- Cerrada o sin empezar."]));
  } catch (error) {
    console.log(section("Prueba A/B «apoyo»", [`NO DISPONIBLE: ${(error as Error).message}`]));
  }
}

main().then(
  () => process.exit(0),
  (error: Error) => {
    console.error(`[agent_plan] ${error.message}`);
    process.exit(1);
  }
);
