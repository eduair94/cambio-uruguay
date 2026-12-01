// Prueba a mano de la lectura de un video (no escribe nada): npx ts-node scripts/oneoff/probe_rental_reactions_read.ts <video.mp4>
import { askClaudeWithImages } from "../../classes/anthropic";
import { READ_JSON_SCHEMA, READ_SYSTEM, readPrompt } from "../../classes/rentalreactions/schema";
import { DEFAULT_LAYOUT, extractSheets, videoDuration, withTempDir } from "../../classes/rentalreactions/video";

async function main(): Promise<void> {
  const file = process.argv[2];
  if (!file) throw new Error("falta el video");
  await withTempDir(async dir => {
    const duration = (await videoDuration(file)) ?? 0;
    const sheets = await extractSheets(file, dir, DEFAULT_LAYOUT);
    console.log(`duración ${duration}s, ${sheets.length} hojas, ${sheets.reduce((s, b) => s + b.length, 0)} bytes`);
    const reply = await askClaudeWithImages(
      readPrompt(DEFAULT_LAYOUT, sheets.length, duration),
      sheets.map(data => ({ data, mimeType: "image/jpeg" })),
      { system: READ_SYSTEM, schema: READ_JSON_SCHEMA, maxTokens: 8_000, timeoutMs: 240_000, model: process.env.PROBE_MODEL },
    );
    console.log(reply?.model, reply?.costUsd);
    console.log(JSON.stringify(reply?.value, null, 1));
  });
}
main().catch(error => { console.error(error); process.exit(1); });
