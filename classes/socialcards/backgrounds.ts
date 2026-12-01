// Draws the engravings behind the social cards (pm2 `currency-social-images`).
//
// The app decides WHAT gets a background (`GET /api/social/backgrounds`: every guide, every LinkedIn
// post, a few variants per data post, one per video topic) because the app owns the posts; this job
// only fulfils the list. Per missing (or changed) key:
//   1. Claude, on the plan's API credit (classes/llm.ts), reads the post and writes the scene to
//      draw: art direction only. The words on the card are never Claude's: the title is the post's
//      own first sentence, written by hand ("que no suene a IA", docs/app/LINKEDIN_FEED.md), and the
//      figures come from the post. The data posts bring their own scene.
//   2. OpenAI's image model draws the scene in the site's one illustrative register: the banknote
//      vignette engraving of DESIGN.md, navy ink on white paper, the subject in the right half.
//   3. The JPEG goes to `socialbackgrounds` (APP DB).
// A background is drawn ONCE per key and reused every time that post comes round again, so after
// the first runs the job costs nothing until a post is added or rewritten.
//
// The cards never wait for this: until a key has its engraving, the API prints the card on plain
// paper with the post's first sentence as the title. Nothing published depends on a run succeeding.
import { createHash } from "crypto";
import { askJSON, llmConfigured } from "../llm";
import { SocialBackground, SocialImageSpend } from "./model";
import { CreditsExhaustedError, generateImage } from "./openai";

export interface BackgroundRequest {
  key: string;
  /** The post, for Claude to read (guides, LinkedIn posts, video topics). */
  text?: string;
  /** A ready scene, in English (data posts): drawn as is, no Claude call. */
  scene?: string;
}

export const STYLE =
  "A fine-line intaglio engraving in the manner of the vignette on a banknote, printed in a single " +
  "navy ink on plain white paper: dense parallel hatching and cross-hatching, crisp burin lines, no " +
  "color fills, no gray wash.";
export const COMPOSITION =
  "Composition: the subject sits in the right half of a landscape frame; the left 45% is empty white " +
  "paper with nothing drawn on it.";
export const EXCLUSIONS =
  "Absolutely no text, letters, digits, currency signs, logos, brand names, flags, portraits or " +
  "banknote denominations anywhere in the image.";

export function imagePrompt(scene: string): string {
  return `${STYLE} Subject: ${scene.trim()} ${COMPOSITION} ${EXCLUSIONS}`;
}

export function requestHash(req: BackgroundRequest): string {
  return createHash("sha1")
    .update(JSON.stringify([req.text ?? "", req.scene ?? ""]))
    .digest("hex")
    .slice(0, 16);
}

// ---- the scene -------------------------------------------------------------------------------

const SYSTEM = [
  "You art-direct the social cards of cambio-uruguay.com, a Uruguayan website about exchange rates",
  "and everyday money (salaries, rent, debts, cards, buying things). Every post gets one illustration,",
  "a fine-line banknote-style engraving in navy ink; the post's own words are set beside it in type.",
].join(" ");

const SCHEMA = {
  type: "object",
  properties: {
    scene: { type: "string" },
  },
  required: ["scene"],
  additionalProperties: false,
};

function scenePrompt(req: BackgroundRequest): string {
  return [
    "The post (Spanish, from Uruguay):",
    "<<<",
    (req.text ?? "").trim(),
    ">>>",
    "",
    "Return JSON with:",
    "- scene: in English, 25 to 70 words. ONE concrete, everyday scene or object that makes the post's",
    "  point visible as a quiet visual metaphor. Uruguayan settings are welcome (a Montevideo almacén,",
    "  the Rambla, Ciudad Vieja, a feria, a bus, a kitchen table with bills). Describe only what is",
    "  drawn: objects, place, light. Nothing that carries writing or figures: no numbers, prices,",
    "  signs, labels, chalkboards, screens, receipts or calendars. No banknotes or money with",
    "  denominations (plain coins are fine), no close-up faces, no flags, no logos or brands.",
  ].join("\n");
}

/**
 * What a scene must not ask for: anything the image model would have to WRITE. It draws numbers and
 * letters badly, and a price on a chalkboard next to a post about the dollar reads as a figure we
 * published. The first dry run on the VPS (2026-11-28) asked for "price numbers in faded chalk" and
 * for bundles of banknotes; the exclusions at the end of the image prompt do not reliably undo a
 * subject that is made of writing.
 */
export const WRITTEN_THINGS =
  /\b(numbers?|numerals?|digits?|figures?|prices?|written|writing|handwrit\w*|lettering|letters?|words?|text|labels?|signs?|signage|posters?|banknotes?|bills? of|notes? of|currency|chalk\w*|screens?|displays?|receipts?|calendars?|newspapers?|magazines?)\b/i;

/** Claude's scene, or null when it is unusable: too short to draw, too long to be one scene, or made of writing. */
export function validScene(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const scene = raw.replace(/\s+/g, " ").trim();
  if (scene.length < 40 || scene.length > 700) return null;
  return WRITTEN_THINGS.test(scene) ? null : scene;
}

/** Two tries: a refused scene gets a second chance with the reason, then the key waits for the next run. */
export async function writeScene(req: BackgroundRequest): Promise<string | null> {
  // The hand-written data scenes pass the same check: one with a folded newspaper in it was drawn
  // before the check existed.
  if (req.scene) return validScene(req.scene);
  if (!req.text || !llmConfigured()) return null;
  let prompt = scenePrompt(req);
  for (let attempt = 0; attempt < 2; attempt++) {
    const reply = await askJSON<{ scene?: string }>(prompt, SCHEMA, {
      system: SYSTEM,
      maxOutputTokens: 300,
      cacheSystem: true,
    });
    const scene = validScene(reply?.scene);
    if (scene) return scene;
    prompt =
      `${scenePrompt(req)}

Your previous scene was refused because it contained something the engraver ` +
      "would have to write or that is money (numbers, prices, signs, labels, screens, chalkboards, " +
      "banknotes, receipts). Describe only objects, places and light that carry no writing at all.";
  }
  return null;
}

// ---- the run -----------------------------------------------------------------------------------

export const monthKey = (d = new Date()): string => d.toISOString().slice(0, 7);

/** Esperas entre intentos de leer la lista. Un `fetch failed` en ~1 s es el sitio que no
 * atiende (el 1/12 a las 19:34 UTC cayó en medio del deploy del app, que recarga el SSR): 15 s y
 * 45 s cubren esa ventana. Un error HTTP no se reintenta: el sitio contestó. */
export const FETCH_RETRY_DELAYS_MS = [15_000, 45_000];

export async function fetchRequests(
  base: string,
  delays: readonly number[] = FETCH_RETRY_DELAYS_MS,
  fetchImpl: typeof fetch = fetch,
): Promise<BackgroundRequest[]> {
  let res: Response | undefined;
  for (let attempt = 0; ; attempt++) {
    try {
      res = await fetchImpl(`${base}/api/social/backgrounds`, {
        headers: { "user-agent": "CambioUruguayBot/1.0 (+https://cambio-uruguay.com)" },
        signal: AbortSignal.timeout(60_000),
      });
      break;
    } catch (err) {
      if (attempt >= delays.length) throw err;
      console.warn(`[social-images] la lista no respondió (intento ${attempt + 1}); reintento`);
      await new Promise((r) => setTimeout(r, delays[attempt]));
    }
  }
  if (!res.ok) throw new Error(`/api/social/backgrounds respondió ${res.status}`);
  const json = (await res.json()) as { items?: BackgroundRequest[] };
  const items = Array.isArray(json.items) ? json.items : [];
  return items.filter((i) => i && typeof i.key === "string" && /^[a-z0-9:_-]{3,80}$/i.test(i.key));
}

export interface RunOptions {
  maxImages: number;
  monthlyCapUsd: number;
  dryRun: boolean;
}

export interface RunSummary {
  requested: number;
  missing: number;
  drawn: number;
  failed: number;
  skippedNoScene: number;
  spentUsd: number;
  monthUsd: number;
  stoppedBy: "done" | "per-run" | "monthly-cap" | "credits" | null;
}

/** The keys that need drawing: never drawn, or drawn from a post that has changed since. */
export async function missingRequests(requests: BackgroundRequest[]): Promise<BackgroundRequest[]> {
  const stored = await SocialBackground.find({}, { _id: 0, key: 1, hash: 1 }).lean<{ key: string; hash: string }[]>();
  const have = new Map(stored.map((d) => [d.key, d.hash]));
  return requests.filter((r) => have.get(r.key) !== requestHash(r));
}

export async function runSocialImages(requests: BackgroundRequest[], opts: RunOptions): Promise<RunSummary> {
  const missing = await missingRequests(requests);
  const month = monthKey();
  const spend = await SocialImageSpend.findOne({ month }).lean<{ usd?: number }>();
  let monthUsd = spend?.usd ?? 0;
  const summary: RunSummary = {
    requested: requests.length,
    missing: missing.length,
    drawn: 0,
    failed: 0,
    skippedNoScene: 0,
    spentUsd: 0,
    monthUsd,
    stoppedBy: null,
  };

  for (const req of missing) {
    if (summary.drawn >= opts.maxImages) {
      summary.stoppedBy = "per-run";
      break;
    }
    // A medium 1536×1024 drawing measured US$ 0.035; leave room for one more before the cap.
    if (monthUsd + 0.06 > opts.monthlyCapUsd) {
      summary.stoppedBy = "monthly-cap";
      break;
    }
    try {
      const scene = await writeScene(req);
      if (!scene) {
        summary.skippedNoScene++;
        continue;
      }
      if (opts.dryRun) {
        console.log(`[social-images] (dry-run) ${req.key}: ${scene}`);
        summary.drawn++;
        continue;
      }
      const drawn = await generateImage(imagePrompt(scene));
      await SocialBackground.updateOne(
        { key: req.key },
        {
          $set: {
            key: req.key,
            hash: requestHash(req),
            image: drawn.image,
            scene,
            model: drawn.model,
            costUsd: drawn.costUsd,
            createdAt: new Date(),
          },
        },
        { upsert: true }
      );
      await SocialImageSpend.updateOne({ month }, { $inc: { usd: drawn.costUsd, images: 1 } }, { upsert: true });
      monthUsd += drawn.costUsd;
      summary.spentUsd += drawn.costUsd;
      summary.drawn++;
      console.log(
        `[social-images] ${req.key}: ${Math.round(drawn.image.length / 1024)} KB · US$ ${drawn.costUsd.toFixed(3)}`
      );
    } catch (error) {
      if (error instanceof CreditsExhaustedError) {
        console.warn(`[social-images] sin crédito de OpenAI este mes: ${error.message}`);
        summary.stoppedBy = "credits";
        break;
      }
      summary.failed++;
      console.warn(`[social-images] ${req.key}: ${(error as Error).message}`);
    }
  }
  if (!summary.stoppedBy) summary.stoppedBy = "done";
  summary.monthUsd = monthUsd;
  return summary;
}
