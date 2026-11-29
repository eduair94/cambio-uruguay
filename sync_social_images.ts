// Engravings for the social cards (pm2 app `currency-social-images`). See classes/socialcards/.
//
// Every post that goes out through IFTTT (LinkedIn, X) carries a card image; the card's picture is
// an engraving drawn ONCE per post by OpenAI's image model (the ChatGPT plan's API credit) from a
// scene Claude writes (the Claude plan's API credit). This job draws what is missing and exits.
//
// Hourly with a small per-run budget: the first runs work through the whole backlog (about 125
// posts, ~US$ 0.035 each); after that a run finds nothing to draw and costs one HTTP request.
//
//   --dry-run   asks Claude for the scenes and prints them, draws nothing and writes nothing
//   --max=N     images per run (default SOCIAL_IMAGES_PER_RUN or 25)
//
// Needs APP_MONGO_URI (the backgrounds live in the app's database) and OPENAI_IMAGES_API_KEY.
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { fetchRequests, runSocialImages } from "./classes/socialcards/backgrounds";
import { openAiImagesConfigured } from "./classes/socialcards/openai";

function arg(name: string): string | null {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : null;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured()) {
    console.error("[social-images] APP_MONGO_URI no está configurada: los fondos viven en la base del app.");
    process.exit(1);
  }
  if (!dryRun && !openAiImagesConfigured()) {
    // Not an error: the cards print on plain paper until the key exists.
    console.warn("[social-images] sin OPENAI_IMAGES_API_KEY: no se dibuja nada (las tarjetas salen sin grabado).");
    process.exit(0);
  }

  const base = (process.env.SITE_BASE_URL || "https://cambio-uruguay.com").replace(/\/+$/, "");
  const maxImages = Number(arg("max") ?? process.env.SOCIAL_IMAGES_PER_RUN ?? 25);
  const monthlyCapUsd = Number(process.env.SOCIAL_IMAGES_MONTHLY_USD ?? 15);

  try {
    const requests = await fetchRequests(base);
    if (requests.length === 0) {
      console.error("[social-images] el app no devolvió ningún pedido de fondo: no se dibuja nada.");
      process.exit(1);
    }
    const s = await runSocialImages(requests, { maxImages, monthlyCapUsd, dryRun });
    console.log(
      `[social-images] ${s.requested} pedidos · ${s.missing} faltaban · ${s.drawn} dibujados · ` +
        `${s.failed} fallidos · ${s.skippedNoScene} sin escena · US$ ${s.spentUsd.toFixed(2)} ` +
        `(mes: US$ ${s.monthUsd.toFixed(2)} de ${monthlyCapUsd}) · corte: ${s.stoppedBy}`
    );
    // Every attempt failed: something is broken (the key, the model id), not a bad prompt.
    if (s.failed > 0 && s.drawn === 0) process.exit(1);
    process.exit(0);
  } catch (error) {
    console.error("[social-images] falló:", (error as Error).message);
    process.exit(1);
  }
}

main();
