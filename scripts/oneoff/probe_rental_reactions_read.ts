// Prueba a mano de la lectura de un video (no escribe nada): npx ts-node scripts/oneoff/probe_rental_reactions_read.ts <video.mp4>
import { askClaudeCli } from "../../classes/claude_cli";
import { READ_JSON_SCHEMA, READ_SYSTEM, readPrompt } from "../../classes/rentalreactions/schema";
import { DEFAULT_LAYOUT, extractSheets, videoDuration, withTempDir } from "../../classes/rentalreactions/video";

async function main(): Promise<void> {
  const file = process.argv[2];
  if (!file) throw new Error("falta el video");
  await withTempDir(async dir => {
    const duration = (await videoDuration(file)) ?? 0;
    const sheets = await extractSheets(file, dir, DEFAULT_LAYOUT);
    console.log(`duración ${duration}s, ${sheets.length} hojas, ${sheets.reduce((s, b) => s + b.length, 0)} bytes`);
    const reply = await askClaudeCli(readPrompt(DEFAULT_LAYOUT, sheets.length, duration), {
      images: sheets.map(data => ({ data })), system: READ_SYSTEM, schema: READ_JSON_SCHEMA, model: process.env.PROBE_MODEL || "haiku",
    });
    console.log(reply?.model);
    console.log(JSON.stringify(reply?.value, null, 1));
  });
}
main().catch(error => { console.error(error); process.exit(1); });
