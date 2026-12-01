// Prueba a mano de la confirmación (no escribe): ts-node scripts/oneoff/probe_rental_reactions_confirm.ts <video> <s1,s2,s3> <foto1,foto2,...>
import { askClaudeWithImages } from "../../classes/anthropic";
import { CONFIRM_JSON_SCHEMA, CONFIRM_SYSTEM, confirmPrompt, confirmed, type ConfirmAnswer } from "../../classes/rentalreactions/schema";
import { extractFrame, withTempDir } from "../../classes/rentalreactions/video";
import { preparePhotos } from "../../classes/vision/photos";

async function main(): Promise<void> {
  const [file, seconds, urls] = process.argv.slice(2);
  await withTempDir(async dir => {
    const frames: Buffer[] = [];
    for (const s of seconds!.split(",")) { const f = await extractFrame(file!, dir, Number(s)); if (f) frames.push(f); }
    const { photos } = await preparePhotos(urls!.split(","), { max: 4 });
    for (const model of (process.env.MODELS || "claude-sonnet-5-5,claude-opus-5-5").split(",")) {
      const reply = await askClaudeWithImages(confirmPrompt(frames.length, photos.length),
        [...frames.map(data => ({ data, mimeType: "image/jpeg" })), ...photos.map(p => ({ data: p.data, mimeType: p.mimeType }))],
        { system: CONFIRM_SYSTEM, schema: CONFIRM_JSON_SCHEMA, maxTokens: 2_000, timeoutMs: 120_000, model, effort: "medium" });
      const answer = reply?.value as ConfirmAnswer | undefined;
      console.log(model, reply?.costUsd?.toFixed(4), "→", confirmed(answer, frames.length, photos.length) ? "VINCULA" : "no", JSON.stringify(answer));
    }
  });
}
main().catch(e => { console.error(e); process.exit(1); });
